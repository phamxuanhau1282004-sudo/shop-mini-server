import { Router } from "express";

import { rateLimit } from "express-rate-limit";

import * as paymentController
    from "../controllers/payment.controller.js";

import { requireAuth }
    from "../middlewares/auth.js";

import { validate }
    from "../middlewares/validate.js";

import { idParamSchema }
    from "../validators/product.schema.js";

const router = Router();

// Webhook do payOS gọi
// Không sử dụng JWT của khách hàng
router.post(
    "/payos/webhook",
    paymentController.webhook
);

// Các API còn lại phải đăng nhập
router.use(requireAuth);

// Giới hạn request đến API thanh toán
const paymentLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    message: {
        message: "Vui lòng đợi trước khi kiểm tra lại"
    }
});

// Tạo link thanh toán
router.post(
    "/:id/link",
    paymentLimiter,
    validate(idParamSchema, "params"),
    paymentController.createLink
);

// Đồng bộ thanh toán
router.post(
    "/:id/sync",
    paymentLimiter,
    validate(idParamSchema, "params"),
    paymentController.sync
);

// Hủy thanh toán
router.post(
    "/:id/cancel",
    paymentLimiter,
    validate(idParamSchema, "params"),
    paymentController.cancel
);

export default router;