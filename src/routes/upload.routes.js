// Import thư viện cần thiết
import { Router } from "express";
import multer from "multer";
import sharp from "sharp";

// Quản lý file và thư mục
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Import middleware phân quyền
import {
    requireAuth,
    requireRole
} from "../middlewares/auth.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// Khởi tạo Router
const router = Router();

// Đường dẫn thư mục uploads
const uploadDir = fileURLToPath(
    new URL("../../uploads/", import.meta.url)
);

// ==========================================
// 1. CẤU HÌNH MULTER
// ==========================================

const upload = multer({

    // Nhận file vào bộ nhớ trước khi xử lý
    storage: multer.memoryStorage(),

    // Giới hạn kích thước file
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 0
    },

    // Chỉ chấp nhận các loại ảnh quy định
    fileFilter(req, file, cb) {

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.mimetype)) {
            return cb(
                new HttpError(
                    400,
                    "Chỉ chấp nhận ảnh JPG, PNG hoặc WebP"
                )
            );
        }

        cb(null, true);
    }
});

// Chỉ nhận một file với tên trường image
const uploadSingle = upload.single("image");

// ==========================================
// 2. API TẢI HÌNH ẢNH
// ==========================================

router.post(
    "/image",

    // Chỉ Admin được tải ảnh
    requireAuth,
    requireRole("admin"),

    // Xử lý lỗi Multer
    (req, res, next) => {

        uploadSingle(req, res, (err) => {

            // Kiểm tra lỗi dung lượng
            if (err?.code === "LIMIT_FILE_SIZE") {
                return next(
                    new HttpError(
                        400,
                        "Hình ảnh không được vượt quá 5 MB"
                    )
                );
            }

            // Xử lý lỗi upload khác
            if (err instanceof multer.MulterError) {
                return next(
                    new HttpError(
                        400,
                        "Dữ liệu tải ảnh không hợp lệ"
                    )
                );
            }

            next(err);
        });
    },

    // Xử lý hình ảnh
    async (req, res) => {

        if (!req.file) {
            throw new HttpError(
                400,
                "Vui lòng chọn hình ảnh"
            );
        }

        let imageBuffer;

        try {

            // Khởi tạo bộ xử lý ảnh
            const image = sharp(req.file.buffer, {
                limitInputPixels: 16000000
            });

            // Đọc định dạng thực tế
            const metadata = await image.metadata();

            // Không chỉ tin vào phần mở rộng của file
            if (
                !["jpeg", "png", "webp"]
                    .includes(metadata.format)
            ) {
                throw new Error("Invalid image");
            }

            // Xử lý và chuyển ảnh sang WebP
            imageBuffer = await image
                .rotate()
                .resize({
                    width: 1200,
                    height: 1200,
                    fit: "inside",
                    withoutEnlargement: true
                })
                .webp({
                    quality: 85
                })
                .toBuffer();

        } catch {

            throw new HttpError(
                400,
                "File ảnh không hợp lệ hoặc kích thước quá lớn"
            );
        }

        // Tạo thư mục nếu chưa tồn tại
        await mkdir(uploadDir, {
            recursive: true
        });

        // Tạo tên ảnh duy nhất
        const fileName = `${randomUUID()}.webp`;

        // Đường dẫn lưu ảnh
        const filePath = path.join(
            uploadDir,
            fileName
        );

        // Lưu hình ảnh đã xử lý
        await writeFile(
            filePath,
            imageBuffer
        );

        // Địa chỉ public của Backend
        const baseUrl =
            process.env.PUBLIC_BASE_URL ||
            "http://localhost:4000";

        // Tạo URL hình ảnh
        const imageUrl = new URL(
            `/uploads/${fileName}`,
            baseUrl
        ).href;

        // Trả đường dẫn cho Frontend
        return res.status(201).json({
            url: imageUrl
        });
    }
);

export default router;