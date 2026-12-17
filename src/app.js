// Import thư viện Express
import express from "express";

// Import thư viện CORS
import cors from "cors";

// Import middleware bảo mật HTTP
import helmet from "helmet";

// Import Zod
import { z } from "zod";

// Import công cụ xử lý đường dẫn
import { fileURLToPath } from "node:url";

// ==========================================
// 1. IMPORT CÁC ROUTE
// ==========================================

// Route sản phẩm
import productRoutes from "./routes/product.routes.js";

// Route danh mục công khai
import categoryRoutes from "./routes/category.routes.js";

// Route đơn hàng
import orderRoutes from "./routes/order.routes.js";

// Route tài khoản
import authRoutes from "./routes/auth.routes.js";

// Route Dashboard quản trị
import dashboardRoutes from "./routes/dashboard.routes.js";

// Route tải hình ảnh
import uploadRoutes from "./routes/upload.routes.js";

// Route quản trị danh mục
import adminCategoryRoutes
    from "./routes/admin-category.routes.js";

// Route quản trị đơn hàng và khách hàng
import adminManagementRoutes
    from "./routes/admin-management.routes.js";

// Route quản lý tài khoản
import accountRoutes
    from "./routes/account.routes.js";

// Route thanh toán
import paymentRoutes
    from "./routes/payment.routes.js";

// Route đăng nhập Google
import googleAuthRoutes
    from "./routes/google-auth.routes.js";

// Route thiết lập mật khẩu cho tài khoản Google
import passwordSetupRoutes
    from "./routes/password-setup.routes.js";

// Middleware xử lý lỗi
import {
    errorHandler,
    notFound
} from "./middlewares/errorHandler.js";

// ==========================================
// 2. KHỞI TẠO ỨNG DỤNG
// ==========================================

// Cấu hình thông báo lỗi Zod tiếng Việt
z.config(z.locales.vi());

// Khởi tạo Express
const app = express();

// Kiểm tra JWT_SECRET
if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32
) {
    throw new Error(
        "Thiếu JWT_SECRET trong .env hoặc khóa quá ngắn"
    );
}

// ==========================================
// 3. CẤU HÌNH MIDDLEWARE
// ==========================================

// Middleware bảo mật HTTP
app.use(helmet());

// Cho phép Frontend gọi API
app.use(cors({
    origin:
        process.env.CLIENT_URL ||
        "http://localhost:5173"
}));

// ==========================================
// 4. CẤU HÌNH HIỂN THỊ HÌNH ẢNH
// ==========================================

// Đường dẫn thư mục uploads
const uploadDir = fileURLToPath(
    new URL("../uploads/", import.meta.url)
);

// Cho phép truy cập ảnh đã tải lên
app.use(
    "/uploads",

    // Cho phép Frontend hiển thị ảnh khác origin
    (req, res, next) => {

        res.setHeader(
            "Cross-Origin-Resource-Policy",
            "cross-origin"
        );

        next();
    },

    // Phục vụ hình ảnh tĩnh
    express.static(uploadDir)
);

// Chuyển dữ liệu JSON thành req.body
app.use(express.json({
    limit: "100kb"
}));

// ==========================================
// 5. API KIỂM TRA SERVER
// ==========================================

app.get("/api/health", (req, res) => {

    res.json({
        status: "ok",
        time: new Date().toISOString()
    });

});

// ==========================================
// 6. ĐĂNG KÝ CÁC NHÓM ROUTE
// ==========================================

// API đăng nhập Google
// Đặt trước Route xác thực thông thường
app.use("/api/auth/google", googleAuthRoutes);

// API đăng nhập, đăng ký và xác thực
// Chỉ khai báo một lần
app.use("/api/auth", authRoutes);

// API sản phẩm
app.use("/api/products", productRoutes);

// API danh mục công khai
app.use("/api/categories", categoryRoutes);

// API đơn hàng
app.use("/api/orders", orderRoutes);

// API Dashboard quản trị
app.use("/api/dashboard", dashboardRoutes);

// API tải hình ảnh
app.use("/api/uploads", uploadRoutes);

// API quản lý danh mục
app.use(
    "/api/admin/categories",
    adminCategoryRoutes
);

// API thiết lập mật khẩu cho tài khoản Google
app.use(
    "/api/account/password/setup",
    passwordSetupRoutes
);

// API quản lý tài khoản hiện có
app.use("/api/account", accountRoutes);

// API quản trị đơn hàng và khách hàng
app.use("/api/admin", adminManagementRoutes);

// API thanh toán PayOS
app.use("/api/payments", paymentRoutes);

// ==========================================
// 7. XỬ LÝ LỖI
// ==========================================

// Xử lý đường dẫn không tồn tại
app.use(notFound);

// Middleware xử lý lỗi tập trung
app.use(errorHandler);

// Xuất ứng dụng Express
export default app;