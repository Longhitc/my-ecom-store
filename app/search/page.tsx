import Grid from "components/grid";
import { db } from 'lib/turso';
import type { Metadata } from "next";
import Link from 'next/link';

export const metadata: Metadata = {
  title: "Search",
  description: "Search for products in the store.",
};

function getMinuteVnTimestamp(): string {
  return new Date()
    .toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
    .replace(" ", "T")
    .slice(0, 16);
}

async function getProductsData(query?: string, page: number = 1, pageSize: number = 20) {
  try {
    const nowVn = getMinuteVnTimestamp();
    const trimmedQuery = query?.trim() || "";

    let whereClause = `WHERE (p.is_active IS NULL OR (p.is_active != 0 AND p.is_active != '0' AND p.is_active != 'false'))`;
    const filterArgs: any[] = [];

    if (trimmedQuery) {
      whereClause += ` AND (p.title LIKE ? OR p.featured_image_alt LIKE ?)`;
      filterArgs.push(`%${trimmedQuery}%`, `%${trimmedQuery}%`);
    }

    const countSql = `SELECT COUNT(DISTINCT p.id) as total FROM products p ${whereClause}`;
    const countResult = await db.execute({ sql: countSql, args: filterArgs });
    const totalProducts = Number(countResult.rows[0]?.total || 0);
    const totalPages = Math.ceil(totalProducts / pageSize) || 1;
    const safePage = Math.min(Math.max(1, page), totalPages);
    const offset = (safePage - 1) * pageSize;

    const sql = `
      SELECT
        p.id,
        p.handle,
        p.title,
        p.featured_image_alt,
        p.min_price,
        p.featured_image_url,
        p.created_at,
        MIN(p.min_price) as original_price,
        MIN(pi.promo_price) as promo_price,
        pi.discount_value,
        pi.discount_type,
        MAX(CASE WHEN prm.status = 'active' AND prm.start_date <= ? AND prm.end_date >= ? THEN 1 ELSE 0 END) as is_promoted
      FROM products p
      LEFT JOIN promotion_items pi ON p.id = pi.product_id
      LEFT JOIN promotions prm ON pi.promotion_id = prm.id
      ${whereClause}
      GROUP BY p.id
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const queryParams = [nowVn, nowVn, ...filterArgs, pageSize, offset];
    const result = await db.execute({ sql, args: queryParams });

    const products = result.rows.map((row: any) => {
      const rawPrice = Number(row.original_price ?? row.min_price ?? 0);
      const rawPromoPrice = Number(row.promo_price ?? 0);
      const roundedPromoPrice = Math.ceil(rawPromoPrice / 1000) * 1000;

      const hasPromo =
        Number(row.is_promoted) === 1 &&
        row.promo_price !== null &&
        row.promo_price !== undefined &&
        roundedPromoPrice < rawPrice &&
        rawPrice > 0;

      const originalPriceFormatted = `${rawPrice.toLocaleString('vi-VN')} đ`;
      const promoPriceFormatted = hasPromo
        ? `${roundedPromoPrice.toLocaleString('vi-VN')} đ`
        : originalPriceFormatted;

      const discountText =
        row.discount_type === 'percent'
          ? `-${row.discount_value}%`
          : `-${Number(row.discount_value || 0).toLocaleString('vi-VN')}đ`;

      return {
        id: String(row.id),
        handle: String(row.handle || row.id),
        title: String(row.title || row.featured_image_alt || 'Sản phẩm'),
        originalPrice: originalPriceFormatted,
        promoPrice: promoPriceFormatted,
        hasPromo,
        discount: discountText,
        imageUrl: String(row.featured_image_url || ''),
      };
    });

    return { products, totalProducts, totalPages, currentPage: safePage };
  } catch (error) {
    console.error('Lỗi truy vấn sản phẩm từ Turso:', error);
    return { products: [], totalProducts: 0, totalPages: 1, currentPage: 1 };
  }
}

export default async function SearchPage(props: {
  searchParams?: Promise<{ q?: string; sort?: string; page?: string }>;
}) {
  const searchParams = await props.searchParams;
  const query = searchParams?.q;
  const requestedPage = Number(searchParams?.page) || 1;
  const pageSize = 20;

  const {
    products: currentProducts,
    totalPages,
    currentPage,
  } = await getProductsData(query, requestedPage, pageSize);

  const createPageUrl = (pageNumber: number) => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    params.set('page', String(pageNumber));
    return `/search?${params.toString()}`;
  };

  return (
    <section className="mx-auto max-w-screen-2xl px-3 py-3 sm:px-4 md:px-6 md:py-4 space-y-6">
      {currentProducts.length === 0 ? (
        <p className="py-12 text-center text-neutral-400 text-sm">Không tìm thấy sản phẩm nào.</p>
      ) : (
        <>
          <Grid className="grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {currentProducts.map((product) => (
              <Link
                key={product.id}
                href={`/product/${product.handle}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black transition-all hover:border-blue-600 p-2 sm:p-3"
              >
                {product.hasPromo && product.discount && (
                  <span className="absolute top-2 left-2 sm:top-3 sm:left-3 z-10 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
                    {product.discount}
                  </span>
                )}

                <div className="w-full sm:w-3/4 mx-auto pt-0.5 sm:pt-2">
                  <div className="relative aspect-square overflow-hidden rounded-md bg-neutral-100 dark:bg-neutral-900">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-neutral-500">
                        Chưa có ảnh
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-2 flex flex-1 flex-col justify-between gap-1.5">
                  <span className="text-xs sm:text-sm font-medium text-neutral-800 dark:text-white line-clamp-2 leading-snug min-h-[2.25rem] sm:min-h-[2.5rem]">
                    {product.title}
                  </span>

                  {product.hasPromo ? (
                    <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                      <span className="text-[11px] sm:text-xs text-neutral-400 line-through">
                        {product.originalPrice}
                      </span>
                      <span className="text-xs sm:text-sm font-semibold text-red-600">
                        {product.promoPrice}
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <span className="rounded-full bg-blue-600 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap shadow-sm">
                        {product.originalPrice}
                      </span>
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </Grid>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-6 border-t border-neutral-200 dark:border-neutral-800">
              {currentPage > 1 ? (
                <Link
                  href={createPageUrl(currentPage - 1)}
                  className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  ← Trang trước
                </Link>
              ) : (
                <span className="px-3 py-1.5 rounded border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-300 dark:text-neutral-700 cursor-not-allowed">
                  ← Trang trước
                </span>
              )}

              <div className="flex items-center gap-1 px-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <Link
                    key={p}
                    href={createPageUrl(p)}
                    className={`w-8 h-8 flex items-center justify-center rounded text-xs font-bold transition-colors ${
                      p === currentPage
                        ? 'bg-blue-600 text-white shadow'
                        : 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {p}
                  </Link>
                ))}
              </div>

              {currentPage < totalPages ? (
                <Link
                  href={createPageUrl(currentPage + 1)}
                  className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  Trang sau →
                </Link>
              ) : (
                <span className="px-3 py-1.5 rounded border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-300 dark:text-neutral-700 cursor-not-allowed">
                  Trang sau →
                </span>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}