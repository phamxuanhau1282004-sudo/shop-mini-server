// Import Pool kết nối MySQL
import pool from "../config/db.js";

// Import User Model hiện có
import * as User from "./user.model.js";

// Import lớp lỗi HTTP
import { HttpError } from "../utils/HttpError.js";

// ==========================================
// 1. TÌM TÀI KHOẢN THEO GOOGLE ID
// ==========================================

export async function findByGoogleId(googleId) {

    const [rows] = await pool.query(

        `SELECT id, role
         FROM users
         WHERE google_id = ?
         LIMIT 1`,

        [googleId]

    );

    return rows[0];

}

// ==========================================
// 2. KIỂM TRA EMAIL ĐÃ TỒN TẠI
// ==========================================

async function findExistingEmail(email) {

    const [rows] = await pool.query(

        `SELECT id
         FROM users
         WHERE email = ?
         LIMIT 1`,

        [email]

    );

    return rows[0];

}

// ==========================================
// 3. KIỂM TRA QUYỀN TÀI KHOẢN
// ==========================================

async function getCustomer(id) {

    // Lấy thông tin công khai của tài khoản
    const user = await User.findById(id);

    if (!user) {
        throw new HttpError(
            404,
            "Không tìm thấy tài khoản"
        );
    }

    // Không cho phép Admin đăng nhập Google
    if (user.role !== "customer") {
        throw new HttpError(
            403,
            "Tài khoản quản trị viên không hỗ trợ đăng nhập Google"
        );
    }

    return user;

}

// ==========================================
// 4. ĐĂNG NHẬP HOẶC TẠO TÀI KHOẢN GOOGLE
// ==========================================

export async function findOrCreateGoogleUser(data) {

    // Tìm tài khoản đã liên kết bằng Google ID
    const existingGoogleUser =
        await findByGoogleId(data.googleId);

    // Nếu đã có tài khoản thì đăng nhập
    if (existingGoogleUser) {

        return getCustomer(existingGoogleUser.id);

    }

    // Kiểm tra email đã được đăng ký trước đó
    const existingEmail =
        await findExistingEmail(data.email);

    // Không tự động liên kết tài khoản bằng email
    if (existingEmail) {

        throw new HttpError(
            409,
            "Email đã có tài khoản. Vui lòng đăng nhập bằng phương thức đã đăng ký."
        );

    }

    try {

        // Tạo tài khoản khách hàng Google mới
        const [result] = await pool.query(

            `INSERT INTO users (
                full_name,
                email,
                password_hash,
                role,
                google_id,
                avatar_url
            ) VALUES (?, ?, NULL, 'customer', ?, ?)`,

            [
                data.fullName,
                data.email,
                data.googleId,
                data.avatarUrl
            ]

        );

        // Trả thông tin tài khoản vừa tạo
        return getCustomer(result.insertId);

    } catch (err) {

        // Xử lý trường hợp hai request đăng nhập cùng lúc
        if (err.code === "ER_DUP_ENTRY") {

            const account =
                await findByGoogleId(data.googleId);

            if (account) {
                return getCustomer(account.id);
            }

            throw new HttpError(
                409,
                "Email đã được đăng ký"
            );

        }

        throw err;

    }

}