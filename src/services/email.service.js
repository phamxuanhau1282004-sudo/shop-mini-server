// Import cấu hình Gmail
import {
    getMailTransporter
} from "../config/mail.js";

// Import Email Template
import {
    createOrderEmail
} from "../templates/orderEmail.template.js";


// ==========================================
// GỬI EMAIL ĐƠN HÀNG
// ==========================================

export async function sendOrderEmail(email) {

    // Chuyển dữ liệu JSON thành Object nếu cần
    const data =
        typeof email.payload === "string"
            ? JSON.parse(email.payload)
            : email.payload;

    // Tạo nội dung email
    const content = createOrderEmail(
        email.event_type,
        data
    );

    // Khởi tạo SMTP
    const transporter = getMailTransporter();

    // Gửi email
    const result = await transporter.sendMail({

        from: {

            name:
                process.env.MAIL_FROM_NAME ||
                "Shop PXH",

            address:
                process.env.MAIL_USER

        },

        // Email khách hàng
        to: {
            address: email.recipient
        },

        // Tiêu đề
        subject: content.subject,

        // Nội dung HTML
        html: content.html,

        // Nội dung văn bản
        text: content.text

    });

    if (!result.accepted?.length) {

        throw new Error(
            "SMTP không chấp nhận người nhận"
        );

    }

    return result;

}