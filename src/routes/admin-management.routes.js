// Import Express Router
import { Router } from "express";

// Import Controller
import * as controller
    from "../controllers/admin-management.controller.js";

// Import Middleware xác thực
import {
    requireAuth,
    requireRole
} from "../middlewares/auth.js";

// Import Middleware validation
import { validate }
    from "../middlewares/validate.js";

// Import schema truy vấn
import {
    adminOrderQuerySchema,
    adminCustomerQuerySchema
} from "../validators/admin-management.schema.js";

// Import schema ID
import { idParamSchema }
    from "../validators/product.schema.js";

// Khởi tạo Router
const router = Router();

// Chỉ quản trị viên được truy cập
router.use(
    requireAuth,
    requireRole("admin")
);

// Danh sách đơn hàng
router.get(
    "/orders",
    validate(adminOrderQuerySchema, "query"),
    controller.getOrders
);

// Chi tiết đơn hàng
router.get(
    "/orders/:id",
    validate(idParamSchema, "params"),
    controller.getOrderById
);

// Danh sách khách hàng
router.get(
    "/customers",
    validate(adminCustomerQuerySchema, "query"),
    controller.getCustomers
);

// Chi tiết khách hàng
router.get(
    "/customers/:id",
    validate(idParamSchema, "params"),
    controller.getCustomerById
);

export default router;