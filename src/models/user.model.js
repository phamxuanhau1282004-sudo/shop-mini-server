// Import kết nối cơ sở dữ liệu MySQL
import pool from "../config/db.js";

// Các trường thông tin được phép trả về Client
const PUBLIC_FIELDS = `
    id,
    full_name AS fullName,
    email,
    role,
    phone,
    address,
    avatar_url AS avatarUrl,
    created_at AS createdAt
`;

// ==========================================
// 1. TÌM NGƯỜI DÙNG THEO EMAIL
// ==========================================

export async function findByEmail(email) {

  // Truy vấn người dùng theo email
  const [rows] = await pool.query(
    `SELECT ${PUBLIC_FIELDS},
      password_hash AS passwordHash
     FROM users
     WHERE email = ?`,
    [email]
  );

  // Trả về người dùng tìm được
  return rows[0];
}

// ==========================================
// 2. TÌM NGƯỜI DÙNG THEO ID
// ==========================================

export async function findById(id) {

  // Chỉ lấy thông tin công khai, không lấy mật khẩu
  const [rows] = await pool.query(
    `SELECT ${PUBLIC_FIELDS}
     FROM users
     WHERE id = ?`,
    [id]
  );

  // Trả về người dùng tìm được
  return rows[0];
}

// ==========================================
// 3. TẠO TÀI KHOẢN
// ==========================================

export async function create({
  fullName,
  email,
  passwordHash,
  role = "customer",
}) {

  // Thêm người dùng mới vào MySQL
  const [result] = await pool.query(
    `INSERT INTO users
      (full_name, email, password_hash, role)
     VALUES (?, ?, ?, ?)`,
    [fullName, email, passwordHash, role]
  );

  // Lấy thông tin tài khoản vừa tạo
  return findById(result.insertId);
}
// ==========================================
// CẬP NHẬT THÔNG TIN CÁ NHÂN
// ==========================================

export async function updateProfile(id, data) {

  await pool.query(
      `UPDATE users
       SET
          full_name = ?,
          phone = ?,
          address = ?
       WHERE id = ?`,
      [
          data.fullName,
          data.phone,
          data.address,
          id
      ]
  );

  // Trả về thông tin sau khi cập nhật
  return findById(id);
}


// ==========================================
// CẬP NHẬT ẢNH ĐẠI DIỆN
// ==========================================

export async function updateAvatar(id, avatarUrl) {

  await pool.query(
      `UPDATE users
       SET avatar_url = ?
       WHERE id = ?`,
      [avatarUrl, id]
  );

  return findById(id);
}


// ==========================================
// CẬP NHẬT MẬT KHẨU
// ==========================================

export async function updatePassword(
  id,
  oldHash,
  passwordHash
) {

  // Chỉ cập nhật nếu mật khẩu chưa bị thay đổi
  // bởi một request khác
  const [result] = await pool.query(
      `UPDATE users
       SET password_hash = ?
       WHERE id = ? AND password_hash = ?`,
      [passwordHash, id, oldHash]
  );

  return result.affectedRows > 0;
}