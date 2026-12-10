
// Import Pool kết nối MySQL
import pool from "../config/db.js";

// Khai báo hàm lấy toàn bộ danh mục
export async function findAll() {

    // Truy vấn ID và tên danh mục từ MySQL
    const [rows] = await pool.query(

        // Sắp xếp danh mục theo tên tăng dần
        "SELECT id, name FROM categories ORDER BY name"

    );

    // Trả danh sách danh mục
    return rows;

}
