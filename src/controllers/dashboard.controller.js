// Import Dashboard Model
import * as Dashboard
    from "../models/dashboard.model.js";

// ==========================================
// GET /api/dashboard/stats
// ==========================================

export async function getStats(req, res) {

    // Lấy dữ liệu thống kê từ Model
    const stats = await Dashboard.getStats();

    // Trả kết quả HTTP 200
    return res.status(200).json(stats);
}