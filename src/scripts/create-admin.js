// Import thư viện bcrypt để băm mật khẩu
import bcrypt from "bcryptjs";

// Import Pool kết nối MySQL
import pool from "../config/db.js";

// Lấy tham số được truyền từ Terminal
const [
    email,
    password,
    fullName = "Quản trị viên"
] = process.argv.slice(2);

// Thông báo bắt đầu thực hiện script
console.log("Bắt đầu tạo tài khoản Admin...");

try {

    // Kiểm tra đã nhập email và mật khẩu chưa
    if (!email || !password) {
        throw new Error(
            "Vui lòng nhập email và mật khẩu Admin"
        );
    }

    // Kiểm tra mật khẩu đúng yêu cầu
    if (
        password.length < 8 ||
        !/[A-Za-z]/.test(password) ||
        !/\d/.test(password) ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw new Error("Mật khẩu Admin không hợp lệ");
    }

    // Chuẩn hóa email
    const normalizedEmail =
        email.trim().toLowerCase();

    // Thông báo đang kiểm tra kết nối MySQL
    console.log("Đang kiểm tra kết nối MySQL...");

    // Kiểm tra cơ sở dữ liệu đang sử dụng
    const [database] = await pool.query(
        "SELECT DATABASE() AS databaseName"
    );

    // Hiển thị tên cơ sở dữ liệu
    console.log(
        "Cơ sở dữ liệu:",
        database[0].databaseName
    );

    // Kiểm tra tài khoản đã tồn tại chưa
    const [users] = await pool.query(
        "SELECT id, role FROM users WHERE email = ?",
        [normalizedEmail]
    );

    // Không tự động nâng quyền tài khoản customer
    if (users[0] && users[0].role !== "admin") {
        throw new Error(
            "Email đã thuộc tài khoản Customer"
        );
    }

    // Thông báo đang băm mật khẩu
    console.log("Đang băm mật khẩu...");

    // Băm mật khẩu với 10 vòng xử lý
    const passwordHash = await bcrypt.hash(
        password,
        10
    );

    // Kiểm tra Admin đã tồn tại chưa
    if (users.length > 0) {

        // Cập nhật thông tin Admin cũ
        await pool.query(
            `UPDATE users
             SET
                full_name = ?,
                password_hash = ?
             WHERE id = ?
               AND role = 'admin'`,
            [
                fullName,
                passwordHash,
                users[0].id
            ]
        );

    } else {

        // Thêm tài khoản Admin mới
        await pool.query(
            `INSERT INTO users (
                full_name,
                email,
                password_hash,
                role
            )
            VALUES (?, ?, ?, 'admin')`,
            [
                fullName,
                normalizedEmail,
                passwordHash
            ]
        );

    }

    // Thông báo tạo tài khoản thành công
    console.log(
        "Đã tạo/cập nhật Admin:",
        normalizedEmail
    );

    // Kiểm tra tài khoản vừa tạo
    const [result] = await pool.query(
        `SELECT
            id,
            full_name,
            email,
            role
         FROM users
         WHERE email = ?`,
        [normalizedEmail]
    );

    // Hiển thị thông tin tài khoản
    console.table(result);

} catch (err) {

    // Hiển thị lỗi nếu thực hiện thất bại
    console.error("Lỗi tạo Admin:", err.message);

    // Đánh dấu script thực hiện thất bại
    process.exitCode = 1;

} finally {

    // Đóng kết nối MySQL
    await pool.end();

    // Thông báo kết thúc
    console.log("Đã đóng kết nối MySQL.");

}