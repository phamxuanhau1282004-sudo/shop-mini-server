// Import Zod
import { z } from "zod";

// ==========================================
// 1. KIỂM TRA ĐƯỜNG DẪN HÌNH ẢNH
// ==========================================

const imageSchema = z.string()
    .trim()
    .max(500)
    .refine((value) => {

        // Cho phép ảnh rỗng để tương thích dữ liệu cũ
        if (!value) return true;

        // Hỗ trợ ảnh tĩnh trong project
        if (
            value.startsWith("/images/") ||
            value.startsWith("/uploads/")
        ) {
            return true;
        }

        // Kiểm tra URL hình ảnh
        try {

            const url = new URL(value);

            return ["http:", "https:"]
                .includes(url.protocol);

        } catch {

            return false;
        }

    }, "Đường dẫn hình ảnh không hợp lệ");

// ==========================================
// 2. KIỂM TRA BODY SẢN PHẨM
// ==========================================

export const productSchema = z.object({

    // Tên sản phẩm
    name: z.string()
        .trim()
        .min(2, "Tên sản phẩm tối thiểu 2 ký tự")
        .max(200),

    // Giá sản phẩm
    price: z.coerce.number()
        .int()
        .min(0, "Giá không được âm")
        .max(4294967295),

    // Tồn kho
    stock: z.coerce.number()
        .int()
        .min(0, "Tồn kho không được âm")
        .max(4294967295)
        .default(0),

    // Danh mục
    categoryId: z.coerce.number()
        .int()
        .positive("Chưa chọn danh mục"),

    // Ảnh đại diện
    image: imageSchema.default(""),

    // Danh sách ảnh chi tiết
    // Nếu không gửi thì giữ ảnh cũ khi cập nhật
    images: z.array(
        imageSchema.refine(
            (value) => value.length > 0,
            "Ảnh chi tiết không được rỗng"
        )
    )
        .max(8, "Tối đa 8 ảnh chi tiết")
        .optional(),

    // Mô tả HTML từ CKEditor
    description: z.string()
        .trim()
        .max(20000)
        .default("")

});

// ==========================================
// 3. KIỂM TRA QUERY STRING
// ==========================================

export const productQuerySchema = z.object({

    // Từ khóa tìm kiếm
    keyword: z.string()
        .trim()
        .max(200)
        .optional(),

    // Lọc danh mục
    categoryId: z.coerce.number()
        .int()
        .positive()
        .optional(),

    // Các kiểu sắp xếp
    sort: z.enum([
        "newest",
        "oldest",
        "name_asc",
        "name_desc",
        "price_asc",
        "price_desc",
        "stock_asc",
        "stock_desc"
    ]).default("newest"),

    // Trang hiện tại
    page: z.coerce.number()
        .int()
        .min(1)
        .default(1),

    // Số sản phẩm mỗi trang
    limit: z.coerce.number()
        .int()
        .min(1)
        .max(50)
        .default(12),

    // Lọc tồn kho mới
    stockStatus: z.enum([
        "all",
        "in_stock",
        "low_stock",
        "out_of_stock"
    ]).default("all"),

    // Giữ tương thích chức năng lọc cũ
    inStockOnly: z.enum(["true", "false"])
        .optional()
        .transform(
            (value) => value === "true"
        )

});

// ==========================================
// 4. KIỂM TRA ID TRÊN URL
// ==========================================

export const idParamSchema = z.object({

    id: z.coerce.number()
        .int()
        .positive(
            "id phải là số nguyên dương"
        )
});