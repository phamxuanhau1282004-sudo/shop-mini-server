// Import kết nối cơ sở dữ liệu MySQL
import pool from "../config/db.js";

// ==========================================
// CÁC TRƯỜNG THÔNG TIN NGƯỜI DÙNG
// ==========================================

// Các trường được phép trả về Frontend
const PUBLIC_FIELDS = `
    id,
    full_name AS fullName,
    email,
    role,
    phone,
    address,
    avatar_url AS avatarUrl,
    created_at AS createdAt,
    (password_hash IS NOT NULL) AS hasPassword
`;

// Chuẩn hóa kiểu dữ liệu người dùng
function normalizeUser(user) {

    // Không tìm thấy tài khoản
    if (!user) return undefined;

    // Chuyển giá trị 0 hoặc 1 của MySQL thành boolean
    return {
        ...user,
        hasPassword: Boolean(user.hasPassword)
    };

}

// ==========================================
// 1. TÌM NGƯỜI DÙNG THEO EMAIL
// ==========================================

export async function findByEmail(email) {

    // Lấy tài khoản cùng mật khẩu đã băm
    const [rows] = await pool.query(

        `SELECT ${PUBLIC_FIELDS},
            password_hash AS passwordHash
         FROM users
         WHERE email = ?`,

        [email]

    );

    // Chỉ sử dụng nội bộ Backend
    return normalizeUser(rows[0]);

}

// ==========================================
// 2. TÌM NGƯỜI DÙNG THEO ID
// ==========================================

export async function findById(id) {

    // Không trả mật khẩu đã băm
    const [rows] = await pool.query(

        `SELECT ${PUBLIC_FIELDS}
         FROM users
         WHERE id = ?`,

        [id]

    );

    return normalizeUser(rows[0]);

}

// ==========================================
// 3. TẠO TÀI KHOẢN
// ==========================================

export async function create({
    fullName,
    email,
    passwordHash,
    role = "customer"
}) {

    // Thêm người dùng vào MySQL
    const [result] = await pool.query(

        `INSERT INTO users (
            full_name,
            email,
            password_hash,
            role
         ) VALUES (?, ?, ?, ?)`,

        [
            fullName,
            email,
            passwordHash,
            role
        ]

    );

    // Lấy thông tin tài khoản vừa tạo
    return findById(result.insertId);

}

// ==========================================
// 4. CẬP NHẬT THÔNG TIN CÁ NHÂN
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
// 5. CẬP NHẬT ẢNH ĐẠI DIỆN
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
// 6. CẬP NHẬT MẬT KHẨU
// ==========================================

export async function updatePassword(
    id,
    oldHash,
    passwordHash
) {

    // Chỉ cập nhật nếu mật khẩu hiện tại chưa bị thay đổi
    // bởi một request khác
    const [result] = await pool.query(

        `UPDATE users
         SET password_hash = ?
         WHERE id = ?
           AND password_hash = ?`,

        [
            passwordHash,
            id,
            oldHash
        ]

    );

    // Kiểm tra cập nhật thành công
    return result.affectedRows > 0;

}
// ==========================================
// 7. THIẾT LẬP MẬT KHẨU CHO TÀI KHOẢN GOOGLE
// ==========================================

export async function setGooglePassword(
  id,
  googleId,
  passwordHash
) {

  // Chỉ cho phép thiết lập mật khẩu khi:
  // - Đúng tài khoản đang đăng nhập
  // - Đúng Google ID đã liên kết
  // - Là tài khoản khách hàng
  // - Chưa có mật khẩu trước đó

  const [result] = await pool.query(

      `UPDATE users
       SET password_hash = ?
       WHERE id = ?
         AND google_id = ?
         AND role = 'customer'
         AND password_hash IS NULL`,

      [
          passwordHash,
          id,
          googleId
      ]

  );

  // Kiểm tra cập nhật thành công
  return result.affectedRows === 1;

}