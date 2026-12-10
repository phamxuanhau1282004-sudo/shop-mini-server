
// Import mysql2 hỗ trợ Promise và async/await
import mysql from "mysql2/promise";

// Tạo Pool để quản lý nhiều kết nối MySQL
const pool = mysql.createPool({

    // Địa chỉ máy chủ MySQL lấy từ file .env
    host: process.env.DB_HOST,

    // Chuyển cổng MySQL thành kiểu số
    port: Number(process.env.DB_PORT || 3306),

    // Tài khoản đăng nhập MySQL
    user: process.env.DB_USER,

    // Mật khẩu đăng nhập MySQL
    password: process.env.DB_PASSWORD,

    // Tên cơ sở dữ liệu cần kết nối
    database: process.env.DB_NAME,

    // Cho phép Request chờ khi chưa có kết nối trống
    waitForConnections: true,

    // Giới hạn tối đa 10 kết nối trong Pool
    connectionLimit: 10

});

// Xuất Pool để các Model sử dụng
export default pool;
