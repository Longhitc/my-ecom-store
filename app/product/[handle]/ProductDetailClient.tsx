"use client";

import { useCart } from 'context/CartContext';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface CustomerSession {
  id?: string | number;
  name?: string;
  fullName?: string;
  full_name?: string;
  email?: string;
  admin?: unknown;
}

interface ReviewItem {
  id: string | number;
  name: string;
  date: string;
  rating?: number;
  comment: string;
}

const AUTH_CACHE_KEY = 'shop_auth_me_v1';
const AUTH_TTL_MS = 5 * 60 * 1000;

const PRODUCTS_LIST_CACHE_KEY = 'shop_admin_products_list_v1';
const PRODUCTS_LIST_TTL_MS = 5 * 60 * 1000;
const PRODUCT_DETAIL_TTL_MS = 5 * 60 * 1000;

const PROMOS_CACHE_KEY = 'shop_admin_promotions_v1';
const PROMOS_TTL_MS = 5 * 60 * 1000;

const normalizeText = (str: unknown) => String(str || '').trim().toLowerCase();

function readCache<T>(key: string, ttlMs: number): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; data?: T };
    if (
      typeof parsed.savedAt === 'number' &&
      Date.now() - parsed.savedAt < ttlMs &&
      parsed.data !== undefined
    ) {
      return parsed.data;
    }
  } catch {}
  return null;
}

function writeCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {}
}

function getOrCreateClientUuid(): string {
  if (typeof window === 'undefined') return '';
  try {
    let uuid = localStorage.getItem('shop_client_uuid');
    if (!uuid) {
      uuid = 'client_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('shop_client_uuid', uuid);
    }
    return uuid;
  } catch {
    return '';
  }
}

export default function ProductDetailClient({ handle }: { handle: string }) {
  const router = useRouter();
  const { addToCart, setIsCartOpen } = useCart();

  const [product, setProduct] = useState<any>(null);
  const [promotionsList, setPromotionsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});

  const [clientUuid, setClientUuid] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<CustomerSession | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [newReview, setNewReview] = useState({ name: '', rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  }, [router]);

  useEffect(() => {
    setClientUuid(getOrCreateClientUuid());
  }, []);

  useEffect(() => {
    let isMounted = true;

    const applyCustomer = (customer: CustomerSession | null) => {
      if (!isMounted) return;
      setCurrentUser(customer);
      const displayName =
        customer?.fullName || customer?.full_name || customer?.name || customer?.email || '';
      if (displayName) {
        setNewReview((prev) => (prev.name ? prev : { ...prev, name: displayName }));
      }
    };

    const cachedCustomer = readCache<CustomerSession | null>(AUTH_CACHE_KEY, AUTH_TTL_MS);
    if (cachedCustomer !== null) {
      applyCustomer(cachedCustomer);
      setCheckingAuth(false);
      return () => {
        isMounted = false;
      };
    }

    async function fetchCustomerSession() {
      setCheckingAuth(true);
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          const customer = data?.customer || null;
          writeCache(AUTH_CACHE_KEY, customer);
          applyCustomer(customer);
        }
      } catch (err) {
        console.error('Lỗi kiểm tra phiên đăng nhập:', err);
      } finally {
        if (isMounted) setCheckingAuth(false);
      }
    }

    fetchCustomerSession();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function fetchData() {
      setLoading(true);
      try {
        const cachedProducts = readCache<any[]>(PRODUCTS_LIST_CACHE_KEY, PRODUCTS_LIST_TTL_MS);
        let productsList: any[] = cachedProducts ?? [];

        if (!cachedProducts) {
          const res = await fetch('/api/admin/products');
          if (!res.ok) {
            if (isMounted) setLoading(false);
            return;
          }
          const data = await res.json();
          productsList = Array.isArray(data.products) ? data.products : [];
          writeCache(PRODUCTS_LIST_CACHE_KEY, productsList);
        }

        const foundProduct = productsList.find((p: any) => p.handle === handle);
        if (!foundProduct) {
          if (isMounted) {
            setProduct(null);
            setLoading(false);
          }
          return;
        }

        const detailCacheKey = `shop_product_detail_v1_${foundProduct.id}`;
        let targetProduct = readCache<any>(detailCacheKey, PRODUCT_DETAIL_TTL_MS);
        if (!targetProduct) {
          const detailRes = await fetch(`/api/admin/products?id=${foundProduct.id}`);
          if (detailRes.ok) {
            const detailData = await detailRes.json();
            targetProduct = detailData.product || foundProduct;
            writeCache(detailCacheKey, targetProduct);
          } else {
            targetProduct = foundProduct;
          }
        }

        if (!isMounted) return;
        setProduct(targetProduct);

        const uuid = clientUuid || getOrCreateClientUuid();
        const cachedPromos = readCache<any[]>(PROMOS_CACHE_KEY, PROMOS_TTL_MS);

        const interactionPromise = targetProduct?.id
          ? fetch(
              `/api/products/interaction?product_id=${encodeURIComponent(
                String(targetProduct.id)
              )}&client_uuid=${encodeURIComponent(uuid)}`
            )
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          : Promise.resolve(null);

        const promosPromise = cachedPromos
          ? Promise.resolve({ promotions: cachedPromos })
          : fetch('/api/admin/promotions')
              .then((r) => (r.ok ? r.json() : null))
              .catch((e) => {
                console.error('Lỗi khi tải danh sách khuyến mãi:', e);
                return null;
              });

        const [interactionData, promoData] = await Promise.all([interactionPromise, promosPromise]);
        if (!isMounted) return;

        if (interactionData?.success) {
          setLikeCount(Number(interactionData.likesCount || 0));
          setIsLiked(Boolean(interactionData.isLiked));
          setReviews(Array.isArray(interactionData.reviews) ? interactionData.reviews : []);
        }

        const allPromos = Array.isArray(promoData?.promotions) ? promoData.promotions : [];
        if (!cachedPromos && allPromos.length > 0) {
          writeCache(PROMOS_CACHE_KEY, allPromos);
        }

        const nowVn = new Date()
          .toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
          .replace(' ', 'T');

        const validPromos = allPromos.filter((p: any) => {
          const isActive = p.status === 'active';
          const hasStarted = !p.start_date || p.start_date <= nowVn;
          const notEnded = !p.end_date || p.end_date >= nowVn;
          return isActive && hasStarted && notEnded;
        });

        setPromotionsList(validPromos);
      } catch (err) {
        console.error('Lỗi khi tải sản phẩm:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchData();
    return () => {
      isMounted = false;
    };
  }, [handle, clientUuid]);

  const validImages = useMemo<string[]>(() => {
    if (!product) return [];
    const list: string[] = [];
    if (Array.isArray(product.images)) {
      for (const img of product.images) {
        if (typeof img === 'string' && img.trim().length > 0) {
          list.push(img.trim());
        }
      }
    }
    const featImg = product.featured_image_url || product.featuredImage?.url;
    if (list.length === 0 && typeof featImg === 'string' && featImg.trim().length > 0) {
      list.push(featImg.trim());
    }
    return list;
  }, [product]);

  const currentIndex = useMemo(() => {
    if (!selectedImage || validImages.length === 0) return 0;
    const idx = validImages.indexOf(selectedImage);
    return idx >= 0 ? idx : 0;
  }, [selectedImage, validImages]);

  const handleSelectImageByIndex = useCallback(
    (nextIndex: number) => {
      if (validImages.length === 0) return;
      const wrappedIndex = (nextIndex + validImages.length) % validImages.length;
      const nextImg = validImages[wrappedIndex];
      if (nextImg) {
        setSelectedImage(nextImg);
        thumbRefs.current[wrappedIndex]?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center',
        });
      }
    },
    [validImages]
  );

  const computedOptions = useMemo(() => {
    if (!product) return [];
    if (Array.isArray(product.options) && product.options.length > 0) return product.options;

    if (Array.isArray(product.variants)) {
      const optionMap: Record<string, Set<string>> = {};

      for (const v of product.variants) {
        if (Array.isArray(v.selectedOptions)) {
          for (const so of v.selectedOptions) {
            if (so?.name && so?.value) {
              const optName = String(so.name);
              if (!optionMap[optName]) optionMap[optName] = new Set<string>();
              optionMap[optName].add(String(so.value));
            }
          }
        } else if (v.title && v.title !== 'Mặc định') {
          const parts = String(v.title)
            .split('/')
            .map((s) => s.trim())
            .filter(Boolean);

          if (parts.length === 2) {
            const [color, size] = parts;
            if (color && size) {
              if (!optionMap['Màu sắc']) optionMap['Màu sắc'] = new Set<string>();
              if (!optionMap['Size']) optionMap['Size'] = new Set<string>();
              optionMap['Màu sắc'].add(color);
              optionMap['Size'].add(size);
            }
          } else if (parts.length === 1) {
            const [category] = parts;
            if (category) {
              if (!optionMap['Phân loại']) optionMap['Phân loại'] = new Set<string>();
              optionMap['Phân loại'].add(category);
            }
          }
        }
      }

      return Object.keys(optionMap).map((key, idx) => ({
        id: String(idx + 1),
        name: key,
        values: Array.from(optionMap[key] || []),
      }));
    }

    return [];
  }, [product]);

  useEffect(() => {
    if (!product) return;
    setSelectedImage(validImages[0] || null);

    const initial: Record<string, string> = {};
    for (const opt of computedOptions) {
      initial[opt.name] = opt.values?.[0] || '';
    }
    setSelectedOptions(initial);
    setQuantity(1);
  }, [product?.id, computedOptions, validImages]);

  const selectedVariant = useMemo(() => {
    if (!product?.variants?.length) return undefined;

    const matched = product.variants.find((variant: any) => {
      if (Array.isArray(variant.selectedOptions)) {
        return variant.selectedOptions.every(
          (sel: any) => normalizeText(sel.value) === normalizeText(selectedOptions[sel.name])
        );
      }

      if (variant.title) {
        const selectedVals = Object.values(selectedOptions).map(normalizeText);
        const titleParts = String(variant.title).split('/').map(normalizeText);
        return selectedVals.every((val) => titleParts.includes(val));
      }

      return false;
    });

    return matched || product.variants[0];
  }, [product?.variants, selectedOptions]);

  const stockQuantity = Number(
    selectedVariant?.quantity_available ??
      selectedVariant?.quantityAvailable ??
      selectedVariant?.inventory_quantity ??
      selectedVariant?.quantity ??
      selectedVariant?.stock ??
      product?.stock ??
      0
  );

  const isAvailable = stockQuantity > 0;
  const originalPrice = Number(
    selectedVariant?.amount ?? selectedVariant?.price ?? product?.price ?? 0
  );

  const activePromoItem = useMemo(() => {
    if (promotionsList.length === 0 || !product) return null;
    if (selectedVariant?.id) {
      const byVariant = promotionsList.find(
        (item: any) =>
          String(item.product_id) === String(product.id) &&
          String(item.variant_id) === String(selectedVariant.id)
      );
      if (byVariant) return byVariant;
    }
    return (
      promotionsList.find((item: any) => String(item.product_id) === String(product.id)) || null
    );
  }, [promotionsList, product, selectedVariant?.id]);

  const rawPromoPrice = activePromoItem?.promo_price ? Number(activePromoItem.promo_price) : null;
  const promoPrice = rawPromoPrice !== null ? Math.ceil(rawPromoPrice / 1000) * 1000 : null;
  const finalPrice = promoPrice !== null && promoPrice < originalPrice ? promoPrice : originalPrice;
  const hasDiscount = promoPrice !== null && promoPrice < originalPrice;

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return '5.0';
    const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const reviewerName =
    currentUser?.fullName ||
    currentUser?.full_name ||
    currentUser?.name ||
    currentUser?.email ||
    newReview.name.trim();

  const backButton3D = (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Quay lại"
      className="group/back relative inline-flex shrink-0 items-center gap-1 overflow-hidden rounded-full border border-white/80 dark:border-amber-300/30 bg-gradient-to-b from-white via-amber-50/70 to-amber-100/80 dark:from-neutral-800 dark:via-neutral-850 dark:to-neutral-900 px-3 py-1 text-xs font-semibold text-neutral-800 dark:text-amber-100 shadow-[0_3px_0_rgba(217,119,6,0.22),0_5px_12px_rgba(245,158,11,0.18)] dark:shadow-[0_3px_0_rgba(0,0,0,0.65),0_4px_12px_rgba(251,191,36,0.12)] hover:-translate-y-0.5 hover:shadow-[0_4px_0_rgba(217,119,6,0.28),0_7px_16px_rgba(245,158,11,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_rgba(217,119,6,0.22)] transition-all duration-200 cursor-pointer"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/80 dark:via-amber-200/20 to-transparent group-hover/back:translate-x-full transition-transform duration-700 ease-out"
      />
      <svg
        className="relative z-10 h-3.5 w-3.5 text-amber-600 dark:text-amber-300 transition-transform duration-200 group-hover/back:-translate-x-0.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
      </svg>
      <span className="relative z-10 tracking-tight">Quay lại</span>
    </button>
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-screen-xl px-4 py-12 text-center text-sm text-neutral-600 dark:text-neutral-300">
        Đang tải dữ liệu sản phẩm...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-screen-xl px-4 py-12 text-center text-sm space-y-3">
        <div>Không tìm thấy sản phẩm.</div>
        <div>{backButton3D}</div>
      </div>
    );
  }

  const handleOptionChange = (optionName: string, value: string) => {
    setSelectedOptions((prev) => ({
      ...prev,
      [optionName]: value,
    }));
  };

  const handleAddToCart = (e: React.FormEvent) => {
    e.preventDefault();

    addToCart({
      id: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
      handle: product.handle,
      title: `${product.title} ${selectedVariant?.title ? `(${selectedVariant.title})` : ''} ${
        !isAvailable ? '[Hàng Đặt Trước]' : ''
      }`,
      price: Number(finalPrice),
      imageUrl: selectedImage || '',
      size: selectedOptions['Size'] || 'Mặc định',
      style:
        selectedOptions['Màu sắc'] ||
        selectedOptions['Loại'] ||
        selectedOptions['Phân loại'] ||
        'Mặc định',
      quantity,
    });

    setIsCartOpen(true);
  };

  const handleToggleLike = async () => {
    const uuid = clientUuid || getOrCreateClientUuid();
    if (!uuid || !product?.id) return;
    try {
      const res = await fetch('/api/products/interaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'LIKE',
          productId: product.id,
          clientUuid: uuid,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setIsLiked(Boolean(data.isLiked));
          setLikeCount(Number(data.likesCount || 0));
        }
      }
    } catch (err) {
      console.error('Lỗi khi thích sản phẩm:', err);
    }
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentUser) {
      alert('Vui lòng đăng nhập để đánh giá sản phẩm.');
      return;
    }

    if (!newReview.comment.trim()) {
      alert('Vui lòng nhập nội dung đánh giá!');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await fetch('/api/products/interaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REVIEW',
          productId: product.id,
          customerId: currentUser.id,
          customerName: reviewerName || 'Khách hàng',
          rating: newReview.rating,
          comment: newReview.comment.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        alert(data.error || 'Vui lòng đăng nhập để đánh giá sản phẩm.');
        return;
      }

      if (res.ok && data.success) {
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setNewReview((prev) => ({ ...prev, rating: 5, comment: '' }));
        alert('Cảm ơn bạn đã đánh giá sản phẩm!');
      } else {
        alert(data.error || 'Gửi đánh giá thất bại!');
      }
    } catch (err) {
      console.error('Lỗi khi gửi đánh giá:', err);
      alert('Lỗi kết nối máy chủ!');
    } finally {
      setSubmittingReview(false);
    }
  };

  const reviewsSectionContent = (
    <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2.5 space-y-2">
      <h2 className="text-sm sm:text-base font-bold leading-tight">Đánh giá & Nhận xét sản phẩm</h2>

      <div className="space-y-2">
        <div className="flex items-center gap-2.5 px-3 py-2 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800">
          <span className="text-lg sm:text-xl font-extrabold text-amber-500 leading-none">
            {averageRating}
          </span>
          <div className="leading-tight">
            <div className="flex text-amber-400 text-xs">★★★★★</div>
            <span className="text-[11px] sm:text-xs text-neutral-600 dark:text-neutral-300">
              Dựa trên {reviews.length} lượt đánh giá
            </span>
          </div>
        </div>

        {checkingAuth ? (
          <div className="p-2.5 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-300">
            Đang kiểm tra đăng nhập...
          </div>
        ) : !currentUser ? (
          <div className="p-2.5 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-200">
            Vui lòng đăng nhập để đánh giá sản phẩm.
          </div>
        ) : (
          <form
            onSubmit={handleAddReview}
            className="space-y-2 bg-neutral-50 dark:bg-neutral-900 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800"
          >
            <h3 className="font-semibold text-[11px] uppercase tracking-wide text-neutral-700 dark:text-neutral-200">
              Gửi đánh giá của bạn
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                readOnly
                value={reviewerName}
                className="w-full bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-300 dark:border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 cursor-not-allowed"
              />
              <select
                value={newReview.rating}
                onChange={(e) => setNewReview({ ...newReview, rating: Number(e.target.value) })}
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500"
              >
                <option value="5">⭐⭐⭐⭐⭐ (5/5 sao - Tuyệt vời)</option>
                <option value="4">⭐⭐⭐⭐ (4/5 sao - Hài lòng)</option>
                <option value="3">⭐⭐⭐ (3/5 sao - Bình thường)</option>
                <option value="2">⭐⭐ (2/5 sao - Không ưng ý)</option>
                <option value="1">⭐ (1/5 sao - Rất tệ)</option>
              </select>
            </div>
            <textarea
              rows={2}
              required
              placeholder="Nhận xét chi tiết về sản phẩm..."
              value={newReview.comment}
              onChange={(e) => setNewReview({ ...newReview, comment: e.target.value })}
              className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg p-2 text-xs focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="bg-black dark:bg-white text-white dark:text-black font-semibold px-3.5 py-1.5 rounded-lg text-xs hover:opacity-85 disabled:opacity-50 transition"
            >
              {submittingReview ? 'Đang gửi...' : 'Gửi nhận xét'}
            </button>
          </form>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-[11px] text-neutral-700 dark:text-neutral-200 uppercase tracking-wide">
          Khách hàng nhận xét ({reviews.length})
        </h3>
        {reviews.length === 0 ? (
          <div className="text-xs text-neutral-600 dark:text-neutral-300 italic py-1">
            Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên đánh giá!
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1 bg-white dark:bg-neutral-950"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs">{rev.name}</span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">{rev.date}</span>
              </div>
              <div className="text-amber-400 text-xs">
                {'★'.repeat(Number(rev.rating || 5))}
                {'☆'.repeat(5 - Number(rev.rating || 5))}
              </div>
              <p className="text-xs text-neutral-700 dark:text-neutral-200">{rev.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-screen-xl px-4 py-1.5 md:py-2 text-black dark:text-white text-sm sm:text-base">
      <div className="flex items-center gap-2.5 mb-2 min-w-0">
        {backButton3D}

        <div className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-tight truncate">
          Home &gt; {product.title}
        </div>
      </div>

      <div className="flex flex-col md:grid md:grid-cols-2 md:gap-8">
        <div className="space-y-2.5 order-1">
          <div className="space-y-1.5">
            <div className="group/gallery relative flex justify-center bg-neutral-100 dark:bg-neutral-900 rounded-lg p-4 border border-neutral-200 dark:border-neutral-800 min-h-[320px] items-center">
              {hasDiscount && (
                <span className="absolute top-3 left-3 z-10 rounded bg-red-600 px-2.5 py-1 text-xs sm:text-sm font-bold text-white shadow">
                  {activePromoItem?.discount_type === 'percent'
                    ? `-${activePromoItem.discount_value}%`
                    : `-${Number(activePromoItem?.discount_value || 0).toLocaleString('vi-VN')}đ`}
                </span>
              )}

              {validImages.length > 1 && (
                <span className="absolute top-3 right-3 z-10 rounded-full bg-black/70 px-3 py-0.5 text-xs font-semibold text-white">
                  {currentIndex + 1} / {validImages.length}
                </span>
              )}

              {selectedImage ? (
                <img
                  src={selectedImage}
                  alt={product.title}
                  decoding="async"
                  className="max-h-[420px] w-full object-contain rounded transition-all duration-300"
                />
              ) : (
                <div className="text-neutral-600 dark:text-neutral-300 text-sm sm:text-base font-medium">
                  Chưa có ảnh sản phẩm
                </div>
              )}

              {validImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleSelectImageByIndex(currentIndex - 1)}
                    aria-label="Ảnh trước"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-neutral-800/90 text-neutral-900 dark:text-white shadow-md border border-neutral-200 dark:border-neutral-700 hover:bg-white dark:hover:bg-neutral-700 transition cursor-pointer"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectImageByIndex(currentIndex + 1)}
                    aria-label="Ảnh tiếp theo"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-neutral-800/90 text-neutral-900 dark:text-white shadow-md border border-neutral-200 dark:border-neutral-700 hover:bg-white dark:hover:bg-neutral-700 transition cursor-pointer"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </>
              )}
            </div>

            {validImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-0.5">
                {validImages.map((imgUrl, index) => (
                  <button
                    key={index}
                    ref={(el) => {
                      thumbRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => handleSelectImageByIndex(index)}
                    className={`relative shrink-0 w-14 h-14 rounded-lg border-2 p-1 bg-neutral-100 dark:bg-neutral-900 overflow-hidden transition-all cursor-pointer ${
                      currentIndex === index
                        ? 'border-blue-600 scale-105'
                        : 'border-neutral-200 dark:border-neutral-800 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.title} ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover rounded"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="hidden md:block">{reviewsSectionContent}</div>
        </div>

        <div className="flex flex-col justify-start space-y-2.5 sm:space-y-3 order-2 mt-3.5 md:mt-0">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight leading-snug">
            {product.title}
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLike}
              className={`flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-semibold transition shadow-sm ${
                isLiked
                  ? 'bg-rose-50 border-rose-500 text-rose-600 dark:bg-rose-950/40'
                  : 'bg-white dark:bg-neutral-900 border-rose-300 text-rose-500 hover:border-rose-500 hover:bg-rose-50/50'
              }`}
            >
              <span className="text-xs">❤️</span>
              <span>{isLiked ? 'Đã thích' : 'Thích'}</span>
            </button>
            <span className="text-xs text-neutral-700 dark:text-neutral-300">
              <strong className="text-black dark:text-white">{likeCount}</strong> khách hàng đã thích sản phẩm này
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            {hasDiscount ? (
              <>
                <span className="text-lg sm:text-xl font-bold text-red-600 dark:text-red-500">
                  {finalPrice.toLocaleString('vi-VN')} đ
                </span>
                <span className="text-xs sm:text-sm font-normal text-neutral-500 line-through">
                  {originalPrice.toLocaleString('vi-VN')} đ
                </span>
              </>
            ) : (
              <span className="text-lg sm:text-xl font-bold text-blue-600 dark:text-blue-500">
                {originalPrice.toLocaleString('vi-VN')} đ
              </span>
            )}
          </div>

          <hr className="border-neutral-200 dark:border-neutral-800" />

          <form onSubmit={handleAddToCart} className="space-y-2.5 sm:space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {computedOptions.map((option: any) => (
                <div key={option.id || option.name}>
                  <label className="block text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 mb-1 uppercase tracking-wide">
                    {option.name}
                  </label>
                  <select
                    value={selectedOptions[option.name] || ''}
                    onChange={(e) => handleOptionChange(option.name, e.target.value)}
                    className="w-full bg-transparent border border-neutral-300 dark:border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-blue-500 dark:bg-neutral-900"
                  >
                    {option.values.map((val: string) => (
                      <option key={val} value={val} className="dark:bg-neutral-900">
                        {val}
                      </option>
                    ))}
                  </select>
                </div>
              ))}

              <div>
                <label className="block text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 mb-1 uppercase tracking-wide">
                  Số lượng
                </label>
                <input
                  type="number"
                  min="1"
                  max={isAvailable && stockQuantity > 0 ? stockQuantity : undefined}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-transparent border border-neutral-300 dark:border-neutral-700 rounded-lg px-2.5 py-1.5 text-center text-xs sm:text-sm font-medium h-[34px] focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="space-y-0.5 text-xs sm:text-sm font-medium">
              <div>
                Tình trạng kho:{' '}
                {isAvailable ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    Còn {stockQuantity} sản phẩm sẵn
                  </span>
                ) : (
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    Hết hàng sẵn (Nhận đặt hàng trước)
                  </span>
                )}
              </div>

              {!isAvailable && (
                <div className="text-[11px] sm:text-xs italic text-neutral-600 dark:text-neutral-300">
                  Ghi chú: Hàng đặt nhận sau 10-15 ngày
                </div>
              )}
            </div>

            <button
              type="submit"
              className={`w-full font-bold py-2.5 px-4 rounded-lg transition-colors text-center text-xs sm:text-sm block ${
                isAvailable
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              {isAvailable ? 'Thêm vào giỏ hàng' : 'Đặt hàng'}
            </button>
          </form>
          <hr className="border-neutral-200 dark:border-neutral-800" />

          <div className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-200 leading-snug space-y-1.5 whitespace-pre-line">
            <p className="font-semibold text-black dark:text-white">Mô tả sản phẩm:</p>
            <p>{selectedVariant?.description || product.description}</p>
          </div>
        </div>
        <div className="block md:hidden order-3 mt-3">{reviewsSectionContent}</div>
      </div>
    </div>
  );
}