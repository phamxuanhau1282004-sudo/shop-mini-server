// Import Router từ Express
import { Router } from "express";

// Import middleware giới hạn request
import { rateLimit } from "express-rate-limit";

// Import controller tài khoản
import * as authController
  from "../controllers/auth.controller.js";

// Import middleware kiểm tra dữ liệu
import { validate } from "../middlewares/validate.js";

// Import middleware xác thực
import { requireAuth } from "../middlewares/auth.js";

// Import các schema kiểm tra dữ liệu
import {
  loginSchema,
  registerSchema,
} from "../validators/auth.schema.js";

// Khởi tạo Router
const router = Router();

// Giới hạn số lần thử đăng nhập
const loginLimiter = rateLimit({

  // Khoảng thời gian 15 phút
  windowMs: 15 * 60 * 1000,

  // Tối đa 10 request trong khoảng thời gian trên
  limit: 10,

  // Không tính những lần đăng nhập thành công
  skipSuccessfulRequests: true,

  // Thông báo khi vượt giới hạn
  message: {
    message: "Thử quá nhiều lần, vui lòng đợi 15 phút",
  },
});

// API đăng ký tài khoản
router.post(
  "/register",
  validate(registerSchema),
  authController.register
);

// API đăng nhập
router.post(
  "/login",
  loginLimiter,
  validate(loginSchema),
  authController.login
);

// API lấy thông tin tài khoản đang đăng nhập
router.get(
  "/me",
  requireAuth,
  authController.me
);

// Xuất Router để app.js sử dụng
export default router;