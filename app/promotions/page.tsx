import Grid from "components/grid";
import CategoryTree from "components/layout/search/category-tree";
import { defaultSort, sorting } from "lib/constants";
import { db } from "lib/turso";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const revalidate = 900;

const PAGE_SIZE = 20;

export const metadata: Metadata = {
  title: "Khuyến mãi | ĐẸP VÀ XINH SHOP",
  description: "Danh sách sản phẩm đang giảm giá tại ĐẸP VÀ XINH SHOP",
};

function getBucketedVnTimestamp(bucketMinutes = 5): string {
  const bucketMs = bucketMinutes * 60 * 1000;
  const bucketedDate = new Date(Math.floor(Date.now() / bucketMs) * bucketMs);
  return bucketedDate
    .toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
    .replace(" ", "T")
    .slice(0, 16);
}

function mapProductRow(row: any) {
  const rawPrice = Number(row.original_price ?? row.min_price ?? 0);
  const rawPromoPrice = Number(row.promo_price ?? 0);
  const roundedPromoPrice = Math.ceil(rawPromoPrice / 1000) * 1000;

  const hasPromo =
    row.promo_price !== null &&
    row.promo_price !== undefined &&
    roundedPromoPrice < rawPrice &&
    rawPrice > 0;

  const originalPriceFormatted = `${rawPrice.toLocaleString("vi-VN")} đ`;
  const promoPriceFormatted = hasPromo
    ? `${roundedPromoPrice.toLocaleString("vi-VN")} đ`
    : originalPriceFormatted;

  const discountText =
    row.discount_type === "percent"
      ? `-${row.discount_value}%`
      : `-${Number(row.discount_value || 0).toLocaleString("vi-VN")}đ`;

  return {
    id: String(row.id),
    handle: String(row.handle || row.id),
    title: String(row.title || row.featured_image_alt || "Sản phẩm"),
    rawPrice: hasPromo ? roundedPromoPrice : rawPrice,
    originalPrice: originalPriceFormatted,
    promoPrice: promoPriceFormatted,
    hasPromo,
    discount: discountText,
    imageUrl: String(row.featured_image_url || ""),
  };
}

async function getPromoProducts(sort?: string, query?: string, page: number = 1) {
  try {
    const { sortKey, reverse } =
      sorting.find((item) => item.slug === sort) || defaultSort;

    const nowVn = getBucketedVnTimestamp(5);
    const activeFilter = `(p.is_active IS NULL OR (p.is_active != 0 AND p.is_active != '0' AND p.is_active != 'false'))`;

    const trimmedQuery = (query || "").trim();
    const searchFilter = trimmedQuery
      ? ` AND (LOWER(p.title) LIKE ? OR LOWER(p.featured_image_alt) LIKE ? OR LOWER(p.id) LIKE ?)`
      : "";

    const likePattern = `%${trimmedQuery.toLowerCase()}%`;
    const filterArgs = trimmedQuery ? [likePattern, likePattern, likePattern] : [];

    const safeReqPage = Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1);

    const promoBaseCte = `
      WITH promo_products AS (
        SELECT
          p.id,
          p.handle,
          p.title,
          p.featured_image_alt,
          p.min_price,
          p.featured_image_url,
          p.created_at,
          p.min_price AS original_price,
          MIN(pi.promo_price) AS promo_price,
          MIN(pi.discount_value) AS discount_value,
          MIN(pi.discount_type) AS discount_type,
          MAX(pi.created_at) AS promo_created_at
        FROM promotion_items pi
        INNER JOIN promotions prm ON pi.promotion_id = prm.id
        INNER JOIN products p ON pi.product_id = p.id
        WHERE ${activeFilter}
          AND prm.status = 'active'
          AND (prm.start_date IS NULL OR prm.start_date = '' OR prm.start_date <= ?)
          AND (prm.end_date IS NULL OR prm.end_date = '' OR prm.end_date >= ?)
          ${searchFilter}
        GROUP BY p.id
      )
    `;

    if (sortKey !== "PRICE") {
      const offset = (safeReqPage - 1) * PAGE_SIZE;

      const pagedSql = `
        ${promoBaseCte},
        paged_promo AS (
          SELECT
            pp.*,
            COUNT(*) OVER() AS total_count
          FROM promo_products pp
          ORDER BY pp.promo_created_at DESC, pp.created_at DESC
          LIMIT ? OFFSET ?
        )
        SELECT * FROM paged_promo
        ORDER BY promo_created_at DESC, created_at DESC
      `;

      const result = await db.execute({
        sql: pagedSql,
        args: [nowVn, nowVn, ...filterArgs, PAGE_SIZE, offset],
      });

      const totalProducts = Number(result.rows[0]?.total_count || 0);
      const totalPages = Math.ceil(totalProducts / PAGE_SIZE) || 1;
      const safePage = Math.min(safeReqPage, totalPages);

      return {
        products: result.rows.map(mapProductRow),
        totalPages,
        currentPage: safePage,
        totalProducts,
      };
    }

    const sortedSql = `
      ${promoBaseCte}
      SELECT * FROM promo_products
      ORDER BY promo_created_at DESC, created_at DESC
    `;

    const result = await db.execute({
      sql: sortedSql,
      args: [nowVn, nowVn, ...filterArgs],
    });

    const products = result.rows.map(mapProductRow);
    products.sort((a, b) => (reverse ? b.rawPrice - a.rawPrice : a.rawPrice - b.rawPrice));

    const totalProducts = products.length;
    const totalPages = Math.ceil(totalProducts / PAGE_SIZE) || 1;
    const safePage = Math.min(safeReqPage, totalPages);
    const startIndex = (safePage - 1) * PAGE_SIZE;

    return {
      products: products.slice(startIndex, startIndex + PAGE_SIZE),
      totalPages,
      currentPage: safePage,
      totalProducts,
    };
  } catch (error) {
    console.error("Lỗi lấy danh sách sản phẩm khuyến mãi:", error);
    return { products: [], totalPages: 1, currentPage: 1, totalProducts: 0 };
  }
}

export default async function PromotionsPage(props: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const searchParams = (await props.searchParams) || {};
  const { sort, q, page: pageParam } = searchParams as { [key: string]: string };

  const reqPage = Number(pageParam) || 1;
  const { products, totalPages, totalProducts, currentPage } = await getPromoProducts(
    sort,
    q,
    reqPage
  );

  const activeSort =
    sorting.find((item) => (item.slug || "") === (sort || defaultSort.slug || "")) ||
    defaultSort;

  const createSortUrl = (sortSlug: string) => {
    const paramsObj = new URLSearchParams();
    if (sortSlug) paramsObj.set("sort", sortSlug);
    if (q) paramsObj.set("q", q);
    return `?${paramsObj.toString()}`;
  };

  const createPageUrl = (pageNumber: number) => {
    const paramsObj = new URLSearchParams();
    if (sort) paramsObj.set("sort", sort);
    if (q) paramsObj.set("q", q);
    paramsObj.set("page", pageNumber.toString());
    return `?${paramsObj.toString()}`;
  };

  const clearFilterUrl = sort ? `/promotions?sort=${encodeURIComponent(sort)}` : "/promotions";

  return (
    <div className="mx-auto flex max-w-screen-2xl flex-col gap-6 md:gap-8 px-4 pt-4 pb-10 text-black md:flex-row dark:text-white sm:pt-6 sm:pb-12">
      {/* CỘT TRÁI: CATEGORY TREE */}
      <Suspense fallback={null}>
        <CategoryTree />
      </Suspense>

      {/* CỘT GIỮA: TÌM KIẾM + LƯỚI SẢN PHẨM KHUYẾN MÃI + PHÂN TRANG */}
      <section className="order-last min-w-0 flex-1 md:order-none">
        <div className="mb-4 sm:mb-6 w-full">
          <form action="/promotions" method="GET" className="flex items-center gap-2 w-full">
            {sort && <input type="hidden" name="sort" value={sort} />}
            <div className="relative flex-1">
              <input
                type="text"
                name="q"
                defaultValue={q || ""}
                placeholder="Gõ tên sản phẩm để tìm (ví dụ: sục, crocs, snoopy...)"
                className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 pl-3.5 pr-4 py-2 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 transition"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap shadow-sm"
            >
              Tìm kiếm
            </button>
            {q?.trim() && (
              <Link
                href={clearFilterUrl}
                prefetch={false}
                className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition whitespace-nowrap"
              >
                Xóa lọc
              </Link>
            )}
          </form>

          {q?.trim() && (
            <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              Tìm thấy{" "}
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                {totalProducts}
              </span>{" "}
              sản phẩm khuyến mãi cho từ khóa{" "}
              <span className="font-semibold text-blue-600">&ldquo;{q.trim()}&rdquo;</span>
            </p>
          )}
        </div>

        {products.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-neutral-400">
              {q?.trim()
                ? `Không tìm thấy sản phẩm khuyến mãi nào khớp với "${q.trim()}".`
                : "Hiện chưa có sản phẩm nào đang chạy giảm giá."}
            </p>
            {q?.trim() && (
              <Link
                href={clearFilterUrl}
                prefetch={false}
                className="mt-3 inline-block rounded-lg border border-neutral-300 dark:border-neutral-700 px-3.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
              >
                Xem tất cả khuyến mãi
              </Link>
            )}
          </div>
        ) : (
          <>
            <Grid className="grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {products.map((product) => (
                <Link
                  key={product.id}
                  href={`/product/${product.handle}`}
                  prefetch={false}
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
                          loading="lazy"
                          decoding="async"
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
              <div className="mt-8 sm:mt-10 flex items-center justify-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 py-2.5 text-xs text-neutral-500 dark:text-neutral-400">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {currentPage > 1 ? (
                    <Link
                      href={createPageUrl(1)}
                      prefetch={false}
                      className="rounded-lg border border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-2 py-1 text-neutral-800 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      «
                    </Link>
                  ) : (
                    <span className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 px-2 py-1 text-neutral-400 opacity-40 cursor-not-allowed">
                      «
                    </span>
                  )}

                  {currentPage > 1 ? (
                    <Link
                      href={createPageUrl(currentPage - 1)}
                      prefetch={false}
                      className="rounded-lg border border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-2.5 py-1 text-neutral-800 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      ⬅️ Trước
                    </Link>
                  ) : (
                    <span className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 px-2.5 py-1 text-neutral-400 opacity-40 cursor-not-allowed">
                      ⬅️ Trước
                    </span>
                  )}

                  <form action="/promotions" method="GET" className="flex items-center gap-1 px-1">
                    {sort && <input type="hidden" name="sort" value={sort} />}
                    {q && <input type="hidden" name="q" value={q} />}
                    <input
                      key={currentPage}
                      type="number"
                      name="page"
                      min={1}
                      max={totalPages}
                      defaultValue={currentPage}
                      className="w-12 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 px-1.5 py-1 text-center font-bold text-amber-500 dark:text-amber-400 focus:border-amber-500 focus:outline-none [appearance:textfield]"
                    />
                    <span>/</span>
                    <span className="font-semibold text-neutral-900 dark:text-white">{totalPages}</span>
                    <button
                      type="submit"
                      className="ml-1 rounded-md bg-amber-500/20 px-2 py-1 font-semibold text-amber-600 dark:text-amber-300 hover:bg-amber-500/30"
                    >
                      Đi
                    </button>
                  </form>

                  {currentPage < totalPages ? (
                    <Link
                      href={createPageUrl(currentPage + 1)}
                      prefetch={false}
                      className="rounded-lg border border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-2.5 py-1 text-neutral-800 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      Sau ➡️
                    </Link>
                  ) : (
                    <span className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 px-2.5 py-1 text-neutral-400 opacity-40 cursor-not-allowed">
                      Sau ➡️
                    </span>
                  )}

                  {currentPage < totalPages ? (
                    <Link
                      href={createPageUrl(totalPages)}
                      prefetch={false}
                      className="rounded-lg border border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-2 py-1 text-neutral-800 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      »
                    </Link>
                  ) : (
                    <span className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 px-2 py-1 text-neutral-400 opacity-40 cursor-not-allowed">
                      »
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* CỘT PHẢI: SORT BY (MOBILE: DROPDOWN, PC: DANH SÁCH) */}
      <aside className="order-none flex-none md:order-last md:w-[125px]">
        {/* Mobile dropdown */}
        <details className="group relative md:hidden">
          <summary className="flex w-full cursor-pointer list-none items-center justify-between rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm text-neutral-900 shadow-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-white [&::-webkit-details-marker]:hidden">
            <span>{activeSort.title}</span>
            <svg
              className="h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </summary>
          <ul className="absolute left-0 right-0 z-40 mt-1 overflow-hidden rounded-lg border border-neutral-200 bg-white py-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900">
            {sorting.map((item) => {
              const isActive = (sort || defaultSort.slug) === item.slug;
              return (
                <li key={item.slug || item.title}>
                  <Link
                    href={createSortUrl(item.slug || "")}
                    prefetch={false}
                    className={`block px-4 py-2 text-sm transition ${
                      isActive
                        ? "bg-neutral-100 font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-white"
                        : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
                    }`}
                  >
                    {item.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>

        {/* Desktop list */}
        <div className="hidden md:block">
          <p className="mb-2 text-[11px] font-medium text-neutral-400">Sort by</p>
          <ul className="space-y-1.5 text-xs">
            {sorting.map((item) => {
              const isActive = (sort || defaultSort.slug) === item.slug;
              return (
                <li key={item.slug || item.title}>
                  <Link
                    href={createSortUrl(item.slug || "")}
                    prefetch={false}
                    className={`block transition ${
                      isActive
                        ? "font-semibold text-neutral-900 underline dark:text-white"
                        : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
                    }`}
                  >
                    {item.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </div>
  );
}