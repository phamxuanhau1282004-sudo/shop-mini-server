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

// Các trường thông tin đơn hàng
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

    p.status AS payosStatus,
    p.expires_at AS paymentExpiresAt,
    p.amount_received AS paymentAmountReceived,

    o.created_at AS createdAt
`;

// Các kiểu sắp xếp được phép
const ORDER_SORT = {

    newest: "o.id DESC",

    oldest: "o.id ASC",

    total_asc: "o.total ASC, o.id DESC",

    total_desc: "o.total DESC, o.id DESC",

    name_asc: "o.customer_name ASC, o.id DESC",

    name_desc: "o.customer_name DESC, o.id DESC"

};

// ==========================================
// LẤY GIAO DỊCH PAYOS GẦN NHẤT
// ==========================================

const ORDER_PAYMENT_JOIN = `

    LEFT JOIN payments p

        ON o.payment_method = 'payos'

        AND p.id = (

            SELECT p2.id

            FROM payments p2

            WHERE p2.order_id = o.id

                AND p2.payos_order_code IS NOT NULL

            ORDER BY p2.id DESC

            LIMIT 1

        )

`;

// ==========================================
// CHUẨN HÓA DỮ LIỆU ĐƠN HÀNG
// ==========================================

function normalizeOrder(order) {

    return {

        ...order,

        // Chuyển tổng tiền sang kiểu Number
        total: Number(order.total),

        // Trạng thái giao dịch payOS
        payosStatus: order.payosStatus ?? null,

        // Thời điểm hết hạn thanh toán
        paymentExpiresAt:

            order.paymentExpiresAt == null

                ? null

                : Number(order.paymentExpiresAt),

        // Số tiền thực nhận qua payOS
        paymentAmountReceived:

            order.paymentAmountReceived == null

                ? null

                : Number(order.paymentAmountReceived)

    };

}

// ==========================================
// 3. LẤY DANH SÁCH ĐƠN HÀNG
// ==========================================

export async function findOrders(query) {

    // Lấy các tham số đã được Zod kiểm tra
    const {

        keyword,

        status = "all",

        paymentStatus = "all",

        paymentMethod = "all",

        sort = "newest",

        page = 1,

        limit = 8

    } = query;

    // Danh sách điều kiện SQL
    const where = [];

    // Danh sách tham số truyền vào SQL
    const params = [];

    // ======================================
    // TÌM KIẾM ĐƠN HÀNG
    // ======================================

    // Tìm mã đơn, khách hàng, điện thoại, email
    if (keyword) {

        const cleanKeyword = keyword.trim();

        const pattern = searchPattern(cleanKeyword);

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

            cleanKeyword.replace(/^#/, ""),

            pattern,

            pattern,

            pattern

        );

    }

    // ======================================
    // LỌC TRẠNG THÁI ĐƠN HÀNG
    // ======================================

    if (status !== "all") {

        where.push("o.status = ?");

        params.push(status);

    }

    // ======================================
    // LỌC TRẠNG THÁI THANH TOÁN
    // ======================================

    if (paymentStatus !== "all") {

        where.push("o.payment_status = ?");

        params.push(paymentStatus);

    }

    // ======================================
    // LỌC PHƯƠNG THỨC THANH TOÁN
    // ======================================

    // Hỗ trợ COD, payOS và SePay của đơn hàng cũ
    if (paymentMethod !== "all") {

        where.push("o.payment_method = ?");

        params.push(paymentMethod);

    }

    // ======================================
    // TẠO CÂU LỆNH WHERE
    // ======================================

    const whereSql = where.length

        ? `WHERE ${where.join(" AND ")}`

        : "";

    // ======================================
    // SẮP XẾP ĐƠN HÀNG
    // ======================================

    // Chỉ sử dụng các kiểu sắp xếp đã khai báo
    const orderBy = Object.hasOwn(ORDER_SORT, sort)

        ? ORDER_SORT[sort]

        : ORDER_SORT.newest;

    // ======================================
    // TRUY VẤN DANH SÁCH ĐƠN HÀNG
    // ======================================

    const [items] = await pool.query(`

        SELECT ${ORDER_FIELDS}

        FROM orders o

        LEFT JOIN users u

            ON u.id = o.user_id

        ${ORDER_PAYMENT_JOIN}

        ${whereSql}

        ORDER BY ${orderBy}

        LIMIT ? OFFSET ?

    `, [

        ...params,

        limit,

        (page - 1) * limit

    ]);

    // ======================================
    // ĐẾM TỔNG SỐ ĐƠN HÀNG
    // ======================================

    const [[{ total }]] = await pool.query(`

        SELECT COUNT(*) AS total

        FROM orders o

        LEFT JOIN users u

            ON u.id = o.user_id

        ${whereSql}

    `, params);

    // ======================================
    // TRẢ KẾT QUẢ PHÂN TRANG
    // ======================================

    return paginate(

        // Chuẩn hóa tổng tiền và số tiền thực nhận
        items.map(normalizeOrder),

        total,

        page,

        limit

    );

}

// ==========================================
// 4. LẤY CHI TIẾT ĐƠN HÀNG
// ==========================================

export async function findOrderById(id) {

    // Sử dụng lại Model đơn hàng hiện tại
    // Bao gồm thông tin thanh toán và sản phẩm
    const detail = await Order.findById(id);

    // Kiểm tra đơn hàng có tồn tại không
    if (!detail) {

        return undefined;

    }

    // ======================================
    // LẤY THÊM EMAIL CỦA KHÁCH HÀNG
    // ======================================

    const [rows] = await pool.query(`

        SELECT u.email

        FROM orders o

        LEFT JOIN users u

            ON u.id = o.user_id

        WHERE o.id = ?

    `, [id]);

    // Kiểm tra dữ liệu truy vấn
    if (!rows.length) {

        return undefined;

    }

    // ======================================
    // TRẢ CHI TIẾT ĐƠN HÀNG
    // ======================================

    return normalizeOrder({

        // Thông tin đơn hàng và sản phẩm
        ...detail,

        // Email tài khoản đặt hàng
        email: rows[0].email

    });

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

// Các kiểu sắp xếp khách hàng
const CUSTOMER_SORT = {

    newest: "u.id DESC",

    oldest: "u.id ASC",

    name_asc: "u.full_name ASC, u.id ASC",

    name_desc: "u.full_name DESC, u.id ASC",

    orders_desc: "totalOrders DESC, u.id DESC",

    orders_asc: "totalOrders ASC, u.id DESC",

    total_desc: "completedOrderValue DESC, u.id DESC"

};

// ==========================================
// CHUẨN HÓA SỐ LIỆU KHÁCH HÀNG
// ==========================================

function normalizeCustomer(customer) {

    return {

        ...customer,

        // Tổng số đơn hàng đã đặt
        totalOrders:

            Number(customer.totalOrders),

        // Tổng giá trị đơn hàng hoàn tất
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

    // ======================================
    // TÌM KIẾM KHÁCH HÀNG
    // ======================================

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

    // Tạo câu lệnh WHERE
    const whereSql =

        `WHERE ${where.join(" AND ")}`;

    // Kiểm tra kiểu sắp xếp hợp lệ
    const orderBy =

        Object.hasOwn(CUSTOMER_SORT, sort)

            ? CUSTOMER_SORT[sort]

            : CUSTOMER_SORT.newest;

    // ======================================
    // TRUY VẤN DANH SÁCH KHÁCH HÀNG
    // ======================================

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

    // ======================================
    // ĐẾM TỔNG SỐ KHÁCH HÀNG
    // ======================================

    const [[{ total }]] = await pool.query(`

        SELECT COUNT(*) AS total

        FROM users u

        ${whereSql}

    `, params);

    // Trả kết quả có phân trang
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

    // ======================================
    // LẤY THÔNG TIN TÀI KHOẢN
    // ======================================

    const [rows] = await pool.query(`

        ${CUSTOMER_SELECT}

        WHERE u.id = ?

            AND u.role = 'customer'

    `, [id]);

    // Kiểm tra khách hàng tồn tại
    if (!rows.length) {

        return undefined;

    }

    // ======================================
    // LẤY 10 ĐƠN HÀNG GẦN NHẤT
    // ======================================

    const [orders] = await pool.query(`

        SELECT

            id,

            total,

            status,

            payment_method AS paymentMethod,

            payment_status AS paymentStatus,

            created_at AS createdAt

        FROM orders

        WHERE user_id = ?

        ORDER BY id DESC

        LIMIT 10

    `, [id]);

    // ======================================
    // TRẢ THÔNG TIN CHI TIẾT KHÁCH HÀNG
    // ======================================

    return {

        ...normalizeCustomer(rows[0]),

        // Chuẩn hóa tổng tiền của đơn hàng
        orders: orders.map(order => ({

            ...order,

            total: Number(order.total)

        }))

    };

}