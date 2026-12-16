import pool from "../config/db.js";

import { getPayOS } from "../config/payos.js";

import { HttpError } from "../utils/HttpError.js";

import { findById } from "./order.model.js";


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
// 4. TẠO LINK THANH TOÁN
// ==========================================

export async function createPaymentLink(orderId, user) {

    const payOS = getPayOS();

    // Đánh dấu đã bắt đầu gọi payOS
    // trước khi thực hiện request bên ngoài
    await withPayment(orderId, user,
        async (conn, order, payment) => {

            if (
                order.status !== "pending" ||
                order.payment_status !== "unpaid"
            ) {

                throw new HttpError(
                    409,
                    "Đơn hàng không thể thanh toán"
                );

            }

            if (
                Number(payment.expires_at) <=
                Math.floor(Date.now() / 1000)
            ) {

                throw new HttpError(
                    409,
                    "Đơn hàng đã hết thời gian thanh toán"
                );

            }

            await conn.query(
                `UPDATE payments
                 SET payos_started = TRUE
                 WHERE id = ?`,
                [payment.id]
            );

        }
    );

    return withPayment(orderId, user,
        async (conn, order, payment) => {

            // Kiểm tra lại sau khi khóa đơn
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

            // Tái sử dụng link đã tạo
            if (payment.checkout_url) {

                return {
                    checkoutUrl: payment.checkout_url
                };

            }

            // Địa chỉ Frontend
            const clientUrl = (
                process.env.CLIENT_URL ||
                "http://localhost:5173"
            ).replace(/\/+$/, "");

            const returnUrl =
                `${clientUrl}/orders/${order.id}`;

            let link;

            try {

                // Tạo yêu cầu thanh toán
                link = await payOS.paymentRequests.create({

                    orderCode:
                        Number(payment.payos_order_code),

                    amount:
                        Number(payment.amount),

                    description:
                        payment.transfer_code,

                    expiredAt:
                        Number(payment.expires_at),

                    returnUrl,

                    cancelUrl: returnUrl

                });

            } catch {

                // Khôi phục thông tin nếu request trước đã
                // tạo link nhưng bị mất kết nối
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

                // Kiểm tra dữ liệu link đã tồn tại
                if (
                    existing.status !== "PENDING" ||
                    Number(existing.amountPaid) !== 0
                ) {

                    throw new HttpError(
                        409,
                        "Vui lòng kiểm tra trạng thái thanh toán"
                    );

                }

                link = {
                    orderCode: existing.orderCode,
                    amount: existing.amount,
                    paymentLinkId: existing.id,
                    status: existing.status,
                    checkoutUrl:
                        `https://pay.payos.vn/web/${existing.id}`
                };

            }

            // Kiểm tra dữ liệu trả về
            if (
                Number(link.orderCode) !==
                    Number(payment.payos_order_code) ||
                Number(link.amount) !==
                    Number(payment.amount) ||
                !link.paymentLinkId ||
                link.status !== "PENDING"
            ) {

                throw new HttpError(
                    409,
                    "Thông tin thanh toán không hợp lệ"
                );

            }

            const url = new URL(link.checkoutUrl);

            // Chỉ chuyển đến trang thanh toán payOS
            if (
                url.protocol !== "https:" ||
                url.hostname !== "pay.payos.vn"
            ) {

                throw new HttpError(
                    502,
                    "Đường dẫn thanh toán không hợp lệ"
                );

            }

            // Lưu thông tin link
            await conn.query(
                `UPDATE payments
                 SET payos_link_id = ?,
                     checkout_url = ?
                 WHERE id = ?`,
                [
                    link.paymentLinkId,
                    link.checkoutUrl,
                    payment.id
                ]
            );

            return {
                checkoutUrl: link.checkoutUrl
            };

        }
    );

}


// ==========================================
// 5. ĐỒNG BỘ TRẠNG THÁI THANH TOÁN
// ==========================================

export async function syncPayment(
    orderId,
    user = null,
    webhookLinkId = null
) {

    await withPayment(orderId, user,
        async (conn, order, payment) => {

            // Đơn chưa từng tạo link thanh toán
            if (!payment.payos_started) {

                if (
                    order.status === "pending" &&
                    Number(payment.expires_at) <=
                        Math.floor(Date.now() / 1000)
                ) {

                    await cancelLocal(
                        conn,
                        order,
                        payment,
                        0,
                        true
                    );

                }

                return;

            }

            // Lấy dữ liệu trực tiếp từ payOS
            const info =
                await getPayOS().paymentRequests.get(
                    Number(payment.payos_order_code)
                );

            // Kiểm tra link trong Webhook
            if (
                webhookLinkId &&
                info.id !== webhookLinkId
            ) {

                throw new HttpError(
                    409,
                    "Webhook không khớp link thanh toán"
                );

            }

            // Đối soát giao dịch
            await applyProviderResult(
                conn,
                order,
                payment,
                info
            );

        }
    );

    return findById(orderId);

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