// Import Zod
import { z } from "zod";

// ==========================================
// KIỂM TRA THÔNG TIN CÁ NHÂN
// ==========================================

export const profileSchema = z.object({

    // Kiểm tra họ tên
    fullName: z.string()
        .trim()
        .min(2, "Họ tên tối thiểu 2 ký tự")
        .max(100),

    // Kiểm tra số điện thoại
    phone: z.string()
        .trim()
        .refine(
            (value) =>
                value === "" || /^0\d{9}$/.test(value),
            "Số điện thoại gồm 10 số, bắt đầu bằng 0"
        ),

    // Kiểm tra địa chỉ
    address: z.string()
        .trim()
        .max(255)

}).strict();


// ==========================================
// KIỂM TRA ĐỔI MẬT KHẨU
// ==========================================

export const changePasswordSchema = z.object({

    // Mật khẩu hiện tại
    currentPassword: z.string()
        .min(1, "Nhập mật khẩu hiện tại")
        .max(1024),

    // Mật khẩu mới
    newPassword: z.string()
        .min(8, "Mật khẩu tối thiểu 8 ký tự")
        .regex(/[A-Za-z]/, "Mật khẩu phải có chữ")
        .regex(/\d/, "Mật khẩu phải có số")
        .refine(
            (value) => Buffer.byteLength(value, "utf8") <= 72,
            "Mật khẩu không được vượt quá 72 byte"
        ),

    // Xác nhận mật khẩu mới
    confirmPassword: z.string()
        .min(1, "Nhập lại mật khẩu")

}).strict().refine(
    (data) => data.newPassword === data.confirmPassword,
    {
        message: "Mật khẩu nhập lại không khớp",
        path: ["confirmPassword"]
    }
);