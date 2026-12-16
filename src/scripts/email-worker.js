// Import công cụ tạm dừng bất đồng bộ
import {
    setTimeout as sleep
} from "node:timers/promises";

// Import Pool
import pool from "../config/db.js";

// Import kiểm tra Gmail
import { verifyMail } from "../config/mail.js";

// Import Email Model
import * as Email from "../models/email.model.js";

// Import Email Service
import {
    sendOrderEmail
} from "../services/email.service.js";


// ==========================================
// EMAIL WORKER
// ==========================================

let stopping = false;

// Dừng an toàn khi nhấn Ctrl + C
process.on("SIGINT", () => {

    stopping = true;

});

process.on("SIGTERM", () => {

    stopping = true;

});


// ==========================================
// KHỞI CHẠY
// ==========================================

async function startWorker() {

    // Kiểm tra kết nối Gmail
    await verifyMail();

    console.log(
        "Email Worker Shop PXH đang hoạt động..."
    );

    // Liên tục kiểm tra hàng đợi
    while (!stopping) {

        try {

            // Lấy công việc gửi email
            const email = await Email.claimEmail();

            // Nếu không có email thì chờ
            if (!email) {

                await sleep(5000);

                continue;

            }

            try {

                // Gửi email
                await sendOrderEmail(email);

                // Đánh dấu gửi thành công
                await Email.markSent(
                    email.id,
                    email.lockToken
                );

                console.log(
                    `Đã gửi email #${email.id} - Đơn hàng #${email.order_id}`
                );

            } catch (err) {

                // Không ghi mật khẩu hoặc thông tin
                // khách hàng vào log lỗi
                const errorCode =
                    err.code ||
                    err.name ||
                    "MAIL_ERROR";

                // Lưu lỗi và hẹn gửi lại
                await Email.markFailed(
                    email,
                    errorCode
                );

                console.error(
                    `Gửi email #${email.id} thất bại:`,
                    errorCode
                );

            }

        } catch (err) {

            console.error(
                "Lỗi xử lý hàng đợi:",
                err.code || err.name
            );

            await sleep(5000);

        }

    }

}


// ==========================================
// CHẠY WORKER
// ==========================================

try {

    await startWorker();

} catch (err) {

    console.error(
        "Không khởi động được Email Worker:",
        err.code || err.message
    );

    process.exitCode = 1;

} finally {

    await pool.end();

}