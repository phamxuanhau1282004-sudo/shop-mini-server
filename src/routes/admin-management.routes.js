// Import Express Router
import { Router } from "express";

// Import Controller
import {
    getOrders,
    getOrderById,
    getCustomers,
    getCustomerById
} from "../controllers/admin-management.controller.js";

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

// ==========================================
// 1. KIỂM TRA MIDDLEWARE VÀ CONTROLLER
// ==========================================

function ensureHandler(handler, name) {

    // Kiểm tra handler có phải hàm không
    if (typeof handler !== "function") {

        throw new TypeError(
            `${name} không phải là một hàm hợp lệ`
        );

    }

    return handler;

}

// ==========================================
// 2. XÁC THỰC VÀ PHÂN QUYỀN
// ==========================================

// Chỉ quản trị viên được truy cập
router.use(

    ensureHandler(
        requireAuth,
        "requireAuth"
    ),

    ensureHandler(
        requireRole("admin"),
        "requireRole(admin)"
    )

);

// ==========================================
// 3. DANH SÁCH ĐƠN HÀNG
// GET /api/admin/orders
// ==========================================

// Hỗ trợ tìm kiếm, phân trang, sắp xếp,
// lọc trạng thái và phương thức thanh toán
router.get(

    "/orders",

    ensureHandler(
        validate(adminOrderQuerySchema, "query"),
        "validate(adminOrderQuerySchema, query)"
    ),

    ensureHandler(
        getOrders,
        "getOrders"
    )

);

// ==========================================
// 4. CHI TIẾT ĐƠN HÀNG
// GET /api/admin/orders/:id
// ==========================================

// Trả thông tin đơn hàng, thanh toán,
// khách hàng và danh sách sản phẩm
router.get(

    "/orders/:id",

    ensureHandler(
        validate(idParamSchema, "params"),
        "validate(idParamSchema, params)"
    ),

    ensureHandler(
        getOrderById,
        "getOrderById"
    )

);

// ==========================================
// 5. DANH SÁCH KHÁCH HÀNG
// GET /api/admin/customers
// ==========================================

router.get(

    "/customers",

    ensureHandler(
        validate(adminCustomerQuerySchema, "query"),
        "validate(adminCustomerQuerySchema, query)"
    ),

    ensureHandler(
        getCustomers,
        "getCustomers"
    )

);

// ==========================================
// 6. CHI TIẾT KHÁCH HÀNG
// GET /api/admin/customers/:id
// ==========================================

router.get(

    "/customers/:id",

    ensureHandler(
        validate(idParamSchema, "params"),
        "validate(idParamSchema, params)"
    ),

    ensureHandler(
        getCustomerById,
        "getCustomerById"
    )

);

// Xuất Router
export default router;