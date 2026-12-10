
// Khai báo Middleware kiểm tra dữ liệu bằng Zod
// schema là bộ quy tắc kiểm tra
// source xác định dữ liệu nằm ở body, query hoặc params
export const validate =
    (schema, source = "body") =>
    (req, res, next) => {

        // Kiểm tra dữ liệu theo schema tương ứng
        const result = schema.safeParse(req[source]);

        // Kiểm tra dữ liệu có hợp lệ không
        if (!result.success) {

            // Trả HTTP 400 nếu dữ liệu không hợp lệ
            return res.status(400).json({

                // Thông báo lỗi chung
                message: "Dữ liệu không hợp lệ",

                // Tạo danh sách lỗi theo từng trường
                errors: result.error.issues.map((i) => ({

                    // Tên trường dữ liệu bị lỗi
                    field: i.path.join("."),

                    // Nội dung chi tiết của lỗi
                    message: i.message

                }))

            });

        }

        // Lưu dữ liệu đã kiểm tra vào req.valid
        req.valid = {

            // Giữ lại dữ liệu đã kiểm tra trước đó
            ...req.valid,

            // Lưu dữ liệu theo body, query hoặc params
            [source]: result.data

        };

        // Chuyển sang Middleware hoặc Controller tiếp theo
        next();

    };
