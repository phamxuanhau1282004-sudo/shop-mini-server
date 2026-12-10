
// Khai báo lớp HttpError kế thừa lớp Error của JavaScript
export class HttpError extends Error {

    // Hàm khởi tạo nhận mã HTTP và thông báo lỗi
    constructor(status, message) {

        // Gọi constructor của lớp Error cha
        super(message);

        // Lưu mã trạng thái HTTP
        this.status = status;

    }
}
