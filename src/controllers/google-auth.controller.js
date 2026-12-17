// Import hàm xác minh Google ID Token
import { verifyGoogleToken }
    from "../config/google.js";

// Import Google Auth Model
import * as GoogleAuth
    from "../models/google-auth.model.js";

// Import hàm tạo JWT của Shop PXH
import { signToken }
    from "../utils/token.js";

// ==========================================
// POST /api/auth/google
// ==========================================

export async function loginWithGoogle(req, res) {

    // Lấy credential đã được Zod kiểm tra
    const { credential } = req.valid.body;

    // Xác minh thông tin tài khoản Google
    const googleAccount =
        await verifyGoogleToken(credential);

    // Tìm hoặc tạo tài khoản trong MySQL
    const user =
        await GoogleAuth.findOrCreateGoogleUser(
            googleAccount
        );

    // Tạo JWT của hệ thống Shop PXH
    const token = signToken(user);

    // Trả thông tin người dùng và JWT
    return res.status(200).json({

        user,

        token

    });

}