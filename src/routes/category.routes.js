
// Import Router từ Express
import { Router } from "express";

// Import toàn bộ Category Controller
import * as categoryController
    from "../controllers/category.controller.js";

// Khởi tạo Router danh mục
const router = Router();

// Khai báo API GET /api/categories
router.get("/", categoryController.getAll);

// Xuất Router để app.js sử dụng
export default router;
