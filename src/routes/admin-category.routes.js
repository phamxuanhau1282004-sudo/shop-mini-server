// Import Router
import { Router } from "express";

// Import Controller
import * as categoryController
    from "../controllers/admin-category.controller.js";

// Import middleware xác thực
import {
    requireAuth,
    requireRole
} from "../middlewares/auth.js";

// Import middleware validation
import { validate }
    from "../middlewares/validate.js";

// Import schema danh mục
import { categorySchema }
    from "../validators/category.schema.js";

// Import schema kiểm tra ID
import { idParamSchema }
    from "../validators/product.schema.js";

// Khởi tạo Router
const router = Router();

// Toàn bộ API yêu cầu quyền Admin
router.use(
    requireAuth,
    requireRole("admin")
);

// Lấy danh sách
router.get(
    "/",
    categoryController.getAll
);

// Lấy chi tiết
router.get(
    "/:id",
    validate(idParamSchema, "params"),
    categoryController.getById
);

// Thêm danh mục
router.post(
    "/",
    validate(categorySchema),
    categoryController.create
);

// Cập nhật danh mục
router.put(
    "/:id",
    validate(idParamSchema, "params"),
    validate(categorySchema),
    categoryController.update
);

// Xóa danh mục
router.delete(
    "/:id",
    validate(idParamSchema, "params"),
    categoryController.remove
);

export default router;