
// Import thư viện Express để xây dựng API
import express from "express";

// Import thư viện CORS để hỗ trợ gọi API khác origin
import cors from "cors";

// Import nhóm Route quản lý sản phẩm
import productRoutes from "./routes/product.routes.js";

// Import nhóm Route quản lý danh mục
import categoryRoutes from "./routes/category.routes.js";

// Khởi tạo ứng dụng Express
const app = express();


// ==========================================
// 1. CẤU HÌNH MIDDLEWARE
// ==========================================

// Cho phép Frontend ở cổng khác gọi API
app.use(cors());

// Chuyển dữ liệu JSON gửi lên thành req.body
app.use(express.json());


// ==========================================
// 2. API KIỂM TRA SERVER
// ==========================================

// Khai báo API GET /api/health
app.get("/api/health", (req, res) => {

    // Trả về dữ liệu JSON cho Client
    res.json({

        // Thông báo Server đang hoạt động
        status: "ok",

        // Lấy thời gian hiện tại theo chuẩn ISO
        time: new Date().toISOString()
    });
});


// ==========================================
// 3. ROUTE QUẢN LÝ SẢN PHẨM
// ==========================================

// Gắn nhóm Product Route vào đường dẫn chung
app.use("/api/products", productRoutes);


// ==========================================
// 4. XỬ LÝ ĐƯỜNG DẪN KHÔNG TỒN TẠI
// ==========================================

// Middleware chạy khi không có Route phù hợp
app.use((req, res) => {

    // Trả về mã HTTP 404
    res.status(404).json({

        // Hiển thị phương thức và URL không tồn tại
        message: `Không tìm thấy ${req.method} ${req.originalUrl}`
    });
});

// Gắn Route danh mục vào ứng dụng Express
app.use("/api/categories", categoryRoutes);

// Xuất ứng dụng để server.js sử dụng
export default app;
