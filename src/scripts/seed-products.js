// Import kết nối MySQL
import pool from "../config/db.js";

// Import thư viện xử lý ảnh
import sharp from "sharp";

// Import công cụ xử lý đường dẫn
import path from "node:path";
import { fileURLToPath } from "node:url";

// Import công cụ tạo tên file
import { randomUUID } from "node:crypto";

// Import công cụ quản lý file
import {
    mkdir,
    writeFile,
    unlink
} from "node:fs/promises";

// ==========================================
// 1. CẤU HÌNH SEED DỮ LIỆU
// ==========================================

// API cung cấp dữ liệu mẫu
const API_URL =
    "https://dummyjson.com/products?limit=0";

// Số sản phẩm mục tiêu mỗi danh mục
const TARGET_PER_CATEGORY = 15;

// Địa chỉ công khai Backend
const BASE_URL = (
    process.env.PUBLIC_BASE_URL ||
    "http://localhost:4000"
).replace(/\/+$/, "");

// Thư mục lưu ảnh sản phẩm
const UPLOAD_DIR = fileURLToPath(
    new URL(
        "../../uploads/seed-products/",
        import.meta.url
    )
);

// ==========================================
// 2. ÁNH XẠ DANH MỤC
// ==========================================

const CATEGORY_GROUPS = [

    {
        name: "Điện tử",

        sources: {

            smartphones: "Điện thoại",

            laptops: "Laptop",

            tablets: "Máy tính bảng",

            "mobile-accessories": "Phụ kiện công nghệ"

        }
    },

    {
        name: "Gia dụng",

        sources: {

            "kitchen-accessories": "Đồ dùng nhà bếp",

            "home-decoration": "Đồ trang trí",

            furniture: "Nội thất"

        }
    },

    {
        name: "Phụ kiện",

        sources: {

            "mens-watches": "Đồng hồ nam",

            "womens-watches": "Đồng hồ nữ",

            "womens-bags": "Túi xách",

            sunglasses: "Kính mát",

            "womens-jewellery": "Trang sức"

        }
    },

    {
        name: "Thời trang",

        sources: {

            "mens-shirts": "Áo nam",

            "mens-shoes": "Giày nam",

            "womens-dresses": "Đầm nữ",

            "womens-shoes": "Giày nữ",

            tops: "Áo thời trang"

        }
    }

];

// ==========================================
// 3. TẢI DỮ LIỆU SẢN PHẨM
// ==========================================

async function fetchProducts() {

    // Gọi API DummyJSON
    const response = await fetch(API_URL, {

        signal: AbortSignal.timeout(30000)

    });

    // Kiểm tra kết quả
    if (!response.ok) {

        throw new Error(
            `Không tải được dữ liệu: ${response.status}`
        );

    }

    const data = await response.json();

    if (!Array.isArray(data.products)) {

        throw new Error(
            "Dữ liệu sản phẩm không hợp lệ"
        );

    }

    return data.products;

}

// ==========================================
// 4. TẢI HÌNH ẢNH SẢN PHẨM
// ==========================================

async function downloadImage(imageUrl, productId) {

    // Chỉ tải ảnh từ nguồn DummyJSON
    const url = new URL(imageUrl);

    if (

        url.protocol !== "https:" ||

        url.hostname !== "cdn.dummyjson.com"

    ) {

        throw new Error(
            "Nguồn hình ảnh không được hỗ trợ"
        );

    }

    // Tải hình ảnh
    const response = await fetch(url, {

        signal: AbortSignal.timeout(20000),

        redirect: "error"

    });

    if (!response.ok) {

        throw new Error(
            `Tải ảnh thất bại: ${response.status}`
        );

    }

    // Kiểm tra kiểu dữ liệu trả về
    const contentType =
        response.headers.get("content-type") || "";

    if (!contentType.startsWith("image/")) {

        throw new Error(
            "Dữ liệu tải về không phải hình ảnh"
        );

    }

    // Giới hạn dung lượng ảnh
    const maxBytes = 10 * 1024 * 1024;

    const declaredLength = Number(
        response.headers.get("content-length") || 0
    );

    if (declaredLength > maxBytes) {

        throw new Error("Ảnh vượt quá 10MB");

    }

    // Đọc dữ liệu ảnh
    const buffer = Buffer.from(
        await response.arrayBuffer()
    );

    if (buffer.length > maxBytes) {

        throw new Error("Ảnh vượt quá 10MB");

    }

    // Chuyển ảnh sang WebP
    const image = await sharp(buffer, {

        limitInputPixels: 20_000_000

    })
        .resize(800, 800, {

            fit: "contain",

            background: "#ffffff"

        })
        .webp({

            quality: 85

        })
        .toBuffer();

    // Tạo tên ảnh không trùng lặp
    const fileName =
        `product-${productId}-${randomUUID()}.webp`;

    // Đường dẫn lưu ảnh
    const filePath = path.join(
        UPLOAD_DIR,
        fileName
    );

    // Lưu hình ảnh
    await writeFile(filePath, image);

    // Trả thông tin ảnh
    return {

        filePath,

        imageUrl:
            `${BASE_URL}/uploads/seed-products/${fileName}`

    };

}

// ==========================================
// 5. TÌM SẢN PHẨM THEO DANH MỤC
// ==========================================

function getCandidates(products, group) {

    // Tạo danh sách sản phẩm của từng nhóm nhỏ
    const lists = Object.keys(group.sources)
        .map((source) =>

            products.filter(
                (product) =>
                    product.category === source
            )

        );

    // Trộn xen kẽ để danh mục đa dạng hơn
    const result = [];

    const maxLength = Math.max(
        0,
        ...lists.map((list) => list.length)
    );

    for (let i = 0; i < maxLength; i++) {

        for (const list of lists) {

            if (list[i]) {

                result.push(list[i]);

            }

        }

    }

    return result;

}

// ==========================================
// 6. TÌM DANH MỤC TRONG MYSQL
// ==========================================

async function findCategory(name) {

    const [rows] = await pool.query(

        `SELECT id, name
         FROM categories
         WHERE name = ?
         LIMIT 1`,

        [name]

    );

    return rows[0];

}

// ==========================================
// 7. ĐẾM SẢN PHẨM TRONG DANH MỤC
// ==========================================

async function countProducts(categoryId) {

    const [rows] = await pool.query(

        `SELECT COUNT(*) AS total
         FROM products
         WHERE category_id = ?`,

        [categoryId]

    );

    return Number(rows[0].total);

}

// ==========================================
// 8. KIỂM TRA SẢN PHẨM ĐÃ TỒN TẠI
// ==========================================

async function productExists(name, categoryId) {

    const [rows] = await pool.query(

        `SELECT id
         FROM products
         WHERE name = ?
           AND category_id = ?
         LIMIT 1`,

        [
            name,
            categoryId
        ]

    );

    return rows.length > 0;

}

// ==========================================
// 9. TẠO TÊN VÀ GIÁ SẢN PHẨM
// ==========================================

function buildProduct(source, category, group) {

    // Tên tiếng Việt kết hợp tên sản phẩm gốc
    const prefix =
        group.sources[source.category];

    const name = Array.from(

        `${prefix} - ${source.title}`

    ).slice(0, 200).join("");

    // Giá mẫu VND sử dụng hệ số cố định
    // Đây không phải tỷ giá giao dịch thực tế
    const price = Math.max(

        59000,

        Math.round(
            Number(source.price) * 25000 / 1000
        ) * 1000

    );

    // Tạo tồn kho mẫu
    const stock = 10 + source.id % 41;

    // Tạo mô tả sản phẩm
    const description =

        `<p>${name} thuộc danh mục ${category.name} của Shop PXH.</p>
         <ul>
            <li>Sản phẩm mẫu phục vụ trải nghiệm mua sắm.</li>
            <li>Xem hình ảnh chi tiết trước khi đặt hàng.</li>
         </ul>`;

    return {

        name,

        price,

        stock,

        description,

        categoryId: category.id

    };

}

// ==========================================
// 10. THÊM SẢN PHẨM VÀO MYSQL
// ==========================================

async function insertProduct(product, images) {

    // Lấy kết nối riêng
    const connection = await pool.getConnection();

    try {

        // Bắt đầu Transaction
        await connection.beginTransaction();

        // Thêm sản phẩm
        const [result] = await connection.query(

            `INSERT INTO products (
                name,
                price,
                stock,
                category_id,
                image_url,
                description
             ) VALUES (?, ?, ?, ?, ?, ?)`,

            [
                product.name,
                product.price,
                product.stock,
                product.categoryId,
                images[0].imageUrl,
                product.description
            ]

        );

        // Lấy ID sản phẩm
        const productId = result.insertId;

        // Thêm danh sách ảnh sản phẩm
        for (let i = 0; i < images.length; i++) {

            await connection.query(

                `INSERT INTO product_images (
                    product_id,
                    image_url,
                    sort_order
                 ) VALUES (?, ?, ?)`,

                [
                    productId,
                    images[i].imageUrl,
                    i
                ]

            );

        }

        // Lưu toàn bộ dữ liệu
        await connection.commit();

        return productId;

    } catch (err) {

        // Hoàn tác nếu xảy ra lỗi
        await connection.rollback();

        throw err;

    } finally {

        // Giải phóng kết nối
        connection.release();

    }

}

// ==========================================
// 11. XÓA ẢNH KHI THÊM SẢN PHẨM THẤT BẠI
// ==========================================

async function cleanupImages(images) {

    for (const image of images) {

        await unlink(
            image.filePath
        ).catch(() => {});

    }

}

// ==========================================
// 12. SEED DỮ LIỆU
// ==========================================

async function seedProducts() {

    console.log(
        "===== SEED SẢN PHẨM SHOP PXH ====="
    );

    // Tạo thư mục lưu ảnh
    await mkdir(UPLOAD_DIR, {

        recursive: true

    });

    // Tải dữ liệu mẫu
    console.log("Đang tải dữ liệu sản phẩm...");

    const products = await fetchProducts();

    console.log(
        `Đã nhận ${products.length} sản phẩm mẫu`
    );

    let totalInserted = 0;

    // Duyệt từng danh mục
    for (const group of CATEGORY_GROUPS) {

        console.log(
            `\n--- Danh mục: ${group.name} ---`
        );

        // Tìm danh mục trong MySQL
        const category = await findCategory(
            group.name
        );

        // Bỏ qua nếu chưa có danh mục
        if (!category) {

            console.warn(
                `Không tìm thấy danh mục ${group.name}`
            );

            continue;

        }

        // Đếm sản phẩm hiện tại
        let currentCount = await countProducts(
            category.id
        );

        console.log(
            `Đang có ${currentCount} sản phẩm`
        );

        // Không thêm nếu đã đủ
        if (currentCount >= TARGET_PER_CATEGORY) {

            console.log(
                "Danh mục đã đủ sản phẩm"
            );

            continue;

        }

        // Lấy danh sách sản phẩm phù hợp
        const candidates = getCandidates(

            products,

            group

        );

        // Duyệt từng sản phẩm
        for (const source of candidates) {

            // Dừng khi đủ số lượng mục tiêu
            if (currentCount >= TARGET_PER_CATEGORY) {

                break;

            }

            // Tạo dữ liệu sản phẩm
            const product = buildProduct(

                source,

                category,

                group

            );

            // Kiểm tra sản phẩm trùng
            if (await productExists(

                product.name,

                category.id

            )) {

                continue;

            }

            // Tối đa 3 ảnh khác nhau cho mỗi sản phẩm
            const sourceImages = [

                ...new Set([

                    ...(Array.isArray(source.images)
                        ? source.images
                        : []),

                    source.thumbnail

                ].filter(Boolean))

            ].slice(0, 3);

            // Danh sách ảnh đã tải
            const images = [];

            // Tải từng hình ảnh
            for (const sourceImage of sourceImages) {

                try {

                    const image = await downloadImage(

                        sourceImage,

                        source.id

                    );

                    images.push(image);

                } catch (err) {

                    console.warn(

                        `Không tải được ảnh: ${err.message}`

                    );

                }

            }

            // Không thêm sản phẩm nếu không có ảnh
            if (images.length === 0) {

                console.warn(
                    `Bỏ qua: ${product.name}`
                );

                continue;

            }

            try {

                // Thêm sản phẩm vào MySQL
                const id = await insertProduct(

                    product,

                    images

                );

                currentCount++;

                totalInserted++;

                console.log(

                    `✓ #${id} ${product.name} (${images.length} ảnh)`

                );

            } catch (err) {

                // Dọn ảnh nếu lưu CSDL thất bại
                await cleanupImages(images);

                // Dừng script nếu có lỗi CSDL
                throw err;

            }

        }

        console.log(

            `${group.name}: ${currentCount}/${TARGET_PER_CATEGORY} sản phẩm mục tiêu`

        );

    }

    console.log("\n===== HOÀN THÀNH =====");

    console.log(
        `Đã thêm ${totalInserted} sản phẩm mới`
    );

}

// ==========================================
// 13. CHẠY SCRIPT
// ==========================================

try {

    await seedProducts();

} catch (err) {

    console.error(

        "Seed dữ liệu thất bại:",

        err

    );

    process.exitCode = 1;

} finally {

    // Đóng kết nối MySQL
    await pool.end();

}