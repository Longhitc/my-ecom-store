import crypto from 'crypto';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { db } from '../../../../lib/turso';

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body?.email ?? '').trim().toLowerCase();

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { message: 'Vui lòng nhập địa chỉ email hợp lệ!' },
        { status: 400 }
      );
    }

    const customerRes = await db.execute({
      sql: 'SELECT id, name, phone, email FROM customers WHERE LOWER(email) = ? LIMIT 1',
      args: [email],
    });

    if (customerRes.rows.length === 0) {
      return NextResponse.json(
        { message: 'Không tìm thấy tài khoản nào đăng ký với email này!' },
        { status: 404 }
      );
    }

    const customer = customerRes.rows[0] as Record<string, any>;
    const customerId = String(customer.id);
    const registeredEmail = String(customer.email).trim();

    await db.execute({
      sql: 'UPDATE pw_reset_tokens SET used = 1 WHERE customer_id = ? AND used = 0',
      args: [customerId],
    });

    const resetCode = String(crypto.randomInt(100000, 999999));
    const tokenId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await db.execute({
      sql: `
        INSERT INTO pw_reset_tokens (id, customer_id, created_by, email, code, expires_at, used)
        VALUES (?, ?, ?, ?, ?, ?, 0)
      `,
      args: [tokenId, customerId, customerId, registeredEmail.toLowerCase(), resetCode, expiresAt],
    });

    const transporter = createTransporter();
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: registeredEmail,
      subject: 'Mã đặt lại mật khẩu - ĐẸP VÀ XINH SHOP',
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h3>Xin chào ${customer.name || 'quý khách'},</h3>
          <p>Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản (SĐT: <strong>${customer.phone}</strong>).</p>
          <p>Mã xác nhận của bạn là:</p>
          <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px; color: #2563eb;">${resetCode}</p>
          <p>Mã có hiệu lực trong <strong>15 phút</strong>. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.</p>
        </div>
      `,
    });

    return NextResponse.json(
      {
        message: 'Đã gửi mã đặt lại mật khẩu tới email của bạn.',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Lỗi forgot-password:', error);
    return NextResponse.json(
      { message: 'Lỗi hệ thống khi gửi mã đặt lại mật khẩu!' },
      { status: 500 }
    );
  }
}