// Import thư viện Express
import express from "express";

// Import thư viện CORS
import cors from "cors";

// Import Zod để cấu hình ngôn ngữ lỗi
import { z } from "zod";

// Import middleware bảo mật HTTP
import helmet from "helmet";

// Import nhóm Route tài khoản
import authRoutes from "./routes/auth.routes.js";

// Import nhóm Route sản phẩm
import productRoutes from "./routes/product.routes.js";

// Import nhóm Route danh mục
import categoryRoutes from "./routes/category.routes.js";

// Import nhóm Route đơn hàng
import orderRoutes from "./routes/order.routes.js";

// Import Route Dashboard
import dashboardRoutes
    from "./routes/dashboard.routes.js";

// Import các Middleware xử lý lỗi
import {
    errorHandler,
    notFound
} from "./middlewares/errorHandler.js";


// ==========================================
// 1. KIỂM TRA BIẾN MÔI TRƯỜNG
// LAB 8 - KIỂM TRA JWT_SECRET
// ==========================================

// Kiểm tra JWT_SECRET có tồn tại và đủ độ dài không
if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32
) {

    // Dừng Server nếu JWT_SECRET không hợp lệ
    throw new Error(
        "Thiếu JWT_SECRET trong .env (cần ít nhất 32 ký tự)"
    );

}


// ==========================================
// 2. KHỞI TẠO ỨNG DỤNG
// ==========================================

// Cấu hình thông báo lỗi Zod bằng tiếng Việt
z.config(z.locales.vi());

// Khởi tạo ứng dụng Express
const app = express();


// ==========================================
// 3. CẤU HÌNH MIDDLEWARE
// ==========================================

// LAB 8: Bổ sung các HTTP Header bảo mật
app.use(helmet());

// LAB 7: Cấu hình CORS cho Frontend ShopMini
app.use(cors({

    // Lấy địa chỉ Frontend từ file .env
    origin: process.env.CLIENT_URL || "http://localhost:5173"

}));

// LAB 8: Chuyển JSON thành req.body
// Giới hạn kích thước Body tối đa 100 KB
app.use(express.json({

    // Từ chối Body vượt quá giới hạn
    limit: "100kb"

}));


// ==========================================
// 4. API KIỂM TRA SERVER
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
// 5. ĐĂNG KÝ CÁC NHÓM ROUTE
// ==========================================

// LAB 8: Đăng ký Route quản lý tài khoản
// Bao gồm đăng ký, đăng nhập và thông tin tài khoản
app.use("/api/auth", authRoutes);

// Đăng ký Route quản lý sản phẩm
// POST, PUT và DELETE yêu cầu quyền Admin
app.use("/api/products", productRoutes);

// Đăng ký Route quản lý danh mục
// Cho phép xem danh mục mà không cần đăng nhập
app.use("/api/categories", categoryRoutes);

// Đăng ký Route quản lý đơn hàng
// Các API đơn hàng yêu cầu đăng nhập
app.use("/api/orders", orderRoutes);

// Route thống kê quản trị
app.use("/api/dashboard", dashboardRoutes);

// ==========================================
// 6. XỬ LÝ LỖI
// ==========================================

// Xử lý đường dẫn không tồn tại
// Phải đặt sau toàn bộ Route
app.use(notFound);

// Xử lý lỗi tập trung
// Phải đặt cuối cùng
app.use(errorHandler);


// Xuất ứng dụng Express để server.js sử dụng
export default app;