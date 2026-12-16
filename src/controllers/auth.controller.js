// Import thư viện bcrypt
import bcrypt from "bcryptjs";

// Import các hàm xử lý người dùng
import * as User from "../models/user.model.js";

// Import hàm tạo JWT
import { signToken } from "../utils/token.js";

// Import lớp xử lý lỗi từ Lab 6
import { HttpError } from "../utils/HttpError.js";

// Số vòng xử lý của bcrypt
const SALT_ROUNDS = 10;

// ==========================================
// 1. ĐĂNG KÝ TÀI KHOẢN
// ==========================================

export async function register(req, res) {

  // Lấy dữ liệu đã được Zod kiểm tra
  const { fullName, email, password } = req.valid.body;

  // Kiểm tra email đã tồn tại chưa
  const existingUser = await User.findByEmail(email);

  // Trả về lỗi 409 nếu email đã tồn tại
  if (existingUser) {
    throw new HttpError(409, "Email đã được đăng ký");
  }

  // Băm mật khẩu trước khi lưu MySQL
  const passwordHash = await bcrypt.hash(
    password,
    SALT_ROUNDS
  );

  let user;

  try {

    // Tạo tài khoản với quyền customer
    user = await User.create({
      fullName,
      email,
      passwordHash,
      role: "customer",
    });

  } catch (err) {

    // Xử lý trường hợp trùng email trong MySQL
    if (err.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "Email đã được đăng ký");
    }

    // Chuyển các lỗi khác đến errorHandler
    throw err;
  }

  // Trả về HTTP 201 và token đăng nhập
  res.status(201).json({
    user,
    token: signToken(user),
  });
}

// ==========================================
// 2. ĐĂNG NHẬP
// ==========================================

export async function login(req, res) {

  // Lấy email và mật khẩu đã kiểm tra
  const { email, password } = req.valid.body;

  // Tìm tài khoản bằng email
  const found = await User.findByEmail(email);

  // So sánh mật khẩu với password_hash
  const ok =
    found &&
    await bcrypt.compare(
      password,
      found.passwordHash
    );

  // Dùng chung thông báo cho sai email và sai mật khẩu
  if (!ok) {
    throw new HttpError(
      401,
      "Email hoặc mật khẩu không đúng"
    );
  }

  // Tìm thông tin người dùng không chứa mật khẩu
  const user = await User.findById(found.id);

  // Trả về HTTP 200 và JWT
  res.json({
    user,
    token: signToken(user),
  });
}

// ==========================================
// 3. LẤY THÔNG TIN TÀI KHOẢN
// ==========================================

export async function me(req, res) {

  // Trả về người dùng được middleware xác thực
  res.json(req.user);
}