-- trigger: trg_product_variants_after_insert
CREATE TRIGGER trg_product_variants_after_insert
AFTER INSERT ON product_variants
FOR EACH ROW
BEGIN
  UPDATE product_variants
  SET
    created_at = COALESCE(NEW.created_at, datetime('now', '+7 hours')),
    updated_at = COALESCE(NEW.updated_at, datetime('now', '+7 hours'))
  WHERE id = NEW.id;
END;

-- trigger: trg_product_variants_after_update
CREATE TRIGGER trg_product_variants_after_update
AFTER UPDATE OF title, amount, currency_code, description, available_for_sale, quantity_available, created_by, updated_by ON product_variants
FOR EACH ROW
BEGIN
  UPDATE product_variants
  SET updated_at = datetime('now', '+7 hours')
  WHERE id = NEW.id;
END;

-- trigger: update_customers_updated_at
CREATE TRIGGER update_customers_updated_at 
AFTER UPDATE ON customers
FOR EACH ROW
BEGIN
  UPDATE customers SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
END;

-- table: addresses
CREATE TABLE addresses (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  is_default INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DEFAULT CURRENT_TIMESTAMP
);

-- table: admin_users
CREATE TABLE admin_users (
  id TEXT PRIMARY KEY,
  customer_id TEXT UNIQUE NOT NULL, -- Liên kết trực tiếp với bảng customers
  role_id TEXT NOT NULL,             -- Vai trò (Admin, Kho, CSKH...)
  status TEXT DEFAULT 'active',       -- 'active' hoặc 'disabled'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- table: albums
CREATE TABLE albums (
  id TEXT PRIMARY KEY,
  album_title TEXT NOT NULL,                           -- Đặt là album_title để không bị nhầm lẫn khi JOIN
  cover_image TEXT,
  created_by TEXT NOT NULL,                             -- Người tạo
  updated_by TEXT,                                      -- Người cập nhật gần nhất
  created_at DATETIME DEFAULT (datetime('now', '+7 hours')), -- Tự động gán giờ GMT+7 khi tạo
  updated_at DATETIME DEFAULT (datetime('now', '+7 hours'))  -- Tự động gán giờ GMT+7 khi cập nhật
);

-- table: chat_conversations
CREATE TABLE chat_conversations (
  id TEXT PRIMARY KEY,               -- Mã định danh cuộc hội thoại (ví dụ: dùng crypto.randomUUID())
  user_id TEXT,                      -- ID khách hàng (nếu đã đăng nhập, hoặc NULL)
  guest_session_id TEXT,             -- Mã phiên trình duyệt (cho khách vãng lai)
  customer_name TEXT,                -- Tên hiển thị của khách (ví dụ: "Khách vãng lai #8821")
  status TEXT DEFAULT 'open',        -- Trạng thái: 'open' hoặc 'closed'
  updated_at TEXT                    -- Lưu chuỗi thời gian GMT+7 trực tiếp từ code
);

-- table: chat_messages
CREATE TABLE chat_messages (
  id TEXT PRIMARY KEY,               -- Mã định danh tin nhắn
  conversation_id TEXT NOT NULL,     -- Khóa ngoại trỏ đến id của bảng chat_conversations
  sender_type TEXT NOT NULL,         -- Người gửi: 'customer' hoặc 'admin'
  message TEXT NOT NULL,             -- Nội dung tin nhắn
  is_read INTEGER DEFAULT 0,         -- Trạng thái đọc: 0 (chưa đọc), 1 (đã đọc)
  created_at TEXT,                   -- Lưu chuỗi thời gian GMT+7 trực tiếp từ code
  FOREIGN KEY (conversation_id) REFERENCES chat_conversations(id) ON DELETE CASCADE
);

-- table: customer_visit_logs
CREATE TABLE customer_visit_logs (
  id TEXT PRIMARY KEY,
  customer_id TEXT,                    -- Cho phép NULL thoải mái
  visit_date TEXT NOT NULL,
  visit_time DATETIME DEFAULT (datetime('now', '+7 hours')),
  client_uuid TEXT,
  created_at DATETIME DEFAULT (datetime('now', '+7 hours'))
, os TEXT, browser TEXT);

-- table: customers
CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text NOT NULL UNIQUE,
	`password` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP
, is_admin INTEGER DEFAULT 0);

-- table: navigation_menus
CREATE TABLE navigation_menus (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,                  -- Tên hiển thị của menu (Ví dụ: Thời Trang Nữ)
  path TEXT NOT NULL,                   -- Đường dẫn (Ví dụ: /search/tt-nu)
  parent_id INTEGER DEFAULT NULL,       -- ID của menu cha (NULL nếu là menu gốc cấp 1)
  sort_order INTEGER DEFAULT 0,         -- Thứ tự sắp xếp (số càng nhỏ hiển thị càng trước)
  is_active INTEGER DEFAULT 1,          -- Trạng thái ẩn/hiện (1: Hiện, 0: Ẩn)
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP, -- Thời gian tạo
  modified_at DATETIME DEFAULT CURRENT_TIMESTAMP, -- Thời gian cập nhật gần nhất
  FOREIGN KEY (parent_id) REFERENCES navigation_menus(id) ON DELETE CASCADE
);

-- table: order_items
CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_title TEXT NOT NULL,
  price REAL NOT NULL,
  quantity INTEGER NOT NULL,
  image_url TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id)
);

-- table: orders
CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  total_price REAL NOT NULL,
  status TEXT DEFAULT 'pending', -- pending, processing, completed, cancelled
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- table: product_categories
CREATE TABLE product_categories (
  product_id TEXT NOT NULL,
  category_code TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now', '+7 hours')),
  PRIMARY KEY (product_id, category_code),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- table: product_images
CREATE TABLE product_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    url TEXT NOT NULL,
    position INTEGER DEFAULT 0,
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
);

-- table: product_likes
CREATE TABLE product_likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    client_uuid TEXT NOT NULL, -- UUID định danh trình duyệt lưu ở localStorage
    customer_id TEXT,          -- Lưu thêm ID khách hàng nếu họ đã đăng nhập (tùy chọn)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(product_id, client_uuid) -- Ràng buộc: 1 thiết bị chỉ có 1 dòng like trên 1 sản phẩm
);

-- table: product_options
CREATE TABLE product_options (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    name TEXT NOT NULL,
    option_values TEXT NOT NULL, -- Đã đổi từ values -> option_values (JSON Array, ví dụ: '["Đen", "Nâu"]')
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
);

-- table: product_reviews
CREATE TABLE product_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- table: product_variants
CREATE TABLE product_variants (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    title TEXT NOT NULL,
    amount REAL NOT NULL,
    currency_code TEXT DEFAULT 'VND',
    description TEXT,
    available_for_sale BOOLEAN DEFAULT TRUE,
    quantity_available INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT, created_by TEXT, updated_by TEXT, -- > 0 là Có sẵn, = 0 là Order
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
);

-- table: products
CREATE TABLE products (
    id TEXT PRIMARY KEY,
    handle TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    min_price REAL NOT NULL,
    max_price REAL NOT NULL,
    currency_code TEXT DEFAULT 'VND',
    featured_image_url TEXT NOT NULL,
    featured_image_alt TEXT,
    created_at DATETIME DEFAULT (datetime('now', '+7 hours'))
, is_active BOOLEAN DEFAULT TRUE);

-- table: promotion_items
CREATE TABLE promotion_items (
  id TEXT PRIMARY KEY,
  promotion_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  variant_id TEXT,                        -- ID biến thể (Size/Màu sắc), nếu NULL áp dụng cho tất cả biến thể
  discount_type TEXT DEFAULT 'percent',  -- 'percent' (%) hoặc 'amount' (VNĐ)
  discount_value REAL NOT NULL DEFAULT 0, -- Giá trị giảm (10% hoặc 50.000đ)
  promo_price REAL NOT NULL,              -- Giá thực tế sau khi tính khuyến mãi
  created_at TEXT DEFAULT (datetime('now', '+7 hours')), -- Mặc định lưu giờ GMT+7
  FOREIGN KEY (promotion_id) REFERENCES promotions(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- table: promotions
CREATE TABLE promotions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,                     -- Tên chương trình (Ví dụ: Flash Sale Đầu Tháng 11)
  start_date TEXT NOT NULL,               -- Bắt đầu (YYYY-MM-DD HH:mm:ss)
  end_date TEXT NOT NULL,                 -- Kết thúc (YYYY-MM-DD HH:mm:ss)
  status TEXT DEFAULT 'active',           -- Trạng thái: active / inactive
  created_at TEXT DEFAULT (datetime('now', '+7 hours')) -- Mặc định lưu giờ GMT+7
);

-- table: push_subscriptions
CREATE TABLE push_subscriptions (
  id TEXT PRIMARY KEY,               -- Mã định danh thiết bị
  user_id TEXT,                      -- ID khách hàng (nếu có)
  endpoint TEXT NOT NULL,            -- URL endpoint Push của trình duyệt
  p256dh TEXT NOT NULL,              -- Khóa mã hóa công khai
  auth TEXT NOT NULL,                -- Khóa xác thực
  created_at TEXT                    -- Lưu chuỗi thời gian GMT+7 trực tiếp từ code
);

-- table: pw_reset_tokens
CREATE TABLE pw_reset_tokens (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- table: role_permissions
CREATE TABLE role_permissions (
  role_id TEXT NOT NULL,
  menu_code TEXT NOT NULL,    -- Ví dụ: 'orders', 'products', 'customers', 'settings'
  PRIMARY KEY (role_id, menu_code),
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
);

-- table: roles
CREATE TABLE roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,         -- Ví dụ: 'Super Admin', 'Nhân viên Kho', 'CSKH'
  description TEXT
);

-- table: tracks
CREATE TABLE tracks (
  id TEXT PRIMARY KEY,
  album_id TEXT NOT NULL,                              -- Khóa ngoại liên kết album
  title TEXT NOT NULL,                                 -- Tên bài hát
  artist TEXT NOT NULL,                                -- Nghệ sĩ
  audio_url TEXT NOT NULL,                             -- Link MP3 tuyệt đối từ Cloudinary nhạc
  track_order INTEGER DEFAULT 0,                       -- Thứ tự phát tuần tự trong album
  created_by TEXT NOT NULL,                             -- Người tạo
  updated_by TEXT,                                      -- Người cập nhật gần nhất
  created_at DATETIME DEFAULT (datetime('now', '+7 hours')), -- Tự động gán giờ GMT+7 khi tạo
  updated_at DATETIME DEFAULT (datetime('now', '+7 hours')), -- Tự động gán giờ GMT+7 khi cập nhật
  
  FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE
);

-- table: variant_attributes
CREATE TABLE variant_attributes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    variant_id TEXT NOT NULL,
    name TEXT NOT NULL,
    value TEXT NOT NULL,
    FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE CASCADE
);

-- index: idx_product_categories_category_code
CREATE INDEX idx_product_categories_category_code ON product_categories(category_code);

-- index: idx_product_categories_product_id
CREATE INDEX idx_product_categories_product_id ON product_categories(product_id);

-- index: idx_product_images_product_id
CREATE INDEX idx_product_images_product_id ON product_images(product_id);

-- index: idx_product_variants_product_id
CREATE INDEX idx_product_variants_product_id ON product_variants(product_id);

-- index: idx_products_created_at
CREATE INDEX idx_products_created_at ON products(created_at DESC);

-- index: idx_products_handle
CREATE INDEX idx_products_handle ON products(handle);

-- index: idx_promotion_items_product_id
CREATE INDEX idx_promotion_items_product_id ON promotion_items(product_id);

-- index: idx_promotion_items_promotion_id
CREATE INDEX idx_promotion_items_promotion_id ON promotion_items(promotion_id);

-- index: idx_promotions_status_dates
CREATE INDEX idx_promotions_status_dates ON promotions(status, start_date, end_date);

-- index: idx_pw_reset_tokens_created_by
CREATE INDEX idx_pw_reset_tokens_created_by ON pw_reset_tokens(created_by);

-- index: idx_pw_reset_tokens_customer
CREATE INDEX idx_pw_reset_tokens_customer ON pw_reset_tokens(customer_id);

-- index: idx_tracks_album_order
CREATE INDEX idx_tracks_album_order ON tracks(album_id, track_order);

-- index: idx_variant_attributes_variant_id
CREATE INDEX idx_variant_attributes_variant_id ON variant_attributes(variant_id);
