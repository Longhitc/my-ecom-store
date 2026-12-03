import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { db } from '../../../../lib/turso';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const code = String(body?.code ?? '').trim();
    const newPassword = String(body?.newPassword ?? '');

    if (!email || !code || !newPassword) {
      return NextResponse.json(
        { message: 'Vui lòng nhập đầy đủ email, mã xác nhận và mật khẩu mới!' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: 'Mật khẩu mới phải có ít nhất 6 ký tự!' },
        { status: 400 }
      );
    }

    const customerRes = await db.execute({
      sql: 'SELECT id FROM customers WHERE LOWER(email) = ? LIMIT 1',
      args: [email],
    });

    if (customerRes.rows.length === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy tài khoản!' },
        { status: 404 }
      );
    }

    const customer = customerRes.rows[0] as Record<string, any>;
    const customerId = String(customer.id);

    const tokenRes = await db.execute({
      sql: `
        SELECT id, expires_at, used
        FROM pw_reset_tokens
        WHERE customer_id = ? AND code = ?
        ORDER BY created_at DESC
        LIMIT 1
      `,
      args: [customerId, code],
    });

    if (tokenRes.rows.length === 0) {
      return NextResponse.json(
        { message: 'Mã xác nhận không đúng!' },
        { status: 400 }
      );
    }

    const tokenRow = tokenRes.rows[0] as Record<string, any>;
    if (Number(tokenRow.used) === 1) {
      return NextResponse.json(
        { message: 'Mã xác nhận này đã được sử dụng!' },
        { status: 400 }
      );
    }

    if (new Date(String(tokenRow.expires_at)).getTime() < Date.now()) {
      return NextResponse.json(
        { message: 'Mã xác nhận đã hết hạn (15 phút). Vui lòng gửi lại mã mới!' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.execute({
      sql: 'UPDATE customers SET password = ? WHERE id = ?',
      args: [hashedPassword, customerId],
    });

    await db.execute({
      sql: 'UPDATE pw_reset_tokens SET used = 1 WHERE id = ?',
      args: [String(tokenRow.id)],
    });

    return NextResponse.json(
      { message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay.' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Lỗi reset-password:', error);
    return NextResponse.json(
      { message: 'Lỗi hệ thống khi đặt lại mật khẩu!' },
      { status: 500 }
    );
  }
}