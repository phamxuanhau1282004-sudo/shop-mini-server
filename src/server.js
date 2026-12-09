
// Import ứng dụng Express từ app.js
import app from "./app.js";

// Đọc cổng từ file .env
// Nếu không có PORT thì sử dụng cổng 4000
const PORT = Number(process.env.PORT || 4000);

// Khởi động Server và lắng nghe kết nối
app.listen(PORT, () => {

    // Hiển thị thông báo khi Server khởi động
    console.log(
        `ShopMini API đang chạy tại http://localhost:${PORT}`
    );
});
