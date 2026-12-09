
-- ==========================================
-- SHOPMINI - THIẾT KẾ CƠ SỞ DỮ LIỆU
-- LAB 5 - CÔNG NGHỆ LẬP TRÌNH HIỆN ĐẠI
-- ==========================================

-- Xóa cơ sở dữ liệu cũ nếu đã tồn tại
DROP DATABASE IF EXISTS shopmini;

-- Tạo cơ sở dữ liệu và hỗ trợ tiếng Việt
CREATE DATABASE shopmini
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

-- Chọn cơ sở dữ liệu để làm việc
USE shopmini;


-- ==========================================
-- 1. BẢNG DANH MỤC SẢN PHẨM
-- ==========================================

CREATE TABLE categories (

    -- ID danh mục, khóa chính, tự tăng
    id INT AUTO_INCREMENT PRIMARY KEY,

    -- Tên danh mục, không rỗng và không trùng
    name VARCHAR(100) NOT NULL UNIQUE
);


-- ==========================================
-- 2. BẢNG SẢN PHẨM
-- ==========================================

CREATE TABLE products (

    -- ID sản phẩm, khóa chính, tự tăng
    id INT AUTO_INCREMENT PRIMARY KEY,

    -- Tên sản phẩm, tối đa 200 ký tự
    name VARCHAR(200) NOT NULL,

    -- Giá sản phẩm, số nguyên không âm
    price INT UNSIGNED NOT NULL,

    -- Đường dẫn hình ảnh sản phẩm
    image_url VARCHAR(500),

    -- Mô tả chi tiết sản phẩm
    description TEXT,

    -- Số lượng tồn kho, mặc định bằng 0
    stock INT UNSIGNED NOT NULL DEFAULT 0,

    -- ID danh mục của sản phẩm
    category_id INT NOT NULL,

    -- Thời gian tạo sản phẩm
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    -- Khóa ngoại liên kết với bảng categories
    FOREIGN KEY (category_id)
        REFERENCES categories(id)
);


-- ==========================================
-- 3. BẢNG NGƯỜI DÙNG
-- ==========================================

CREATE TABLE users (

    -- ID người dùng, khóa chính, tự tăng
    id INT AUTO_INCREMENT PRIMARY KEY,

    -- Họ và tên người dùng
    full_name VARCHAR(100) NOT NULL,

    -- Email không được để trống hoặc trùng lặp
    email VARCHAR(150) NOT NULL UNIQUE,

    -- Chỉ lưu mật khẩu đã được băm
    password_hash VARCHAR(255) NOT NULL,

    -- Phân quyền khách hàng hoặc quản trị viên
    role ENUM('customer', 'admin')
        NOT NULL DEFAULT 'customer',

    -- Thời gian tạo tài khoản
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);


-- ==========================================
-- 4. BẢNG ĐƠN HÀNG
-- ==========================================

CREATE TABLE orders (

    -- ID đơn hàng, khóa chính, tự tăng
    id INT AUTO_INCREMENT PRIMARY KEY,

    -- ID tài khoản, cho phép khách vãng lai
    user_id INT NULL,

    -- Họ tên người nhận hàng
    customer_name VARCHAR(100) NOT NULL,

    -- Số điện thoại người nhận
    phone VARCHAR(20) NOT NULL,

    -- Địa chỉ giao hàng
    address VARCHAR(255) NOT NULL,

    -- Tổng tiền đơn hàng
    total INT UNSIGNED NOT NULL,

    -- Các trạng thái xử lý đơn hàng
    status ENUM(
        'pending',
        'confirmed',
        'shipping',
        'done',
        'cancelled'
    ) NOT NULL DEFAULT 'pending',

    -- Thời gian tạo đơn hàng
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    -- Khóa ngoại liên kết với người dùng
    FOREIGN KEY (user_id)
        REFERENCES users(id)
);


-- ==========================================
-- 5. BẢNG CHI TIẾT ĐƠN HÀNG
-- ==========================================

CREATE TABLE order_items (

    -- ID chi tiết đơn hàng
    id INT AUTO_INCREMENT PRIMARY KEY,

    -- ID đơn hàng
    order_id INT NOT NULL,

    -- ID sản phẩm
    product_id INT NOT NULL,

    -- Số lượng sản phẩm được mua
    quantity INT UNSIGNED NOT NULL,

    -- Đơn giá tại thời điểm mua hàng
    unit_price INT UNSIGNED NOT NULL,

    -- Liên kết với bảng orders
    -- Xóa đơn hàng thì xóa các chi tiết liên quan
    FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON DELETE CASCADE,

    -- Liên kết với bảng products
    FOREIGN KEY (product_id)
        REFERENCES products(id)
);
