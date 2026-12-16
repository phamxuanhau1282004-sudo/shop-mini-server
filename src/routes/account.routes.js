// Import Router
import { Router } from "express";

// Import thư viện upload
import multer from "multer";

// Import giới hạn request
import { rateLimit } from "express-rate-limit";

// Import Controller
import * as accountController
    from "../controllers/account.controller.js";

// Import middleware xác thực
import { requireAuth }
    from "../middlewares/auth.js";

// Import middleware kiểm tra dữ liệu
import { validate }
    from "../middlewares/validate.js";

// Import lớp lỗi HTTP
import { HttpError }
    from "../utils/HttpError.js";

// Import Validator
import {
    profileSchema,
    changePasswordSchema
} from "../validators/account.schema.js";

// Khởi tạo Router
const router = Router();

// Cấu hình upload ảnh tối đa 5 MB
const upload = multer({

    storage: multer.memoryStorage(),

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }

});

// Giới hạn số lần đổi mật khẩu
const passwordLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    message: {
        message: "Thử quá nhiều lần, vui lòng đợi 15 phút"
    }

});

// Middleware xử lý upload lỗi
const uploadAvatar = (req, res, next) => {

    upload.single("avatar")(req, res, (err) => {

        if (!err) return next();

        if (err.code === "LIMIT_FILE_SIZE") {

            return next(new HttpError(
                413,
                "Ảnh không được vượt quá 5 MB"
            ));

        }

        return next(new HttpError(
            400,
            "Không thể tải ảnh lên"
        ));

    });

};

// Tất cả API yêu cầu đăng nhập
router.use(requireAuth);

// Cập nhật thông tin cá nhân
router.patch(
    "/profile",
    validate(profileSchema),
    accountController.updateProfile
);

// Đổi mật khẩu
router.put(
    "/password",
    passwordLimiter,
    validate(changePasswordSchema),
    accountController.changePassword
);

// Cập nhật ảnh đại diện
router.post(
    "/avatar",
    uploadAvatar,
    accountController.uploadAvatar
);

// Xuất Router
export default router;