// Import Router từ Express
import { Router } from "express";

// Import Zod
import { z } from "zod";

// Import thư viện giới hạn request
import rateLimit from "express-rate-limit";

// Import Middleware kiểm tra dữ liệu
import { validate }
    from "../middlewares/validate.js";

// Import lớp lỗi HTTP
import { HttpError }
    from "../utils/HttpError.js";

// Import Controller đăng nhập Google
import { loginWithGoogle }
    from "../controllers/google-auth.controller.js";

// Khởi tạo Router
const router = Router();

// ==========================================
// 1. KIỂM TRA DỮ LIỆU GOOGLE TOKEN
// ==========================================

const googleLoginSchema = z.object({

    credential: z.string()
        .min(1, "Thiếu Google Credential")
        .max(10000)

}).strict();

// ==========================================
// 2. GIỚI HẠN TẦN SUẤT ĐĂNG NHẬP
// ==========================================

const googleLoginLimiter = rateLimit({

    // Thời gian giới hạn 15 phút
    windowMs: 15 * 60 * 1000,

    // Tối đa 20 request
    limit: 20,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        message: "Thử quá nhiều lần, vui lòng thử lại sau"
    }

});

// ==========================================
// 3. KIỂM TRA NGUỒN GỬI REQUEST
// ==========================================

function requireClientOrigin(req, res, next) {

    const allowedOrigin = new URL(
        process.env.CLIENT_URL ||
        "http://localhost:5173"
    ).origin;

    if (

        req.get("origin") !== allowedOrigin ||

        !req.is("application/json")

    ) {

        throw new HttpError(
            403,
            "Nguồn đăng nhập không được phép"
        );

    }

    next();

}

// ==========================================
// 4. API ĐĂNG NHẬP GOOGLE
// ==========================================

router.post(

    "/",

    requireClientOrigin,

    googleLoginLimiter,

    validate(googleLoginSchema),

    loginWithGoogle

);

// Xuất Router
export default router;