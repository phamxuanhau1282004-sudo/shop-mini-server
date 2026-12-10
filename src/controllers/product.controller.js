
// Import toàn bộ hàm của Product Model
import * as Product from "../models/product.model.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// ==========================================
// 1. GET - LẤY DANH SÁCH SẢN PHẨM
// ==========================================

export async function getAll(req, res) {

    // Lấy dữ liệu query đã được Zod kiểm tra
    const query = req.valid.query;

    // Gọi Model truy vấn danh sách sản phẩm
    const result = await Product.findAll(query);

    // Trả kết quả phân trang dưới dạng JSON
    return res.status(200).json(result);

}

// ==========================================
// 2. GET - LẤY SẢN PHẨM THEO ID
// ==========================================

export async function getById(req, res) {

    // Lấy ID đã được kiểm tra
    const id = req.valid.params.id;

    // Gọi Model tìm sản phẩm
    const product = await Product.findById(id);

    // Kiểm tra sản phẩm có tồn tại không
    if (!product) {

        // Ném lỗi HTTP 404
        throw new HttpError(
            404,
            "Không tìm thấy sản phẩm"
        );

    }

    // Trả thông tin sản phẩm
    return res.status(200).json(product);

}

// ==========================================
// 3. POST - THÊM SẢN PHẨM
// ==========================================

export async function create(req, res) {

    // Lấy Body đã được Zod kiểm tra
    const data = req.valid.body;

    // Gọi Model thêm sản phẩm vào MySQL
    const product = await Product.create(data);

    // Trả HTTP 201 Created
    return res.status(201).json(product);

}

// ==========================================
// 4. PUT - CẬP NHẬT SẢN PHẨM
// ==========================================

export async function update(req, res) {

    // Lấy ID sản phẩm đã được kiểm tra
    const id = req.valid.params.id;

    // Lấy dữ liệu cập nhật đã được kiểm tra
    const data = req.valid.body;

    // Gọi Model cập nhật sản phẩm
    const product = await Product.update(id, data);

    // Kiểm tra kết quả cập nhật
    if (!product) {

        // Ném lỗi nếu sản phẩm không tồn tại
        throw new HttpError(
            404,
            "Không tìm thấy sản phẩm"
        );

    }

    // Trả sản phẩm sau khi cập nhật
    return res.status(200).json(product);

}

// ==========================================
// 5. DELETE - XÓA SẢN PHẨM
// ==========================================

export async function remove(req, res) {

    // Lấy ID sản phẩm
    const id = req.valid.params.id;

    // Gọi Model xóa sản phẩm khỏi MySQL
    const deleted = await Product.remove(id);

    // Kiểm tra kết quả xóa
    if (!deleted) {

        // Ném lỗi HTTP 404
        throw new HttpError(
            404,
            "Không tìm thấy sản phẩm"
        );

    }

    // Trả HTTP 204 và không có Response Body
    return res.status(204).end();

}
