
// Import Router từ Express
import { Router } from "express";

// Import toàn bộ Order Controller
import * as orderController
    from "../controllers/order.controller.js";

// Import Middleware kiểm tra dữ liệu
import { validate } from "../middlewares/validate.js";

// Import các schema kiểm tra đơn hàng
import {
    orderSchema,
    orderQuerySchema,
    updateOrderStatusSchema
} from "../validators/order.schema.js";

// Import schema kiểm tra ID
import { idParamSchema }
    from "../validators/product.schema.js";

// Khởi tạo Router quản lý đơn hàng
const router = Router();

// GET /api/orders
// Bài tập 1 - Lấy danh sách đơn hàng
router.get(
    "/",
    // Kiểm tra query trạng thái
    validate(orderQuerySchema, "query"),
    // Gọi Controller lấy danh sách
    orderController.getAll
);

// GET /api/orders/:id
router.get(
    "/:id",
    // Kiểm tra ID đơn hàng
    validate(idParamSchema, "params"),
    // Gọi Controller lấy chi tiết
    orderController.getById
);

// POST /api/orders
router.post(
    "/",
    // Kiểm tra thông tin đặt hàng
    validate(orderSchema),
    // Gọi Controller tạo đơn hàng
    orderController.create
);

// PATCH /api/orders/:id/status
// Bài tập 2 và 3
router.patch(
    "/:id/status",
    // Kiểm tra ID đơn hàng
    validate(idParamSchema, "params"),
    // Kiểm tra trạng thái mới
    validate(updateOrderStatusSchema),
    // Cập nhật trạng thái và hoàn kho nếu hủy
    orderController.updateStatus
);

// Xuất Router để app.js sử dụng
export default router;
