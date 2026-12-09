
-- ==========================================
-- SHOPMINI - DỮ LIỆU MẪU
-- 4 DANH MỤC VÀ 12 SẢN PHẨM
-- ==========================================

-- Chọn cơ sở dữ liệu ShopMini
USE shopmini;


-- ==========================================
-- 1. THÊM DANH MỤC
-- ==========================================

-- Thêm 4 danh mục sản phẩm
INSERT INTO categories (name) VALUES

    -- Danh mục ID 1
    ('Thời trang'),

    -- Danh mục ID 2
    ('Điện tử'),

    -- Danh mục ID 3
    ('Gia dụng'),

    -- Danh mục ID 4
    ('Phụ kiện');


-- ==========================================
-- 2. THÊM 12 SẢN PHẨM MẪU
-- ==========================================

-- Khai báo các cột cần thêm dữ liệu
INSERT INTO products (
    name,
    price,
    image_url,
    description,
    stock,
    category_id
) VALUES

-- Sản phẩm 1: Áo thun basic
(
    'Áo thun basic', -- Tên sản phẩm
    150000, -- Giá bán
    'https://placehold.co/400x300?text=Ao+thun', -- Ảnh
    'Áo thun cotton 100%, form regular.', -- Mô tả
    12, -- Tồn kho
    1 -- Danh mục thời trang
),

-- Sản phẩm 2: Quần jean slim
(
    'Quần jean slim',
    420000,
    'https://placehold.co/400x300?text=Quan+jean',
    'Quần jean co giãn nhẹ, ống đứng ôm vừa.',
    5,
    1
),

-- Sản phẩm 3: Tai nghe Bluetooth
(
    'Tai nghe Bluetooth',
    690000,
    'https://placehold.co/400x300?text=Tai+nghe',
    'Tai nghe không dây, pin 20 giờ, Bluetooth 5.3.',
    0,
    2
),

-- Sản phẩm 4: Bình giữ nhiệt
(
    'Bình giữ nhiệt 500ml',
    185000,
    'https://placehold.co/400x300?text=Binh+nuoc',
    'Bình inox 2 lớp, giữ nóng và lạnh.',
    20,
    3
),

-- Sản phẩm 5: Balo laptop
(
    'Balo laptop 15 inch',
    550000,
    'https://placehold.co/400x300?text=Balo',
    'Balo chống sốc, nhiều ngăn tiện lợi.',
    8,
    4
),

-- Sản phẩm 6: Chuột không dây
(
    'Chuột không dây',
    245000,
    'https://placehold.co/400x300?text=Chuot',
    'Chuột không dây kết nối 2.4 GHz.',
    15,
    2
),

-- Sản phẩm 7: Áo sơ mi
(
    'Áo sơ mi',
    250000,
    'https://placehold.co/400x300?text=Ao+so+mi',
    'Áo sơ mi phong cách trẻ trung.',
    10,
    1
),

-- Sản phẩm 8: Bàn phím cơ
(
    'Bàn phím cơ',
    850000,
    'https://placehold.co/400x300?text=Ban+phim',
    'Bàn phím cơ có đèn LED.',
    7,
    2
),

-- Sản phẩm 9: Đèn bàn
(
    'Đèn bàn LED',
    320000,
    'https://placehold.co/400x300?text=Den+ban',
    'Đèn bàn có thể điều chỉnh độ sáng.',
    11,
    3
),

-- Sản phẩm 10: Nồi cơm điện
(
    'Nồi cơm điện',
    790000,
    'https://placehold.co/400x300?text=Noi+com',
    'Nồi cơm điện tiện lợi cho gia đình.',
    6,
    3
),

-- Sản phẩm 11: Túi đeo chéo
(
    'Túi đeo chéo',
    195000,
    'https://placehold.co/400x300?text=Tui+deo',
    'Túi đeo chéo nhỏ gọn.',
    14,
    4
),

-- Sản phẩm 12: Ví da nam
(
    'Ví da nam',
    280000,
    'https://placehold.co/400x300?text=Vi+da',
    'Ví da bò thật, nhiều ngăn đựng thẻ.',
    9,
    4
);
