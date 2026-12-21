import { db } from 'lib/turso';
import { NextResponse } from 'next/server';

function getCutoffEpochSeconds(days = 60): number {
  const safeDays = Math.min(Math.max(Number.isFinite(days) ? days : 60, 1), 365);
  return Math.floor((Date.now() - safeDays * 24 * 60 * 60 * 1000) / 1000);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope') === 'all' ? 'all' : 'open';
    const days = Number(searchParams.get('days') || 60);

    const ordersResult = await db.execute({
      sql: `
        SELECT
          o.id,
          o.customer_id,
          o.total_price,
          o.status,
          o.full_name,
          o.phone,
          o.address_line,
          o.city,
          o.created_at
        FROM orders o
        ORDER BY o.created_at DESC
      `,
      args: [],
    });

    const orders = ordersResult.rows.map((row: any) => {
      const fullName = String(row.full_name || '');
      const phone = String(row.phone || '');
      const shippingAddress = [row.address_line, row.city]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .join(', ');

      return {
        id: String(row.id),
        customer_id: row.customer_id ? String(row.customer_id) : '',
        customer_name: row.customer_id ? fullName : 'Khách vãng lai',
        customer_email: '',
        customer_phone: row.customer_id ? phone : '',
        recipient_name: fullName,
        recipient_phone: phone,
        total_price: Number(row.total_price || 0),
        status: String(row.status || 'pending'),
        shipping_address: shippingAddress,
        created_at: String(row.created_at ?? ''),
        items: [] as Array<{ product_id?: string; title: string; quantity: number; price: number }>,
      };
    });

    if (orders.length > 0) {
      const cutoffSec = getCutoffEpochSeconds(days);
      const cutoffMs = cutoffSec * 1000;
      const statusClause = scope === 'open' ? `AND o.status IN ('pending', 'processing')` : '';

      const itemsResult = await db.execute({
        sql: `
          SELECT
            oi.order_id,
            oi.product_id,
            oi.product_title,
            oi.quantity
          FROM order_items oi
          INNER JOIN orders o ON o.id = oi.order_id
          WHERE (
            (o.created_at >= ? AND o.created_at < 100000000000)
            OR o.created_at >= ?
          )
          ${statusClause}
        `,
        args: [cutoffSec, cutoffMs],
      });

      const itemsByOrder = new Map<
        string,
        Array<{ product_id?: string; title: string; quantity: number; price: number }>
      >();

      for (const row of itemsResult.rows as any[]) {
        const orderId = String(row.order_id);
        const list = itemsByOrder.get(orderId) || [];
        list.push({
          product_id: row.product_id ? String(row.product_id) : undefined,
          title: String(row.product_title || ''),
          quantity: Number(row.quantity || 1),
          price: 0,
        });
        itemsByOrder.set(orderId, list);
      }

      for (const order of orders) {
        order.items = itemsByOrder.get(order.id) || [];
      }
    }

    return NextResponse.json(
      { success: true, orders },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Lỗi khi tải danh sách đơn hàng:', error);
    return NextResponse.json({ error: 'Lỗi server khi tải danh sách đơn hàng' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { orderId, status } = body;

    if (!orderId || !status) {
      return NextResponse.json({ error: 'Thiếu thông tin orderId hoặc status' }, { status: 400 });
    }

    const result = await db.execute({
      sql: `UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      args: [status, orderId],
    });

    if (result.rowsAffected === 0) {
      return NextResponse.json({ error: 'Không tìm thấy đơn hàng để cập nhật' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Cập nhật trạng thái đơn hàng thành công' });
  } catch (error) {
    console.error('Lỗi khi cập nhật trạng thái đơn hàng:', error);
    return NextResponse.json({ error: 'Lỗi server khi cập nhật trạng thái' }, { status: 500 });
  }
}