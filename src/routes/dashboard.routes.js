// Import Router từ Express
import { Router } from "express";

// Import Dashboard Controller
import * as dashboardController
    from "../controllers/dashboard.controller.js";

// Import Middleware xác thực và phân quyền
import {
    requireAuth,
    requireRole
} from "../middlewares/auth.js";

// Khởi tạo Router
const router = Router();

// Tất cả API Dashboard đều yêu cầu quyền Admin
router.use(
    requireAuth,
    requireRole("admin")
);

// GET /api/dashboard/stats
router.get(
    "/stats",
    dashboardController.getStats
);

// Xuất Router
export default router;