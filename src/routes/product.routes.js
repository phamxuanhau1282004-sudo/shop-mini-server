
// Import Router từ thư viện Express
import { Router } from "express";

// Import toàn bộ hàm trong Product Controller
import * as productController
    from "../controllers/product.controller.js";

// Khởi tạo Router quản lý sản phẩm
const router = Router();


// ==========================================
// KHAI BÁO CÁC API CRUD
// ==========================================

// GET /api/products
// Lấy toàn bộ danh sách sản phẩm
router.get("/", productController.getAll);

// GET /api/products/:id
// Lấy thông tin sản phẩm theo ID
router.get("/:id", productController.getById);

// POST /api/products
// Thêm một sản phẩm mới
router.post("/", productController.create);

// PUT /api/products/:id
// Cập nhật thông tin sản phẩm
router.put("/:id", productController.update);

// DELETE /api/products/:id
// Xóa sản phẩm theo ID
router.delete("/:id", productController.remove);

// PATCH /api/products/:id/stock
// Chỉ cập nhật số lượng tồn kho
router.patch("/:id/stock", productController.updateStock);

// Xuất Router để app.js sử dụng
export default router;
