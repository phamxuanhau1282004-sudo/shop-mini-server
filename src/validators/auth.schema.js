// Import thư viện Zod
import { z } from "zod";

// Quy tắc kiểm tra mật khẩu đăng ký
export const passwordSchema = z
  .string()

  // Mật khẩu tối thiểu 8 ký tự
  .min(8, "Mật khẩu tối thiểu 8 ký tự")

  // Mật khẩu phải có chữ
  .regex(/[A-Za-z]/, "Mật khẩu phải có chữ")

  // Mật khẩu phải có số
  .regex(/\d/, "Mật khẩu phải có số")

  // Không cho phép vượt giới hạn đầu vào bcrypt
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Mật khẩu không được vượt quá 72 byte"
  );

// Schema kiểm tra dữ liệu đăng ký
export const registerSchema = z.object({

  // Họ tên từ 2 đến 100 ký tự
  fullName: z.string()
    .trim()
    .min(2, "Họ tên tối thiểu 2 ký tự")
    .max(100),

  // Chuẩn hóa và kiểm tra email
  email: z.string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email không hợp lệ")),

  // Kiểm tra mật khẩu
  password: passwordSchema,
});

// Schema kiểm tra dữ liệu đăng nhập
export const loginSchema = z.object({

  // Chuẩn hóa email
  email: z.string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email không hợp lệ")),

  // Kiểm tra đã nhập mật khẩu
  password: z.string()
    .min(1, "Nhập mật khẩu")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Mật khẩu không hợp lệ"
    ),
});