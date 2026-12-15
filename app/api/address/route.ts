import { createClient } from "@libsql/client";
import { NextResponse } from "next/server";

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || "",
  authToken: process.env.TURSO_AUTH_TOKEN || "",
});

function normalizePhone(raw: unknown): string {
  return String(raw ?? "").replace(/\D/g, "").trim();
}

// GET: Lấy danh sách địa chỉ theo phone (luồng COD không tài khoản) hoặc theo userId
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPhone = searchParams.get("phone");
    const userId = searchParams.get("userId");

    if (rawPhone) {
      const phoneDigits = normalizePhone(rawPhone);
      if (phoneDigits.length < 9) {
        return NextResponse.json({ error: "Số điện thoại không hợp lệ" }, { status: 400 });
      }

      const addrResult = await db.execute({
        sql: "SELECT * FROM addresses ORDER BY is_default DESC, created_at DESC",
        args: [],
      });

      const matchedMap = new Map<string, any>();

      for (const row of addrResult.rows || []) {
        const rowPhone = normalizePhone((row as any).phone);
        if (rowPhone === phoneDigits) {
          const line = String((row as any).address_line || "").trim();
          const city = String((row as any).city || "").trim();
          const key = `${rowPhone}|${line.toLowerCase()}|${city.toLowerCase()}`;
          if (!matchedMap.has(key)) {
            matchedMap.set(key, {
              ...row,
              phone: rowPhone,
            });
          }
        }
      }

      // Dự phòng lấy địa chỉ từ lịch sử đơn hàng cũ nếu bảng addresses chưa có
      if (matchedMap.size === 0) {
        try {
          const orderResult = await db.execute({
            sql: "SELECT * FROM orders ORDER BY created_at DESC",
            args: [],
          });

          for (const ord of orderResult.rows || []) {
            const ordPhone = normalizePhone(
              (ord as any).phone ?? (ord as any).customer_phone ?? ""
            );
            if (ordPhone === phoneDigits) {
              const fullName = String(
                (ord as any).full_name ?? (ord as any).customer_name ?? ""
              ).trim();
              const addressLine = String(
                (ord as any).address_line ?? (ord as any).shipping_address ?? (ord as any).address ?? ""
              ).trim();
              const city = String((ord as any).city ?? "").trim();

              if (addressLine || fullName) {
                const key = `${ordPhone}|${addressLine.toLowerCase()}|${city.toLowerCase()}`;
                if (!matchedMap.has(key)) {
                  matchedMap.set(key, {
                    id: `order_addr_${(ord as any).id || matchedMap.size}`,
                    full_name: fullName,
                    phone: ordPhone,
                    address_line: addressLine,
                    city,
                    is_default: 0,
                  });
                }
              }
            }
          }
        } catch {
          // Bỏ qua nếu bảng orders hoặc cột khác tên
        }
      }

      return NextResponse.json({ addresses: Array.from(matchedMap.values()) });
    }

    if (!userId) {
      return NextResponse.json({ error: "Thiếu phone hoặc userId" }, { status: 400 });
    }

    const result = await db.execute({
      sql: "SELECT * FROM addresses WHERE customer_id = ? ORDER BY is_default DESC, created_at DESC",
      args: [userId],
    });

    const addresses = result.rows || [];
    return NextResponse.json({ addresses });
  } catch (error) {
    console.error("Lỗi lấy danh sách địa chỉ:", error);
    return NextResponse.json({ error: "Lỗi hệ thống" }, { status: 500 });
  }
}

// POST: Thêm địa chỉ mới (hỗ trợ cả khách COD không cần userId)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { userId, fullName, phone, addressLine, city } = body;
    const phoneDigits = normalizePhone(phone);

    if (!fullName || !phoneDigits || !addressLine || !city) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ Tên, SĐT, Địa chỉ và Tỉnh/Thành phố" },
        { status: 400 }
      );
    }

    const customerIdVal = userId || `guest_${phoneDigits}`;

    const checkExist = await db.execute({
      sql: "SELECT id FROM addresses WHERE customer_id = ? OR phone = ? LIMIT 1",
      args: [customerIdVal, phoneDigits],
    });

    const isDefault = checkExist.rows.length === 0 ? 1 : 0;
    const newId = `addr_${Date.now()}`;
    const now = Date.now();

    await db.execute({
      sql: `INSERT INTO addresses (id, customer_id, full_name, phone, address_line, city, is_default, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [newId, customerIdVal, fullName, phoneDigits, addressLine, city, isDefault, now],
    });

    return NextResponse.json({
      success: true,
      message: "Thêm địa chỉ mới thành công",
      newAddress: {
        id: newId,
        customer_id: customerIdVal,
        full_name: fullName,
        phone: phoneDigits,
        address_line: addressLine,
        city,
        is_default: isDefault,
      },
    });
  } catch (error) {
    console.error("Lỗi thêm địa chỉ:", error);
    return NextResponse.json({ error: "Lỗi hệ thống khi thêm địa chỉ" }, { status: 500 });
  }
}

// PUT: Cập nhật thông tin 1 địa chỉ hiện có
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { addressId, userId, fullName, phone, addressLine, city } = body;
    const phoneDigits = normalizePhone(phone);

    if (!addressId || !fullName || !phoneDigits || !addressLine || !city) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ thông tin địa chỉ" },
        { status: 400 }
      );
    }

    if (userId) {
      await db.execute({
        sql: `UPDATE addresses 
              SET full_name = ?, phone = ?, address_line = ?, city = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ? AND customer_id = ?`,
        args: [fullName, phoneDigits, addressLine, city, addressId, userId],
      });
    } else {
      await db.execute({
        sql: `UPDATE addresses 
              SET full_name = ?, phone = ?, address_line = ?, city = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ?`,
        args: [fullName, phoneDigits, addressLine, city, addressId],
      });
    }

    return NextResponse.json({ success: true, message: "Cập nhật địa chỉ thành công" });
  } catch (error) {
    console.error("Lỗi cập nhật địa chỉ:", error);
    return NextResponse.json({ error: "Lỗi hệ thống khi sửa địa chỉ" }, { status: 500 });
  }
}

// PATCH: Thiết lập địa chỉ mặc định mới
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { userId, addressId } = body;

    if (!addressId) {
      return NextResponse.json({ error: "Thiếu addressId" }, { status: 400 });
    }

    if (userId) {
      await db.execute({
        sql: "UPDATE addresses SET is_default = 0 WHERE customer_id = ?",
        args: [userId],
      });

      await db.execute({
        sql: "UPDATE addresses SET is_default = 1 WHERE id = ? AND customer_id = ?",
        args: [addressId, userId],
      });
    } else {
      await db.execute({
        sql: "UPDATE addresses SET is_default = 1 WHERE id = ?",
        args: [addressId],
      });
    }

    return NextResponse.json({ success: true, message: "Đã cập nhật địa chỉ mặc định" });
  } catch (error) {
    console.error("Lỗi cập nhật địa chỉ mặc định:", error);
    return NextResponse.json({ error: "Lỗi hệ thống khi thiết lập địa chỉ mặc định" }, { status: 500 });
  }
}