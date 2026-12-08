import { db } from '@/lib/turso';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

// =========================================================================
// RÀO CHẮN COOLDOWN 30 GIÂY ĐẦU TIÊN SAU KHI DEPLOY / REBOOT SERVER
// =========================================================================
const SERVER_START_TIME = Date.now();
const COOLDOWN_PERIOD = 30 * 1000; // 30 giây

const BOT_UA_REGEX =
  /bot|crawl|spider|slurp|mediapartners|headless|phantom|selenium|puppeteer|playwright|curl|wget|python|axios|node-fetch|go-http-client|java|httpclient|postman|insomnia|uptime|monitor|pingdom|gtmetrix|lighthouse|facebookexternalhit|whatsapp|telegrambot/i;

const ALLOWED_ORIGINS = [
  'https://depvaxinhshop.com',
  'https://www.depvaxinhshop.com',
  'http://localhost:3000',
];

function isValidRequestSource(origin: string, referer: string): boolean {
  const source = origin || referer;
  if (!source) return false;
  return ALLOWED_ORIGINS.some((allowed) => source.startsWith(allowed));
}

export async function POST(request: Request) {
  try {
    // Nếu request bắn đến trong vòng 30s đầu sau khi server khởi động -> Bỏ qua lập tức
    if (Date.now() - SERVER_START_TIME < COOLDOWN_PERIOD) {
      return NextResponse.json({ success: true, message: 'Ignored: Server just started' }, { status: 200 });
    }

    const headersList = await headers();
    const userAgent = headersList.get('user-agent') || '';
    const acceptLanguage = headersList.get('accept-language') || '';
    const origin = headersList.get('origin') || '';
    const referer = headersList.get('referer') || '';

    // Chặn bot/script, request thiếu User-Agent hoặc thiếu Accept-Language
    if (!userAgent || !acceptLanguage || BOT_UA_REGEX.test(userAgent)) {
      return NextResponse.json({ success: true, skipped: true }, { status: 200 });
    }

    // Chặn request gọi trực tiếp từ ngoài không đi từ chính website
    if (!isValidRequestSource(origin, referer)) {
      return NextResponse.json({ success: true, skipped: true }, { status: 200 });
    }

    const body = await request.json();
    const { clientUuid, customerId } = body;

    if (typeof clientUuid !== 'string' || !clientUuid.trim() || clientUuid.length > 100) {
      return NextResponse.json({ success: false, error: 'Missing or invalid clientUuid' }, { status: 400 });
    }

    // Nhận diện nhanh OS
    let os = 'Unknown OS';
    if (userAgent.includes('Windows')) os = 'Windows';
    else if (userAgent.includes('Android')) os = 'Android';
    else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) os = 'iOS';
    else if (userAgent.includes('Macintosh')) os = 'macOS';
    else if (userAgent.includes('Linux')) os = 'Linux';

    // Nhận diện nhanh Browser
    let browser = 'Unknown Browser';
    if (userAgent.includes('Edg/')) browser = 'Edge';
    else if (userAgent.includes('SamsungBrowser/')) browser = 'Samsung Internet';
    else if (userAgent.includes('Chrome/')) browser = 'Chrome';
    else if (userAgent.includes('Safari/')) browser = 'Safari';
    else if (userAgent.includes('Firefox/')) browser = 'Firefox';

    // Lấy ngày giờ theo múi giờ Việt Nam (GMT+7)
    const nowVn = new Date();
    const dateStr = nowVn.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
    const timeStr = nowVn.toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).replace('T', ' ');

    const visitId = `visit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Lưu vào cơ sở dữ liệu chỉ với 2 cột os và browser
    await db.execute({
      sql: `
        INSERT INTO customer_visit_logs (id, client_uuid, customer_id, visit_date, visit_time, os, browser) 
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      args: [visitId, clientUuid.trim(), customerId || null, dateStr, timeStr, os, browser],
    });

    // Tự động dọn dẹp log cũ hơn 7 ngày
    const d7DaysAgo = new Date();
    d7DaysAgo.setDate(d7DaysAgo.getDate() - 7);
    const cutoffDateStr = d7DaysAgo.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });

    await db.execute({
      sql: `DELETE FROM customer_visit_logs WHERE visit_date < ?`,
      args: [cutoffDateStr],
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Lỗi track visit:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}