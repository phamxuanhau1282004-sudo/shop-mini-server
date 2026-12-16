// Import Model danh mục
import * as Category
    from "../models/admin-category.model.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// GET - Danh sách danh mục
export async function getAll(req, res) {

    const categories = await Category.findAll();

    return res.json(categories);
}

// GET - Chi tiết danh mục
export async function getById(req, res) {

    const category = await Category.findById(
        req.valid.params.id
    );

    if (!category) {
        throw new HttpError(
            404,
            "Không tìm thấy danh mục"
        );
    }

    return res.json(category);
}

// POST - Thêm danh mục
export async function create(req, res) {

    const category = await Category.create(
        req.valid.body
    );

    return res.status(201).json(category);
}

// PUT - Cập nhật danh mục
export async function update(req, res) {

    const category = await Category.update(
        req.valid.params.id,
        req.valid.body
    );

    return res.json(category);
}

// DELETE - Xóa danh mục
export async function remove(req, res) {

    await Category.remove(
        req.valid.params.id
    );

    return res.status(204).end();
}