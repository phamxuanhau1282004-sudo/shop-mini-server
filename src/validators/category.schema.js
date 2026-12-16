// Import Zod
import { z } from "zod";

// Kiểm tra dữ liệu danh mục
export const categorySchema = z.object({

    // Tên danh mục
    name: z.string()
        .trim()
        .min(2, "Tên danh mục tối thiểu 2 ký tự")
        .max(100),

    // Đường dẫn hình ảnh
    image: z.string()
        .trim()
        .max(500)
        .refine((value) => {

            // Cho phép danh mục chưa có ảnh
            if (!value) return true;

            try {
                const url = new URL(value);

                return ["http:", "https:"]
                    .includes(url.protocol);

            } catch {
                return false;
            }

        }, "Đường dẫn hình ảnh không hợp lệ")
        .default(""),

    // Mô tả dạng văn bản
    description: z.string()
        .trim()
        .max(2000)
        .default("")
});