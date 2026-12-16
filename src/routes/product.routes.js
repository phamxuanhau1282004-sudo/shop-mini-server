// Import Router từ Express
import { Router } from "express";

// Import toàn bộ Product Controller
import * as productController
    from "../controllers/product.controller.js";

// Import Middleware kiểm tra dữ liệu
import { validate } from "../middlewares/validate.js";

// Import các schema kiểm tra dữ liệu
import {
    idParamSchema,
    productQuerySchema,
    productSchema
} from "../validators/product.schema.js";

// Import middleware xác thực và phân quyền
import {
    requireAuth,
    requireRole
} from "../middlewares/auth.js";

// Khởi tạo Router sản phẩm
const router = Router();

// Khai báo nhóm middleware dành riêng cho Admin
const adminOnly = [

    // Kiểm tra người dùng đã đăng nhập chưa
    requireAuth,

    // Kiểm tra người dùng có quyền admin không
    requireRole("admin")
];


// ==========================================
// 1. GET /api/products
// Ai cũng được xem danh sách sản phẩm
// ==========================================

router.get(
    "/",

    // Kiểm tra query tìm kiếm, lọc và phân trang
    validate(productQuerySchema, "query"),

    // Gọi Controller lấy danh sách sản phẩm
    productController.getAll
);


// ==========================================
// 2. GET /api/products/:id
// Ai cũng được xem chi tiết sản phẩm
// ==========================================

router.get(
    "/:id",

    // Kiểm tra ID sản phẩm
    validate(idParamSchema, "params"),

    // Gọi Controller lấy chi tiết sản phẩm
    productController.getById
);


// ==========================================
// 3. POST /api/products
// Chỉ Admin được thêm sản phẩm
// ==========================================

router.post(
    "/",

    // Kiểm tra đăng nhập và quyền admin
    ...adminOnly,

    // Kiểm tra Body sản phẩm
    validate(productSchema),

    // Gọi Controller thêm sản phẩm
    productController.create
);


// ==========================================
// 4. PUT /api/products/:id
// Chỉ Admin được cập nhật sản phẩm
// ==========================================

router.put(
    "/:id",

    // Kiểm tra đăng nhập và quyền admin
    ...adminOnly,

    // Kiểm tra ID sản phẩm
    validate(idParamSchema, "params"),

    // Kiểm tra Body cập nhật
    validate(productSchema),

    // Gọi Controller cập nhật sản phẩm
    productController.update
);


// ==========================================
// 5. DELETE /api/products/:id
// Chỉ Admin được xóa sản phẩm
// ==========================================

router.delete(
    "/:id",

    // Kiểm tra đăng nhập và quyền admin
    ...adminOnly,

    // Kiểm tra ID sản phẩm
    validate(idParamSchema, "params"),

    // Gọi Controller xóa sản phẩm
    productController.remove
);


// Xuất Router để app.js sử dụng
export default router;