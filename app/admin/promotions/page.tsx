'use client';

import { useEffect, useMemo, useState } from 'react';

interface Variant {
  id: string;
  name: string;
  price: number;
  stock: number;
  discount_type?: 'percent' | 'amount';
  discount_value?: number;
  promo_price?: number;
}

interface ProductItem {
  id: string;
  name: string;
  code: string;
  image: string;
  price: number;
  stock: number;
  variants: Variant[];
  discount_type: 'percent' | 'amount';
  discount_value: number;
  promo_price: number;
  isExisting?: boolean;
}

interface PromoProductInfo {
  product_id: string;
  product_title: string;
  product_image: string;
  product_code: string;
  discount_type: string;
  discount_value: number;
}

interface PromotionProgram {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
  discount_summary?: string;
  products: PromoProductInfo[];
}

export default function PromotionsPage() {
  const [activeTab, setActiveTab] = useState<'list' | 'create'>('list');
  const [promoStatusTab, setPromoStatusTab] = useState<'active' | 'upcoming' | 'expired'>('active');

  const [promotionsList, setPromotionsList] = useState<PromotionProgram[]>([]);
  const [isFetchingList, setIsFetchingList] = useState(false);

  // Phân trang danh sách chương trình (8 dòng/trang)
  const [currentPage, setCurrentPage] = useState(1);
  const [jumpPageInput, setJumpPageInput] = useState('1');
  const pageSize = 8;

  // State quản lý phóng to ảnh khi hover
  const [hoveredImgUrl, setHoveredImgUrl] = useState<string | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  // State cho Modal Sửa chương trình
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromotionProgram | null>(null);
  const [editPromoName, setEditPromoName] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editSelectedProducts, setEditSelectedProducts] = useState<ProductItem[]>([]);
  const [isUpdatingPromo, setIsUpdatingPromo] = useState(false);

  // State form Tạo mới
  const [promoName, setPromoName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<ProductItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal chọn sản phẩm dùng chung
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [modalProducts, setModalProducts] = useState<ProductItem[]>([]);

  const [modalConfigs, setModalConfigs] = useState<
    Record<
      string,
      {
        product: ProductItem;
        isChecked: boolean;
        discount_type: 'percent' | 'amount';
        discount_value: number;
        isExisting?: boolean;
      }
    >
  >({});

  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  const formatDateTime = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day}/${month}/${year} ${hours}:${minutes}`;
  };

  const fetchPromotionsList = async () => {
    setIsFetchingList(true);
    try {
      const res = await fetch('/api/admin/promotions', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const rawItems = data.promotions || data || [];

        const map = new Map<string, PromotionProgram>();
        rawItems.forEach((item: any) => {
          const promoId = item.id;
          if (!map.has(promoId)) {
            map.set(promoId, {
              id: promoId,
              name: item.name,
              start_date: item.start_date,
              end_date: item.end_date,
              status: item.status,
              created_at: item.created_at,
              discount_summary: item.discount_value
                ? item.discount_type === 'percent'
                  ? `Giảm ${item.discount_value}%`
                  : `Giảm ${Number(item.discount_value).toLocaleString('vi-VN')} đ`
                : 'N/A',
              products: [],
            });
          }

          if (item.product_id) {
            const promoObj = map.get(promoId)!;
            const exists = promoObj.products.some((p) => p.product_id === item.product_id);
            if (!exists) {
              promoObj.products.push({
                product_id: item.product_id,
                product_title: item.product_title || 'Sản phẩm không tên',
                product_image: item.product_image || '',
                product_code: item.product_code || item.product_id,
                discount_type: item.discount_type,
                discount_value: item.discount_value,
              });
            }
          }
        });

        setPromotionsList(Array.from(map.values()));
      }
    } catch (error) {
      console.error('Lỗi tải danh sách khuyến mãi:', error);
    } finally {
      setIsFetchingList(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'list') {
      fetchPromotionsList();
    }
  }, [activeTab]);

  const handleStopPromotion = async (id: string) => {
    if (!confirm('Bạn có chắc muốn dừng chương trình này ngay lập tức? Sản phẩm sẽ trở về giá gốc.')) return;

    try {
      const res = await fetch('/api/admin/promotions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: 'stop' }),
      });
      const data = await res.json();
      if (data.success) {
        alert('Đã dừng chương trình thành công!');
        fetchPromotionsList();
      } else {
        alert(data.error || 'Có lỗi xảy ra.');
      }
    } catch (err) {
      console.error(err);
      alert('Lỗi kết nối server.');
    }
  };

  const openEditModal = (promo: PromotionProgram) => {
    setEditingPromo(promo);
    setEditPromoName(promo.name);
    setEditStartDate(promo.start_date ? promo.start_date.slice(0, 16) : '');
    setEditEndDate(promo.end_date ? promo.end_date.slice(0, 16) : '');

    const mappedProducts: ProductItem[] = promo.products.map((p) => ({
      id: p.product_id,
      name: p.product_title,
      code: p.product_code,
      image: p.product_image,
      price: 0,
      stock: 0,
      variants: [],
      discount_type: (p.discount_type as 'percent' | 'amount') || 'percent',
      discount_value: Number(p.discount_value) || 0,
      promo_price: 0,
      isExisting: true,
    }));

    setEditSelectedProducts(mappedProducts);
    setIsEditModalOpen(true);
  };

  const handleSaveEditPromo = async () => {
    if (!editingPromo || !editPromoName.trim() || !editEndDate) {
      alert('Vui lòng điền đầy đủ tên chương trình và thời gian kết thúc!');
      return;
    }

    if (editSelectedProducts.length === 0) {
      alert('Chương trình khuyến mãi phải có ít nhất 1 sản phẩm áp dụng!');
      return;
    }

    const nowMs = new Date().getTime();
    const startMs = new Date(editingPromo.start_date).getTime();
    const isCurrentlyActive = startMs <= nowMs && editingPromo.status !== 'expired';

    const payload: any = {
      id: editingPromo.id,
      name: editPromoName.trim(),
      end_date: editEndDate,
      items: editSelectedProducts,
    };

    if (!isCurrentlyActive) {
      payload.start_date = editStartDate;
    }

    setIsUpdatingPromo(true);
    try {
      const res = await fetch('/api/admin/promotions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        alert('Cập nhật chương trình thành công!');
        setIsEditModalOpen(false);
        setEditingPromo(null);
        fetchPromotionsList();
      } else {
        alert(data.error || 'Có lỗi xảy ra.');
      }
    } catch (err) {
      console.error(err);
      alert('Lỗi kết nối server.');
    } finally {
      setIsUpdatingPromo(false);
    }
  };

  const fetchModalProducts = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/admin/products/search-for-promo?keyword=${encodeURIComponent(keyword)}&page=${page}&limit=5`
      );
      const data = await res.json();
      if (data.success) {
        setModalProducts(data.items);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (error) {
      console.error('Lỗi tải sản phẩm:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isModalOpen) {
      fetchModalProducts();
    }
  }, [isModalOpen, page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchModalProducts();
  };

  const handleOpenModal = (mode: 'create' | 'edit') => {
    setModalMode(mode);
    const sourceList = mode === 'create' ? selectedProducts : editSelectedProducts;
    const initialMap: Record<string, any> = {};

    sourceList.forEach((p) => {
      initialMap[p.id] = {
        product: p,
        isChecked: true,
        discount_type: p.discount_type || 'percent',
        discount_value: p.discount_value || 0,
        isExisting: p.isExisting || false,
      };
    });

    setModalConfigs(initialMap);
    setIsModalOpen(true);
  };

  const handleModalConfigChange = (prod: ProductItem, field: string, value: any) => {
    setModalConfigs((prev) => {
      const current = prev[prod.id] || {
        product: prod,
        isChecked: false,
        discount_type: 'percent',
        discount_value: 0,
        isExisting: false,
      };
      return {
        ...prev,
        [prod.id]: {
          ...current,
          product: prod,
          [field]: value,
        },
      };
    });
  };

  const handleApplySelectedProducts = () => {
    const newSelected: ProductItem[] = [];

    Object.values(modalConfigs).forEach((config) => {
      if (config.isChecked) {
        const prod = config.product;
        const dtype = config.discount_type || 'percent';
        const dval = Number(config.discount_value) || 0;
        const basePrice = prod.price || 0;

        let finalPrice = basePrice;
        if (dtype === 'percent') {
          finalPrice = basePrice * (1 - dval / 100);
        } else {
          finalPrice = basePrice - dval;
        }

        const initializedVariants = (prod.variants || []).map((v) => {
          const vPrice = v.price || 0;
          let vFinal = vPrice;
          if (dtype === 'percent') {
            vFinal = vPrice * (1 - dval / 100);
          } else {
            vFinal = vPrice - dval;
          }
          return {
            ...v,
            discount_type: dtype,
            discount_value: dval,
            promo_price: Math.max(0, vFinal),
          };
        });

        newSelected.push({
          ...prod,
          discount_type: dtype,
          discount_value: dval,
          promo_price: Math.max(0, finalPrice),
          variants: initializedVariants,
          isExisting: config.isExisting || false,
        });
      }
    });

    if (modalMode === 'create') {
      setSelectedProducts(newSelected);
    } else {
      setEditSelectedProducts(newSelected);
    }
    setIsModalOpen(false);
  };

  const updateProductDiscount = (index: number, field: 'discount_type' | 'discount_value', value: any) => {
    setSelectedProducts((prev) => {
      const copy = [...prev];
      const item = { ...copy[index] };

      if (field === 'discount_type') item.discount_type = value;
      if (field === 'discount_value') item.discount_value = Number(value);

      const basePrice = item.price || 0;
      let finalPrice = basePrice;
      if (item.discount_type === 'percent') {
        finalPrice = basePrice * (1 - (item.discount_value || 0) / 100);
      } else {
        finalPrice = basePrice - (item.discount_value || 0);
      }
      item.promo_price = Math.max(0, finalPrice);

      item.variants = (item.variants || []).map((v) => {
        const vPrice = v.price || 0;
        let vFinal = vPrice;
        if (item.discount_type === 'percent') {
          vFinal = vPrice * (1 - (item.discount_value || 0) / 100);
        } else {
          vFinal = vPrice - (item.discount_value || 0);
        }
        return {
          ...v,
          discount_type: item.discount_type,
          discount_value: item.discount_value,
          promo_price: Math.max(0, vFinal),
        };
      });

      copy[index] = item as ProductItem;
      return copy;
    });
  };

  const updateVariantDiscount = (prodIndex: number, varIndex: number, value: any) => {
    setSelectedProducts((prev) => {
      const copy = [...prev];
      const item = { ...copy[prodIndex] };
      const variants = [...(item.variants || [])];

      const targetVariant = variants[varIndex];
      const v: Variant = {
        id: targetVariant?.id || '',
        name: targetVariant?.name || '',
        price: targetVariant?.price || 0,
        stock: targetVariant?.stock || 0,
        discount_type: targetVariant?.discount_type,
        discount_value: Number(value),
        promo_price: targetVariant?.promo_price,
      };

      const vPrice = v.price || 0;
      let vFinal = vPrice;
      if (v.discount_type === 'percent') {
        vFinal = vPrice * (1 - (v.discount_value || 0) / 100);
      } else {
        vFinal = vPrice - (v.discount_value || 0);
      }
      v.promo_price = Math.max(0, vFinal);

      variants[varIndex] = v;
      item.variants = variants;
      copy[prodIndex] = item as ProductItem;
      return copy;
    });
  };

  const handleSavePromotion = async () => {
    if (!promoName || !startDate || !endDate) {
      alert('Vui lòng nhập đầy đủ tên chương trình và thời gian!');
      return;
    }

    if (selectedProducts.length === 0) {
      alert('Vui lòng chọn sản phẩm và áp dụng khuyến mãi!');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: promoName,
          start_date: startDate,
          end_date: endDate,
          items: selectedProducts,
        }),
      });

      const data = await res.json();
      if (data.success) {
        alert(data.message || 'Đã lưu chương trình khuyến mãi thành công!');
        setPromoName('');
        setStartDate('');
        setEndDate('');
        setSelectedProducts([]);
        setActiveTab('list');
      } else {
        alert(data.error || 'Có lỗi xảy ra.');
      }
    } catch (error) {
      console.error('Lỗi lưu:', error);
      alert('Lỗi kết nối server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredPromotions = useMemo(() => {
    const nowMs = Date.now();
    return promotionsList.filter((promo) => {
      const start = new Date(promo.start_date).getTime();
      const end = new Date(promo.end_date).getTime();

      const isExpired = promo.status === 'expired' || end < nowMs;
      const isUpcoming = start > nowMs && promo.status !== 'expired';
      const isActive = !isExpired && !isUpcoming;

      if (promoStatusTab === 'active') return isActive;
      if (promoStatusTab === 'upcoming') return isUpcoming;
      return isExpired;
    });
  }, [promotionsList, promoStatusTab]);

  const totalPromoPages = Math.ceil(filteredPromotions.length / pageSize) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPromoPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const currentPromotions = filteredPromotions.slice(startIndex, startIndex + pageSize);

  const goToPromoPage = (p: number) => {
    const clamped = Math.min(Math.max(Math.round(p) || 1, 1), totalPromoPages);
    setCurrentPage(clamped);
    setJumpPageInput(String(clamped));
  };

  useEffect(() => {
    setCurrentPage(1);
    setJumpPageInput('1');
  }, [promoStatusTab, activeTab]);

  useEffect(() => {
    setJumpPageInput(String(safeCurrentPage));
  }, [safeCurrentPage]);

  return (
    <div className="min-h-screen bg-neutral-950 px-2.5 pt-1.5 pb-4 sm:px-4 sm:pt-2 text-white">
      <div className="mx-auto max-w-7xl space-y-2">
        {/* KHUNG POPUP HIỆN ẢNH LỚN KHI HOVER */}
        {hoveredImgUrl && (
          <div
            className="fixed z-[9999] pointer-events-none bg-neutral-900 p-2 rounded-xl shadow-2xl border border-neutral-700 w-48 h-48 flex items-center justify-center"
            style={{
              top: Math.min(mousePosition.y + 15, window.innerHeight - 210),
              left: Math.min(mousePosition.x + 15, window.innerWidth - 210),
            }}
          >
            <img src={hoveredImgUrl} className="w-full h-full object-contain rounded-lg" />
          </div>
        )}

        {/* HEADER SÁT MENU, TÔNG TỐI NHƯ ORDER PAGE */}
        <div className="flex flex-col gap-2 border-b border-neutral-800 pb-2 md:flex-row md:items-center md:justify-between">
          <div className="leading-tight">
            <h1 className="text-base sm:text-lg font-bold text-white">
              🔥 Quản lý chương trình khuyến mãi
            </h1>
            <p className="text-[11px] sm:text-xs text-neutral-400">
              Theo dõi các chiến dịch giảm giá, flash sale đang và sẽ diễn ra.
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {activeTab === 'list' ? (
              <button
                onClick={() => setActiveTab('create')}
                className="w-full sm:w-auto rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-amber-400 active:scale-95 cursor-pointer text-center"
              >
                + Tạo chương trình mới
              </button>
            ) : (
              <button
                onClick={() => setActiveTab('list')}
                className="w-full sm:w-auto rounded-lg bg-neutral-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-700 active:scale-95 cursor-pointer text-center"
              >
                ← Quay lại danh sách
              </button>
            )}
          </div>
        </div>

        {activeTab === 'list' && (
          <div className="space-y-2">
            <div className="flex border-b border-neutral-800 gap-4 sm:gap-6 text-xs font-semibold overflow-x-auto">
              <button
                onClick={() => setPromoStatusTab('active')}
                className={`pb-1.5 border-b-2 cursor-pointer transition-colors whitespace-nowrap ${
                  promoStatusTab === 'active'
                    ? 'border-amber-500 text-amber-400'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                🔥 Đang diễn ra
              </button>
              <button
                onClick={() => setPromoStatusTab('upcoming')}
                className={`pb-1.5 border-b-2 cursor-pointer transition-colors whitespace-nowrap ${
                  promoStatusTab === 'upcoming'
                    ? 'border-amber-500 text-amber-400'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                ⏳ Sắp diễn ra
              </button>
              <button
                onClick={() => setPromoStatusTab('expired')}
                className={`pb-1.5 border-b-2 cursor-pointer transition-colors whitespace-nowrap ${
                  promoStatusTab === 'expired'
                    ? 'border-amber-500 text-amber-400'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                📁 Đã kết thúc
              </button>
            </div>

            <div className="rounded-xl border border-neutral-800 bg-neutral-900 overflow-hidden">
              {isFetchingList ? (
                <div className="py-16 text-center text-xs sm:text-sm text-neutral-400">
                  Đang tải danh sách chương trình...
                </div>
              ) : filteredPromotions.length === 0 ? (
                <div className="p-8 text-center text-xs sm:text-sm text-neutral-400">
                  Không có chương trình khuyến mãi nào trong mục này.
                </div>
              ) : (
                <div>
                  {/* MOBILE */}
                  <div className="block md:hidden divide-y divide-neutral-800">
                    {currentPromotions.map((promo, idx) => (
                      <div key={`${promo.id}-${idx}`} className="p-2.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-amber-400 text-xs">{promo.name}</span>
                          {promoStatusTab === 'active' && (
                            <span className="rounded bg-green-500/10 px-2 py-0.5 text-[10px] font-semibold text-green-400 whitespace-nowrap">
                              Đang chạy
                            </span>
                          )}
                          {promoStatusTab === 'upcoming' && (
                            <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-400 whitespace-nowrap">
                              Sắp chạy
                            </span>
                          )}
                          {promoStatusTab === 'expired' && (
                            <span className="rounded bg-neutral-800 px-2 py-0.5 text-[10px] font-semibold text-neutral-400 whitespace-nowrap">
                              Đã kết thúc
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-neutral-400 flex flex-wrap gap-x-3 gap-y-0.5 bg-neutral-950 px-2 py-1 rounded">
                          <span>
                            <strong className="text-neutral-500">Bắt đầu:</strong>{' '}
                            {formatDateTime(promo.start_date)}
                          </span>
                          <span>
                            <strong className="text-neutral-500">Kết thúc:</strong>{' '}
                            {formatDateTime(promo.end_date)}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[11px] font-semibold text-neutral-300">
                            Sản phẩm ({promo.products.length}):
                          </div>
                          <div className="space-y-1 max-h-32 overflow-y-auto">
                            {promo.products.map((p, pIdx) => (
                              <div
                                key={pIdx}
                                className="flex items-center gap-2 p-1 bg-neutral-950 rounded border border-neutral-800"
                              >
                                <img
                                  src={p.product_image || '/placeholder.png'}
                                  className="w-8 h-8 object-cover rounded shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-[11px] font-semibold text-white truncate">
                                    {p.product_title}
                                  </div>
                                  <div className="text-[10px] text-neutral-400 font-mono">
                                    #{p.product_code || 'N/A'} •{' '}
                                    <span className="text-red-400 font-semibold">
                                      {p.discount_type === 'percent'
                                        ? `-${p.discount_value}%`
                                        : `-${Number(p.discount_value).toLocaleString('vi-VN')}đ`}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {promoStatusTab !== 'expired' && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              onClick={() => openEditModal(promo)}
                              className="bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer flex-1 text-center"
                            >
                              Sửa
                            </button>
                            <button
                              onClick={() => handleStopPromotion(promo.id)}
                              className="bg-red-500/10 text-red-400 hover:bg-red-500/20 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer flex-1 text-center"
                            >
                              Dừng ngay
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* DESKTOP TABLE */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs text-neutral-300 border-collapse">
                      <thead className="border-b border-neutral-800 bg-neutral-950/50 text-[11px] uppercase text-neutral-400">
                        <tr>
                          <th className="py-2 px-3 w-[20%]">Tên chương trình</th>
                          <th className="py-2 px-3 w-[34%]">Sản phẩm áp dụng</th>
                          <th className="py-2 px-3 w-[15%]">Thời gian bắt đầu</th>
                          <th className="py-2 px-3 w-[15%]">Thời gian kết thúc</th>
                          <th className="py-2 px-3 text-center w-[8%]">Trạng thái</th>
                          <th className="py-2 px-3 text-center w-[8%]">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-800">
                        {currentPromotions.map((promo, idx) => (
                          <tr key={`${promo.id}-${idx}`} className="hover:bg-neutral-800/50 align-top">
                            <td className="py-2 px-3 font-bold text-amber-400">{promo.name}</td>
                            <td className="py-2 px-3">
                              <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                                {promo.products.map((p, pIdx) => (
                                  <div
                                    key={pIdx}
                                    className="flex items-center gap-2 p-1.5 bg-neutral-950 rounded-md border border-neutral-800"
                                  >
                                    <img
                                      src={p.product_image || '/placeholder.png'}
                                      className="w-8 h-8 object-cover rounded shrink-0 cursor-pointer hover:opacity-80"
                                      onMouseEnter={(e) => {
                                        setHoveredImgUrl(p.product_image || '/placeholder.png');
                                        setMousePosition({ x: e.clientX, y: e.clientY });
                                      }}
                                      onMouseMove={(e) => setMousePosition({ x: e.clientX, y: e.clientY })}
                                      onMouseLeave={() => setHoveredImgUrl(null)}
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="font-semibold text-white truncate" title={p.product_title}>
                                        {p.product_title}
                                      </div>
                                      <div className="text-[10px] text-neutral-400 font-mono">
                                        #{p.product_code || 'N/A'} •{' '}
                                        <span className="text-red-400 font-semibold">
                                          {p.discount_type === 'percent'
                                            ? `-${p.discount_value}%`
                                            : `-${Number(p.discount_value).toLocaleString('vi-VN')}đ`}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-[11px] text-neutral-300 whitespace-nowrap">
                              {formatDateTime(promo.start_date)}
                            </td>
                            <td className="py-2 px-3 text-[11px] text-neutral-300 whitespace-nowrap">
                              {formatDateTime(promo.end_date)}
                            </td>
                            <td className="py-2 px-3 text-center whitespace-nowrap">
                              {promoStatusTab === 'active' && (
                                <span className="rounded bg-green-500/10 px-2 py-0.5 text-[11px] font-semibold text-green-400">
                                  Đang chạy
                                </span>
                              )}
                              {promoStatusTab === 'upcoming' && (
                                <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                                  Sắp chạy
                                </span>
                              )}
                              {promoStatusTab === 'expired' && (
                                <span className="rounded bg-neutral-800 px-2 py-0.5 text-[11px] font-semibold text-neutral-400">
                                  Đã kết thúc
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-center whitespace-nowrap">
                              {promoStatusTab !== 'expired' ? (
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    onClick={() => openEditModal(promo)}
                                    className="rounded bg-blue-500/10 px-2 py-1 text-xs font-semibold text-blue-400 hover:bg-blue-500/20 cursor-pointer"
                                  >
                                    Sửa
                                  </button>
                                  <button
                                    onClick={() => handleStopPromotion(promo.id)}
                                    className="rounded bg-red-500/10 px-2 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/20 cursor-pointer"
                                  >
                                    Dừng
                                  </button>
                                </div>
                              ) : (
                                <span className="text-neutral-500 italic">---</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* PHÂN TRANG 8 DÒNG/TRANG (Y CHANG ORDER PAGE) */}
            {totalPromoPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-2 text-xs text-neutral-400">
                <div>
                  Hiển thị từ <span className="font-semibold text-white">{startIndex + 1}</span> đến{' '}
                  <span className="font-semibold text-white">
                    {Math.min(startIndex + pageSize, filteredPromotions.length)}
                  </span>{' '}
                  trong tổng số <span className="font-semibold text-white">{filteredPromotions.length}</span>{' '}
                  chương trình ({pageSize} dòng/trang)
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    onClick={() => goToPromoPage(1)}
                    disabled={safeCurrentPage === 1}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1 text-white disabled:opacity-40"
                  >
                    «
                  </button>
                  <button
                    onClick={() => goToPromoPage(safeCurrentPage - 1)}
                    disabled={safeCurrentPage === 1}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-white disabled:opacity-40"
                  >
                    ⬅️ Trước
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      goToPromoPage(parseInt(jumpPageInput, 10));
                    }}
                    className="flex items-center gap-1 px-1"
                  >
                    <input
                      type="number"
                      min={1}
                      max={totalPromoPages}
                      value={jumpPageInput}
                      onChange={(e) => setJumpPageInput(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-12 rounded-md border border-neutral-700 bg-neutral-950 px-1.5 py-1 text-center font-bold text-amber-400 focus:border-amber-500 focus:outline-none [appearance:textfield]"
                    />
                    <span>/</span>
                    <span className="font-semibold text-white">{totalPromoPages}</span>
                    <button
                      type="submit"
                      className="ml-1 rounded-md bg-amber-500/20 px-2 py-1 font-semibold text-amber-300 hover:bg-amber-500/30"
                    >
                      Đi
                    </button>
                  </form>
                  <button
                    onClick={() => goToPromoPage(safeCurrentPage + 1)}
                    disabled={safeCurrentPage === totalPromoPages}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-white disabled:opacity-40"
                  >
                    Sau ➡️
                  </button>
                  <button
                    onClick={() => goToPromoPage(totalPromoPages)}
                    disabled={safeCurrentPage === totalPromoPages}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1 text-white disabled:opacity-40"
                  >
                    »
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODAL SỬA CHƯƠNG TRÌNH */}
        {isEditModalOpen && editingPromo && (() => {
          const nowMs = new Date().getTime();
          const startMs = new Date(editingPromo.start_date).getTime();
          const isCurrentlyActive = startMs <= nowMs && editingPromo.status !== 'expired';

          return (
            <div className="fixed inset-0 z-[999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
              <div className="bg-neutral-900 rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh] border border-neutral-800 text-white">
                <div className="p-3 border-b border-neutral-800 flex justify-between items-center shrink-0">
                  <h3 className="font-bold text-sm text-amber-400">
                    Chỉnh sửa chương trình: {editingPromo.name}
                  </h3>
                  <button
                    onClick={() => setIsEditModalOpen(false)}
                    className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-3.5 overflow-y-auto space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-neutral-300">
                      Tên chương trình khuyến mãi *
                    </label>
                    <input
                      type="text"
                      value={editPromoName}
                      onChange={(e) => setEditPromoName(e.target.value)}
                      className="w-full border border-neutral-700 rounded px-3 py-1.5 text-xs bg-neutral-950 text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-neutral-300">
                        Thời gian bắt đầu{' '}
                        {isCurrentlyActive && (
                          <span className="text-neutral-500 font-normal">(Đang chạy không đổi)</span>
                        )}
                      </label>
                      <input
                        type="datetime-local"
                        value={editStartDate}
                        disabled={isCurrentlyActive}
                        onChange={(e) => setEditStartDate(e.target.value)}
                        className={`w-full border border-neutral-700 rounded px-3 py-1.5 text-xs bg-neutral-950 text-white ${
                          isCurrentlyActive ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-neutral-300">
                        Thời gian kết thúc *
                      </label>
                      <input
                        type="datetime-local"
                        value={editEndDate}
                        onChange={(e) => setEditEndDate(e.target.value)}
                        className="w-full border border-neutral-700 rounded px-3 py-1.5 text-xs bg-neutral-950 text-white focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-neutral-800 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-neutral-200">
                        Sản phẩm áp dụng ({editSelectedProducts.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenModal('edit')}
                        className="bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[11px] px-2.5 py-1 rounded font-semibold cursor-pointer"
                      >
                        + Thêm sản phẩm
                      </button>
                    </div>

                    <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded text-[11px] text-amber-300">
                      ⚠️ Lưu ý: Có thể thêm mới hoặc xóa bớt sản phẩm, nhưng không thể chỉnh sửa % giảm của các sản phẩm đã tạo từ trước.
                    </div>

                    {editSelectedProducts.length === 0 ? (
                      <div className="text-center py-5 text-xs text-neutral-400 border border-dashed rounded border-neutral-800">
                        Chưa có sản phẩm nào. Vui lòng bấm &quot;+ Thêm sản phẩm&quot;.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                        {editSelectedProducts.map((prod, idx) => (
                          <div
                            key={prod.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg border border-neutral-800 bg-neutral-950"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={prod.image || '/placeholder.png'}
                                className="w-9 h-9 object-cover rounded shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate text-white">{prod.name}</div>
                                <div className="text-[11px] text-neutral-400 font-mono flex items-center gap-2">
                                  <span>#{prod.code || 'N/A'}</span>
                                  <span className="text-red-400 font-bold">
                                    {prod.discount_type === 'percent'
                                      ? `Giảm ${prod.discount_value}%`
                                      : `Giảm ${Number(prod.discount_value).toLocaleString('vi-VN')}đ`}
                                  </span>
                                  {prod.isExisting ? (
                                    <span className="text-[10px] bg-neutral-800 text-neutral-400 px-1.5 py-0.5 rounded">
                                      Đã khóa
                                    </span>
                                  ) : (
                                    <span className="text-[10px] bg-green-500/10 text-green-400 px-1.5 py-0.5 rounded">
                                      Mới thêm
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditSelectedProducts(editSelectedProducts.filter((_, i) => i !== idx))}
                              className="text-red-400 hover:bg-red-500/10 px-2 py-1 rounded text-xs font-semibold cursor-pointer shrink-0"
                            >
                              Xóa
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3 border-t border-neutral-800 flex justify-end gap-2 shrink-0 bg-neutral-950/60">
                  <button
                    onClick={() => setIsEditModalOpen(false)}
                    className="px-3 py-1.5 border border-neutral-700 rounded text-xs cursor-pointer bg-neutral-800 text-white hover:bg-neutral-700"
                  >
                    Hủy
                  </button>
                  <button
                    onClick={handleSaveEditPromo}
                    disabled={isUpdatingPromo}
                    className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-neutral-950 rounded text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isUpdatingPromo ? 'Đang lưu...' : '💾 Lưu thay đổi'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* FORM TẠO MỚI */}
        {activeTab === 'create' && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                onClick={handleSavePromotion}
                disabled={isSubmitting}
                className="w-full sm:w-auto bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg font-semibold text-xs disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Đang lưu...' : '💾 Lưu Chương Trình Khuyến Mãi'}
              </button>
            </div>

            <div className="bg-neutral-900 p-3.5 rounded-xl border border-neutral-800 space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-neutral-300">
                  Tên chương trình khuyến mãi
                </label>
                <input
                  type="text"
                  value={promoName}
                  onChange={(e) => setPromoName(e.target.value)}
                  placeholder="Ví dụ: Flash Sale Giữa Tháng 11"
                  className="w-full border border-neutral-700 rounded px-3 py-1.5 text-xs bg-neutral-950 text-white placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-neutral-300">
                    Thời gian bắt đầu
                  </label>
                  <input
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full border border-neutral-700 rounded px-3 py-1.5 text-xs bg-neutral-950 text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-neutral-300">
                    Thời gian kết thúc
                  </label>
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full border border-neutral-700 rounded px-3 py-1.5 text-xs bg-neutral-950 text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-neutral-900 p-3.5 rounded-xl border border-neutral-800 space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="text-sm font-bold text-white">
                  Sản phẩm áp dụng ({selectedProducts.length})
                </h2>
                <button
                  onClick={() => handleOpenModal('create')}
                  className="bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
                >
                  + Chọn & Cài đặt sản phẩm
                </button>
              </div>

              {selectedProducts.length === 0 ? (
                <div className="text-center py-6 text-neutral-400 text-xs border border-dashed rounded-lg border-neutral-800">
                  Chưa có sản phẩm nào. Bấm nút &quot;+ Chọn & Cài đặt sản phẩm&quot; để bắt đầu.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedProducts.map((prod, prodIdx) => (
                    <div
                      key={prod.id}
                      className="p-3 border border-neutral-800 rounded-lg bg-neutral-950 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 border-b pb-2.5 border-neutral-800">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={prod.image || '/placeholder.png'}
                            className="w-10 h-10 object-cover rounded shrink-0"
                          />
                          <div>
                            <div className="font-bold text-white text-xs sm:text-sm">{prod.name}</div>
                            <div className="text-[11px] text-neutral-400 font-mono">
                              #{prod.code || 'N/A'} | Giá gốc: {(prod.price || 0).toLocaleString('vi-VN')} đ
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={prod.discount_type}
                              onChange={(e) => updateProductDiscount(prodIdx, 'discount_type', e.target.value)}
                              className="border border-neutral-700 rounded px-2 py-1 text-xs bg-neutral-900 text-white"
                            >
                              <option value="percent">Giảm %</option>
                              <option value="amount">Giảm VNĐ</option>
                            </select>
                            <input
                              type="number"
                              value={prod.discount_value}
                              onChange={(e) => updateProductDiscount(prodIdx, 'discount_value', e.target.value)}
                              className="w-24 border border-neutral-700 rounded px-2 py-1 text-xs bg-neutral-900 font-semibold text-amber-400"
                            />
                          </div>
                          <button
                            onClick={() => setSelectedProducts(selectedProducts.filter((_, i) => i !== prodIdx))}
                            className="text-red-400 hover:underline text-xs px-2 py-1 cursor-pointer font-medium"
                          >
                            Xóa
                          </button>
                        </div>
                      </div>

                      {prod.variants && prod.variants.length > 0 && (
                        <div className="space-y-1.5 pl-0 sm:pl-12">
                          <div className="text-[11px] font-semibold text-neutral-400">Chi tiết biến thể:</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {prod.variants.map((v, varIdx) => (
                              <div
                                key={v.id}
                                className="p-2 rounded border border-neutral-800 bg-neutral-900 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="truncate">
                                  <div className="font-medium truncate text-white">{v.name}</div>
                                  <div className="text-[10px] text-neutral-400">
                                    Gốc: {(v.price || 0).toLocaleString('vi-VN')} đ
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <input
                                    type="number"
                                    value={v.discount_value || 0}
                                    onChange={(e) => updateVariantDiscount(prodIdx, varIdx, e.target.value)}
                                    className="w-16 border border-neutral-700 rounded px-1.5 py-0.5 text-xs bg-neutral-950 text-white text-right"
                                  />
                                  <span className="font-bold text-red-400 w-20 text-right truncate">
                                    {(v.promo_price || 0).toLocaleString('vi-VN')} đ
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL CHỌN SẢN PHẨM */}
        {isModalOpen && (
          <div className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
            <div className="bg-neutral-900 rounded-xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh] border border-neutral-800 text-white">
              <div className="p-3 border-b border-neutral-800 flex justify-between items-center">
                <h3 className="font-bold text-sm text-amber-400">
                  Chọn sản phẩm và cấu hình mức giảm giá
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSearch} className="p-3 border-b border-neutral-800 bg-neutral-950/60 flex gap-2">
                <input
                  type="text"
                  placeholder="Tìm theo tên hoặc mã sản phẩm..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  className="flex-1 border border-neutral-700 rounded px-3 py-1.5 text-xs bg-neutral-900 text-white placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-neutral-800 hover:bg-neutral-700 text-white px-4 py-1.5 rounded text-xs cursor-pointer shrink-0"
                >
                  Tìm kiếm
                </button>
              </form>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {isLoading ? (
                  <div className="text-center py-8 text-xs text-neutral-400">Đang tải sản phẩm...</div>
                ) : modalProducts.length === 0 ? (
                  <div className="text-center py-8 text-xs text-neutral-400">Không tìm thấy sản phẩm phù hợp.</div>
                ) : (
                  modalProducts.map((prod) => {
                    const config = modalConfigs[prod.id] || {
                      isChecked: false,
                      discount_type: 'percent',
                      discount_value: 0,
                      isExisting: false,
                    };
                    const lockDiscount = modalMode === 'edit' && config.isExisting;

                    return (
                      <div
                        key={prod.id}
                        className={`flex flex-col sm:flex-row items-start sm:items-center justify-between p-2.5 rounded-lg border gap-2.5 transition-colors ${
                          config.isChecked
                            ? 'border-amber-500/60 bg-amber-500/10'
                            : 'border-neutral-800 bg-neutral-950'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 overflow-hidden w-full sm:w-auto">
                          <input
                            type="checkbox"
                            checked={config.isChecked}
                            onChange={(e) => handleModalConfigChange(prod, 'isChecked', e.target.checked)}
                            className="cursor-pointer shrink-0 w-4 h-4 accent-amber-500"
                          />
                          <img
                            src={prod.image || '/placeholder.png'}
                            className="w-9 h-9 object-cover rounded shrink-0"
                          />
                          <div className="truncate">
                            <div className="font-medium text-white text-xs truncate">
                              {prod.name}{' '}
                              {lockDiscount && (
                                <span className="text-[10px] text-neutral-400 font-normal">(Đã có trong CT)</span>
                              )}
                            </div>
                            <div className="text-[10px] text-neutral-400 font-mono">
                              #{prod.code || 'N/A'} | Gốc: {(prod.price || 0).toLocaleString('vi-VN')} đ
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                          <select
                            value={config.discount_type}
                            disabled={lockDiscount}
                            onChange={(e) => handleModalConfigChange(prod, 'discount_type', e.target.value)}
                            className={`border border-neutral-700 rounded px-2 py-1 text-xs bg-neutral-900 text-white ${
                              lockDiscount ? 'opacity-50 cursor-not-allowed' : ''
                            }`}
                          >
                            <option value="percent">Giảm %</option>
                            <option value="amount">Giảm VNĐ</option>
                          </select>
                          <input
                            type="number"
                            value={config.discount_value}
                            disabled={lockDiscount}
                            onChange={(e) => handleModalConfigChange(prod, 'discount_value', e.target.value)}
                            placeholder="Nhập mức giảm"
                            className={`w-28 border border-neutral-700 rounded px-2 py-1 text-xs bg-neutral-900 font-semibold text-amber-400 text-right ${
                              lockDiscount ? 'opacity-50 cursor-not-allowed' : ''
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="p-3 border-t border-neutral-800 flex flex-col sm:flex-row justify-between items-center gap-2 bg-neutral-950/60">
                <div className="flex items-center gap-2 text-xs w-full sm:w-auto justify-between sm:justify-start">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-2.5 py-1 border border-neutral-700 rounded disabled:opacity-40 cursor-pointer bg-neutral-900 text-white"
                  >
                    Trang trước
                  </button>
                  <span className="text-neutral-300">
                    Trang {page} / {totalPages || 1}
                  </span>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-2.5 py-1 border border-neutral-700 rounded disabled:opacity-40 cursor-pointer bg-neutral-900 text-white"
                  >
                    Trang sau
                  </button>
                </div>

                <div className="flex gap-2 w-full sm:w-auto justify-end">
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="px-3 py-1.5 border border-neutral-700 rounded text-xs cursor-pointer bg-neutral-800 text-white hover:bg-neutral-700"
                  >
                    Hủy
                  </button>
                  <button
                    onClick={handleApplySelectedProducts}
                    className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-neutral-950 rounded text-xs font-semibold cursor-pointer"
                  >
                    🚀 Áp dụng vào danh sách
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}