
// Import ứng dụng Express
import app from "./app.js";

// Import Pool kết nối MySQL
import pool from "./config/db.js";

// Lấy cổng Express từ file .env
const PORT = Number(process.env.PORT || 4000);

// Kiểm tra kết nối MySQL trước khi mở Server
try {

    // Thực hiện câu truy vấn đơn giản để kiểm tra kết nối
    await pool.query("SELECT 1");

    // Hiển thị thông báo kết nối thành công
    console.log(
        `Đã kết nối MySQL: ${process.env.DB_NAME}`
    );

} catch (err) {

    // Hiển thị thông báo nếu kết nối thất bại
    console.error(
        "Không kết nối được MySQL:",
        err.message
    );

    // Dừng chương trình với mã lỗi 1
    process.exit(1);

}

// Khởi động Express Server
app.listen(PORT, () => {

    // Hiển thị địa chỉ Server
    console.log(
        `ShopMini API đang chạy tại http://localhost:${PORT}`
    );

});
