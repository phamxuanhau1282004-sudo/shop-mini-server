// Import model người dùng
import * as User from "../models/user.model.js";

// Import hàm xác minh JWT
import { verifyToken } from "../utils/token.js";

// Import lớp xử lý lỗi
import { HttpError } from "../utils/HttpError.js";

// ==========================================
// 1. KIỂM TRA ĐÃ ĐĂNG NHẬP
// ==========================================

export async function requireAuth(req, res, next) {

  // Lấy Authorization header
  const header = req.headers.authorization || "";

  // Tách Bearer và token
  const [scheme, token] = header.split(" ");

  // Kiểm tra header hợp lệ
  if (scheme !== "Bearer" || !token) {
    throw new HttpError(401, "Bạn cần đăng nhập");
  }

  // Biến lưu nội dung JWT
  let payload;

  try {

    // Kiểm tra chữ ký và hạn sử dụng token
    payload = verifyToken(token);

  } catch {

    // Trả về lỗi khi token không hợp lệ
    throw new HttpError(
      401,
      "Phiên đăng nhập không hợp lệ hoặc đã hết hạn"
    );
  }

  // Kiểm tra ID người dùng trong JWT
  const userId = Number(payload?.sub);

  // Từ chối ID không hợp lệ
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new HttpError(401, "Token không hợp lệ");
  }

  // Lấy thông tin và quyền hiện tại từ MySQL
  const user = await User.findById(userId);

  // Kiểm tra tài khoản còn tồn tại không
  if (!user) {
    throw new HttpError(
      401,
      "Tài khoản không còn tồn tại"
    );
  }

  // Gắn người dùng hiện tại vào request
  req.user = user;

  // Cho phép tiếp tục xử lý request
  next();
}

// ==========================================
// 2. KIỂM TRA QUYỀN
// ==========================================

export const requireRole =
  (...roles) =>
  (req, res, next) => {

    // Kiểm tra người dùng đã đăng nhập chưa
    if (!req.user) {
      throw new HttpError(401, "Bạn cần đăng nhập");
    }

    // Kiểm tra vai trò có nằm trong danh sách cho phép không
    if (!roles.includes(req.user.role)) {

      // Trả về lỗi 403 nếu không đủ quyền
      throw new HttpError(
        403,
        "Bạn không có quyền thực hiện thao tác này"
      );
    }

    // Cho phép tiếp tục xử lý
    next();
  };