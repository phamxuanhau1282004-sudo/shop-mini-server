-- ==========================================
-- SHOP PXH - NÂNG CẤP CƠ SỞ DỮ LIỆU
-- CÔNG NGHỆ LẬP TRÌNH HIỆN ĐẠI
-- NÂNG CẤP SAU LAB 8
-- ==========================================

-- Chọn cơ sở dữ liệu hiện tại
USE shopmini;


-- ==========================================
-- 1. NÂNG CẤP BẢNG DANH MỤC
-- ==========================================

ALTER TABLE categories

    -- Hình ảnh đại diện của danh mục
    ADD COLUMN image_url VARCHAR(500) NULL,

    -- Mô tả danh mục
    ADD COLUMN description TEXT NULL,

    -- Thời gian tạo danh mục
    ADD COLUMN created_at DATETIME
        DEFAULT CURRENT_TIMESTAMP,

    -- Thời gian cập nhật danh mục
    ADD COLUMN updated_at DATETIME
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP;


-- ==========================================
-- 2. NÂNG CẤP BẢNG SẢN PHẨM
-- ==========================================

ALTER TABLE products

    -- Hỗ trợ nội dung HTML từ CKEditor
    MODIFY COLUMN description MEDIUMTEXT NULL,

    -- Thời gian cập nhật sản phẩm
    ADD COLUMN updated_at DATETIME
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP;


-- ==========================================
-- 3. TẠO BẢNG HÌNH ẢNH SẢN PHẨM
-- ==========================================

CREATE TABLE product_images (

    -- ID hình ảnh
    id INT AUTO_INCREMENT PRIMARY KEY,

    -- ID sản phẩm
    product_id INT NOT NULL,

    -- Đường dẫn hình ảnh
    image_url VARCHAR(500) NOT NULL,

    -- Thứ tự hiển thị hình ảnh
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,

    -- Thời gian thêm hình ảnh
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    -- Liên kết với bảng sản phẩm
    FOREIGN KEY (product_id)
        REFERENCES products(id)
        ON DELETE CASCADE
);


-- ==========================================
-- 4. NÂNG CẤP BẢNG NGƯỜI DÙNG
-- ==========================================

ALTER TABLE users

    -- Số điện thoại khách hàng
    ADD COLUMN phone VARCHAR(20) NULL,

    -- Địa chỉ mặc định của khách hàng
    ADD COLUMN address VARCHAR(255) NULL,

    -- Ảnh đại diện khách hàng
    ADD COLUMN avatar_url VARCHAR(500) NULL,

    -- ID định danh duy nhất từ Google
    ADD COLUMN google_id VARCHAR(255)
        COLLATE utf8mb4_bin NULL UNIQUE,

    -- Cho phép tài khoản Google chưa có mật khẩu
    MODIFY COLUMN password_hash VARCHAR(255) NULL,

    -- Thời gian cập nhật tài khoản
    ADD COLUMN updated_at DATETIME
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP;


-- ==========================================
-- 5. NÂNG CẤP BẢNG ĐƠN HÀNG
-- ==========================================

ALTER TABLE orders

    -- Phương thức thanh toán
    -- cod: thanh toán khi nhận hàng
    -- sepay: chuyển khoản ngân hàng qua SePay
    ADD COLUMN payment_method ENUM(
        'cod',
        'sepay'
    ) NOT NULL DEFAULT 'cod',

    -- Trạng thái thanh toán
    ADD COLUMN payment_status ENUM(
        'unpaid',
        'paid',
        'refund_required',
        'refunded'
    ) NOT NULL DEFAULT 'unpaid',

    -- Thời gian cập nhật đơn hàng
    ADD COLUMN updated_at DATETIME
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP;


-- ==========================================
-- 6. TẠO BẢNG GIAO DỊCH THANH TOÁN
-- ==========================================

CREATE TABLE payments (

    -- ID giao dịch
    id INT AUTO_INCREMENT PRIMARY KEY,

    -- ID đơn hàng
    order_id INT NOT NULL,

    -- Số tiền cần thanh toán
    amount INT UNSIGNED NOT NULL,

    -- Mã chuyển khoản duy nhất
    transfer_code VARCHAR(100) NOT NULL UNIQUE,

    -- Mã giao dịch từ nhà cung cấp
    provider_transaction_id VARCHAR(150)
        COLLATE utf8mb4_bin NULL UNIQUE,

    -- Trạng thái giao dịch
    status ENUM(
        'pending',
        'paid',
        'expired',
        'cancelled',
        'review'
    ) NOT NULL DEFAULT 'pending',

    -- Thời gian thanh toán thành công
    paid_at DATETIME NULL,

    -- Thời gian tạo giao dịch
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    -- Thời gian cập nhật giao dịch
    updated_at DATETIME
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    -- Liên kết với bảng đơn hàng
    FOREIGN KEY (order_id)
        REFERENCES orders(id)
);


-- ==========================================
-- 7. TẠO INDEX HỖ TRỢ TRUY VẤN
-- ==========================================

-- Hỗ trợ lọc đơn hàng theo trạng thái
CREATE INDEX idx_orders_status
ON orders(status);

-- Hỗ trợ lọc theo trạng thái thanh toán
CREATE INDEX idx_orders_payment_status
ON orders(payment_status);

-- Hỗ trợ thống kê đơn hàng theo ngày
CREATE INDEX idx_orders_created_at
ON orders(created_at);


-- ==========================================
-- 8. KIỂM TRA KẾT QUẢ
-- ==========================================

SHOW TABLES;

DESCRIBE categories;

DESCRIBE products;

DESCRIBE users;

DESCRIBE orders;

DESCRIBE product_images;

DESCRIBE payments;