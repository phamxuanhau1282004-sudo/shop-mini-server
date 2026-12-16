import pool from "../config/db.js";

import { randomUUID } from "node:crypto";


// ==========================================
// 1. THÊM EMAIL VÀO HÀNG ĐỢI
// ==========================================

export async function enqueueOrderEmail(
    conn,
    orderId,
    eventType
) {

    // Lấy email từ tài khoản sở hữu đơn hàng
    const [[order]] = await conn.query(

        `SELECT
            o.id,
            o.total,
            o.status,
            o.payment_method AS paymentMethod,
            o.payment_status AS paymentStatus,
            u.full_name AS fullName,
            u.email
         FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE o.id = ?`,

        [orderId]

    );

    // Bỏ qua nếu đơn không có tài khoản nhận email
    if (!order || !order.email) {

        return;

    }

    // Lấy danh sách sản phẩm
    const [items] = await conn.query(

        `SELECT
            p.name,
            oi.quantity,
            oi.unit_price AS unitPrice
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = ?`,

        [orderId]

    );

    // Lưu ảnh chụp dữ liệu tại thời điểm sự kiện
    const payload = JSON.stringify({
        ...order,
        items
    });

    // Thêm công việc gửi email
    await conn.query(

        `INSERT INTO email_outbox (
            order_id,
            event_type,
            recipient,
            payload
        ) VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            id = id`,

        [
            orderId,
            eventType,
            order.email,
            payload
        ]

    );

}


// ==========================================
// 2. LẤY EMAIL ĐANG CHỜ GỬI
// ==========================================

export async function claimEmail() {

    const conn = await pool.getConnection();

    try {

        await conn.beginTransaction();

        // Đánh dấu các email đã hết số lần thử
        await conn.query(

            `UPDATE email_outbox
             SET status = 'failed'
             WHERE status = 'processing'
               AND attempts >= 5
               AND locked_at <
                   DATE_SUB(NOW(), INTERVAL 5 MINUTE)`

        );

        // Tìm email cần xử lý
        const [[email]] = await conn.query(

            `SELECT *
             FROM email_outbox
             WHERE attempts < 5
               AND (
                    (
                        status = 'pending'
                        AND available_at <= NOW()
                    )
                    OR
                    (
                        status = 'processing'
                        AND locked_at <
                            DATE_SUB(NOW(), INTERVAL 5 MINUTE)
                    )
               )
             ORDER BY id
             LIMIT 1
             FOR UPDATE`

        );

        // Không có email
        if (!email) {

            await conn.commit();

            return null;

        }

        // Tạo mã khóa riêng cho lần xử lý
        const lockToken = randomUUID();

        // Khóa email đang gửi
        await conn.query(

            `UPDATE email_outbox
             SET status = 'processing',
                 attempts = attempts + 1,
                 locked_at = NOW(),
                 lock_token = ?
             WHERE id = ?`,

            [
                lockToken,
                email.id
            ]

        );

        await conn.commit();

        return {

            ...email,

            attempts: Number(email.attempts) + 1,

            lockToken

        };

    } catch (err) {

        await conn.rollback();

        throw err;

    } finally {

        conn.release();

    }

}


// ==========================================
// 3. ĐÁNH DẤU GỬI THÀNH CÔNG
// ==========================================

export async function markSent(id, lockToken) {

    await pool.query(

        `UPDATE email_outbox
         SET status = 'sent',
             sent_at = NOW(),
             locked_at = NULL,
             lock_token = NULL,
             last_error = NULL
         WHERE id = ?
           AND lock_token = ?
           AND status = 'processing'`,

        [
            id,
            lockToken
        ]

    );

}


// ==========================================
// 4. XỬ LÝ EMAIL GỬI THẤT BẠI
// ==========================================

export async function markFailed(email, errorCode) {

    // Thử lại tối đa 5 lần
    const status =
        email.attempts >= 5
            ? "failed"
            : "pending";

    // Tăng thời gian chờ sau mỗi lần lỗi
    const delaySeconds =
        30 * Math.pow(2, email.attempts - 1);

    // Cập nhật trạng thái email
    await pool.query(

        `UPDATE email_outbox
         SET status = ?,
             available_at =
                DATE_ADD(NOW(), INTERVAL ? SECOND),
             locked_at = NULL,
             lock_token = NULL,
             last_error = ?
         WHERE id = ?
           AND lock_token = ?`,

        [
            status,
            delaySeconds,
            String(errorCode).slice(0, 500),
            email.id,
            email.lockToken
        ]

    );

}