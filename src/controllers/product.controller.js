
// Import dữ liệu sản phẩm và hàm tạo ID
import {
    products,
    generateId
} from "../data/products.js";


// ==========================================
// 1. GET - LẤY DANH SÁCH SẢN PHẨM
// GET /api/products
// ==========================================

export function getAll(req, res) {

    // Lấy từ khóa và danh mục từ Query String
    const {
        keyword = "",
        category
    } = req.query;

    // Kiểm tra từ khóa phải là chuỗi
    if (typeof keyword !== "string") {

        // Trả lỗi nếu từ khóa không hợp lệ
        return res.status(400).json({
            message: "Keyword không hợp lệ"
        });
    }

    // Chuẩn hóa từ khóa thành chữ thường
    const kw = keyword.trim().toLowerCase();

    // Lọc danh sách sản phẩm
    const result = products.filter((p) => {

        // Kiểm tra tên sản phẩm chứa từ khóa
        const matchKeyword =
            p.name.toLowerCase().includes(kw);

        // Kiểm tra sản phẩm thuộc danh mục
        const matchCategory =
            !category || p.category === category;

        // Sản phẩm phải thỏa mãn cả hai điều kiện
        return matchKeyword && matchCategory;
    });

    // Trả danh sách sản phẩm và mã HTTP 200
    return res.status(200).json(result);
}


// ==========================================
// 2. GET - LẤY SẢN PHẨM THEO ID
// GET /api/products/:id
// ==========================================

export function getById(req, res) {

    // Lấy ID trên URL và chuyển sang kiểu số
    const id = Number(req.params.id);

    // Tìm sản phẩm có ID tương ứng
    const product = products.find(
        (p) => p.id === id
    );

    // Kiểm tra có tìm thấy sản phẩm không
    if (!product) {

        // Trả lỗi 404 nếu không tìm thấy
        return res.status(404).json({
            message: "Không tìm thấy sản phẩm"
        });
    }

    // Trả thông tin sản phẩm
    return res.status(200).json(product);
}


// ==========================================
// 3. POST - THÊM SẢN PHẨM
// POST /api/products
// ==========================================

export function create(req, res) {

    // Lấy dữ liệu JSON do Client gửi lên
    const {
        name,
        price,
        category,
        stock = 0
    } = req.body ?? {};

    // Kiểm tra dữ liệu đầu vào
    if (

        // Tên phải là chuỗi
        typeof name !== "string" ||

        // Tên không được rỗng
        !name.trim() ||

        // Giá phải là số nguyên
        !Number.isInteger(price) ||

        // Giá không được âm
        price < 0 ||

        // Danh mục phải là chuỗi
        typeof category !== "string" ||

        // Danh mục không được rỗng
        !category.trim() ||

        // Tồn kho phải là số nguyên
        !Number.isInteger(stock) ||

        // Tồn kho không được âm
        stock < 0
    ) {

        // Trả lỗi 400 nếu dữ liệu không hợp lệ
        return res.status(400).json({
            message: "Thiếu name, category hoặc price, stock không hợp lệ"
        });
    }

    // Khởi tạo đối tượng sản phẩm mới
    const product = {

        // Tạo ID tự động
        id: generateId(),

        // Lưu tên sản phẩm
        name: name.trim(),

        // Lưu giá bán
        price,

        // Lưu danh mục
        category: category.trim(),

        // Lưu tồn kho
        stock
    };

    // Thêm sản phẩm vào mảng dữ liệu
    products.push(product);

    // Trả HTTP 201 Created cùng sản phẩm mới
    return res.status(201).json(product);
}


// ==========================================
// 4. PUT - CẬP NHẬT SẢN PHẨM
// PUT /api/products/:id
// ==========================================

export function update(req, res) {

    // Lấy ID sản phẩm từ URL
    const id = Number(req.params.id);

    // Tìm vị trí sản phẩm trong mảng
    const index = products.findIndex(
        (p) => p.id === id
    );

    // Nếu không tìm thấy thì index bằng -1
    if (index === -1) {

        // Trả lỗi 404
        return res.status(404).json({
            message: "Không tìm thấy sản phẩm"
        });
    }

    // Kiểm tra dữ liệu cập nhật phải là object
    if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
    ) {

        // Trả lỗi 400 nếu body không hợp lệ
        return res.status(400).json({
            message: "Dữ liệu cập nhật không hợp lệ"
        });
    }

    // Gộp dữ liệu cũ và dữ liệu mới
    products[index] = {

        // Giữ lại dữ liệu sản phẩm cũ
        ...products[index],

        // Ghi đè các thuộc tính được gửi lên
        ...req.body,

        // Giữ nguyên ID ban đầu
        id: products[index].id
    };

    // Trả dữ liệu sản phẩm đã cập nhật
    return res.status(200).json(products[index]);
}


// ==========================================
// 5. DELETE - XÓA SẢN PHẨM
// DELETE /api/products/:id
// ==========================================

export function remove(req, res) {

    // Lấy ID sản phẩm cần xóa
    const id = Number(req.params.id);

    // Tìm vị trí sản phẩm trong mảng
    const index = products.findIndex(
        (p) => p.id === id
    );

    // Kiểm tra sản phẩm có tồn tại không
    if (index === -1) {

        // Trả lỗi 404 nếu không tìm thấy
        return res.status(404).json({
            message: "Không tìm thấy sản phẩm"
        });
    }

    // Xóa một phần tử tại vị trí index
    products.splice(index, 1);

    // Trả HTTP 204 No Content
    return res.status(204).end();
}
