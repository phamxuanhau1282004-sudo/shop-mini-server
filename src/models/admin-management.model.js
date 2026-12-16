// Import Pool MySQL
import pool from "../config/db.js";

// Import Model đơn hàng hiện tại
import * as Order from "./order.model.js";

// ==========================================
// 1. CHUẨN HÓA TỪ KHÓA
// ==========================================

function searchPattern(keyword) {

    const text = keyword
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[!%_]/g, c => `!${c}`);

    return `%${text}%`;
}

// Hàm tạo kết quả phân trang
function paginate(items, total, page, limit) {

    return {
        items,
        total: Number(total),
        page,
        totalPages: Math.max(
            1,
            Math.ceil(Number(total) / limit)
        )
    };
}

// ==========================================
// 2. SQL ĐƠN HÀNG
// ==========================================

const ORDER_FIELDS = `
    o.id,
    o.user_id AS userId,
    o.customer_name AS customerName,
    o.phone,
    o.address,
    u.email,
    o.total,
    o.status,
    o.payment_method AS paymentMethod,
    o.payment_status AS paymentStatus,
    o.created_at AS createdAt
`;

const ORDER_SORT = {
    newest: "o.id DESC",
    oldest: "o.id ASC",
    total_asc: "o.total ASC, o.id DESC",
    total_desc: "o.total DESC, o.id DESC",
    name_asc: "o.customer_name ASC, o.id DESC",
    name_desc: "o.customer_name DESC, o.id DESC"
};

// ==========================================
// 3. LẤY DANH SÁCH ĐƠN HÀNG
// ==========================================

export async function findOrders(query) {

    const {
        keyword,
        status,
        paymentStatus,
        sort,
        page,
        limit
    } = query;

    const where = [];
    const params = [];

    // Tìm mã đơn, khách hàng, số điện thoại, email
    if (keyword) {

        const pattern = searchPattern(keyword);

        where.push(`(
            CAST(o.id AS CHAR) = ?
            OR REPLACE(
                REPLACE(o.customer_name, 'đ', 'd'),
                'Đ', 'D'
            ) COLLATE utf8mb4_unicode_ci
                LIKE ? ESCAPE '!'
            OR o.phone LIKE ? ESCAPE '!'
            OR u.email LIKE ? ESCAPE '!'
        )`);

        params.push(
            keyword.replace(/^#/, ""),
            pattern,
            pattern,
            pattern
        );
    }

    // Lọc trạng thái đơn hàng
    if (status !== "all") {
        where.push("o.status = ?");
        params.push(status);
    }

    // Lọc trạng thái thanh toán
    if (paymentStatus !== "all") {
        where.push("o.payment_status = ?");
        params.push(paymentStatus);
    }

    const whereSql = where.length
        ? `WHERE ${where.join(" AND ")}`
        : "";

    // Chỉ dùng kiểu sắp xếp cho phép
    const orderBy = Object.hasOwn(ORDER_SORT, sort)
        ? ORDER_SORT[sort]
        : ORDER_SORT.newest;

    // Truy vấn dữ liệu theo trang
    const [items] = await pool.query(`
        SELECT ${ORDER_FIELDS}
        FROM orders o
        LEFT JOIN users u ON u.id = o.user_id
        ${whereSql}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?
    `, [
        ...params,
        limit,
        (page - 1) * limit
    ]);

    // Đếm tổng đơn hàng phù hợp
    const [[{ total }]] = await pool.query(`
        SELECT COUNT(*) AS total
        FROM orders o
        LEFT JOIN users u ON u.id = o.user_id
        ${whereSql}
    `, params);

    return paginate(
        items,
        total,
        page,
        limit
    );
}

// ==========================================
// 4. LẤY CHI TIẾT ĐƠN HÀNG
// ==========================================

export async function findOrderById(id) {

    // Sử dụng lại Model đơn hàng Lab 6
    const detail = await Order.findById(id);

    if (!detail) {
        return undefined;
    }

    // Lấy thông tin thanh toán và khách hàng
    const [rows] = await pool.query(`
        SELECT ${ORDER_FIELDS}
        FROM orders o
        LEFT JOIN users u ON u.id = o.user_id
        WHERE o.id = ?
    `, [id]);

    if (!rows.length) {
        return undefined;
    }

    return {
        ...detail,
        ...rows[0]
    };
}

// ==========================================
// 5. SQL THÔNG TIN KHÁCH HÀNG
// ==========================================

const CUSTOMER_SELECT = `
    SELECT
        u.id,
        u.full_name AS fullName,
        u.email,
        u.phone,
        u.address,
        u.avatar_url AS avatar,
        u.created_at AS createdAt,

        COALESCE(s.totalOrders, 0)
            AS totalOrders,

        COALESCE(s.completedOrderValue, 0)
            AS completedOrderValue

    FROM users u

    LEFT JOIN (
        SELECT
            user_id,
            COUNT(*) AS totalOrders,

            SUM(
                CASE
                    WHEN status = 'done'
                    THEN total
                    ELSE 0
                END
            ) AS completedOrderValue

        FROM orders
        WHERE user_id IS NOT NULL
        GROUP BY user_id

    ) s ON s.user_id = u.id
`;

const CUSTOMER_SORT = {
    newest: "u.id DESC",
    oldest: "u.id ASC",
    name_asc: "u.full_name ASC, u.id ASC",
    name_desc: "u.full_name DESC, u.id ASC",
    orders_desc: "totalOrders DESC, u.id DESC",
    orders_asc: "totalOrders ASC, u.id DESC",
    total_desc: "completedOrderValue DESC, u.id DESC"
};

// Chuẩn hóa số liệu khách hàng
function normalizeCustomer(customer) {

    return {
        ...customer,

        totalOrders:
            Number(customer.totalOrders),

        completedOrderValue:
            Number(customer.completedOrderValue)
    };
}

// ==========================================
// 6. LẤY DANH SÁCH KHÁCH HÀNG
// ==========================================

export async function findCustomers(query) {

    const {
        keyword,
        sort,
        page,
        limit
    } = query;

    // Chỉ lấy tài khoản khách hàng
    const where = [
        "u.role = 'customer'"
    ];

    const params = [];

    // Tìm theo tên, email hoặc điện thoại
    if (keyword) {

        const pattern = searchPattern(keyword);

        where.push(`(
            REPLACE(
                REPLACE(u.full_name, 'đ', 'd'),
                'Đ', 'D'
            ) COLLATE utf8mb4_unicode_ci
                LIKE ? ESCAPE '!'
            OR u.email LIKE ? ESCAPE '!'
            OR u.phone LIKE ? ESCAPE '!'
        )`);

        params.push(
            pattern,
            pattern,
            pattern
        );
    }

    const whereSql =
        `WHERE ${where.join(" AND ")}`;

    const orderBy =
        Object.hasOwn(CUSTOMER_SORT, sort)
            ? CUSTOMER_SORT[sort]
            : CUSTOMER_SORT.newest;

    // Danh sách khách hàng
    const [items] = await pool.query(`
        ${CUSTOMER_SELECT}
        ${whereSql}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?
    `, [
        ...params,
        limit,
        (page - 1) * limit
    ]);

    // Đếm số khách hàng
    const [[{ total }]] = await pool.query(`
        SELECT COUNT(*) AS total
        FROM users u
        ${whereSql}
    `, params);

    return paginate(
        items.map(normalizeCustomer),
        total,
        page,
        limit
    );
}

// ==========================================
// 7. CHI TIẾT KHÁCH HÀNG
// ==========================================

export async function findCustomerById(id) {

    // Lấy thông tin tài khoản
    const [rows] = await pool.query(`
        ${CUSTOMER_SELECT}
        WHERE u.id = ?
            AND u.role = 'customer'
    `, [id]);

    if (!rows.length) {
        return undefined;
    }

    // Lấy 10 đơn hàng gần nhất của khách
    const [orders] = await pool.query(`
        SELECT
            id,
            total,
            status,
            payment_status AS paymentStatus,
            created_at AS createdAt
        FROM orders
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT 10
    `, [id]);

    return {
        ...normalizeCustomer(rows[0]),
        orders
    };
}