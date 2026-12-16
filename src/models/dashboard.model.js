// Import Pool kết nối MySQL
import pool from "../config/db.js";

// ==========================================
// LẤY DỮ LIỆU THỐNG KÊ DASHBOARD
// ==========================================

export async function getStats() {

    // Thực hiện các truy vấn thống kê
    const [
        [summaryRows],
        [statusRows],
        [recentOrders],
        [lowStockProducts]
    ] = await Promise.all([

        // 1. Thống kê tổng quan
        pool.query(`
            SELECT
                (SELECT COUNT(*)
                 FROM products) AS totalProducts,

                (SELECT COUNT(*)
                 FROM categories) AS totalCategories,

                (SELECT COUNT(*)
                 FROM orders) AS totalOrders,

                (SELECT COUNT(*)
                 FROM users
                 WHERE role = 'customer')
                    AS totalCustomers,

                (SELECT COALESCE(SUM(total), 0)
                 FROM orders
                 WHERE status = 'done')
                    AS completedOrderValue,

                (SELECT COUNT(*)
                 FROM orders
                 WHERE status = 'pending')
                    AS pendingOrders
        `),

        // 2. Thống kê theo trạng thái đơn hàng
        pool.query(`
            SELECT
                status,
                COUNT(*) AS count
            FROM orders
            GROUP BY status
        `),

        // 3. Lấy 5 đơn hàng mới nhất
        pool.query(`
            SELECT
                id,
                customer_name AS customerName,
                total,
                status,
                payment_status AS paymentStatus,
                created_at AS createdAt
            FROM orders
            ORDER BY id DESC
            LIMIT 5
        `),

        // 4. Lấy sản phẩm sắp hết hàng
        pool.query(`
            SELECT
                id,
                name,
                stock,
                image_url AS image
            FROM products
            WHERE stock <= 5
            ORDER BY stock ASC, id ASC
            LIMIT 5
        `)

    ]);

    // Lấy dữ liệu tổng quan
    const summary = summaryRows[0];

    // Khởi tạo tất cả trạng thái đơn hàng
    const orderStatus = {
        pending: 0,
        confirmed: 0,
        shipping: 0,
        done: 0,
        cancelled: 0
    };

    // Cập nhật số lượng từ MySQL
    for (const row of statusRows) {
        orderStatus[row.status] = Number(row.count);
    }

    // Trả kết quả thống kê
    return {
        totalProducts:
            Number(summary.totalProducts),

        totalCategories:
            Number(summary.totalCategories),

        totalOrders:
            Number(summary.totalOrders),

        totalCustomers:
            Number(summary.totalCustomers),

        completedOrderValue:
            Number(summary.completedOrderValue),

        pendingOrders:
            Number(summary.pendingOrders),

        orderStatus,
        recentOrders,
        lowStockProducts
    };
}