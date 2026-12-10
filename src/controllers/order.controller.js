
// Import toàn bộ Order Model
import * as Order from "../models/order.model.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// ==========================================
// 1. POST - TẠO ĐƠN HÀNG
// ==========================================

export async function create(req, res) {

    // Lấy dữ liệu đặt hàng đã được kiểm tra
    const data = req.valid.body;

    // Gọi Model tạo đơn hàng bằng Transaction
    const order = await Order.create(data);

    // Trả HTTP 201 Created và thông tin đơn hàng
    return res.status(201).json(order);

}

// ==========================================
// 2. GET - CHI TIẾT ĐƠN HÀNG
// ==========================================

export async function getById(req, res) {

    // Lấy ID đơn hàng đã được kiểm tra
    const id = req.valid.params.id;

    // Gọi Model tìm đơn hàng
    const order = await Order.findById(id);

    // Kiểm tra đơn hàng có tồn tại không
    if (!order) {

        // Ném lỗi HTTP 404
        throw new HttpError(
            404,
            "Không tìm thấy đơn hàng"
        );

    }

    // Trả thông tin chi tiết đơn hàng
    return res.status(200).json(order);

}

// Khai báo hàm lấy danh sách đơn hàng
export async function getAll(req, res) {

    // Lấy query đã được Zod kiểm tra
    const query = req.valid.query;

    // Gọi Model truy vấn danh sách đơn hàng
    const orders = await Order.findAll(query);

    // Trả danh sách đơn hàng với HTTP 200
    return res.status(200).json(orders);

}

// Khai báo hàm cập nhật trạng thái đơn hàng
export async function updateStatus(req, res) {

    // Lấy ID đơn hàng đã được kiểm tra
    const id = req.valid.params.id;

    // Lấy trạng thái mới đã được kiểm tra
    const { status } = req.valid.body;

    // Gọi Model cập nhật trạng thái bằng Transaction
    const order = await Order.updateStatus(id, status);

    // Trả thông tin đơn hàng đã cập nhật
    return res.status(200).json(order);

}
