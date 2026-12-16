// Import thư viện JSON Web Token
import jwt from "jsonwebtoken";

// ==========================================
// 1. TẠO TOKEN
// ==========================================

export function signToken(user) {

  // Tạo JWT chứa ID và vai trò người dùng
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
    },

    // Khóa bí mật lấy từ file .env
    process.env.JWT_SECRET,

    // Cấu hình thuật toán và thời gian hết hạn
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    }
  );
}

// ==========================================
// 2. KIỂM TRA TOKEN
// ==========================================

export function verifyToken(token) {

  // Kiểm tra chữ ký, thời hạn và thuật toán JWT
  return jwt.verify(
    token,
    process.env.JWT_SECRET,
    {
      algorithms: ["HS256"],
    }
  );
}