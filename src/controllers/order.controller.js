// Import toàn bộ Order Model
import * as Order from "../models/order.model.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

import { getPayOS } from "../config/payos.js";

import * as Payment from "../models/payment.model.js";

// ==========================================
// 1. POST - TẠO ĐƠN HÀNG
// LAB 8 - GẮN ĐƠN HÀNG VỚI TÀI KHOẢN
// ==========================================

export async function create(req, res) {

    // Lấy dữ liệu đặt hàng đã được kiểm tra
    const data = req.valid.body;

    // Kiểm tra payOS đã được cấu hình chưa
    if (data.paymentMethod === "payos") {

        getPayOS();

    }

    // Lấy ID tài khoản từ Middleware xác thực
    const userId = Number(req.user.id);

    // Gọi Model tạo đơn hàng bằng Transaction
    const order = await Order.create({

        // Sao chép thông tin đặt hàng từ Client
        ...data,

        // Gắn ID tài khoản đang đăng nhập
        // Không sử dụng userId do Client gửi lên
        userId

    });

    // Trả HTTP 201 Created và thông tin đơn hàng
    return res.status(201).json(order);

}


// ==========================================
// 2. GET - CHI TIẾT ĐƠN HÀNG
// LAB 8 - KIỂM TRA QUYỀN SỞ HỮU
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

    // Kiểm tra tài khoản hiện tại có phải Admin không
    const isAdmin = req.user.role === "admin";

    // Kiểm tra đơn hàng có thuộc người dùng hiện tại không
    const isOwner =
        Number(order.userId) === Number(req.user.id);

    // Từ chối nếu không phải Admin và không phải chủ đơn
    if (!isAdmin && !isOwner) {

        // Trả 404 thay vì tiết lộ đơn hàng người khác
        throw new HttpError(
            404,
            "Không tìm thấy đơn hàng"
        );

    }

    // Trả thông tin chi tiết đơn hàng
    return res.status(200).json(order);

}


// ==========================================
// 3. GET - DANH SÁCH TẤT CẢ ĐƠN HÀNG
// KẾ THỪA BÀI TẬP VỀ NHÀ LAB 6
// CHỈ ADMIN ĐƯỢC TRUY CẬP
// ==========================================

export async function getAll(req, res) {

    // Lấy query đã được Zod kiểm tra
    const query = req.valid.query;

    // Gọi Model truy vấn danh sách đơn hàng
    const orders = await Order.findAll(query);

    // Trả danh sách đơn hàng với HTTP 200
    return res.status(200).json(orders);

}


// ==========================================
// 4. GET - ĐƠN HÀNG CỦA TÔI
// LAB 8 - LẤY ĐƠN THEO TÀI KHOẢN
// ==========================================

export async function getMine(req, res) {

    // Lấy ID tài khoản đã được xác thực
    const userId = req.user.id;

    // Gọi Model lấy đơn hàng của tài khoản
    const orders = await Order.findByUser(userId);

    // Trả danh sách đơn hàng với HTTP 200
    return res.status(200).json(orders);

}


// ==========================================
// 5. PATCH - CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
// KẾ THỪA BÀI TẬP VỀ NHÀ LAB 6
// CHỈ ADMIN ĐƯỢC TRUY CẬP
// ==========================================

export async function updateStatus(req, res) {

    const id = req.valid.params.id;

    const { status } = req.valid.body;

    // Lấy thông tin đơn hàng
    const current = await Order.findById(id);

    if (!current) {

        throw new HttpError(
            404,
            "Không tìm thấy đơn hàng"
        );

    }

    // Hủy đơn payOS chưa thanh toán
    if (
        status === "cancelled" &&
        current.paymentMethod === "payos" &&
        current.paymentStatus !== "paid" &&
        current.status !== "cancelled"
    ) {

        const order = await Payment.cancelPayment(
            id,
            req.user
        );

        return res.status(200).json(order);

    }

    // Các trường hợp còn lại
    const order = await Order.updateStatus(
        id,
        status
    );

    return res.status(200).json(order);

}