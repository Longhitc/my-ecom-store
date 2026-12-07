import { db } from 'lib/turso';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

async function getSessionCustomerId(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('customer_session')?.value;
  if (!sessionCookie) return null;

  try {
    const user = JSON.parse(sessionCookie);
    return user?.id ? String(user.id) : null;
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const customerId = await getSessionCustomerId();
    if (!customerId) {
      return NextResponse.json({ error: 'Chưa đăng nhập', orders: [] }, { status: 401 });
    }

    const ordersResult = await db.execute({
      sql: `
        SELECT
          id,
          customer_id,
          status,
          total_price,
          full_name,
          phone,
          address_line,
          city,
          created_at
        FROM orders
        WHERE customer_id = ?
        ORDER BY created_at DESC
      `,
      args: [customerId],
    });

    return NextResponse.json({ orders: ordersResult.rows }, { status: 200 });
  } catch (error) {
    console.error('Lỗi khi lấy đơn hàng của khách:', error);
    return NextResponse.json({ error: 'Lỗi máy chủ', orders: [] }, { status: 500 });
  }
}