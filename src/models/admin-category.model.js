// Import Pool kết nối MySQL
import pool from "../config/db.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// Các trường dữ liệu danh mục
const CATEGORY_FIELDS = `
    c.id,
    c.name,
    c.image_url AS image,
    c.description,
    c.created_at AS createdAt,
    c.updated_at AS updatedAt,
    (
        SELECT COUNT(*)
        FROM products p
        WHERE p.category_id = c.id
    ) AS productCount
`;

// ==========================================
// 1. LẤY DANH SÁCH DANH MỤC
// ==========================================

export async function findAll() {

    const [rows] = await pool.query(`
        SELECT ${CATEGORY_FIELDS}
        FROM categories c
        ORDER BY c.id DESC
    `);

    return rows;
}

// ==========================================
// 2. LẤY CHI TIẾT DANH MỤC
// ==========================================

export async function findById(id) {

    const [rows] = await pool.query(`
        SELECT ${CATEGORY_FIELDS}
        FROM categories c
        WHERE c.id = ?
    `, [id]);

    return rows[0];
}

// ==========================================
// 3. THÊM DANH MỤC
// ==========================================

export async function create(data) {

    try {

        const [result] = await pool.query(`
            INSERT INTO categories (
                name,
                image_url,
                description
            )
            VALUES (?, ?, ?)
        `, [
            data.name,
            data.image || null,
            data.description || null
        ]);

        return findById(result.insertId);

    } catch (err) {

        // Tên danh mục bị trùng
        if (err.code === "ER_DUP_ENTRY") {
            throw new HttpError(
                409,
                "Tên danh mục đã tồn tại"
            );
        }

        throw err;
    }
}

// ==========================================
// 4. CẬP NHẬT DANH MỤC
// ==========================================

export async function update(id, data) {

    try {

        await pool.query(`
            UPDATE categories
            SET
                name = ?,
                image_url = ?,
                description = ?
            WHERE id = ?
        `, [
            data.name,
            data.image || null,
            data.description || null,
            id
        ]);

        const category = await findById(id);

        if (!category) {
            throw new HttpError(
                404,
                "Không tìm thấy danh mục"
            );
        }

        return category;

    } catch (err) {

        if (err.code === "ER_DUP_ENTRY") {
            throw new HttpError(
                409,
                "Tên danh mục đã tồn tại"
            );
        }

        throw err;
    }
}

// ==========================================
// 5. XÓA DANH MỤC
// ==========================================

export async function remove(id) {

    try {

        const [result] = await pool.query(`
            DELETE FROM categories
            WHERE id = ?
        `, [id]);

        if (result.affectedRows === 0) {
            throw new HttpError(
                404,
                "Không tìm thấy danh mục"
            );
        }

    } catch (err) {

        // Không cho xóa danh mục còn sản phẩm
        if (
            err.code === "ER_ROW_IS_REFERENCED_2"
        ) {
            throw new HttpError(
                409,
                "Không thể xóa danh mục đang chứa sản phẩm"
            );
        }

        throw err;
    }
}