
// Import Zod để kiểm tra thông tin đặt hàng
import { z } from "zod";

// Khai báo cấu trúc dữ liệu đặt hàng
export const orderSchema = z.object({

    // Họ tên khách hàng từ 2 đến 100 ký tự
    customerName: z.string()
        .trim()
        .min(2, "Họ tên tối thiểu 2 ký tự")
        .max(100),

    // Số điện thoại gồm 10 số và bắt đầu bằng 0
    phone: z.string()
        .trim()
        .regex(
            /^0\d{9}$/,
            "Số điện thoại gồm 10 số, bắt đầu bằng 0"
        ),

    // Địa chỉ từ 5 đến 255 ký tự
    address: z.string()
        .trim()
        .min(5, "Địa chỉ quá ngắn")
        .max(255),

    // Phương thức thanh toán
    paymentMethod: z.enum([
        "cod",
        "payos"
    ]).default("cod"),

    // Danh sách sản phẩm trong giỏ hàng
    items: z.array(

        // Kiểm tra từng sản phẩm trong giỏ hàng
        z.object({

            // ID sản phẩm phải là số nguyên dương
            productId: z.coerce.number()
                .int()
                .positive(),

            // Số lượng mua từ 1 đến 99
            quantity: z.coerce.number()
                .int()
                .min(1, "Số lượng tối thiểu là 1")
                .max(99)

        })

    // Giỏ hàng phải có ít nhất một sản phẩm
    ).min(1, "Giỏ hàng đang trống")

});

// Khai báo danh sách trạng thái đơn hàng hợp lệ
export const orderStatusEnum = z.enum([

    // Đơn hàng đang chờ xác nhận
    "pending",

    // Đơn hàng đã được xác nhận
    "confirmed",

    // Đơn hàng đang giao
    "shipping",

    // Đơn hàng đã hoàn thành
    "done",

    // Đơn hàng đã bị hủy
    "cancelled"

]);

// Schema kiểm tra query danh sách đơn hàng
export const orderQuerySchema = z.object({

    // Trạng thái đơn hàng không bắt buộc
    status: orderStatusEnum.optional()

});


// Khai báo schema kiểm tra cập nhật trạng thái
export const updateOrderStatusSchema = z.object({

    // Trạng thái phải thuộc danh sách cho phép
    status: orderStatusEnum

// Không cho phép gửi thêm thuộc tính ngoài status
}).strict();
