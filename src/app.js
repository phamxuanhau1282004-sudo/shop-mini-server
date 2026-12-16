
// Import thư viện Express
import express from "express";

// Import thư viện CORS
import cors from "cors";

// Import Zod để cấu hình ngôn ngữ lỗi
import { z } from "zod";

// Import nhóm Route sản phẩm
import productRoutes from "./routes/product.routes.js";

// Import nhóm Route danh mục
import categoryRoutes from "./routes/category.routes.js";

// Import nhóm Route đơn hàng
import orderRoutes from "./routes/order.routes.js";

// Import các Middleware xử lý lỗi
import {
    errorHandler,
    notFound
} from "./middlewares/errorHandler.js";

// Cấu hình thông báo lỗi Zod bằng tiếng Việt
z.config(z.locales.vi());

// Khởi tạo ứng dụng Express
const app = express();

// ==========================================
// 1. CẤU HÌNH MIDDLEWARE
// ==========================================

// Cho phép Frontend gọi API khác origin
//app.use(cors());

// Chỉ cho phép Frontend ShopMini gọi API qua trình duyệt
app.use(cors({

    // Lấy địa chỉ Frontend từ file .env
    origin: process.env.CLIENT_URL || "http://localhost:5173"

}));

// Chuyển dữ liệu JSON thành req.body
app.use(express.json());

// ==========================================
// 2. API KIỂM TRA SERVER
// ==========================================

// Khai báo API GET /api/health
app.get("/api/health", (req, res) => {

    // Trả thông tin trạng thái Server
    res.json({

        // Server đang hoạt động
        status: "ok",

        // Thời gian hiện tại theo chuẩn ISO
        time: new Date().toISOString()

    });

});

// ==========================================
// 3. ĐĂNG KÝ CÁC NHÓM ROUTE
// ==========================================

// Đăng ký Route quản lý sản phẩm
app.use("/api/products", productRoutes);

// Đăng ký Route quản lý danh mục
app.use("/api/categories", categoryRoutes);

// Đăng ký Route quản lý đơn hàng
app.use("/api/orders", orderRoutes);

// ==========================================
// 4. XỬ LÝ LỖI
// ==========================================

// Xử lý đường dẫn không tồn tại
// Phải đặt sau toàn bộ Route
app.use(notFound);

// Xử lý lỗi tập trung
// Phải đặt cuối cùng
app.use(errorHandler);

// Xuất ứng dụng Express
export default app;
