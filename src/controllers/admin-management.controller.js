// Import Model
import * as Management
    from "../models/admin-management.model.js";

// Import lớp lỗi HTTP
import { HttpError }
    from "../utils/HttpError.js";

// ==========================================
// 1. LẤY DANH SÁCH ĐƠN HÀNG
// ==========================================

export async function getOrders(req, res) {

    // Lấy danh sách đơn hàng từ Model
    const result = await Management.findOrders(
        req.valid.query
    );

    // Trả kết quả về Frontend
    return res.json(result);

}

// ==========================================
// 2. LẤY CHI TIẾT ĐƠN HÀNG
// ==========================================

export async function getOrderById(req, res) {

    const order = await Management.findOrderById(
        req.valid.params.id
    );

    // Kiểm tra đơn hàng tồn tại
    if (!order) {

        throw new HttpError(
            404,
            "Không tìm thấy đơn hàng"
        );

    }

    return res.json(order);

}

// ==========================================
// 3. LẤY DANH SÁCH KHÁCH HÀNG
// ==========================================

export async function getCustomers(req, res) {

    const result = await Management.findCustomers(
        req.valid.query
    );

    return res.json(result);

}

// ==========================================
// 4. LẤY CHI TIẾT KHÁCH HÀNG
// ==========================================

export async function getCustomerById(req, res) {

    const customer = await Management.findCustomerById(
        req.valid.params.id
    );

    // Kiểm tra khách hàng tồn tại
    if (!customer) {

        throw new HttpError(
            404,
            "Không tìm thấy khách hàng"
        );

    }

    return res.json(customer);

}