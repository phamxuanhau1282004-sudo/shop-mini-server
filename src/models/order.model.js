// Import Pool kết nối MySQL
import pool from "../config/db.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// Import công cụ tạo mã thanh toán payOS
import { randomInt } from "node:crypto";

// Import hàm thêm email vào hàng đợi
import {
    enqueueOrderEmail
} from "./email.model.js";


// ==========================================
// 1. TẠO ĐƠN HÀNG BẰNG TRANSACTION
// ==========================================

export async function create({
    customerName,
    phone,
    address,
    items,
    userId,
    paymentMethod = "cod"
}) {

    // Kiểm tra tài khoản đặt hàng
    if (!Number.isSafeInteger(userId) || userId <= 0) {

        throw new HttpError(
            401,
            "Bạn cần đăng nhập"
        );

    }

    // Tạo Map để gộp số lượng theo ID sản phẩm
    const quantities = new Map();

    // Duyệt từng sản phẩm trong giỏ hàng
    for (const { productId, quantity } of items) {

        // Cộng số lượng nếu sản phẩm bị lặp lại
        quantities.set(
            productId,
            (quantities.get(productId) || 0) + quantity
        );

    }

    // Sắp xếp ID để khóa sản phẩm cùng thứ tự
    const mergedItems = [...quantities.entries()]
        .sort((a, b) => a[0] - b[0]);

    // Lấy một kết nối riêng từ Pool
    const conn = await pool.getConnection();

    // Biến lưu ID đơn hàng
    let orderId;

    try {

        // Bắt đầu Transaction
        await conn.beginTransaction();

        // Khởi tạo tổng tiền
        let total = 0;

        // Danh sách sản phẩm đã kiểm tra
        const lines = [];


        // ==========================================
        // 1.1. KIỂM TRA SẢN PHẨM VÀ TỒN KHO
        // ==========================================

        for (const [productId, quantity] of mergedItems) {

            // Truy vấn và khóa dòng sản phẩm
            const [rows] = await conn.query(

                `SELECT
                    id,
                    name,
                    price,
                    stock
                 FROM products
                 WHERE id = ?
                 FOR UPDATE`,

                [productId]

            );

            // Lấy thông tin sản phẩm
            const product = rows[0];

            // Kiểm tra sản phẩm tồn tại
            if (!product) {

                throw new HttpError(
                    400,
                    `Sản phẩm #${productId} không tồn tại`
                );

            }

            // Kiểm tra số lượng tồn kho
            if (product.stock < quantity) {

                throw new HttpError(
                    409,
                    `"${product.name}" chỉ còn ${product.stock} sản phẩm`
                );

            }

            // Tính tổng tiền từ giá thực tế trong CSDL
            total += product.price * quantity;

            // Kiểm tra giới hạn tổng tiền
            if (total > 4294967295) {

                throw new HttpError(
                    400,
                    "Tổng tiền đơn hàng vượt giới hạn"
                );

            }

            // Lưu thông tin sản phẩm
            lines.push({
                ...product,
                quantity
            });

        }


        // ==========================================
        // 1.2. TẠO ĐƠN HÀNG
        // ==========================================

        const [result] = await conn.query(

            `INSERT INTO orders (
                user_id,
                customer_name,
                phone,
                address,
                total,
                payment_method,
                payment_status
            ) VALUES (?, ?, ?, ?, ?, ?, 'unpaid')`,

            [
                userId,
                customerName,
                phone,
                address,
                total,
                paymentMethod
            ]

        );

        // Lấy ID đơn hàng vừa tạo
        orderId = result.insertId;


        // ==========================================
        // 1.3. TẠO GIAO DỊCH PAYOS
        // ==========================================

        // Chỉ tạo giao dịch khi khách chọn payOS
        if (paymentMethod === "payos") {

            // Kiểm tra số tiền thanh toán
            if (total <= 0) {

                throw new HttpError(
                    400,
                    "Số tiền thanh toán không hợp lệ"
                );

            }

            // Tạo mã thanh toán ngẫu nhiên
            const orderCode = randomInt(
                100000000000,
                999999999999
            );

            // Nội dung chuyển khoản
            const transferCode = `PXH${orderCode}`;

            // Thời gian thanh toán
            const timeout = Number(
                process.env.PAYOS_PAYMENT_TIMEOUT || 15
            );

            // Kiểm tra thời gian thanh toán
            if (
                !Number.isInteger(timeout) ||
                timeout <= 0 ||
                timeout > 60
            ) {

                throw new Error(
                    "Thời gian thanh toán không hợp lệ"
                );

            }

            // Tính thời điểm hết hạn thanh toán
            const expiresAt =
                Math.floor(Date.now() / 1000) +
                timeout * 60;

            // Tạo giao dịch trong cùng Transaction
            await conn.query(

                `INSERT INTO payments (
                    order_id,
                    amount,
                    transfer_code,
                    payos_order_code,
                    expires_at,
                    status
                ) VALUES (?, ?, ?, ?, ?, 'pending')`,

                [
                    orderId,
                    total,
                    transferCode,
                    orderCode,
                    expiresAt
                ]

            );

        }


        // ==========================================
        // 1.4. TẠO CHI TIẾT ĐƠN HÀNG
        // VÀ CẬP NHẬT TỒN KHO
        // ==========================================

        for (const line of lines) {

            // Thêm chi tiết sản phẩm
            await conn.query(

                `INSERT INTO order_items (
                    order_id,
                    product_id,
                    quantity,
                    unit_price
                ) VALUES (?, ?, ?, ?)`,

                [
                    orderId,
                    line.id,
                    line.quantity,
                    line.price
                ]

            );

            // Trừ số lượng tồn kho
            await conn.query(

                `UPDATE products
                 SET stock = stock - ?
                 WHERE id = ?`,

                [
                    line.quantity,
                    line.id
                ]

            );

        }


        // ==========================================
        // 1.5. TẠO EMAIL XÁC NHẬN ĐẶT HÀNG
        // GIAI ĐOẠN 9 - EMAIL TỰ ĐỘNG
        // ==========================================

        // Thêm email vào hàng đợi sau khi
        // toàn bộ chi tiết đơn hàng đã được tạo
        await enqueueOrderEmail(
            conn,
            orderId,
            "order_placed"
        );


        // ==========================================
        // 1.6. HOÀN THÀNH TRANSACTION
        // ==========================================

        // Lưu toàn bộ thay đổi
        await conn.commit();

    } catch (err) {

        // Hoàn tác nếu xảy ra lỗi
        await conn.rollback();

        // Chuyển lỗi đến Middleware
        throw err;

    } finally {

        // Trả kết nối về Pool
        conn.release();

    }

    // Lấy thông tin đơn hàng vừa tạo
    return findById(orderId);

}



// ==========================================
// 2. LẤY CHI TIẾT ĐƠN HÀNG
// ==========================================

export async function findById(id) {

    // ==========================================
    // 1. TRUY VẤN THÔNG TIN ĐƠN HÀNG
    // ==========================================

    const [orders] = await pool.query(

        `SELECT
            o.id,
            o.user_id AS userId,
            o.customer_name AS customerName,
            o.phone,
            o.address,
            o.total,
            o.status,
            o.payment_method AS paymentMethod,
            o.payment_status AS paymentStatus,
            o.created_at AS createdAt,

            p.status AS payosStatus,
            p.expires_at AS paymentExpiresAt,
            p.amount_received AS paymentAmountReceived

         FROM orders o

         LEFT JOIN payments p
            ON o.payment_method = 'payos'
            AND p.id = (
                SELECT p2.id
                FROM payments p2
                WHERE p2.order_id = o.id
                  AND p2.payos_order_code IS NOT NULL
                ORDER BY p2.id DESC
                LIMIT 1
            )

         WHERE o.id = ?`,

        [id]

    );

    // Lấy đơn hàng đầu tiên
    const order = orders[0];

    // Kiểm tra đơn hàng có tồn tại không
    if (!order) {

        return undefined;

    }

    // ==========================================
    // 2. LẤY DANH SÁCH SẢN PHẨM
    // ==========================================

    const [items] = await pool.query(

        `SELECT
            oi.product_id AS productId,
            p.name,

            p.image_url AS image,

            oi.quantity,
            oi.unit_price AS unitPrice

         FROM order_items oi

         JOIN products p
            ON p.id = oi.product_id

         WHERE oi.order_id = ?

         ORDER BY oi.product_id ASC`,

        [id]

    );

    // ==========================================
    // 3. CHUẨN HÓA DỮ LIỆU VÀ TRẢ KẾT QUẢ
    // ==========================================

    return {

        // Thông tin chung của đơn hàng
        ...order,

        total: Number(order.total),

        paymentExpiresAt:
            order.paymentExpiresAt == null
                ? null
                : Number(order.paymentExpiresAt),

        paymentAmountReceived:
            order.paymentAmountReceived == null
                ? null
                : Number(order.paymentAmountReceived),

        // Danh sách sản phẩm
        items: items.map((item) => ({

            ...item,

            productId: Number(item.productId),

            quantity: Number(item.quantity),

            unitPrice: Number(item.unitPrice)

        }))

    };

}

// ==========================================
// 3. LẤY DANH SÁCH TẤT CẢ ĐƠN HÀNG
// ==========================================

export async function findAll({ status } = {}) {

    // Danh sách tham số SQL
    const params = [];

    // Câu truy vấn lấy đơn hàng
    let sql = `

        SELECT
            id,
            user_id AS userId,
            customer_name AS customerName,
            phone,
            address,
            total,
            status,
            payment_method AS paymentMethod,
            payment_status AS paymentStatus,
            created_at AS createdAt
        FROM orders

    `;

    // Kiểm tra có lọc trạng thái không
    if (status) {

        // Bổ sung điều kiện lọc
        sql += " WHERE status = ?";

        // Truyền tham số
        params.push(status);

    }

    // Sắp xếp đơn hàng mới nhất lên đầu
    sql += " ORDER BY id DESC";

    // Thực hiện truy vấn
    const [rows] = await pool.query(
        sql,
        params
    );

    // Trả danh sách đơn hàng
    return rows;

}



// ==========================================
// 4. LẤY ĐƠN HÀNG CỦA NGƯỜI DÙNG
// ==========================================

export async function findByUser(userId) {

    // Chỉ lấy đơn thuộc tài khoản đang đăng nhập
    const [rows] = await pool.query(

        `SELECT
            o.id,
            o.total,
            o.status,
            o.payment_method AS paymentMethod,
            o.payment_status AS paymentStatus,
            o.created_at AS createdAt,

            p.status AS payosStatus,
            p.expires_at AS paymentExpiresAt,
            p.amount_received AS paymentAmountReceived

         FROM orders o

         LEFT JOIN payments p
            ON o.payment_method = 'payos'
            AND p.id = (
                SELECT p2.id
                FROM payments p2
                WHERE p2.order_id = o.id
                  AND p2.payos_order_code IS NOT NULL
                ORDER BY p2.id DESC
                LIMIT 1
            )

         WHERE o.user_id = ?

         ORDER BY o.id DESC`,

        [userId]

    );

    // Chuẩn hóa dữ liệu số trả về từ MySQL
    return rows.map((order) => ({

        ...order,

        total: Number(order.total),

        paymentExpiresAt:
            order.paymentExpiresAt == null
                ? null
                : Number(order.paymentExpiresAt),

        paymentAmountReceived:
            order.paymentAmountReceived == null
                ? null
                : Number(order.paymentAmountReceived)

    }));

}

// ==========================================
// 5. CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
// HỖ TRỢ COD, PAYOS VÀ EMAIL TỰ ĐỘNG
// ==========================================

export async function updateStatus(id, newStatus) {

    // Khai báo quy trình chuyển trạng thái
    const transitions = {

        pending: ["confirmed", "cancelled"],

        confirmed: ["shipping", "cancelled"],

        shipping: ["done"],

        done: [],

        cancelled: []

    };

    // Lấy một kết nối riêng từ Pool
    const conn = await pool.getConnection();

    try {

        // Bắt đầu Transaction
        await conn.beginTransaction();


        // ==========================================
        // 5.1. TRUY VẤN VÀ KHÓA ĐƠN HÀNG
        // ==========================================

        const [rows] = await conn.query(

            `SELECT
                id,
                status,
                payment_method AS paymentMethod,
                payment_status AS paymentStatus
             FROM orders
             WHERE id = ?
             FOR UPDATE`,

            [id]

        );

        // Lấy thông tin đơn hàng
        const order = rows[0];

        // Kiểm tra đơn hàng tồn tại
        if (!order) {

            throw new HttpError(
                404,
                "Không tìm thấy đơn hàng"
            );

        }

        // Chỉ xử lý khi trạng thái thay đổi
        if (order.status !== newStatus) {


            // ==========================================
            // 5.2. KIỂM TRA CHUYỂN TRẠNG THÁI
            // ==========================================

            const allowed =
                transitions[order.status] || [];

            // Kiểm tra trạng thái được phép chuyển
            if (!allowed.includes(newStatus)) {

                throw new HttpError(
                    409,
                    "Không thể chuyển trạng thái đơn hàng"
                );

            }


            // ==========================================
            // 5.3. KIỂM TRA THANH TOÁN PAYOS
            // ==========================================

            // Không được xác nhận hoặc giao hàng
            // nếu đơn payOS chưa thanh toán
            if (
                order.paymentMethod === "payos" &&
                order.paymentStatus !== "paid" &&
                newStatus !== "cancelled"
            ) {

                throw new HttpError(
                    409,
                    "Đơn hàng chưa hoàn tất thanh toán"
                );

            }

            // Đơn payOS chưa thanh toán cần hủy
            // thông qua quy trình Payment Model
            if (
                order.paymentMethod === "payos" &&
                order.paymentStatus !== "paid" &&
                newStatus === "cancelled"
            ) {

                throw new HttpError(
                    409,
                    "Cần xử lý giao dịch payOS trước khi hủy đơn"
                );

            }

            // Kiểm tra giao dịch payOS cần đối soát
            if (
                order.paymentMethod === "payos" &&
                newStatus !== "cancelled"
            ) {

                const [[payment]] = await conn.query(

                    `SELECT status
                    FROM payments
                    WHERE order_id = ?
                    AND payos_order_code IS NOT NULL
                    ORDER BY id DESC
                    LIMIT 1
                    FOR UPDATE`,

                    [id]

                );

                // Không tiếp tục xử lý giao dịch bất thường
                if (payment?.status === "review") {

                    throw new HttpError(
                        409,
                        "Giao dịch đang cần đối soát. " +
                        "Không thể tiếp tục xử lý đơn hàng."
                    );

                }

            }

            // ==========================================
            // 5.4. HOÀN LẠI TỒN KHO KHI HỦY ĐƠN
            // ==========================================

            if (newStatus === "cancelled") {

                // Lấy danh sách sản phẩm cần hoàn kho
                const [items] = await conn.query(

                    `SELECT
                        product_id AS productId,
                        SUM(quantity) AS quantity
                     FROM order_items
                     WHERE order_id = ?
                     GROUP BY product_id
                     ORDER BY product_id`,

                    [id]

                );

                // Duyệt từng sản phẩm
                for (const item of items) {

                    // Cộng lại số lượng tồn kho
                    await conn.query(

                        `UPDATE products
                         SET stock = stock + ?
                         WHERE id = ?`,

                        [
                            Number(item.quantity),
                            item.productId
                        ]

                    );

                }

            }


            // ==========================================
            // 5.5. XÁC ĐỊNH TRẠNG THÁI THANH TOÁN
            // ==========================================

            // Giữ trạng thái thanh toán hiện tại
            let paymentStatus = order.paymentStatus;

            // Đơn COD hoàn thành
            // ghi nhận đã thu tiền
            if (
                order.paymentMethod === "cod" &&
                newStatus === "done"
            ) {

                paymentStatus = "paid";

            }

            // Đơn đã thanh toán nhưng bị hủy
            // chuyển thành cần hoàn tiền
            if (
                newStatus === "cancelled" &&
                order.paymentStatus === "paid"
            ) {

                paymentStatus = "refund_required";

            }


            // ==========================================
            // 5.6. CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
            // ==========================================

            await conn.query(

                `UPDATE orders
                 SET
                    status = ?,
                    payment_status = ?
                 WHERE id = ?`,

                [
                    newStatus,
                    paymentStatus,
                    id
                ]

            );


            // ==========================================
            // 5.7. TẠO EMAIL THÔNG BÁO TRẠNG THÁI
            // GIAI ĐOẠN 9 - EMAIL TỰ ĐỘNG
            // ==========================================

            // Khai báo sự kiện email tương ứng
            const emailEvents = {

                confirmed: "order_confirmed",

                shipping: "order_shipping",

                done: "order_done",

                cancelled: "order_cancelled"

            };

            // Lấy loại email tương ứng trạng thái mới
            const eventType = emailEvents[newStatus];

            // Thêm email vào hàng đợi
            if (eventType) {

                await enqueueOrderEmail(
                    conn,
                    id,
                    eventType
                );

            }

        }


        // ==========================================
        // 5.8. HOÀN THÀNH TRANSACTION
        // ==========================================

        // Lưu toàn bộ thay đổi
        await conn.commit();

    } catch (err) {

        // Hoàn tác nếu xảy ra lỗi
        await conn.rollback();

        // Chuyển lỗi đến Middleware
        throw err;

    } finally {

        // Trả kết nối về Pool
        conn.release();

    }

    // Trả thông tin đơn hàng mới nhất
    return findById(id);

}