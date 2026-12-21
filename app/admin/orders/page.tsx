'use client';

import { useEffect, useMemo, useState } from 'react';

interface OrderItem {
  product_id?: string;
  title: string;
  quantity: number;
  price: number;
  image_url?: string;
}

interface Order {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  recipient_name: string;
  recipient_phone: string;
  total_price: number;
  status: string;
  shipping_address: string;
  created_at: string;
  items: OrderItem[];
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [jumpPageInput, setJumpPageInput] = useState('1');
  const pageSize = 8;

  const formatDate24h = (rawDate?: string) => {
    if (!rawDate) return '---';
    const num = Number(rawDate);
    const d =
      Number.isFinite(num) && num > 0
        ? new Date(num < 1e12 ? num * 1000 : num)
        : new Date(rawDate);
    if (isNaN(d.getTime())) return rawDate;
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders?scope=all&days=60');
      if (!res.ok) return alert('Không thể tải danh sách đơn hàng!');
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err) {
      console.error(err);
      alert('Đã xảy ra lỗi khi kết nối!');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: newStatus }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
        );
        if (selectedOrder?.id === orderId) {
          setSelectedOrder((prev) => (prev ? { ...prev, status: newStatus } : null));
        }
        alert('Cập nhật trạng thái đơn hàng thành công!');
      } else {
        const err = await res.json();
        alert(err.error || err.message || 'Cập nhật thất bại!');
      }
    } catch (err) {
      console.error(err);
      alert('Lỗi kết nối đến máy chủ!');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer_name?.toLowerCase().includes(q) ||
        o.customer_phone?.includes(searchTerm.trim()) ||
        o.recipient_name?.toLowerCase().includes(q) ||
        o.recipient_phone?.includes(searchTerm.trim()) ||
        o.items?.some((it) => (it.title || '').toLowerCase().includes(q))
      );
    });
  }, [orders, searchTerm, statusFilter]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const currentOrders = filteredOrders.slice(startIndex, startIndex + pageSize);

  const goToPage = (p: number) => {
    const clamped = Math.min(Math.max(Math.round(p) || 1, 1), totalPages);
    setCurrentPage(clamped);
    setJumpPageInput(String(clamped));
  };

  useEffect(() => {
    setCurrentPage(1);
    setJumpPageInput('1');
  }, [searchTerm, statusFilter]);

  useEffect(() => {
    setJumpPageInput(String(currentPage));
  }, [currentPage]);

  const statusBadge = (status: string) => {
    const map: Record<string, [string, string]> = {
      completed: ['bg-green-500/10 text-green-400', 'Đã hoàn thành'],
      processing: ['bg-blue-500/10 text-blue-400', 'Đang xử lý'],
      cancelled: ['bg-red-500/10 text-red-400', 'Đã hủy'],
      pending: ['bg-amber-500/10 text-amber-400', 'Chờ xử lý'],
    };
    const [cls, label] = map[status] || map.pending!;
    return (
      <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${cls}`}>
        {label}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-neutral-950 p-2.5 sm:p-4 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="mb-2.5 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="leading-tight">
            <h1 className="text-base sm:text-lg font-bold">📦 Quản lý đơn hàng</h1>
            <p className="text-[11px] sm:text-xs text-neutral-400">
              Xem và quản lý toàn bộ danh sách đơn hàng của shop
            </p>
          </div>
          <button
            onClick={fetchOrders}
            className="w-full sm:w-auto rounded-lg bg-neutral-800 px-3 py-1.5 text-xs font-medium hover:bg-neutral-700 active:scale-95"
          >
            🔄 Tải lại dữ liệu
          </button>
        </div>

        <div className="mb-2.5 flex flex-col gap-2 md:flex-row md:gap-2.5">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo Mã đơn, Khách hàng, Người nhận, SĐT, tên món hàng..."
            className="w-full flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs sm:text-[13px] placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full md:w-auto rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs sm:text-[13px] focus:border-amber-500 focus:outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="pending">Chờ xử lý</option>
            <option value="processing">Đang xử lý</option>
            <option value="completed">Đã hoàn thành</option>
            <option value="cancelled">Đã hủy</option>
          </select>
        </div>

        {loading ? (
          <div className="py-20 text-center text-xs sm:text-sm text-neutral-400">
            Đang tải danh sách đơn hàng...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-8 text-center text-xs sm:text-sm text-neutral-400">
            Không tìm thấy đơn hàng nào!
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2.5 md:hidden">
              {currentOrders.map((o) => (
                <div
                  key={o.id}
                  className="space-y-2 rounded-xl border border-neutral-800 bg-neutral-900 p-2.5"
                >
                  <div className="flex items-center justify-between border-b border-neutral-800/80 pb-1.5">
                    <span className="font-mono text-xs font-bold text-amber-400">
                      #{o.id.slice(0, 12)}
                    </span>
                    {statusBadge(o.status)}
                  </div>
                  <div className="grid grid-cols-2 gap-2 border-b border-neutral-800/80 pb-1.5 text-xs">
                    <div className="min-w-0">
                      <span className="block text-[10px] text-neutral-500">Khách hàng</span>
                      <p className="truncate font-semibold">
                        {o.customer_name || 'Khách vãng lai'}
                      </p>
                      <p className="truncate text-[11px] text-neutral-400">
                        {o.customer_phone || o.customer_email}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] text-neutral-500">Người nhận</span>
                      <p className="truncate font-semibold text-blue-400">
                        {o.recipient_name || 'Chưa có tên'}
                      </p>
                      <p className="truncate text-[11px] text-neutral-400">
                        {o.recipient_phone}
                      </p>
                    </div>
                  </div>
                  {o.items?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {o.items.map((it, i) => (
                        <span
                          key={i}
                          className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-200"
                        >
                          {it.title}{' '}
                          <strong className="text-amber-400">x{it.quantity}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="block text-[10px] text-neutral-500">
                        Ngày đặt:{' '}
                        <strong className="font-normal text-neutral-300">
                          {formatDate24h(o.created_at)}
                        </strong>
                      </span>
                      <p className="mt-0.5 font-bold text-amber-400">
                        {(o.total_price || 0).toLocaleString('vi-VN')} đ
                      </p>
                    </div>
                    <button
                      onClick={() => setSelectedOrder(o)}
                      className="rounded bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-400 hover:bg-amber-500/20"
                    >
                      Xem chi tiết
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-neutral-800 bg-neutral-900 md:block">
              <table className="w-full text-left text-xs text-neutral-300">
                <thead className="border-b border-neutral-800 bg-neutral-950/50 text-[11px] uppercase text-neutral-400">
                  <tr>
                    <th className="py-2 px-3">Mã đơn hàng</th>
                    <th className="py-2 px-3">Khách hàng</th>
                    <th className="py-2 px-3">Người nhận</th>
                    <th className="py-2 px-3">Món hàng trong đơn</th>
                    <th className="py-2 px-3">Tổng tiền</th>
                    <th className="py-2 px-3">Trạng thái</th>
                    <th className="py-2 px-3">Ngày đặt</th>
                    <th className="py-2 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800">
                  {currentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-neutral-800/50">
                      <td className="py-2 px-3 font-mono font-medium text-amber-400 whitespace-nowrap">
                        #{o.id.slice(0, 12)}
                      </td>
                      <td className="py-2 px-3 max-w-[170px]">
                        <div className="truncate font-semibold text-white">
                          {o.customer_name || 'Khách vãng lai'}
                        </div>
                        <div className="truncate font-mono text-[11px] text-neutral-400">
                          {o.customer_phone || o.customer_email || '---'}
                        </div>
                      </td>
                      <td className="py-2 px-3 max-w-[170px]">
                        <div className="truncate font-semibold text-blue-400">
                          {o.recipient_name || 'Chưa có tên'}
                        </div>
                        <div className="truncate font-mono text-[11px] text-neutral-400">
                          {o.recipient_phone || '---'}
                        </div>
                      </td>
                      <td className="py-2 px-3 max-w-[300px]">
                        {o.items?.length ? (
                          <div className="flex flex-wrap gap-1">
                            {o.items.map((it, i) => (
                              <span
                                key={i}
                                className="rounded bg-neutral-800 px-1.5 py-0.5 text-[11px] text-neutral-200"
                              >
                                {it.title}{' '}
                                <strong className="text-amber-400">x{it.quantity}</strong>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-500">---</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-bold text-amber-400 whitespace-nowrap">
                        {(o.total_price || 0).toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">{statusBadge(o.status)}</td>
                      <td className="py-2 px-3 text-[11px] text-neutral-400 whitespace-nowrap">
                        {formatDate24h(o.created_at)}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedOrder(o)}
                          className="rounded bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-400 hover:bg-amber-500/20"
                        >
                          Xem chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-2 text-xs text-neutral-400">
                <div>
                  Hiển thị từ{' '}
                  <span className="font-semibold text-white">{startIndex + 1}</span> đến{' '}
                  <span className="font-semibold text-white">
                    {Math.min(startIndex + pageSize, filteredOrders.length)}
                  </span>{' '}
                  trong tổng số{' '}
                  <span className="font-semibold text-white">{filteredOrders.length}</span>{' '}
                  đơn hàng ({pageSize} dòng/trang)
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    onClick={() => goToPage(1)}
                    disabled={currentPage === 1}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1 text-white disabled:opacity-40"
                  >
                    «
                  </button>
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-white disabled:opacity-40"
                  >
                    ⬅️ Trước
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      goToPage(parseInt(jumpPageInput, 10));
                    }}
                    className="flex items-center gap-1 px-1"
                  >
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={jumpPageInput}
                      onChange={(e) => setJumpPageInput(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-12 rounded-md border border-neutral-700 bg-neutral-950 px-1.5 py-1 text-center font-bold text-amber-400 focus:border-amber-500 focus:outline-none [appearance:textfield]"
                    />
                    <span>/</span>
                    <span className="font-semibold text-white">{totalPages}</span>
                    <button
                      type="submit"
                      className="ml-1 rounded-md bg-amber-500/20 px-2 py-1 font-semibold text-amber-300 hover:bg-amber-500/30"
                    >
                      Đi
                    </button>
                  </form>
                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-white disabled:opacity-40"
                  >
                    Sau ➡️
                  </button>
                  <button
                    onClick={() => goToPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1 text-white disabled:opacity-40"
                  >
                    »
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {selectedOrder && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm">
            <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-white shadow-2xl sm:p-6">
              <div className="flex shrink-0 items-center justify-between border-b border-neutral-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-amber-400 sm:text-base">
                    Chi tiết đơn #{selectedOrder.id}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Ngày đặt hàng: {formatDate24h(selectedOrder.created_at)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <div className="my-3 space-y-3 overflow-y-auto pr-1 text-xs sm:my-4 sm:text-sm">
                <div className="grid grid-cols-1 gap-2 rounded-lg bg-neutral-950 p-3 sm:grid-cols-2 sm:gap-4">
                  <div>
                    <span className="block text-[11px] font-semibold text-neutral-500">
                      Tài khoản khách hàng:
                    </span>
                    <p className="font-semibold">
                      {selectedOrder.customer_name || 'Khách vãng lai'}
                    </p>
                    <p className="text-[11px] text-neutral-400">
                      {selectedOrder.customer_phone ||
                        selectedOrder.customer_email ||
                        'Chưa có SĐT'}
                    </p>
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-neutral-500">
                      Thông tin người nhận:
                    </span>
                    <p className="font-semibold text-blue-400">
                      {selectedOrder.recipient_name || 'Chưa có tên'}
                    </p>
                    <p className="text-[11px] text-neutral-400">
                      {selectedOrder.recipient_phone}
                    </p>
                    <p className="mt-1 text-xs text-neutral-300">
                      {selectedOrder.shipping_address || 'Chưa cung cấp địa chỉ'}
                    </p>
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 font-semibold text-neutral-300">Sản phẩm đã mua:</h3>
                  <div className="space-y-2">
                    {selectedOrder.items?.length ? (
                      selectedOrder.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg bg-neutral-950 p-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {item.image_url && (
                              <img
                                src={item.image_url}
                                alt={item.title}
                                className="h-10 w-10 shrink-0 rounded object-cover"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium">{item.title}</p>
                              <p className="text-[11px] text-neutral-400">
                                Số lượng: x{item.quantity}
                              </p>
                            </div>
                          </div>
                          <p className="shrink-0 text-xs font-bold text-amber-400">
                            {(item.price * item.quantity).toLocaleString('vi-VN')} đ
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-neutral-500">
                        Không có dữ liệu chi tiết sản phẩm.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-neutral-950 p-2.5">
                  <span className="text-xs font-medium text-neutral-300">Trạng thái:</span>
                  <select
                    disabled={updatingId === selectedOrder.id}
                    value={selectedOrder.status}
                    onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value)}
                    className="rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs focus:border-amber-500 focus:outline-none disabled:opacity-50"
                  >
                    <option value="pending">Chờ xử lý</option>
                    <option value="processing">Đang xử lý</option>
                    <option value="completed">Đã hoàn thành</option>
                    <option value="cancelled">Đã hủy</option>
                  </select>
                </div>
              </div>
              <div className="flex shrink-0 justify-end border-t border-neutral-800 pt-3">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="w-full rounded-lg bg-neutral-800 py-2 text-xs font-semibold hover:bg-neutral-700 sm:w-auto sm:px-5"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}