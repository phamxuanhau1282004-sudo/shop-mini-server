
// Import toàn bộ hàm của Category Model
import * as Category from "../models/category.model.js";

// Khai báo hàm lấy danh sách danh mục
export async function getAll(req, res) {

    // Truy vấn danh mục từ MySQL
    const categories = await Category.findAll();

    // Trả danh sách danh mục với HTTP 200
    return res.status(200).json(categories);

}
