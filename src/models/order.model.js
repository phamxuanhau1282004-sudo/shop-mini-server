// Import Pool kết nối MySQL
import pool from "../config/db.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";


// ==========================================
// 1. TẠO ĐƠN HÀNG BẰNG TRANSACTION
// ==========================================

export async function create({
    customerName,
    phone,
    address,
    items,
    userId
}) {

    // LAB 8: Kiểm tra ID tài khoản đặt hàng
    if (!Number.isSafeInteger(userId) || userId <= 0) {

        // Không cho tạo đơn hàng nếu chưa xác thực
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

    // Sắp xếp theo ID để khóa sản phẩm cùng thứ tự
    const mergedItems = [...quantities.entries()]
        .sort((a, b) => a[0] - b[0]);

    // Lấy một kết nối riêng từ Pool
    const conn = await pool.getConnection();

    // Biến lưu ID đơn hàng sau khi tạo
    let orderId;

    try {

        // Bắt đầu Transaction
        await conn.beginTransaction();

        // Khởi tạo tổng tiền đơn hàng
        let total = 0;

        // Mảng lưu các dòng sản phẩm đã kiểm tra
        const lines = [];

        // Duyệt từng sản phẩm sau khi gộp số lượng
        for (const [productId, quantity] of mergedItems) {

            // Truy vấn và khóa dòng sản phẩm trong MySQL
            const [rows] = await conn.query(

                // FOR UPDATE ngăn cập nhật tồn kho đồng thời
                `SELECT id, name, price, stock
                 FROM products
                 WHERE id = ?
                 FOR UPDATE`,

                // Truyền ID sản phẩm cần kiểm tra
                [productId]

            );

            // Lấy sản phẩm đầu tiên từ kết quả
            const product = rows[0];

            // Kiểm tra sản phẩm có tồn tại không
            if (!product) {

                // Ném lỗi HTTP 400
                throw new HttpError(
                    400,
                    `Sản phẩm #${productId} không tồn tại`
                );

            }

            // Kiểm tra số lượng tồn kho có đủ không
            if (product.stock < quantity) {

                // Ném lỗi HTTP 409 nếu không đủ tồn kho
                throw new HttpError(
                    409,
                    `"${product.name}" chỉ còn ${product.stock} sản phẩm`
                );

            }

            // Tính tổng tiền từ giá thực tế trong CSDL
            total += product.price * quantity;

            // Kiểm tra tổng tiền không vượt giới hạn INT UNSIGNED
            if (total > 4294967295) {

                // Từ chối đơn hàng vượt giới hạn lưu trữ
                throw new HttpError(
                    400,
                    "Tổng tiền đơn hàng vượt giới hạn"
                );

            }

            // Lưu thông tin sản phẩm và số lượng mua
            lines.push({

                // Sao chép dữ liệu sản phẩm
                ...product,

                // Số lượng khách hàng đặt mua
                quantity

            });

        }

        // Thêm đơn hàng vào bảng orders
        const [result] = await conn.query(

            // LAB 8: Đơn hàng gắn với ID người dùng
            `INSERT INTO orders (
                user_id,
                customer_name,
                phone,
                address,
                total
            ) VALUES (?, ?, ?, ?, ?)`,

            // Truyền thông tin đơn hàng
            [
                userId,        // ID tài khoản đã đăng nhập
                customerName,  // Họ tên người nhận
                phone,         // Số điện thoại
                address,       // Địa chỉ giao hàng
                total          // Tổng tiền đơn hàng
            ]

        );

        // Lấy ID đơn hàng vừa được tạo
        orderId = result.insertId;

        // Duyệt từng dòng sản phẩm trong đơn hàng
        for (const line of lines) {

            // Thêm chi tiết sản phẩm vào order_items
            await conn.query(

                // Câu SQL thêm chi tiết đơn hàng
                `INSERT INTO order_items (
                    order_id,
                    product_id,
                    quantity,
                    unit_price
                ) VALUES (?, ?, ?, ?)`,

                // Truyền dữ liệu chi tiết
                [
                    orderId,        // ID đơn hàng
                    line.id,        // ID sản phẩm
                    line.quantity,  // Số lượng mua
                    line.price      // Giá tại thời điểm mua
                ]

            );

            // Trừ số lượng tồn kho của sản phẩm
            await conn.query(

                // Cập nhật tồn kho trong MySQL
                `UPDATE products
                 SET stock = stock - ?
                 WHERE id = ?`,

                // Truyền số lượng mua và ID sản phẩm
                [line.quantity, line.id]

            );

        }

        // Lưu toàn bộ thay đổi nếu không có lỗi
        await conn.commit();

    } catch (err) {

        // Hoàn tác toàn bộ thay đổi nếu có lỗi
        await conn.rollback();

        // Chuyển lỗi đến Middleware xử lý lỗi
        throw err;

    } finally {

        // Trả kết nối về Pool sau khi hoàn thành
        conn.release();

    }

    // Lấy thông tin đơn hàng sau khi Transaction kết thúc
    return findById(orderId);

}


// ==========================================
// 2. LẤY CHI TIẾT ĐƠN HÀNG THEO ID
// ==========================================

export async function findById(id) {

    // Truy vấn thông tin đơn hàng
    const [orders] = await pool.query(

        // Lấy các trường và đổi tên sang camelCase
        `SELECT
            id,
            user_id AS userId,
            customer_name AS customerName,
            phone,
            address,
            total,
            status,
            created_at AS createdAt
         FROM orders
         WHERE id = ?`,

        // Truyền ID đơn hàng
        [id]

    );

    // Lấy đơn hàng đầu tiên
    const order = orders[0];

    // Kiểm tra đơn hàng có tồn tại không
    if (!order) {

        // Trả undefined nếu không tồn tại
        return undefined;

    }

    // Truy vấn danh sách sản phẩm thuộc đơn hàng
    const [items] = await pool.query(

        // Kết hợp order_items với products
        `SELECT
            oi.product_id AS productId,
            p.name,
            oi.quantity,
            oi.unit_price AS unitPrice
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = ?`,

        // Truyền ID đơn hàng
        [id]

    );

    // Trả thông tin đơn hàng kèm danh sách sản phẩm
    return {

        // Thông tin chung của đơn hàng
        ...order,

        // Danh sách sản phẩm trong đơn hàng
        items

    };

}


// ==========================================
// 3. LẤY DANH SÁCH TẤT CẢ ĐƠN HÀNG
// KẾ THỪA BÀI TẬP VỀ NHÀ LAB 6
// ==========================================

export async function findAll({ status } = {}) {

    // Mảng chứa tham số SQL
    const params = [];

    // Khởi tạo câu SQL lấy danh sách đơn hàng
    let sql = `
        SELECT
            id,
            user_id AS userId,
            customer_name AS customerName,
            phone,
            address,
            total,
            status,
            created_at AS createdAt
        FROM orders
    `;

    // Kiểm tra có lọc trạng thái không
    if (status) {

        // Bổ sung điều kiện lọc trạng thái
        sql += " WHERE status = ?";

        // Thêm trạng thái vào tham số
        params.push(status);

    }

    // Sắp xếp đơn hàng mới nhất lên đầu
    sql += " ORDER BY id DESC";

    // Thực hiện truy vấn MySQL
    const [rows] = await pool.query(sql, params);

    // Trả danh sách đơn hàng
    return rows;

}


// ==========================================
// 4. LAB 8 - LẤY ĐƠN HÀNG CỦA NGƯỜI DÙNG
// ==========================================

export async function findByUser(userId) {

    // Truy vấn đơn hàng thuộc tài khoản hiện tại
    const [rows] = await pool.query(

        // Chỉ lấy các đơn có user_id tương ứng
        `SELECT
            id,
            total,
            status,
            created_at AS createdAt
         FROM orders
         WHERE user_id = ?
         ORDER BY id DESC`,

        // Truyền ID người dùng đã được xác thực
        [userId]

    );

    // Trả về danh sách đơn hàng của người dùng
    return rows;

}


// ==========================================
// 5. CẬP NHẬT TRẠNG THÁI VÀ HOÀN LẠI TỒN KHO
// KẾ THỪA BÀI TẬP VỀ NHÀ LAB 6
// ==========================================

export async function updateStatus(id, newStatus) {

    // Khai báo quy tắc chuyển trạng thái
    const transitions = {

        // Đơn chờ xác nhận có thể xác nhận hoặc hủy
        pending: ["confirmed", "cancelled"],

        // Đơn đã xác nhận có thể giao hoặc hủy
        confirmed: ["shipping", "cancelled"],

        // Đơn đang giao có thể hoàn thành
        shipping: ["done"],

        // Đơn hoàn thành không được đổi trạng thái
        done: [],

        // Đơn đã hủy không được kích hoạt lại
        cancelled: []

    };

    // Lấy một kết nối riêng từ Pool
    const conn = await pool.getConnection();

    try {

        // Bắt đầu Transaction
        await conn.beginTransaction();

        // Truy vấn và khóa dòng đơn hàng
        const [rows] = await conn.query(

            // FOR UPDATE ngăn hai Request cùng hủy đơn
            `SELECT id, status
             FROM orders
             WHERE id = ?
             FOR UPDATE`,

            // Truyền ID đơn hàng
            [id]

        );

        // Lấy thông tin đơn hàng
        const order = rows[0];

        // Kiểm tra đơn hàng có tồn tại không
        if (!order) {

            // Ném lỗi HTTP 404
            throw new HttpError(
                404,
                "Không tìm thấy đơn hàng"
            );

        }

        // Kiểm tra trạng thái mới khác trạng thái hiện tại
        if (order.status !== newStatus) {

            // Lấy danh sách trạng thái được chuyển đến
            const allowed = transitions[order.status] || [];

            // Kiểm tra quy trình chuyển trạng thái
            if (!allowed.includes(newStatus)) {

                // Từ chối chuyển trạng thái sai nghiệp vụ
                throw new HttpError(
                    409,
                    "Không thể chuyển trạng thái đơn hàng"
                );

            }

            // Kiểm tra có phải đang hủy đơn không
            if (newStatus === "cancelled") {

                // Truy vấn sản phẩm và tổng số lượng cần hoàn
                const [items] = await conn.query(

                    // Gộp số lượng nếu sản phẩm có nhiều dòng
                    `SELECT
                        product_id AS productId,
                        SUM(quantity) AS quantity
                     FROM order_items
                     WHERE order_id = ?
                     GROUP BY product_id
                     ORDER BY product_id`,

                    // Truyền ID đơn hàng
                    [id]

                );

                // Duyệt các sản phẩm trong đơn bị hủy
                for (const item of items) {

                    // Cộng lại số lượng tồn kho
                    await conn.query(

                        // Câu SQL hoàn lại tồn kho
                        `UPDATE products
                         SET stock = stock + ?
                         WHERE id = ?`,

                        // Truyền số lượng và ID sản phẩm
                        [
                            Number(item.quantity),
                            item.productId
                        ]

                    );

                }

            }

            // Cập nhật trạng thái mới cho đơn hàng
            await conn.query(

                // Câu SQL cập nhật trạng thái
                `UPDATE orders
                 SET status = ?
                 WHERE id = ?`,

                // Truyền trạng thái và ID đơn hàng
                [newStatus, id]

            );

        }

        // Lưu toàn bộ thay đổi
        await conn.commit();

    } catch (err) {

        // Hoàn tác nếu bất kỳ thao tác nào thất bại
        await conn.rollback();

        // Chuyển lỗi cho Middleware xử lý
        throw err;

    } finally {

        // Trả kết nối về Pool
        conn.release();

    }

    // Trả thông tin đơn hàng sau khi cập nhật
    return findById(id);

}