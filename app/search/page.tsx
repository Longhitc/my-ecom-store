'use client';

import Grid from 'components/grid';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

interface SearchProductItem {
  id: string;
  handle: string;
  title: string;
  altText: string;
  originalPrice: string;
  promoPrice: string;
  hasPromo: boolean;
  discount: string;
  imageUrl: string;
}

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
  for (const i of range) {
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

export default function SearchPage() {
  const [allProducts, setAllProducts] = useState<SearchProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  useEffect(() => {
    let isMounted = true;

    async function loadCatalog() {
      setLoading(true);
      try {
        const res = await fetch('/api/admin/products', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const rawList: any[] = Array.isArray(data?.products) ? data.products : [];

        const mapped: SearchProductItem[] = rawList
          .filter((row: any) => {
            const active = row?.is_active;
            return active === undefined || active === null || (active !== 0 && active !== '0' && active !== 'false' && active !== false);
          })
          .map((row: any) => {
            const rawPrice = Number(row.price ?? row.min_price ?? 0);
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
              altText: String(row.featured_image_alt || ''),
              originalPrice: originalPriceFormatted,
              promoPrice: promoPriceFormatted,
              hasPromo,
              discount: discountText,
              imageUrl: String(row.featured_image_url || row.image_url || ''),
            };
          });

        if (isMounted) {
          setAllProducts(mapped);
        }
      } catch (err) {
        console.error('Lỗi tải danh sách sản phẩm:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.altText.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
    );
  }, [allProducts, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.ceil(filteredProducts.length / pageSize) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const currentProducts = filteredProducts.slice(startIndex, startIndex + pageSize);
  const paginationPages = getPaginationNumbers(safePage, totalPages);

  return (
    <section className="pt-4 pb-10 sm:pt-6 sm:pb-12">
      {/* Thanh tìm kiếm dài hết 1 hàng (ngang bằng lưới 4 sản phẩm) */}
      <div className="mb-4 sm:mb-6 w-full">
        <div className="flex items-center gap-2 w-full">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Gõ tên sản phẩm để lọc ngay (ví dụ: sục, crocs, snoopy...)"
              className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 pl-3.5 pr-9 py-2 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                title="Xóa từ khóa"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition"
              >
                ✕
              </button>
            )}
          </div>

          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="rounded-lg bg-blue-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap shadow-sm"
            >
              Xóa lọc
            </button>
          )}
        </div>

        {searchTerm.trim() && !loading && (
          <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
            Tìm thấy{' '}
            <span className="font-semibold text-neutral-800 dark:text-neutral-200">
              {filteredProducts.length}
            </span>{' '}
            sản phẩm cho từ khóa{' '}
            <span className="font-semibold text-blue-600">&ldquo;{searchTerm.trim()}&rdquo;</span>
          </p>
        )}
      </div>

      {loading ? (
        <p className="py-12 text-center text-neutral-400 text-sm">Đang tải sản phẩm...</p>
      ) : currentProducts.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-neutral-400 text-sm">
            {searchTerm.trim()
              ? `Không tìm thấy sản phẩm nào khớp với "${searchTerm.trim()}".`
              : 'Không tìm thấy sản phẩm nào.'}
          </p>
          {searchTerm.trim() && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="mt-3 inline-block rounded-lg border border-neutral-300 dark:border-neutral-700 px-3.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            >
              Xem tất cả sản phẩm
            </button>
          )}
        </div>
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
            <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 mt-8 sm:mt-10">
              {safePage > 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentPage(safePage - 1)}
                  className="px-2 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 whitespace-nowrap transition"
                >
                  ← Trang trước
                </button>
              ) : (
                <span className="px-2 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-neutral-400 whitespace-nowrap cursor-not-allowed">
                  ← Trang trước
                </span>
              )}

              {paginationPages.map((page, index) => {
                if (page === '...') {
                  return (
                    <span key={`dots-${index}`} className="px-1 sm:px-2 py-1.5 text-xs text-neutral-400">
                      ...
                    </span>
                  );
                }

                const isCurrent = page === safePage;
                return (
                  <button
                    type="button"
                    key={page}
                    onClick={() => setCurrentPage(Number(page))}
                    className={`min-w-[28px] h-[30px] sm:min-w-[36px] sm:h-[36px] px-1 flex items-center justify-center rounded-lg border text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                        : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    {page}
                  </button>
                );
              })}

              {safePage < totalPages ? (
                <button
                  type="button"
                  onClick={() => setCurrentPage(safePage + 1)}
                  className="px-2 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 whitespace-nowrap transition"
                >
                  Trang sau →
                </button>
              ) : (
                <span className="px-2 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-neutral-400 whitespace-nowrap cursor-not-allowed">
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