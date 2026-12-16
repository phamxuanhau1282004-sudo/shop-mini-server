// Import Pool MySQL
import pool from "../config/db.js";

// Import thư viện lọc HTML
import sanitizeHtml from "sanitize-html";

// ==========================================
// 1. CÂU TRUY VẤN SẢN PHẨM
// ==========================================

const SELECT_PRODUCT = `
    SELECT
        p.id,
        p.name,
        p.price,
        p.image_url AS image,
        p.description,
        p.stock,
        p.category_id AS categoryId,
        c.name AS category
    FROM products p
    JOIN categories c
        ON c.id = p.category_id
`;

// ==========================================
// 2. CÁC KIỂU SẮP XẾP
// ==========================================

const ORDER_BY = {

    newest: "p.id DESC",

    oldest: "p.id ASC",

    name_asc:
        "p.name COLLATE utf8mb4_vietnamese_ci ASC, p.id ASC",

    name_desc:
        "p.name COLLATE utf8mb4_vietnamese_ci DESC, p.id ASC",

    price_asc: "p.price ASC, p.id ASC",

    price_desc: "p.price DESC, p.id ASC",

    stock_asc: "p.stock ASC, p.id ASC",

    stock_desc: "p.stock DESC, p.id ASC"

};

// ==========================================
// 3. LỌC HTML MÔ TẢ SẢN PHẨM
// ==========================================

function cleanDescription(description) {

    return sanitizeHtml(description || "", {

        // Chỉ giữ các thẻ HTML cần thiết
        allowedTags: [
            "p", "br",
            "h1", "h2", "h3", "h4",
            "strong", "b",
            "em", "i", "u",
            "ul", "ol", "li",
            "blockquote", "a"
        ],

        // Thuộc tính HTML được phép
        allowedAttributes: {
            a: ["href", "title"],
            ol: ["start"]
        },

        // Giao thức liên kết được phép
        allowedSchemes: [
            "http",
            "https",
            "mailto"
        ],

        allowProtocolRelative: false,

        nonTextTags: [
            "script",
            "style",
            "textarea",
            "option",
            "xmp",
            "iframe"
        ]
    });
}

// ==========================================
// 4. LẤY DANH SÁCH SẢN PHẨM
// ==========================================

export async function findAll({

    keyword,
    categoryId,
    sort = "newest",
    page = 1,
    limit = 12,
    stockStatus = "all",
    inStockOnly = false

}) {

    const where = [];
    const params = [];

    // Tìm kiếm không dấu
    if (keyword) {

        const normalized = keyword
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/[!%_]/g, (char) => `!${char}`);

        where.push(`
            REPLACE(
                REPLACE(p.name, 'đ', 'd'),
                'Đ', 'D'
            )
            COLLATE utf8mb4_unicode_ci
            LIKE ? ESCAPE '!'
        `);

        params.push(`%${normalized}%`);
    }

    // Lọc theo danh mục
    if (categoryId) {
        where.push("p.category_id = ?");
        params.push(categoryId);
    }

    // Lọc sản phẩm còn hàng
    if (
        stockStatus === "in_stock" ||
        inStockOnly
    ) {
        where.push("p.stock > 0");
    }

    // Lọc sản phẩm sắp hết hàng
    if (stockStatus === "low_stock") {
        where.push("p.stock BETWEEN 1 AND 5");
    }

    // Lọc sản phẩm hết hàng
    if (stockStatus === "out_of_stock") {
        where.push("p.stock = 0");
    }

    // Tạo điều kiện WHERE
    const whereSql = where.length
        ? `WHERE ${where.join(" AND ")}`
        : "";

    // Tính offset phân trang
    const offset = (page - 1) * limit;

    // Chỉ sử dụng kiểu sắp xếp cho phép
    const orderBy = Object.hasOwn(ORDER_BY, sort)
        ? ORDER_BY[sort]
        : ORDER_BY.newest;

    // Truy vấn danh sách sản phẩm
    const [items] = await pool.query(
        `${SELECT_PRODUCT}
         ${whereSql}
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );

    // Đếm tổng số sản phẩm
    const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM products p
         ${whereSql}`,
        params
    );

    return {
        items,
        total: Number(total),
        page,
        totalPages: Math.max(
            1,
            Math.ceil(Number(total) / limit)
        )
    };
}

// ==========================================
// 5. LẤY CHI TIẾT SẢN PHẨM
// ==========================================

export async function findById(id) {

    // Lấy thông tin sản phẩm
    const [rows] = await pool.query(
        `${SELECT_PRODUCT}
         WHERE p.id = ?`,
        [id]
    );

    const product = rows[0];

    if (!product) {
        return undefined;
    }

    // Lấy danh sách ảnh chi tiết
    const [images] = await pool.query(`
        SELECT image_url AS image
        FROM product_images
        WHERE product_id = ?
        ORDER BY sort_order ASC, id ASC
    `, [id]);

    return {
        ...product,

        images: images.map(
            (item) => item.image
        )
    };
}

// ==========================================
// 6. HÀM LƯU BỘ ẢNH CHI TIẾT
// ==========================================

async function saveImages(
    conn,
    productId,
    images,
    mainImage
) {

    // Xóa liên kết ảnh chi tiết cũ
    await conn.query(
        `DELETE FROM product_images
         WHERE product_id = ?`,
        [productId]
    );

    // Loại bỏ ảnh trùng và ảnh đại diện
    const uniqueImages = [
        ...new Set(images)
    ].filter(
        (image) =>
            image && image !== mainImage
    );

    // Lưu theo thứ tự người dùng đã chọn
    for (const [index, image] of uniqueImages.entries()) {

        await conn.query(`
            INSERT INTO product_images (
                product_id,
                image_url,
                sort_order
            )
            VALUES (?, ?, ?)
        `, [
            productId,
            image,
            index
        ]);
    }
}

// ==========================================
// 7. THÊM SẢN PHẨM
// ==========================================

export async function create(data) {

    // Lấy kết nối riêng
    const conn = await pool.getConnection();

    let productId;

    try {

        await conn.beginTransaction();

        // Thêm thông tin sản phẩm
        const [result] = await conn.query(`
            INSERT INTO products (
                name,
                price,
                image_url,
                description,
                stock,
                category_id
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            data.name,
            data.price,
            data.image,
            cleanDescription(data.description),
            data.stock,
            data.categoryId
        ]);

        productId = result.insertId;

        // Lưu danh sách ảnh chi tiết
        await saveImages(
            conn,
            productId,
            data.images ?? [],
            data.image
        );

        await conn.commit();

    } catch (err) {

        await conn.rollback();
        throw err;

    } finally {

        conn.release();
    }

    return findById(productId);
}

// ==========================================
// 8. CẬP NHẬT SẢN PHẨM
// ==========================================

export async function update(id, data) {

    const conn = await pool.getConnection();

    try {

        await conn.beginTransaction();

        // Kiểm tra và khóa sản phẩm
        const [rows] = await conn.query(`
            SELECT id
            FROM products
            WHERE id = ?
            FOR UPDATE
        `, [id]);

        if (!rows.length) {

            await conn.rollback();

            return undefined;
        }

        // Cập nhật thông tin
        await conn.query(`
            UPDATE products
            SET
                name = ?,
                price = ?,
                image_url = ?,
                description = ?,
                stock = ?,
                category_id = ?
            WHERE id = ?
        `, [
            data.name,
            data.price,
            data.image,
            cleanDescription(data.description),
            data.stock,
            data.categoryId,
            id
        ]);

        // Chỉ thay bộ ảnh nếu Client gửi trường images
        if (Array.isArray(data.images)) {

            await saveImages(
                conn,
                id,
                data.images,
                data.image
            );
        }

        await conn.commit();

    } catch (err) {

        await conn.rollback();
        throw err;

    } finally {

        conn.release();
    }

    return findById(id);
}

// ==========================================
// 9. XÓA SẢN PHẨM
// ==========================================

export async function remove(id) {

    const [result] = await pool.query(
        "DELETE FROM products WHERE id = ?",
        [id]
    );

    return result.affectedRows > 0;
}