
// Import Router từ Express
import { Router } from "express";

// Import hàm lấy danh sách danh mục
import {
    getCategories
} from "../controllers/category.controller.js";

// Khởi tạo Router cho danh mục
const router = Router();

// GET /api/categories
// Gọi Controller lấy toàn bộ danh mục
router.get("/", getCategories);

// Xuất Router để app.js sử dụng
export default router;
