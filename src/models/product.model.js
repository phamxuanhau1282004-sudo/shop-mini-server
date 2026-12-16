
// Import Pool kết nối MySQL
import pool from "../config/db.js";

// ==========================================
// 1. CÂU TRUY VẤN SẢN PHẨM DÙNG CHUNG
// ==========================================

// Khai báo câu SQL lấy thông tin sản phẩm và danh mục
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
    JOIN categories c ON c.id = p.category_id
`;

// ==========================================
// 2. CẤU HÌNH SẮP XẾP
// ==========================================

// Danh sách các kiểu sắp xếp được phép
const ORDER_BY = {

    // Sản phẩm mới nhất theo ID giảm dần
    newest: "p.id DESC",

    // Giá từ thấp đến cao
    price_asc: "p.price ASC, p.id ASC",

    // Giá từ cao đến thấp
    price_desc: "p.price DESC, p.id ASC"

};

// ==========================================
// 3. LẤY DANH SÁCH SẢN PHẨM
// ==========================================

// Nhận các tham số tìm kiếm, lọc và phân trang
export async function findAll({
    keyword,
    categoryId,
    sort = "newest",
    page = 1,
    limit = 12,
    // Mặc định hiển thị cả sản phẩm hết hàng
    inStockOnly = false
}) {

    // Mảng chứa các điều kiện WHERE
    const where = [];

    // Mảng chứa các giá trị truyền vào SQL
    const params = [];

    // Kiểm tra có từ khóa tìm kiếm không
    if (keyword) {

        // Thêm điều kiện tìm kiếm theo tên
        where.push("p.name LIKE ?");

        // Tìm từ khóa xuất hiện ở bất kỳ vị trí nào
        params.push(`%${keyword}%`);

    }

    // Kiểm tra có lọc danh mục không
    if (categoryId) {

        // Thêm điều kiện lọc theo ID danh mục
        where.push("p.category_id = ?");

        // Thêm ID danh mục vào tham số SQL
        params.push(categoryId);

    }
    // Kiểm tra người dùng chỉ muốn xem sản phẩm còn hàng
    if (inStockOnly) {

        // Chỉ lấy sản phẩm có tồn kho lớn hơn 0
        where.push("p.stock > 0");

    }
    // Ghép các điều kiện bằng AND
    const whereSql = where.length
        ? `WHERE ${where.join(" AND ")}`
        : "";

    // Tính số dòng cần bỏ qua khi phân trang
    const offset = (page - 1) * limit;

    // Lấy kiểu sắp xếp từ danh sách cho phép
    const orderBy = ORDER_BY[sort] || ORDER_BY.newest;

    // Truy vấn danh sách sản phẩm của trang hiện tại
    const [items] = await pool.query(

        // Câu truy vấn có tìm kiếm, lọc, sắp xếp, phân trang
        `${SELECT_PRODUCT}
         ${whereSql}
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`,

        // Truyền các tham số theo thứ tự dấu hỏi
        [...params, limit, offset]

    );

    // Đếm tổng số sản phẩm thỏa mãn bộ lọc
    const [[{ total }]] = await pool.query(

        // Câu truy vấn đếm số dòng
        `SELECT COUNT(*) AS total
         FROM products p
         ${whereSql}`,

        // Truyền các tham số điều kiện
        params

    );

    // Trả kết quả phân trang
    return {

        // Danh sách sản phẩm của trang hiện tại
        items,

        // Tổng số sản phẩm thỏa mãn điều kiện
        total,

        // Trang hiện tại
        page,

        // Tổng số trang, tối thiểu bằng 1
        totalPages: Math.max(
            1,
            Math.ceil(total / limit)
        )

    };

}

// ==========================================
// 4. TÌM SẢN PHẨM THEO ID
// ==========================================

export async function findById(id) {

    // Truy vấn sản phẩm theo khóa chính
    const [rows] = await pool.query(

        // Thêm điều kiện tìm kiếm ID
        `${SELECT_PRODUCT} WHERE p.id = ?`,

        // Truyền ID vào dấu hỏi
        [id]

    );

    // Trả sản phẩm đầu tiên hoặc undefined
    return rows[0];

}

// ==========================================
// 5. THÊM SẢN PHẨM
// ==========================================

export async function create(data) {

    // Thực hiện INSERT vào bảng products
    const [result] = await pool.query(

        // Khai báo các cột cần thêm dữ liệu
        `INSERT INTO products (
            name,
            price,
            image_url,
            description,
            stock,
            category_id
        ) VALUES (?, ?, ?, ?, ?, ?)`,

        // Truyền dữ liệu vào từng dấu hỏi
        [
            data.name,        // Tên sản phẩm
            data.price,       // Giá bán
            data.image,       // Đường dẫn ảnh
            data.description, // Mô tả
            data.stock,       // Tồn kho
            data.categoryId   // ID danh mục
        ]

    );

    // Lấy thông tin sản phẩm vừa được tạo
    return findById(result.insertId);

}

// ==========================================
// 6. CẬP NHẬT SẢN PHẨM
// ==========================================

export async function update(id, data) {

    // Thực hiện UPDATE trong MySQL
    const [result] = await pool.query(

        // Câu SQL cập nhật toàn bộ thông tin sản phẩm
        `UPDATE products
         SET
            name = ?,
            price = ?,
            image_url = ?,
            description = ?,
            stock = ?,
            category_id = ?
         WHERE id = ?`,

        // Truyền dữ liệu cập nhật
        [
            data.name,        // Tên mới
            data.price,       // Giá mới
            data.image,       // Ảnh mới
            data.description, // Mô tả mới
            data.stock,       // Tồn kho mới
            data.categoryId,  // Danh mục mới
            id                // ID sản phẩm cần sửa
        ]

    );

    // Kiểm tra không có sản phẩm nào được tìm thấy
    if (result.affectedRows === 0) {

        // Trả undefined nếu không tồn tại
        return undefined;

    }

    // Lấy thông tin sản phẩm sau khi cập nhật
    return findById(id);

}

// ==========================================
// 7. XÓA SẢN PHẨM
// ==========================================

export async function remove(id) {

    // Thực hiện DELETE sản phẩm theo ID
    const [result] = await pool.query(

        // Câu SQL xóa sản phẩm
        "DELETE FROM products WHERE id = ?",

        // Truyền ID sản phẩm cần xóa
        [id]

    );

    // Trả true nếu xóa thành công
    return result.affectedRows > 0;

}
