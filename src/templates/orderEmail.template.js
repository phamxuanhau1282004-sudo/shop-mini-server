// ==========================================
// 1. THÔNG TIN TỪNG LOẠI EMAIL
// ==========================================

const EVENTS = {

    order_placed: {

        title: "Đặt hàng thành công!",

        description:
            "Đơn hàng của bạn đã được tiếp nhận. Shop PXH sẽ sớm xử lý đơn hàng."

    },

    payment_paid: {

        title: "Thanh toán thành công!",

        description:
            "Shop PXH đã xác nhận nhận đủ tiền thanh toán cho đơn hàng."

    },

    order_confirmed: {

        title: "Đơn hàng đã được xác nhận",

        description:
            "Đơn hàng của bạn đang được chuẩn bị để giao hàng."

    },

    order_shipping: {

        title: "Đơn hàng đang được giao",

        description:
            "Đơn hàng của bạn đã chuyển sang quá trình giao hàng."

    },

    order_done: {

        title: "Đơn hàng đã hoàn thành",

        description:
            "Cảm ơn bạn đã mua sắm tại Shop PXH. Hẹn gặp lại bạn!"

    },

    order_cancelled: {

        title: "Thông báo hủy đơn hàng",

        description:
            "Đơn hàng của bạn đã được hủy trên hệ thống."

    }

};


// ==========================================
// 2. ĐỊNH DẠNG TIỀN
// ==========================================

function formatPrice(value) {

    return new Intl.NumberFormat("vi-VN", {

        style: "currency",

        currency: "VND"

    }).format(Number(value));

}


// ==========================================
// 3. ESCAPE HTML
// ==========================================

// Ngăn dữ liệu người dùng chèn HTML vào email
function escapeHtml(value) {

    return String(value ?? "")

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#39;");

}


// ==========================================
// 4. TẠO NỘI DUNG EMAIL
// ==========================================

export function createOrderEmail(eventType, data) {

    // Lấy thông tin sự kiện
    const event = EVENTS[eventType];

    if (!event) {

        throw new Error(
            "Loại email không hợp lệ"
        );

    }

    // Tiêu đề email
    const subject =
        `[Shop PXH] ${event.title} - Đơn hàng #${data.id}`;

    // Tên phương thức thanh toán
    const paymentMethod = {

        cod: "Thanh toán khi nhận hàng",

        payos: "Chuyển khoản payOS",

        sepay: "SePay"

    }[data.paymentMethod] || data.paymentMethod;

    // Tên trạng thái thanh toán
    const paymentStatus = {

        unpaid: "Chưa thanh toán",

        paid: "Đã thanh toán",

        refund_required: "Cần hoàn tiền",

        refunded: "Đã hoàn tiền"

    }[data.paymentStatus] || data.paymentStatus;

    // Tên trạng thái đơn hàng
    const orderStatus = {

        pending: "Chờ xác nhận",

        confirmed: "Đã xác nhận",

        shipping: "Đang giao",

        done: "Hoàn thành",

        cancelled: "Đã hủy"

    }[data.status] || data.status;

    // Tạo các dòng sản phẩm
    const productRows = data.items.map((item) => `

        <tr>

            <td style="padding:12px;border-bottom:1px solid #e2e8f0;">
                ${escapeHtml(item.name)}
            </td>

            <td style="padding:12px;text-align:right;border-bottom:1px solid #e2e8f0;">
                ${formatPrice(item.unitPrice)}
            </td>

            <td style="padding:12px;text-align:center;border-bottom:1px solid #e2e8f0;">
                ${Number(item.quantity)}
            </td>

            <td style="padding:12px;text-align:right;border-bottom:1px solid #e2e8f0;">
                ${formatPrice(item.unitPrice * item.quantity)}
            </td>

        </tr>

    `).join("");

    // Đường dẫn xem đơn hàng
    let orderUrl = "";

    try {

        const url = new URL(
            process.env.MAIL_PUBLIC_URL ||
            process.env.CLIENT_URL ||
            "http://localhost:5173"
        );

        if (
            url.protocol === "http:" ||
            url.protocol === "https:"
        ) {

            orderUrl = new URL(
                `/orders/${Number(data.id)}`,
                url
            ).href;

        }

    } catch {

        // Không hiển thị link nếu URL không hợp lệ

    }

    // Thông báo hoàn tiền nếu có
    const refundNotice =
        data.paymentStatus === "refund_required"
            ? `
                <p style="color:#b45309;">
                    Đơn hàng cần được đối soát và hoàn tiền.
                    Shop PXH sẽ tiếp tục xử lý.
                </p>
              `
            : "";

    // ==========================================
    // TEMPLATE HTML
    // ==========================================

    const html = `

        <!DOCTYPE html>

        <html lang="vi">

        <body style="
            margin:0;
            background:#f1f5f9;
            font-family:Arial,sans-serif;
            color:#0f172a;
        ">

            <div style="
                max-width:640px;
                margin:20px auto;
                background:#ffffff;
                border-radius:12px;
                overflow:hidden;
            ">

                <!-- Header email -->
                <div style="
                    background:#0f172a;
                    padding:24px;
                    text-align:center;
                    color:#ffffff;
                ">

                    <h1 style="margin:0;">
                        Shop
                        <span style="color:#60a5fa;">
                            PXH
                        </span>
                    </h1>

                    <p style="font-size:12px;color:#dbeafe;">
                        Mua sắm tiện lợi · Sản phẩm chất lượng
                    </p>

                </div>

                <!-- Nội dung email -->
                <div style="padding:24px;">

                    <h2 style="color:#2563eb;text-align:center;">
                        ${escapeHtml(event.title)}
                    </h2>

                    <p>
                        Xin chào
                        <strong>
                            ${escapeHtml(data.fullName)},
                        </strong>
                    </p>

                    <p style="line-height:1.7;">
                        ${escapeHtml(event.description)}
                    </p>

                    <!-- Thông tin đơn hàng -->
                    <div style="
                        padding:16px;
                        background:#f8fafc;
                        border-radius:8px;
                        margin:20px 0;
                    ">

                        <p>
                            Mã đơn hàng:
                            <strong>#${Number(data.id)}</strong>
                        </p>

                        <p>
                            Trạng thái đơn hàng:
                            <strong>
                                ${escapeHtml(orderStatus)}
                            </strong>
                        </p>

                        <p>
                            Phương thức thanh toán:
                            <strong>
                                ${escapeHtml(paymentMethod)}
                            </strong>
                        </p>

                        <p>
                            Trạng thái thanh toán:
                            <strong>
                                ${escapeHtml(paymentStatus)}
                            </strong>
                        </p>

                    </div>

                    ${refundNotice}

                    <!-- Chi tiết sản phẩm -->
                    <h3>Chi tiết đơn hàng</h3>

                    <table style="
                        width:100%;
                        border-collapse:collapse;
                        font-size:13px;
                    ">

                        <thead>

                            <tr style="background:#eff6ff;">

                                <th style="padding:12px;text-align:left;">
                                    Sản phẩm
                                </th>

                                <th style="padding:12px;">
                                    Đơn giá
                                </th>

                                <th style="padding:12px;">
                                    SL
                                </th>

                                <th style="padding:12px;">
                                    Thành tiền
                                </th>

                            </tr>

                        </thead>

                        <tbody>
                            ${productRows}
                        </tbody>

                    </table>

                    <!-- Tổng tiền -->
                    <p style="
                        text-align:right;
                        font-size:20px;
                        font-weight:bold;
                        color:#dc2626;
                    ">
                        Tổng tiền:
                        ${formatPrice(data.total)}
                    </p>

                    <!-- Nút xem đơn hàng -->
                    ${orderUrl ? `

                        <div style="text-align:center;margin:25px 0;">

                            <a href="${escapeHtml(orderUrl)}"
                               style="
                                    display:inline-block;
                                    background:#2563eb;
                                    color:#ffffff;
                                    padding:13px 25px;
                                    border-radius:8px;
                                    text-decoration:none;
                                    font-weight:bold;
                               ">

                                Xem chi tiết đơn hàng

                            </a>

                        </div>

                    ` : ""}

                </div>

                <!-- Footer email -->
                <div style="
                    background:#f8fafc;
                    padding:18px;
                    text-align:center;
                    font-size:12px;
                    color:#64748b;
                ">

                    <strong>Shop PXH</strong>

                    <p>
                        Đây là email thông báo tự động
                        về đơn hàng của bạn.
                    </p>

                </div>

            </div>

        </body>

        </html>

    `;

    // Phiên bản văn bản thuần
    const text = [

        event.title,

        `Xin chào ${data.fullName}`,

        event.description,

        `Mã đơn: #${data.id}`,

        `Trạng thái: ${orderStatus}`,

        `Thanh toán: ${paymentStatus}`,

        ...data.items.map(item =>
            `${item.name} x ${item.quantity}`
        ),

        `Tổng tiền: ${formatPrice(data.total)}`,

        orderUrl,

        "Shop PXH"

    ].join("\n");

    return {
        subject,
        html,
        text
    };

}