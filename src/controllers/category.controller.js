
// Import danh sách sản phẩm hiện tại
import { products } from "../data/products.js";

// ==========================================
// GET /api/categories
// LẤY DANH SÁCH DANH MỤC
// ==========================================

export function getCategories(req, res) {

    // Lấy tên danh mục từ từng sản phẩm
    const categoryNames = products.map(
        (product) => product.category
    );

    // Sử dụng Set để loại bỏ danh mục trùng lặp
    const uniqueCategories = new Set(
        categoryNames
    );

    // Chuyển Set thành mảng
    const result = [...uniqueCategories];

    // Trả danh sách danh mục và HTTP 200
    return res.status(200).json(result);
}
