
// Import Zod để kiểm tra dữ liệu
import { z } from "zod";

// ==========================================
// 1. KIỂM TRA BODY SẢN PHẨM
// ==========================================

// Khai báo cấu trúc dữ liệu sản phẩm hợp lệ
export const productSchema = z.object({

    // Tên phải là chuỗi từ 2 đến 200 ký tự
    name: z.string()
        .trim()
        .min(2, "Tên sản phẩm tối thiểu 2 ký tự")
        .max(200),

    // Giá được chuyển sang số nguyên không âm
    price: z.coerce.number()
        .int()
        .min(0, "Giá không được âm")
        .max(4294967295),

    // Tồn kho là số nguyên không âm, mặc định 0
    stock: z.coerce.number()
        .int()
        .min(0, "Tồn kho không được âm")
        .max(4294967295)
        .default(0),

    // ID danh mục phải là số nguyên dương
    categoryId: z.coerce.number({
        error: "Chưa chọn danh mục"
    })
        .int()
        .positive("Chưa chọn danh mục"),

    // Đường dẫn ảnh tối đa 500 ký tự
    image: z.string()
        .trim()
        .max(500)
        .default(""),

    // Mô tả sản phẩm tối đa 2000 ký tự
    description: z.string()
        .trim()
        .max(2000)
        .default("")

});

// ==========================================
// 2. KIỂM TRA QUERY STRING
// ==========================================

export const productQuerySchema = z.object({

    // Từ khóa tìm kiếm không bắt buộc
    keyword: z.string()
        .trim()
        .optional(),

    // ID danh mục không bắt buộc
    categoryId: z.coerce.number()
        .int()
        .positive()
        .optional(),

    // Chỉ cho phép ba kiểu sắp xếp
    sort: z.enum([
        "newest",
        "price_asc",
        "price_desc"
    ]).default("newest"),

    // Số trang phải lớn hơn hoặc bằng 1
    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    // Giới hạn từ 1 đến 50 sản phẩm mỗi trang
    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(12),

    // Kiểm tra tham số lọc sản phẩm còn hàng
     inStockOnly: z.enum(["true", "false"])
        .optional()
        .transform((value) => value === "true")
});

// ==========================================
// 3. KIỂM TRA ID TRÊN URL
// ==========================================

export const idParamSchema = z.object({

    // ID phải là số nguyên dương
    id: z.coerce.number()
        .int()
        .positive("id phải là số nguyên dương")

});
