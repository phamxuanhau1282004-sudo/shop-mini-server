// Import Router
import { Router } from "express";

// Import Zod
import { z } from "zod";

// Import thư viện giới hạn request
import rateLimit from "express-rate-limit";

// Import middleware xác thực
import { requireAuth }
    from "../middlewares/auth.js";

// Import middleware kiểm tra dữ liệu
import { validate }
    from "../middlewares/validate.js";

// Import Controller
import { setupPassword }
    from "../controllers/account.controller.js";

// Khởi tạo Router
const router = Router();

// ==========================================
// 1. KIỂM TRA MẬT KHẨU MỚI
// ==========================================

const setupPasswordSchema = z.object({

    // Mật khẩu mới
    newPassword: z.string()

        .min(8, "Mật khẩu phải có ít nhất 8 ký tự")

        .regex(
            /[a-zA-Z]/,
            "Mật khẩu phải chứa chữ cái"
        )

        .regex(
            /[0-9]/,
            "Mật khẩu phải chứa chữ số"
        )

        // Giới hạn độ dài theo bcrypt
        .refine(
            (value) =>
                Buffer.byteLength(value, "utf8") <= 72,
            "Mật khẩu không được vượt quá 72 byte"
        ),

    // Google Credential
    credential: z.string()
        .min(1, "Thiếu thông tin xác thực Google")
        .max(10000)

}).strict();

// ==========================================
// 2. GIỚI HẠN REQUEST
// ==========================================

const passwordSetupLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: true,

    legacyHeaders: false,

    message: {

        message: "Thử quá nhiều lần. Vui lòng thử lại sau"

    }

});

// ==========================================
// 3. THIẾT LẬP MẬT KHẨU
// ==========================================

router.post(

    "/",

    // Bắt buộc đăng nhập
    requireAuth,

    // Giới hạn số lần gửi yêu cầu
    passwordSetupLimiter,

    // Kiểm tra dữ liệu
    validate(setupPasswordSchema),

    // Xử lý thiết lập mật khẩu
    setupPassword

);

export default router;