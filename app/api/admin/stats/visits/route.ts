import { db } from '@/lib/turso';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const VN_TZ = 'Asia/Ho_Chi_Minh';
const DAY_MS = 24 * 60 * 60 * 1000;

function formatVnDate(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString('sv-SE', { timeZone: VN_TZ });
}

export async function GET() {
  try {
    const todayVnStr = formatVnDate(Date.now());
    const parts = todayVnStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
      return NextResponse.json({ error: 'Invalid VN date' }, { status: 500 });
    }
    const [y, m, d] = parts as [number, number, number];
    const todayVnMidnightUtcMs = Date.UTC(y, m - 1, d);

    const daysList: string[] = [];
    for (let i = 6; i >= 0; i--) {
      daysList.push(formatVnDate(todayVnMidnightUtcMs - i * DAY_MS));
    }

    const startDate = daysList[0] as string;
    const endDate = daysList[daysList.length - 1] as string;

    const result = await db.execute({
      sql: `
        SELECT
          visit_date,
          COUNT(id) AS total_visits,
          COUNT(DISTINCT
            CASE
              WHEN customer_id IS NOT NULL
                AND TRIM(customer_id) != ''
                AND LOWER(TRIM(customer_id)) NOT IN ('null', 'undefined')
                THEN 'user:' || LOWER(TRIM(customer_id))
              WHEN client_uuid IS NOT NULL
                AND TRIM(client_uuid) != ''
                AND LOWER(TRIM(client_uuid)) NOT IN ('null', 'undefined')
                THEN 'anon:' || LOWER(TRIM(client_uuid))
              ELSE 'row:' || id
            END
          ) AS unique_customers
        FROM customer_visit_logs
        WHERE visit_date >= ? AND visit_date <= ?
        GROUP BY visit_date
      `,
      args: [startDate, endDate],
    });

    const statsMap = new Map<string, { totalVisits: number; uniqueCustomers: number }>();
    for (const row of result.rows as Array<Record<string, unknown>>) {
      statsMap.set(String(row.visit_date), {
        totalVisits: Number(row.total_visits || 0),
        uniqueCustomers: Number(row.unique_customers || 0),
      });
    }

    const chartData = daysList.map((date) => {
      const data = statsMap.get(date) || { totalVisits: 0, uniqueCustomers: 0 };
      return {
        date: date.split('-').reverse().join('/'),
        ...data,
      };
    });

    return NextResponse.json(
      { success: true, data: chartData },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi server';
    console.error('Lỗi API thống kê visits:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}