// Import Model sản phẩm
import * as Product
    from "../models/product.model.js";

// Import lớp lỗi HTTP
import { HttpError }
    from "../utils/HttpError.js";

// GET - Danh sách sản phẩm
export async function getAll(req, res) {

    const result = await Product.findAll(
        req.valid.query
    );

    return res.json(result);
}

// GET - Chi tiết sản phẩm
export async function getById(req, res) {

    const product = await Product.findById(
        req.valid.params.id
    );

    if (!product) {
        throw new HttpError(
            404,
            "Không tìm thấy sản phẩm"
        );
    }

    return res.json(product);
}

// POST - Thêm sản phẩm
export async function create(req, res) {

    try {

        const product = await Product.create(
            req.valid.body
        );

        return res.status(201).json(product);

    } catch (err) {

        if (
            err.code === "ER_NO_REFERENCED_ROW_2"
        ) {
            throw new HttpError(
                400,
                "Danh mục không tồn tại"
            );
        }

        throw err;
    }
}

// PUT - Cập nhật sản phẩm
export async function update(req, res) {

    try {

        const product = await Product.update(
            req.valid.params.id,
            req.valid.body
        );

        if (!product) {
            throw new HttpError(
                404,
                "Không tìm thấy sản phẩm"
            );
        }

        return res.json(product);

    } catch (err) {

        if (
            err.code === "ER_NO_REFERENCED_ROW_2"
        ) {
            throw new HttpError(
                400,
                "Danh mục không tồn tại"
            );
        }

        throw err;
    }
}

// DELETE - Xóa sản phẩm
export async function remove(req, res) {

    try {

        const deleted = await Product.remove(
            req.valid.params.id
        );

        if (!deleted) {
            throw new HttpError(
                404,
                "Không tìm thấy sản phẩm"
            );
        }

        return res.status(204).end();

    } catch (err) {

        // Bảo vệ lịch sử đơn hàng
        if (
            err.code === "ER_ROW_IS_REFERENCED_2"
        ) {
            throw new HttpError(
                409,
                "Không thể xóa sản phẩm đã có trong đơn hàng"
            );
        }

        throw err;
    }
}