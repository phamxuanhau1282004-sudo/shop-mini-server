import pool from "../config/db.js";

import { getPayOS } from "../config/payos.js";

import { HttpError } from "../utils/HttpError.js";

import { findById } from "./order.model.js";

import {
    enqueueOrderEmail
} from "./email.model.js";

// ==========================================
// 1. THỰC HIỆN TRANSACTION THANH TOÁN
// ==========================================

async function withPayment(orderId, user, action) {

    const conn = await pool.getConnection();

    try {

        await conn.beginTransaction();

        // Luôn khóa đơn hàng trước
        const [[order]] = await conn.query(
            `SELECT * FROM orders
             WHERE id = ?
             FOR UPDATE`,
            [orderId]
        );

        // Kiểm tra đơn hàng và chủ sở hữu
        if (
            !order ||
            (user &&
             user.role !== "admin" &&
             Number(order.user_id) !== Number(user.id))
        ) {

            throw new HttpError(
                404,
                "Không tìm thấy đơn hàng"
            );

        }

        // Kiểm tra phương thức thanh toán
        if (order.payment_method !== "payos") {

            throw new HttpError(
                400,
                "Đơn hàng không sử dụng payOS"
            );

        }

        // Khóa giao dịch thanh toán
        const [[payment]] = await conn.query(
            `SELECT *
             FROM payments
             WHERE order_id = ?
               AND payos_order_code IS NOT NULL
             FOR UPDATE`,
            [orderId]
        );

        if (!payment) {

            throw new HttpError(
                404,
                "Không tìm thấy giao dịch thanh toán"
            );

        }

        // Thực hiện nghiệp vụ
        const result = await action(
            conn,
            order,
            payment
        );

        await conn.commit();

        return result;

    } catch (err) {

        await conn.rollback();

        throw err;

    } finally {

        conn.release();

    }

}


// ==========================================
// 2. HỦY ĐƠN VÀ HOÀN KHO
// ==========================================

async function cancelLocal(
    conn,
    order,
    payment,
    amountReceived,
    expired = false
) {

    // Chỉ hoàn kho khi đơn còn chờ xác nhận
    if (order.status === "pending") {

        const [items] = await conn.query(
            `SELECT
                product_id AS productId,
                SUM(quantity) AS quantity
             FROM order_items
             WHERE order_id = ?
             GROUP BY product_id
             ORDER BY product_id`,
            [order.id]
        );
        // Thêm email thông báo hủy đơn vào hàng đợi
        await enqueueOrderEmail(
            conn,
            order.id,
            "order_cancelled"
        );
        // Hoàn lại tồn kho
        for (const item of items) {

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

        await conn.query(
            `UPDATE orders
             SET status = 'cancelled',
                 payment_status = ?
             WHERE id = ?`,
            [
                amountReceived > 0
                    ? "refund_required"
                    : "unpaid",
                order.id
            ]
        );

    }

    // Cập nhật giao dịch
    await conn.query(
        `UPDATE payments
         SET status = ?,
             amount_received = ?
         WHERE id = ?`,
        [
            amountReceived > 0
                ? "review"
                : expired
                    ? "expired"
                    : "cancelled",

            amountReceived,
            payment.id
        ]
    );

}


// ==========================================
// 3. ĐỐI SOÁT KẾT QUẢ TỪ PAYOS
// ==========================================

async function applyProviderResult(
    conn,
    order,
    payment,
    info
) {

    // Xác minh mã giao dịch
    if (
        Number(info.orderCode) !==
        Number(payment.payos_order_code)
    ) {

        throw new HttpError(
            409,
            "Mã giao dịch không khớp"
        );

    }

    // Xác minh số tiền của đơn hàng
    if (
        Number(info.amount) !== Number(payment.amount) ||
        Number(info.amount) !== Number(order.total)
    ) {

        throw new HttpError(
            409,
            "Số tiền giao dịch không khớp"
        );

    }

    // Xác minh ID link thanh toán
    if (
        !info.id ||
        (payment.payos_link_id &&
         payment.payos_link_id !== info.id)
    ) {

        throw new HttpError(
            409,
            "Link thanh toán không khớp"
        );

    }

    const amountPaid = Number(info.amountPaid);

    if (
        !Number.isSafeInteger(amountPaid) ||
        amountPaid < 0 ||
        amountPaid < Number(payment.amount_received)
    ) {

        throw new HttpError(
            409,
            "Số tiền đã nhận không hợp lệ"
        );

    }

    // Lưu số tiền đã nhận từ payOS
    await conn.query(
        `UPDATE payments
         SET payos_link_id = ?,
             amount_received = ?
         WHERE id = ?`,
        [
            info.id,
            amountPaid,
            payment.id
        ]
    );

    // Nếu đơn đã hủy nhưng vẫn nhận được tiền
    if (order.status === "cancelled") {

        if (
            amountPaid > 0 &&
            order.payment_status !== "refunded"
        ) {

            await conn.query(
                `UPDATE orders
                 SET payment_status = 'refund_required'
                 WHERE id = ?`,
                [order.id]
            );

            await conn.query(
                `UPDATE payments
                 SET status = 'review'
                 WHERE id = ?`,
                [payment.id]
            );

        }

        return;

    }

    // Không ghi giảm trạng thái đã thanh toán
    if (
        order.payment_status === "paid" ||
        order.payment_status === "refunded"
    ) {

        if (amountPaid > Number(order.total)) {

            await conn.query(
                `UPDATE payments
                 SET status = 'review'
                 WHERE id = ?`,
                [payment.id]
            );

        }

        return;

    }

    // Thanh toán đủ và được payOS xác nhận
    if (
        info.status === "PAID" &&
        amountPaid === Number(order.total)
    ) {

        await conn.query(
            `UPDATE payments
             SET status = 'paid',
                 paid_at = COALESCE(
                     paid_at,
                     CURRENT_TIMESTAMP
                 )
             WHERE id = ?`,
            [payment.id]
        );

        await conn.query(
            `UPDATE orders
             SET payment_status = 'paid'
             WHERE id = ?`,
            [order.id]
        );

        return;

    }

    // Link đã bị hủy hoặc hết hạn
    if (
        info.status === "CANCELLED" ||
        info.status === "EXPIRED"
    ) {

        await cancelLocal(
            conn,
            order,
            payment,
            amountPaid,
            info.status === "EXPIRED"
        );

        return;

    }

    // Đã nhận tiền nhưng chưa nhận đúng số tiền
    if (amountPaid > 0) {

        await conn.query(
            `UPDATE payments
             SET status = 'review'
             WHERE id = ?`,
            [payment.id]
        );

    }

}



// ==========================================
// 4. TẠO LINK VÀ LẤY MÃ QR THANH TOÁN
// ==========================================

export async function createPaymentLink(orderId, user) {

    // Khởi tạo kết nối payOS
    const payOS = getPayOS();

    // ==========================================
    // 4.1. ĐÁNH DẤU BẮT ĐẦU TẠO GIAO DỊCH
    // ==========================================

    await withPayment(
        orderId,
        user,
        async (conn, order, payment) => {

            // Kiểm tra trạng thái đơn hàng
            if (
                order.status !== "pending" ||
                order.payment_status !== "unpaid"
            ) {

                throw new HttpError(
                    409,
                    "Đơn hàng không thể thanh toán"
                );

            }

            // Kiểm tra thời gian hết hạn
            if (
                Number(payment.expires_at) <=
                Math.floor(Date.now() / 1000)
            ) {

                throw new HttpError(
                    409,
                    "Đơn hàng đã hết thời gian thanh toán"
                );

            }

            // Không tiếp tục yêu cầu thanh toán toàn bộ
            // nếu giao dịch đã nhận một phần tiền
            if (
                payment.status === "review" ||
                Number(payment.amount_received) > 0
            ) {

                throw new HttpError(
                    409,
                    "Giao dịch đang cần được đối soát"
                );

            }

            // Đánh dấu đã bắt đầu kết nối payOS
            await conn.query(
                `UPDATE payments
                 SET payos_started = TRUE
                 WHERE id = ?`,
                [payment.id]
            );

        }
    );

    // ==========================================
    // 4.2. TẠO HOẶC TÁI SỬ DỤNG GIAO DỊCH
    // ==========================================

    const result = await withPayment(
        orderId,
        user,
        async (conn, order, payment) => {

            // Kiểm tra lại sau khi khóa đơn hàng
            if (
                order.status !== "pending" ||
                order.payment_status !== "unpaid" ||
                Number(payment.expires_at) <=
                    Math.floor(Date.now() / 1000)
            ) {

                throw new HttpError(
                    409,
                    "Đơn hàng không thể thanh toán"
                );

            }

            if (
                payment.status === "review" ||
                Number(payment.amount_received) > 0
            ) {

                throw new HttpError(
                    409,
                    "Giao dịch đang cần được đối soát"
                );

            }

            // ==========================================
            // 4.3. TÁI SỬ DỤNG LINK ĐÃ TẠO
            // ==========================================

            if (payment.checkout_url) {

                // Kiểm tra lại giao dịch tại payOS
                const info =
                    await payOS.paymentRequests.get(
                        Number(payment.payos_order_code)
                    );

                // Đồng bộ kết quả chính thức
                await applyProviderResult(
                    conn,
                    order,
                    payment,
                    info
                );

                // Không hiển thị QR nếu đã thanh toán,
                // đang xử lý, hết hạn hoặc bị hủy
                if (
                    info.status !== "PENDING" ||
                    Number(info.amountPaid) !== 0 ||
                    Number(payment.expires_at) <=
                        Math.floor(Date.now() / 1000)
                ) {

                    // Trả null để transaction vẫn commit
                    // kết quả đối soát vừa thực hiện
                    return null;

                }

                // Đọc thông tin QR đã lưu trong MySQL
                const details =
                    normalizePayOSDetails(
                        payment.payos_details
                    );

                // Trả dữ liệu để khách tiếp tục thanh toán
                return buildPaymentResponse(
                    payment,
                    payment.checkout_url,
                    details
                );

            }

            // ==========================================
            // 4.4. CẤU HÌNH ĐỊA CHỈ FRONTEND
            // ==========================================

            const clientUrl = (
                process.env.CLIENT_URL ||
                "http://localhost:5173"
            ).replace(/\/+$/, "");

            // Giữ đường dẫn xác nhận đơn hàng hiện tại
            const returnUrl =
                `${clientUrl}/orders/${order.id}`;

            let link;

            // ==========================================
            // 4.5. TẠO YÊU CẦU THANH TOÁN PAYOS
            // ==========================================

            try {

                link = await payOS.paymentRequests.create({

                    // Mã giao dịch đã lưu trong MySQL
                    orderCode:
                        Number(payment.payos_order_code),

                    // Số tiền do Backend tính toán
                    amount:
                        Number(payment.amount),

                    // Nội dung chuyển khoản
                    description:
                        payment.transfer_code,

                    // Thời gian hết hạn
                    expiredAt:
                        Number(payment.expires_at),

                    // Địa chỉ khi thanh toán thành công
                    returnUrl,

                    // Địa chỉ khi khách quay về
                    cancelUrl: returnUrl

                });

            } catch {

                // ==========================================
                // 4.6. KHÔI PHỤC GIAO DỊCH ĐÃ TẠO
                // ==========================================

                let existing;

                try {

                    existing =
                        await payOS.paymentRequests.get(
                            Number(payment.payos_order_code)
                        );

                } catch {

                    throw new HttpError(
                        502,
                        "Chưa thể kết nối payOS. Vui lòng thử lại trên đơn hàng này"
                    );

                }

                // Đối soát giao dịch đã tồn tại
                await applyProviderResult(
                    conn,
                    order,
                    payment,
                    existing
                );

                // Không tạo thêm link nếu giao dịch
                // đã có thay đổi trạng thái
                if (
                    existing.status !== "PENDING" ||
                    Number(existing.amountPaid) !== 0
                ) {

                    return null;

                }

                // Khôi phục đường dẫn thanh toán
                // Không tự tạo dữ liệu QR giả
                link = {

                    orderCode: existing.orderCode,

                    amount: existing.amount,

                    paymentLinkId: existing.id,

                    status: existing.status,

                    checkoutUrl:
                        `https://pay.payos.vn/web/${existing.id}`

                };

            }

            // ==========================================
            // 4.7. KIỂM TRA DỮ LIỆU PAYOS
            // ==========================================

            if (
                Number(link.orderCode) !==
                    Number(payment.payos_order_code) ||

                Number(link.amount) !==
                    Number(payment.amount) ||

                Number(link.amount) !==
                    Number(order.total) ||

                !link.paymentLinkId ||

                (
                    payment.payos_link_id &&
                    payment.payos_link_id !== link.paymentLinkId
                ) ||

                (
                    link.currency &&
                    link.currency !== "VND"
                ) ||

                link.status !== "PENDING"
            ) {

                throw new HttpError(
                    409,
                    "Thông tin thanh toán không hợp lệ"
                );

            }

            // Kiểm tra địa chỉ thanh toán
            let url;

            try {

                url = new URL(link.checkoutUrl);

            } catch {

                throw new HttpError(
                    502,
                    "Đường dẫn thanh toán không hợp lệ"
                );

            }

            // Chỉ sử dụng HTTPS của payOS
            if (
                url.origin !== "https://pay.payos.vn" ||
                url.username ||
                url.password
            ) {

                throw new HttpError(
                    502,
                    "Đường dẫn thanh toán không hợp lệ"
                );

            }

            // ==========================================
            // 4.8. LẤY THÔNG TIN QR TỪ PAYOS
            // ==========================================

            const details =
                normalizePayOSDetails(link);

            // ==========================================
            // 4.9. LƯU THÔNG TIN THANH TOÁN
            // ==========================================

            await conn.query(
                `UPDATE payments
                 SET payos_link_id = ?,
                     checkout_url = ?,
                     payos_details = ?
                 WHERE id = ?`,
                [
                    link.paymentLinkId,

                    link.checkoutUrl,

                    details
                        ? JSON.stringify(details)
                        : null,

                    payment.id
                ]
            );

            // Kiểm tra giao dịch đã hết hạn
            // trong quá trình kết nối hay chưa
            if (
                Number(payment.expires_at) <=
                Math.floor(Date.now() / 1000)
            ) {

                return null;

            }

            // ==========================================
            // 4.10. TRẢ KẾT QUẢ CHO FRONTEND
            // ==========================================

            return buildPaymentResponse(
                payment,
                link.checkoutUrl,
                details
            );

        }
    );

    // Ném lỗi sau khi transaction đã commit
    // để không mất kết quả đối soát
    if (!result) {

        throw new HttpError(
            409,
            "Vui lòng kiểm tra lại trạng thái thanh toán"
        );

    }

    return result;

}



// ==========================================
// 5. ĐỒNG BỘ TRẠNG THÁI THANH TOÁN
// ==========================================

export async function syncPayment(
    orderId,
    user = null,
    webhookLinkId = null
) {

    // Lấy số tiền thực tế đã nhận
    const amountReceived = await withPayment(
        orderId,
        user,
        async (conn, order, payment) => {

            // Đơn chưa từng tạo link thanh toán
            if (!payment.payos_started) {

                // Kiểm tra hết hạn
                if (
                    order.status === "pending" &&
                    Number(payment.expires_at) <=
                        Math.floor(Date.now() / 1000)
                ) {

                    // Hủy đơn và hoàn lại tồn kho
                    await cancelLocal(
                        conn,
                        order,
                        payment,
                        0,
                        true
                    );

                }

                return Number(
                    payment.amount_received
                );

            }

            // Lấy trạng thái trực tiếp từ payOS
            const info =
                await getPayOS().paymentRequests.get(
                    Number(payment.payos_order_code)
                );

            // Kiểm tra ID link trong Webhook
            if (
                webhookLinkId &&
                info.id !== webhookLinkId
            ) {

                throw new HttpError(
                    409,
                    "Webhook không khớp link thanh toán"
                );

            }

            // Đối soát kết quả giao dịch
            await applyProviderResult(
                conn,
                order,
                payment,
                info
            );

            // Trả số tiền payOS đã xác nhận
            return Number(info.amountPaid);

        }
    );

    // Lấy thông tin đơn hàng mới nhất
    const order = await findById(orderId);

    // Giữ cấu trúc Order hiện tại
    // và bổ sung số tiền đã nhận
    return {

        ...order,

        paymentAmountReceived: amountReceived

    };

}

// ==========================================
// 6. HỦY THANH TOÁN
// ==========================================

export async function cancelPayment(orderId, user) {

    await withPayment(orderId, user,
        async (conn, order, payment) => {

            // Không hoàn kho lần thứ hai
            if (order.status === "cancelled") {
                return;
            }

            if (
                order.status !== "pending" ||
                order.payment_status === "paid"
            ) {

                throw new HttpError(
                    409,
                    "Không thể hủy thanh toán này"
                );

            }

            // Nếu chưa tạo link thì hủy trực tiếp
            if (!payment.payos_started) {

                await cancelLocal(
                    conn,
                    order,
                    payment,
                    0
                );

                return;

            }

            const payOS = getPayOS();

            const orderCode =
                Number(payment.payos_order_code);

            // Kiểm tra trạng thái hiện tại
            let info =
                await payOS.paymentRequests.get(orderCode);

            // Hủy link tại payOS
            if (
                info.status === "PENDING" ||
                info.status === "PROCESSING"
            ) {

                try {

                    info =
                        await payOS.paymentRequests.cancel(
                            orderCode
                        );

                } catch {

                    // Kiểm tra lại nếu giao dịch vừa thay đổi
                    info =
                        await payOS.paymentRequests.get(
                            orderCode
                        );

                }

            }

            // Chỉ xử lý dựa trên kết quả thực tế
            await applyProviderResult(
                conn,
                order,
                payment,
                info
            );

        }
    );

    const order = await findById(orderId);

    if (order.status !== "cancelled") {

        throw new HttpError(
            409,
            "Chưa thể hủy đơn. Vui lòng kiểm tra lại trạng thái thanh toán"
        );

    }

    return order;

}


// ==========================================
// 7. TÌM ĐƠN TỪ MÃ PAYOS
// ==========================================

export async function findByOrderCode(orderCode) {

    const [[payment]] = await pool.query(
        `SELECT
            order_id AS orderId
         FROM payments
         WHERE payos_order_code = ?`,
        [orderCode]
    );

    return payment;

}

// ==========================================
// XỬ LÝ THÔNG TIN QR PAYOS
// ==========================================

function normalizePayOSDetails(value) {

    if (!value) return null;

    let data = value;

    // MySQL có thể trả JSON dưới dạng chuỗi
    try {

        if (Buffer.isBuffer(data)) {
            data = data.toString("utf8");
        }

        if (typeof data === "string") {
            data = JSON.parse(data);
        }

    } catch {

        return null;

    }

    // Các trường bắt buộc để hiển thị QR
    const requiredFields = [
        "qrCode",
        "bin",
        "accountNumber",
        "accountName",
        "description"
    ];

    // Kiểm tra cấu trúc dữ liệu
    if (
        !data ||
        typeof data !== "object" ||
        requiredFields.some(
            (key) =>
                typeof data[key] !== "string" ||
                !data[key].trim()
        )
    ) {

        return null;

    }

    // Chỉ trả các trường cần thiết cho Frontend
    return {
        qrCode: data.qrCode,
        bin: data.bin,
        accountNumber: data.accountNumber,
        accountName: data.accountName,
        description: data.description
    };

}


// ==========================================
// CHUẨN HÓA KẾT QUẢ TẠO THANH TOÁN
// ==========================================

function buildPaymentResponse(payment, checkoutUrl, details) {

    return {

        // Link thanh toán dự phòng
        checkoutUrl,

        // Mã thanh toán payOS
        orderCode: Number(payment.payos_order_code),

        // Số tiền phải thanh toán
        amount: Number(payment.amount),

        // Thời gian hết hạn
        expiresAt: Number(payment.expires_at),

        // Thông tin chuyển khoản từ payOS
        qrCode: details?.qrCode ?? null,

        bin: details?.bin ?? null,

        accountNumber: details?.accountNumber ?? null,

        accountName: details?.accountName ?? null,

        description: details?.description ?? null

    };

}
