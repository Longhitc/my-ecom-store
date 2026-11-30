import Grid from "components/grid";
import { defaultSort, sorting } from "lib/constants";
import { db } from 'lib/turso';
import type { Metadata } from "next";
import Link from 'next/link';

// Cố định 18 sản phẩm mỗi trang theo đúng yêu cầu
const PAGE_SIZE = 18;

export async function generateMetadata(props: {
  params: Promise<{ collection: string }>;
}): Promise<Metadata> { 
  const params = await props.params;

  const titles: Record<string, string> = {
    "co-san": "Hàng Có Sẵn",
    "order": "Hàng Order",
    "tt-namnu": "Thời Trang Nam Nữ",
    "tt-nam": "Thời Trang Nam",
    "tt-nu": "Thời Trang Nữ",
    "tt-te": "Thời Trang Trẻ Em",
    "gd-crocs": "Giày Dép Crocs",
    "crocs-nam": "Crocs Nam",
    "crocs-nu": "Crocs Nữ",
    "crocs-tre-em": "Crocs Trẻ Em",
    "crocs-unisex": "Crocs Unisex",
    "pk": "Phụ Kiện",
    "vay-nu": "Váy Nữ",
    "ao-nu": "Áo Nữ",
    "set-bo": "Set & Bộ",
  };

  const title = titles[params.collection] || params.collection;

  return {
    title: `${title} | ĐẸP VÀ XINH SHOP`,
    description: `Danh sách sản phẩm ${title}`,
  };
}

async function getCollectionProducts(collection: string, sort?: string, page: number = 1) {
  try {
    const { sortKey, reverse } =
      sorting.find((item) => item.slug === sort) || defaultSort;

    // Chuẩn hóa thời gian thực theo chuẩn GMT+7 (Asia/Ho_Chi_Minh)
    const nowVn = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).replace(" ", "T");

    let baseSelect = `
      SELECT p.*, 
             MIN(p.min_price) as original_price,
             MIN(pi.promo_price) as promo_price, 
             pi.discount_value, pi.discount_type,
             MAX(CASE WHEN prm.status = 'active' AND prm.start_date <= ? AND prm.end_date >= ? THEN 1 ELSE 0 END) as is_promoted
      FROM products p
      LEFT JOIN promotion_items pi ON p.id = pi.product_id
      LEFT JOIN promotions prm ON pi.promotion_id = prm.id
    `;

    let sql = '';
    let args: any[] = [nowVn, nowVn];

    if (collection === "search") {
      sql = `
        ${baseSelect}
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `;
    } else if (collection === "co-san" || collection === "order") {
      sql = `
        ${baseSelect}
        WHERE p.type = ?
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `;
      args.push(collection);
    } else if (collection === "gd-crocs") {
      sql = `
        ${baseSelect}
        INNER JOIN product_categories pc ON p.id = pc.product_id
        WHERE pc.category_code = 'gd-crocs' OR pc.category_code IN ('crocs-nam', 'crocs-nu', 'crocs-tre-em', 'crocs-unisex')
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `;
    } else {
      sql = `
        ${baseSelect}
        INNER JOIN product_categories pc ON p.id = pc.product_id
        WHERE pc.category_code = ?
        GROUP BY p.id
        ORDER BY p.created_at DESC
      `;
      args.push(collection);
    }

    const result = await db.execute({ sql, args });

    let filteredRows = result.rows.filter((row: any) => {
      if (row.is_active !== undefined && row.is_active !== null) {
        if (Number(row.is_active) === 0 || row.is_active === false) return false;
      }
      if (row.status && (row.status === 'hidden' || row.status === 'inactive')) {
        return false;
      }
      return true;
    });

    let products = filteredRows.map((row: any) => {
      const rawPrice = Number(row.original_price ?? row.min_price ?? row.price ?? 0);
      
      const rawPromoPrice = Number(row.promo_price ?? 0);
      const roundedPromoPrice = Math.ceil(rawPromoPrice / 1000) * 1000;

      const hasPromo = Number(row.is_promoted) === 1 && 
                       row.promo_price !== null && 
                       row.promo_price !== undefined && 
                       roundedPromoPrice < rawPrice &&
                       rawPrice > 0;

      const originalPriceFormatted = `${rawPrice.toLocaleString('vi-VN')} đ`;
      const promoPriceFormatted = hasPromo ? `${roundedPromoPrice.toLocaleString('vi-VN')} đ` : originalPriceFormatted;

      const discountText = row.discount_type === 'percent' 
        ? `-${row.discount_value}%` 
        : `-${Number(row.discount_value || 0).toLocaleString('vi-VN')}đ`;

      let imageUrl = row.featured_image_url || row.image_url || '';

      if (!imageUrl && row.images) {
        try {
          const parsedImages = typeof row.images === 'string' ? JSON.parse(row.images) : row.images;
          if (Array.isArray(parsedImages) && parsedImages.length > 0) {
            imageUrl = parsedImages[0];
          }
        } catch (e) {
          imageUrl = '';
        }
      }

      return {
        id: String(row.id),
        handle: String(row.handle || row.id),
        title: String(row.title || row.name || 'Sản phẩm'),
        rawPrice: hasPromo ? roundedPromoPrice : rawPrice,
        originalPrice: originalPriceFormatted,
        promoPrice: promoPriceFormatted,
        hasPromo,
        discount: discountText,
        imageUrl: imageUrl,
      };
    });

    if (sortKey === "PRICE") {
      products.sort((a, b) => {
        return reverse ? b.rawPrice - a.rawPrice : a.rawPrice - b.rawPrice;
      });
    }

    const totalProducts = products.length;
    const totalPages = Math.ceil(totalProducts / PAGE_SIZE) || 1;
    
    const startIndex = (page - 1) * PAGE_SIZE;
    const paginatedProducts = products.slice(startIndex, startIndex + PAGE_SIZE);

    return {
      products: paginatedProducts,
      totalPages,
      currentPage: page,
      totalProducts
    };
  } catch (error) {
    console.error("Lỗi lấy sản phẩm theo danh mục:", error);
    return { products: [], totalPages: 1, currentPage: 1, totalProducts: 0 };
  }
}

// Hàm hỗ trợ tính toán dãy số trang thông minh (có dấu ... và giữ lại trang đầu/cuối)
function getPaginationNumbers(currentPage: number, totalPages: number) {
  const delta = 1;
  const range: (number | string)[] = [];
  const rangeWithDots: (number | string)[] = [];

  range.push(1);

  for (let i = currentPage - delta; i <= currentPage + delta; i++) {
    if (i < totalPages && i > 1) {
      range.push(i);
    }
  }

  if (totalPages > 1) {
    range.push(totalPages);
  }

  let l: number | undefined;
  for (let i of range) {
    if (typeof i === 'number') {
      if (l) {
        if (i - l === 2) {
          rangeWithDots.push(l + 1);
        } else if (i - l > 2) {
          rangeWithDots.push('...');
        }
      }
      rangeWithDots.push(i);
      l = i;
    }
  }

  return rangeWithDots;
}

export default async function CategoryPage(props: {
  params: Promise<{ collection: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const searchParams = (await props.searchParams) || {};
  const params = await props.params;
  const { sort, page: pageParam } = searchParams as { [key: string]: string };

  const currentPage = Number(pageParam) || 1;
  const { products, totalPages } = await getCollectionProducts(params.collection, sort, currentPage);

  const createPageUrl = (pageNumber: number) => {
    const paramsObj = new URLSearchParams();
    if (sort) paramsObj.set('sort', sort);
    paramsObj.set('page', pageNumber.toString());
    return `?${paramsObj.toString()}`;
  };

  const paginationPages = getPaginationNumbers(currentPage, totalPages);

  return (
    <section className="pt-4 pb-10 sm:pt-6 sm:pb-12">
      {products.length === 0 ? (
        <p className="py-10 text-center text-neutral-400">
          Không tìm thấy sản phẩm nào trong danh mục này.
        </p>
      ) : (
        <>
          <Grid className="grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {products.map((product) => (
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

          {/* Thanh phân trang số thông minh */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-8 sm:mt-10">
              {/* Nút Trang trước */}
              {currentPage > 1 ? (
                <Link
                  href={createPageUrl(currentPage - 1)}
                  className="px-3 py-2 sm:px-3.5 text-xs font-medium bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition"
                >
                  ← Trang trước
                </Link>
              ) : (
                <span className="px-3 py-2 sm:px-3.5 text-xs font-medium bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-neutral-400 cursor-not-allowed">
                  ← Trang trước
                </span>
              )}

              {/* Các nút số trang và dấu ... */}
              {paginationPages.map((page, index) => {
                if (page === '...') {
                  return (
                    <span key={`dots-${index}`} className="px-2 py-2 text-xs text-neutral-400">
                      ...
                    </span>
                  );
                }

                const isCurrent = page === currentPage;
                return (
                  <Link
                    key={page}
                    href={createPageUrl(Number(page))}
                    className={`min-w-[34px] h-[34px] sm:min-w-[36px] sm:h-[36px] flex items-center justify-center rounded-lg border text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                        : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    {page}
                  </Link>
                );
              })}

              {/* Nút Trang sau */}
              {currentPage < totalPages ? (
                <Link
                  href={createPageUrl(currentPage + 1)}
                  className="px-3 py-2 sm:px-3.5 text-xs font-medium bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 transition"
                >
                  Trang sau →
                </Link>
              ) : (
                <span className="px-3 py-2 sm:px-3.5 text-xs font-medium bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-neutral-400 cursor-not-allowed">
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