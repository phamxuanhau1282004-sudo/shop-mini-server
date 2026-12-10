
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

// Khởi tạo Router sản phẩm
const router = Router();

// GET /api/products
router.get(
    "/",
    // Kiểm tra query tìm kiếm và phân trang
    validate(productQuerySchema, "query"),
    // Gọi Controller lấy danh sách sản phẩm
    productController.getAll
);

// GET /api/products/:id
router.get(
    "/:id",
    // Kiểm tra ID sản phẩm
    validate(idParamSchema, "params"),
    // Gọi Controller lấy chi tiết
    productController.getById
);

// POST /api/products
router.post(
    "/",
    // Kiểm tra Body sản phẩm
    validate(productSchema),
    // Gọi Controller thêm sản phẩm
    productController.create
);

// PUT /api/products/:id
router.put(
    "/:id",
    // Kiểm tra ID sản phẩm
    validate(idParamSchema, "params"),
    // Kiểm tra Body cập nhật
    validate(productSchema),
    // Gọi Controller cập nhật
    productController.update
);

// DELETE /api/products/:id
router.delete(
    "/:id",
    // Kiểm tra ID sản phẩm
    validate(idParamSchema, "params"),
    // Gọi Controller xóa sản phẩm
    productController.remove
);

// Xuất Router để app.js sử dụng
export default router;
