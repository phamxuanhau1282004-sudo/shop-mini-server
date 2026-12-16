// Import Model
import * as Management
    from "../models/admin-management.model.js";

// Import lớp lỗi HTTP
import { HttpError }
    from "../utils/HttpError.js";

// Danh sách đơn hàng
export async function getOrders(req, res) {

    const result = await Management.findOrders(
        req.valid.query
    );

    return res.json(result);
}

// Chi tiết đơn hàng
export async function getOrderById(req, res) {

    const order = await Management.findOrderById(
        req.valid.params.id
    );

    if (!order) {
        throw new HttpError(
            404,
            "Không tìm thấy đơn hàng"
        );
    }

    return res.json(order);
}

// Danh sách khách hàng
export async function getCustomers(req, res) {

    const result =
        await Management.findCustomers(
            req.valid.query
        );

    return res.json(result);
}

// Chi tiết khách hàng
export async function getCustomerById(req, res) {

    const customer =
        await Management.findCustomerById(
            req.valid.params.id
        );

    if (!customer) {
        throw new HttpError(
            404,
            "Không tìm thấy khách hàng"
        );
    }

    return res.json(customer);
}