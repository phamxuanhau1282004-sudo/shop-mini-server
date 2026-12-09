
// ==========================================
// SHOPMINI - DỮ LIỆU SẢN PHẨM TẠM THỜI
// ==========================================

// Xuất mảng sản phẩm để Controller sử dụng
export const products = [

    // Sản phẩm thứ nhất
    {
        id: 1, // ID sản phẩm
        name: "Áo thun basic", // Tên sản phẩm
        price: 150000, // Giá bán
        category: "Thời trang", // Danh mục
        stock: 12 // Số lượng tồn kho
    },

    // Sản phẩm thứ hai
    {
        id: 2, // ID sản phẩm
        name: "Quần jean slim", // Tên sản phẩm
        price: 420000, // Giá bán
        category: "Thời trang", // Danh mục
        stock: 5 // Số lượng tồn kho
    },

    // Sản phẩm thứ ba
    {
        id: 3, // ID sản phẩm
        name: "Tai nghe Bluetooth", // Tên sản phẩm
        price: 690000, // Giá bán
        category: "Điện tử", // Danh mục
        stock: 0 // Sản phẩm hết hàng
    },

    // Sản phẩm thứ tư
    {
        id: 4, // ID sản phẩm
        name: "Bình giữ nhiệt 500ml", // Tên sản phẩm
        price: 185000, // Giá bán
        category: "Gia dụng", // Danh mục
        stock: 20 // Số lượng tồn kho
    },

    // Sản phẩm thứ năm
    {
        id: 5, // ID sản phẩm
        name: "Balo laptop 15 inch", // Tên sản phẩm
        price: 550000, // Giá bán
        category: "Phụ kiện", // Danh mục
        stock: 8 // Số lượng tồn kho
    },

    // Sản phẩm thứ sáu
    {
        id: 6, // ID sản phẩm
        name: "Chuột không dây", // Tên sản phẩm
        price: 245000, // Giá bán
        category: "Điện tử", // Danh mục
        stock: 15 // Số lượng tồn kho
    }
];

// Khởi tạo ID tiếp theo dựa vào ID lớn nhất
let nextId = Math.max(
    0,
    ...products.map((product) => product.id)
) + 1;

// Hàm tạo ID mới và tăng ID sau mỗi lần gọi
export const generateId = () => nextId++;
