// Import thư viện Nodemailer
import nodemailer from "nodemailer";

// Biến lưu SMTP Transporter
let transporter = null;


// ==========================================
// 1. KHỞI TẠO SMTP
// ==========================================

export function getMailTransporter() {

    // Kiểm tra đã bật gửi email chưa
    if (process.env.MAIL_ENABLED !== "true") {

        throw new Error(
            "Chức năng gửi email chưa được bật"
        );

    }

    // Kiểm tra thông tin tài khoản
    if (
        !process.env.MAIL_USER ||
        !process.env.MAIL_PASSWORD
    ) {

        throw new Error(
            "Thiếu thông tin Gmail trong file .env"
        );

    }

    // Chỉ khởi tạo một lần
    if (!transporter) {

        transporter = nodemailer.createTransport({

            host:
                process.env.MAIL_HOST ||
                "smtp.gmail.com",

            port:
                Number(process.env.MAIL_PORT || 465),

            secure:
                process.env.MAIL_SECURE === "true",

            auth: {

                user: process.env.MAIL_USER,

                pass: process.env.MAIL_PASSWORD

            },

            // Giới hạn thời gian kết nối
            connectionTimeout: 15000,

            greetingTimeout: 15000,

            socketTimeout: 30000

        });

    }

    return transporter;

}


// ==========================================
// 2. KIỂM TRA KẾT NỐI SMTP
// ==========================================

export async function verifyMail() {

    const mail = getMailTransporter();

    await mail.verify();

    console.log(
        "Kết nối Gmail SMTP thành công"
    );

}