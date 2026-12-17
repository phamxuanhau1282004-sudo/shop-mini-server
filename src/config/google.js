// Import thư viện xác thực Google
import { OAuth2Client } from "google-auth-library";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// Khởi tạo Google OAuth Client
const googleClient = new OAuth2Client();

// ==========================================
// XÁC MINH GOOGLE ID TOKEN
// ==========================================

export async function verifyGoogleToken(credential) {

    // Lấy Client ID từ biến môi trường
    const clientId = process.env.GOOGLE_CLIENT_ID;

    // Kiểm tra cấu hình Google
    if (!clientId) {
        throw new HttpError(
            503,
            "Chưa cấu hình đăng nhập Google"
        );
    }

    let ticket;

    try {

        // Xác minh chữ ký, thời hạn và audience của token
        ticket = await googleClient.verifyIdToken({

            idToken: credential,

            audience: clientId

        });

    } catch {

        throw new HttpError(
            401,
            "Google Token không hợp lệ hoặc đã hết hạn"
        );

    }

    // Lấy thông tin đã được Google xác minh
    const payload = ticket.getPayload();

    // Kiểm tra dữ liệu bắt buộc
    if (
        !payload ||
        !payload.sub ||
        !payload.email ||
        payload.email_verified !== true
    ) {
        throw new HttpError(
            401,
            "Không xác minh được tài khoản Google"
        );
    }

    // Chuẩn hóa email
    const email = payload.email.trim().toLowerCase();

    // Giới hạn đăng nhập Gmail và Google Workspace
    // Google không luôn xác minh được quyền sở hữu
    // hiện tại của các email bên thứ ba
    if (
        !email.endsWith("@gmail.com") &&
        !payload.hd
    ) {
        throw new HttpError(
            400,
            "Vui lòng sử dụng Gmail hoặc Google Workspace"
        );
    }

    // Kiểm tra độ dài phù hợp với cơ sở dữ liệu
    if (email.length > 150) {
        throw new HttpError(
            400,
            "Email vượt quá độ dài cho phép"
        );
    }

    // Lấy ảnh đại diện Google
    const picture = payload.picture || "";

    // Trả thông tin đã xác minh
    return {

        // ID duy nhất của tài khoản Google
        googleId: payload.sub,

        // Họ tên khách hàng
        fullName: Array.from(
            payload.name?.trim() ||
            email.split("@")[0]
        ).slice(0, 100).join(""),

        // Email khách hàng
        email,

        // Chỉ chấp nhận URL HTTPS phù hợp độ dài cột
        avatarUrl:
            picture.startsWith("https://") &&
            picture.length <= 500
                ? picture
                : null

    };
}