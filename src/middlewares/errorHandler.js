
// ==========================================
// 1. XỬ LÝ ĐƯỜNG DẪN KHÔNG TỒN TẠI
// ==========================================

export function notFound(req, res) {

    // Trả mã HTTP 404
    return res.status(404).json({

        // Hiển thị phương thức và URL không tìm thấy
        message: `Không tìm thấy ${req.method} ${req.originalUrl}`

    });

}

// ==========================================
// 2. MIDDLEWARE XỬ LÝ LỖI TẬP TRUNG
// ==========================================

// Middleware xử lý lỗi phải có đủ 4 tham số
export function errorHandler(err, req, res, next) {

    // Nếu Response đã được gửi thì chuyển lỗi tiếp
    if (res.headersSent) {

        // Chuyển cho cơ chế xử lý lỗi của Express
        return next(err);

    }

    // Kiểm tra lỗi khóa ngoại không tồn tại
    if (err.code === "ER_NO_REFERENCED_ROW_2") {

        // Trả lỗi dữ liệu tham chiếu không hợp lệ
        return res.status(400).json({

            // Ví dụ categoryId không tồn tại
            message: "Dữ liệu tham chiếu không tồn tại (ví dụ: sai categoryId)"

        });

    }

    // Kiểm tra dữ liệu đang được bảng khác sử dụng
    if (err.code === "ER_ROW_IS_REFERENCED_2") {

        // Trả mã HTTP 409 Conflict
        return res.status(409).json({

            // Không cho phép xóa sản phẩm đã có đơn hàng
            message: "Không xóa được vì dữ liệu đang được sử dụng (ví dụ: đã có đơn hàng)"

        });

    }

    // Kiểm tra lỗi trùng dữ liệu
    if (err.code === "ER_DUP_ENTRY") {

        // Trả mã HTTP 409
        return res.status(409).json({

            // Thông báo dữ liệu bị trùng
            message: "Dữ liệu bị trùng"

        });

    }

    // Kiểm tra lỗi JSON sai cú pháp
    if (err.type === "entity.parse.failed") {

        // Trả lỗi 400 dưới dạng JSON
        return res.status(400).json({

            // Thông báo nội dung JSON không hợp lệ
            message: "JSON không hợp lệ"

        });

    }

    // Lấy mã HTTP từ lỗi, mặc định là 500
    const status = err.status || 500;

    // Nếu là lỗi Server thì ghi log ra Terminal
    if (status >= 500) {

        // Hiển thị lỗi để lập trình viên kiểm tra
        console.error(err);

    }

    // Trả phản hồi lỗi cho Client
    return res.status(status).json({

        // Không tiết lộ lỗi nội bộ của Server
        message: status >= 500
            ? "Lỗi máy chủ, vui lòng thử lại sau"
            : err.message

    });

}
