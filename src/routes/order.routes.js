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

// Import middleware xác thực và phân quyền
import {
    requireAuth,
    requireRole
} from "../middlewares/auth.js";

// Khởi tạo Router quản lý đơn hàng
const router = Router();


// ==========================================
// 1. XÁC THỰC TẤT CẢ API ĐƠN HÀNG
// ==========================================

// Mọi API đơn hàng đều yêu cầu đăng nhập
router.use(requireAuth);


// ==========================================
// 2. GET /api/orders
// Lấy danh sách đơn hàng - Chỉ dành cho Admin
// Kế thừa bài tập về nhà Lab 6
// ==========================================

router.get(
    "/",

    // Chỉ admin được xem toàn bộ đơn hàng
    requireRole("admin"),

    // Kiểm tra query trạng thái
    validate(orderQuerySchema, "query"),

    // Gọi Controller lấy danh sách đơn hàng
    orderController.getAll
);


// ==========================================
// 3. GET /api/orders/my
// Lab 8 - Lấy danh sách đơn hàng của tôi
// ==========================================

router.get(
    "/my",

    // Lấy các đơn hàng thuộc tài khoản đăng nhập
    orderController.getMine
);


// ==========================================
// 4. GET /api/orders/:id
// Lấy chi tiết một đơn hàng
// ==========================================

router.get(
    "/:id",

    // Kiểm tra ID đơn hàng
    validate(idParamSchema, "params"),

    // Controller kiểm tra quyền sở hữu đơn hàng
    // Customer chỉ được xem đơn của mình
    // Admin được xem mọi đơn hàng
    orderController.getById
);


// ==========================================
// 5. POST /api/orders
// Người dùng đã đăng nhập được đặt hàng
// ==========================================

router.post(
    "/",

    // Kiểm tra thông tin đặt hàng
    validate(orderSchema),

    // Tạo đơn hàng gắn với người dùng hiện tại
    orderController.create
);


// ==========================================
// 6. PATCH /api/orders/:id/status
// Chỉ Admin được cập nhật trạng thái đơn hàng
// Kế thừa bài tập 2 và 3 của Lab 6
// ==========================================

router.patch(
    "/:id/status",

    // Kiểm tra người dùng có quyền admin
    requireRole("admin"),

    // Kiểm tra ID đơn hàng
    validate(idParamSchema, "params"),

    // Kiểm tra trạng thái mới
    validate(updateOrderStatusSchema),

    // Cập nhật trạng thái và hoàn kho nếu hủy
    orderController.updateStatus
);


// Xuất Router để app.js sử dụng
export default router;