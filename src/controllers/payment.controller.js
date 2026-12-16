// Import Payment Model
import * as Payment from "../models/payment.model.js";

// Import cấu hình payOS
import { getPayOS } from "../config/payos.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";


// ==========================================
// 1. TẠO LINK THANH TOÁN
// ==========================================

export async function createLink(req, res) {

    const result = await Payment.createPaymentLink(
        req.valid.params.id,
        req.user
    );

    return res.status(200).json(result);

}


// ==========================================
// 2. KIỂM TRA THANH TOÁN
// ==========================================

export async function sync(req, res) {

    const order = await Payment.syncPayment(
        req.valid.params.id,
        req.user
    );

    return res.status(200).json(order);

}


// ==========================================
// 3. HỦY THANH TOÁN
// ==========================================

export async function cancel(req, res) {

    const order = await Payment.cancelPayment(
        req.valid.params.id,
        req.user
    );

    return res.status(200).json(order);

}


// ==========================================
// 4. WEBHOOK PAYOS
// ==========================================

export async function webhook(req, res) {

    let data;

    // Kiểm tra chữ ký Webhook
    try {

        data = await getPayOS().webhooks.verify(
            req.body
        );

    } catch {

        throw new HttpError(
            400,
            "Webhook không hợp lệ"
        );

    }

    // Kiểm tra dữ liệu đã được xác minh
    if (data.code !== "00" || data.currency !== "VND") {

        return res.status(200).json({
            success: true
        });

    }

    // Tìm đơn hàng theo mã giao dịch
    const payment = await Payment.findByOrderCode(
        data.orderCode
    );

    // Bỏ qua giao dịch mẫu dùng để xác nhận Webhook
    if (!payment) {

        return res.status(200).json({
            success: true
        });

    }

    // Đối soát bằng API payOS
    await Payment.syncPayment(
        payment.orderId,
        null,
        data.paymentLinkId
    );

    return res.status(200).json({
        success: true
    });

}