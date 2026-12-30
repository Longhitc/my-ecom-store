import { db } from "@/lib/turso";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";

const BOT_UA_PATTERN =
  /(bot|crawler|spider|headless|lighthouse|pingdom|uptimerobot|vercel|preview|curl|wget|python-requests|axios|go-http-client)/i;

function getCustomerIdFromSessionCookie(rawValue?: string): string | null {
  if (!rawValue) return null;
  try {
    const parsed = JSON.parse(rawValue);
    const id = parsed?.id ?? parsed?.customerId ?? parsed?.user_id ?? null;
    return id ? String(id).trim() : null;
  } catch {
    try {
      const decoded = decodeURIComponent(rawValue);
      const parsed = JSON.parse(decoded);
      const id = parsed?.id ?? parsed?.customerId ?? parsed?.user_id ?? null;
      return id ? String(id).trim() : null;
    } catch {
      return null;
    }
  }
}

export async function POST(request: Request) {
  try {
    const headersList = await headers();
    const userAgent = headersList.get("user-agent") || "";
    const purpose = (
      headersList.get("purpose") ||
      headersList.get("sec-purpose") ||
      ""
    ).toLowerCase();
    const isPrefetch =
      headersList.get("x-middleware-prefetch") === "1" ||
      headersList.get("next-router-prefetch") === "1" ||
      purpose.includes("prefetch");

    if (isPrefetch || !userAgent || BOT_UA_PATTERN.test(userAgent)) {
      return NextResponse.json(
        { success: true, skipped: "bot_or_prefetch" },
        { status: 200 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const cookieStore = await cookies();

    // Ưu tiên cookie bền vững trước, fallback body.clientUuid
    const cookieUuid = cookieStore.get("shop_client_uuid")?.value?.trim() || "";
    const bodyUuid = String(body?.clientUuid || "").trim();
    const clientUuid = cookieUuid || bodyUuid;

    if (!clientUuid) {
      return NextResponse.json(
        { success: false, error: "Missing clientUuid" },
        { status: 400 }
      );
    }

    const sessionCustomerId = getCustomerIdFromSessionCookie(
      cookieStore.get("customer_session")?.value
    );
    const bodyCustomerId = body?.customerId ? String(body.customerId).trim() : null;
    const customerId = sessionCustomerId || bodyCustomerId || null;

    let os = "Unknown OS";
    if (userAgent.includes("Windows")) os = "Windows";
    else if (userAgent.includes("Android")) os = "Android";
    else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) os = "iOS";
    else if (userAgent.includes("Macintosh")) os = "macOS";
    else if (userAgent.includes("Linux")) os = "Linux";

    let browser = "Unknown Browser";
    if (userAgent.includes("Edg/")) browser = "Edge";
    else if (userAgent.includes("SamsungBrowser/")) browser = "Samsung Internet";
    else if (userAgent.includes("Chrome/")) browser = "Chrome";
    else if (userAgent.includes("Safari/")) browser = "Safari";
    else if (userAgent.includes("Firefox/")) browser = "Firefox";

    const now = new Date();
    const dateStr = now.toLocaleDateString("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
    });
    const timeStr = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(now);

    // Chống đếm trùng trong cùng ngày cho cùng client_uuid
    const existing = await db.execute({
      sql: `SELECT id FROM customer_visit_logs WHERE client_uuid = ? AND visit_date = ? LIMIT 1`,
      args: [clientUuid, dateStr],
    });

    if (!existing.rows.length) {
      const visitId = `visit_${Date.now()}_${Math.random()
        .toString(36)
        .substring(2, 7)}`;

      await db.execute({
        sql: `
          INSERT INTO customer_visit_logs (id, client_uuid, customer_id, visit_date, visit_time, os, browser)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        args: [visitId, clientUuid, customerId, dateStr, timeStr, os, browser],
      });
    }

    const res = NextResponse.json(
      { success: true, customerId, deduped: Boolean(existing.rows.length) },
      { status: 200 }
    );

    if (!cookieUuid) {
      res.cookies.set("shop_client_uuid", clientUuid, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    }

    return res;
  } catch (error: any) {
    console.error("Lỗi track visit:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}