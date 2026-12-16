// Import thư viện bảo mật mật khẩu
import bcrypt from "bcryptjs";

// Import thư viện xử lý hình ảnh
import sharp from "sharp";

// Import các công cụ xử lý file
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
    mkdir,
    writeFile,
    unlink
} from "node:fs/promises";

// Import Model người dùng
import * as User from "../models/user.model.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";


// ==========================================
// 1. CẬP NHẬT THÔNG TIN CÁ NHÂN
// ==========================================

export async function updateProfile(req, res) {

    // Lấy ID từ tài khoản đã xác thực
    const userId = req.user.id;

    // Lấy dữ liệu đã được Zod kiểm tra
    const data = req.valid.body;

    // Cập nhật thông tin
    const user = await User.updateProfile(userId, data);

    return res.status(200).json(user);
}


// ==========================================
// 2. ĐỔI MẬT KHẨU
// ==========================================

export async function changePassword(req, res) {

    const {
        currentPassword,
        newPassword
    } = req.valid.body;

    // Lấy tài khoản cùng mật khẩu đã băm
    const account = await User.findByEmail(
        req.user.email
    );

    // Kiểm tra tài khoản có mật khẩu không
    if (!account?.passwordHash) {

        throw new HttpError(
            400,
            "Tài khoản chưa có mật khẩu để thay đổi"
        );

    }

    // Kiểm tra mật khẩu hiện tại
    const matched = await bcrypt.compare(
        currentPassword,
        account.passwordHash
    );

    if (!matched) {

        throw new HttpError(
            400,
            "Mật khẩu hiện tại không chính xác"
        );

    }

    // Kiểm tra mật khẩu mới khác mật khẩu cũ
    if (await bcrypt.compare(
        newPassword,
        account.passwordHash
    )) {

        throw new HttpError(
            400,
            "Mật khẩu mới phải khác mật khẩu hiện tại"
        );

    }

    // Băm mật khẩu mới
    const passwordHash = await bcrypt.hash(
        newPassword,
        10
    );

    // Cập nhật mật khẩu
    const updated = await User.updatePassword(
        req.user.id,
        account.passwordHash,
        passwordHash
    );

    if (!updated) {

        throw new HttpError(
            409,
            "Mật khẩu vừa được thay đổi. Vui lòng thử lại"
        );

    }

    return res.status(200).json({
        message: "Đổi mật khẩu thành công"
    });
}


// ==========================================
// 3. TẢI ẢNH ĐẠI DIỆN
// ==========================================

export async function uploadAvatar(req, res) {

    // Kiểm tra file đã được gửi chưa
    if (!req.file) {

        throw new HttpError(
            400,
            "Vui lòng chọn hình ảnh"
        );

    }

    let image;

    try {

        // Kiểm tra và chuyển ảnh sang WebP
        image = await sharp(req.file.buffer, {
            limitInputPixels: 20_000_000
        })
            .rotate()
            .resize(256, 256, {
                fit: "cover"
            })
            .webp({
                quality: 85
            })
            .toBuffer();

    } catch {

        throw new HttpError(
            400,
            "Hình ảnh không hợp lệ"
        );

    }

    // Thư mục lưu trữ ảnh đại diện
    const uploadDir = path.resolve(
        "uploads",
        "avatars"
    );

    // Tạo thư mục nếu chưa tồn tại
    await mkdir(uploadDir, {
        recursive: true
    });

    // Tạo tên file không trùng lặp
    const fileName = `${randomUUID()}.webp`;

    const filePath = path.join(
        uploadDir,
        fileName
    );

    // Đường dẫn Backend
    const baseUrl = (
        process.env.PUBLIC_BASE_URL ||
        "http://localhost:4000"
    ).replace(/\/+$/, "");

    // Đường dẫn ảnh công khai
    const avatarUrl =
        `${baseUrl}/uploads/avatars/${fileName}`;

    // Lưu hình ảnh
    await writeFile(filePath, image);

    try {

        // Cập nhật ảnh vào MySQL
        const user = await User.updateAvatar(
            req.user.id,
            avatarUrl
        );

        if (!user) {
            throw new HttpError(
                404,
                "Không tìm thấy tài khoản"
            );
        }

        return res.status(200).json(user);

    } catch (err) {

        // Dọn file nếu không lưu thành công vào CSDL
        await unlink(filePath).catch(() => {});

        throw err;

    }
}