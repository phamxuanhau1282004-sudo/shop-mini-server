// Import SDK chính thức của payOS
import { PayOS } from "@payos/node";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// Biến lưu đối tượng payOS
let payOSInstance = null;

// ==========================================
// KHỞI TẠO PAYOS
// ==========================================

export function getPayOS() {

    // Kiểm tra đã bật thanh toán payOS chưa
    if (process.env.PAYOS_ENABLED !== "true") {

        throw new HttpError(
            503,
            "Thanh toán payOS chưa được kích hoạt"
        );

    }

    // Lấy thông tin từ file .env
    const clientId =
        process.env.PAYOS_CLIENT_ID;

    const apiKey =
        process.env.PAYOS_API_KEY;

    const checksumKey =
        process.env.PAYOS_CHECKSUM_KEY;

    // Kiểm tra cấu hình
    if (!clientId || !apiKey || !checksumKey) {

        throw new Error(
            "Thiếu cấu hình thanh toán payOS trong file .env"
        );

    }

    // Khởi tạo đối tượng nếu chưa tồn tại
    if (!payOSInstance) {

        payOSInstance = new PayOS({

            clientId,

            apiKey,

            checksumKey,

            timeout: 5000,

            maxRetries: 0

        });

    }

    // Trả về đối tượng payOS
    return payOSInstance;

}