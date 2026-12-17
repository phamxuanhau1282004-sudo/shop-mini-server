// Import Zod
import { z } from "zod";

// Bộ phân trang dùng chung
const pagination = {
    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(8),

    keyword: z.string()
        .trim()
        .max(150)
        .default("")
};

// ==========================================
// 1. VALIDATION DANH SÁCH ĐƠN HÀNG
// ==========================================

export const adminOrderQuerySchema = z.object({

    ...pagination,

    status: z.enum([
        "all",
        "pending",
        "confirmed",
        "shipping",
        "done",
        "cancelled"
    ]).default("all"),

    // Lọc phương thức thanh toán
    paymentMethod: z.enum([
        "all",
        "cod",
        "payos",
        "sepay"
    ]).default("all"),

    paymentStatus: z.enum([
        "all",
        "unpaid",
        "paid",
        "refund_required",
        "refunded"
    ]).default("all"),

    sort: z.enum([
        "newest",
        "oldest",
        "total_asc",
        "total_desc",
        "name_asc",
        "name_desc"
    ]).default("newest")

});

// ==========================================
// 2. VALIDATION DANH SÁCH KHÁCH HÀNG
// ==========================================

export const adminCustomerQuerySchema = z.object({

    ...pagination,

    sort: z.enum([
        "newest",
        "oldest",
        "name_asc",
        "name_desc",
        "orders_desc",
        "orders_asc",
        "total_desc"
    ]).default("newest")

});