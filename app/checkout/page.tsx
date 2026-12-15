'use client';

import { useCart } from 'context/CartContext';
import { useAuth } from 'context/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Address {
  id: string;
  customer_id?: string;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  is_default?: number;
}

const LOCAL_HISTORY_KEY = 'cod_address_history_v1';

function normalizePhone(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '').trim();
}

export default function CheckoutPage() {
  const { cartItems, clearCart, totalAmount } = useCart();
  const { customer } = useAuth();
  const router = useRouter();

  const loggedInUser = customer as any;
  const sessionCustomerId: string = loggedInUser?.id ? String(loggedInUser.id) : '';
  const sessionPhone: string = normalizePhone(loggedInUser?.phone || '');
  const isLoggedIn = Boolean(sessionCustomerId);

  const [lookupPhone, setLookupPhone] = useState('');
  const [searchingPhone, setSearchingPhone] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');

  const [screen, setScreen] = useState<'select' | 'add' | 'edit'>('select');
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);

  const [addressForm, setAddressForm] = useState({
    fullName: '',
    phone: '',
    addressLine: '',
    city: '',
  });

  const loadLocalHistoryByPhone = (phoneDigits: string): Address[] => {
    if (typeof window === 'undefined' || !phoneDigits) return [];
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      const list: Address[] = raw ? JSON.parse(raw) : [];
      return list.filter((item) => normalizePhone(item.phone) === phoneDigits);
    } catch {
      return [];
    }
  };

  const saveLocalHistory = (addr: Address) => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      const list: Address[] = raw ? JSON.parse(raw) : [];
      const filtered = list.filter(
        (item) =>
          !(
            normalizePhone(item.phone) === normalizePhone(addr.phone) &&
            item.address_line.trim().toLowerCase() === addr.address_line.trim().toLowerCase() &&
            item.city.trim().toLowerCase() === addr.city.trim().toLowerCase()
          )
      );
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify([addr, ...filtered].slice(0, 30)));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  };

  // Luồng 1: Đã đăng nhập -> lấy SĐT tài khoản và tra địa chỉ theo customer_id từ session
  const loadLoggedInAddresses = async (custId: string, fallbackPhone: string) => {
    setSearchingPhone(true);
    if (fallbackPhone) {
      setLookupPhone(fallbackPhone);
    }

    try {
      let list: Address[] = [];

      const byIdRes = await fetch(`/api/address?userId=${encodeURIComponent(custId)}`, {
        cache: 'no-store',
      });
      if (byIdRes.ok) {
        const data = await byIdRes.json();
        const rawList = data.addresses || data.data || [];
        if (Array.isArray(rawList)) {
          list = rawList;
        }
      }

      if (list.length === 0 && fallbackPhone) {
        const byPhoneRes = await fetch(`/api/address?phone=${encodeURIComponent(fallbackPhone)}`, {
          cache: 'no-store',
        });
        if (byPhoneRes.ok) {
          const data = await byPhoneRes.json();
          const rawList = data.addresses || data.data || [];
          if (Array.isArray(rawList)) {
            list = rawList;
          }
        }
      }

      setAddresses(list);
      setHasSearched(true);

      if (list.length > 0) {
        const firstPhone = normalizePhone(list[0]?.phone) || fallbackPhone;
        if (firstPhone) setLookupPhone(firstPhone);
        const defaultAddr = list.find((a) => Number(a.is_default) === 1) || list[0]!;
        setSelectedAddressId(defaultAddr.id);
        setScreen('select');
      } else {
        setSelectedAddressId('');
        setScreen('select');
      }
    } catch {
      setAddresses([]);
      setHasSearched(true);
    } finally {
      setSearchingPhone(false);
    }
  };

  // Luồng 2: Chưa đăng nhập -> tra cứu theo SĐT nhập vào
  const handleLookupGuestByPhone = async (rawPhone?: string) => {
    const digits = normalizePhone(rawPhone ?? lookupPhone);
    if (digits.length < 9) {
      alert('Vui lòng nhập số điện thoại hợp lệ (ít nhất 9-10 số).');
      return;
    }

    setSearchingPhone(true);
    try {
      let apiAddresses: Address[] = [];
      try {
        const res = await fetch(`/api/address?phone=${encodeURIComponent(digits)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          const rawList = data.addresses || data.data || [];
          if (Array.isArray(rawList)) {
            apiAddresses = rawList.filter(
              (a: any) => normalizePhone(String(a.phone || '')) === digits
            );
          }
        }
      } catch {
        // Fallback local nếu API lỗi
      }

      const localList = loadLocalHistoryByPhone(digits);
      const mergedMap = new Map<string, Address>();
      [...apiAddresses, ...localList].forEach((item, idx) => {
        const key = `${normalizePhone(item.phone)}|${(item.address_line || '').trim().toLowerCase()}|${(item.city || '').trim().toLowerCase()}`;
        if (!mergedMap.has(key)) {
          mergedMap.set(key, {
            id: item.id || `addr_${digits}_${idx}`,
            full_name: item.full_name || '',
            phone: item.phone || digits,
            address_line: item.address_line || '',
            city: item.city || '',
            is_default: Number(item.is_default) === 1 ? 1 : 0,
          });
        }
      });

      const list = Array.from(mergedMap.values());
      setAddresses(list);
      setHasSearched(true);

      if (list.length > 0) {
        const defaultAddr = list.find((a) => a.is_default === 1) || list[0]!;
        setSelectedAddressId(defaultAddr.id);
        setScreen('select');
      } else {
        setSelectedAddressId('');
        setEditingAddressId(null);
        setAddressForm({
          fullName: '',
          phone: digits,
          addressLine: '',
          city: '',
        });
        setScreen('add');
      }
    } finally {
      setSearchingPhone(false);
    }
  };

  useEffect(() => {
    if (sessionCustomerId) {
      loadLoggedInAddresses(sessionCustomerId, sessionPhone);
    } else {
      setAddresses([]);
      setSelectedAddressId('');
      setHasSearched(false);
    }
  }, [sessionCustomerId, sessionPhone]);

  useEffect(() => {
    if (isLoggedIn) return;
    const digits = normalizePhone(lookupPhone);
    if (digits.length >= 10) {
      const timer = setTimeout(() => {
        handleLookupGuestByPhone(digits);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [lookupPhone, isLoggedIn]);

  const activeAddress = addresses.find((a) => a.id === selectedAddressId) || null;

  const openAddScreen = () => {
    setEditingAddressId(null);
    setAddressForm({
      fullName: isLoggedIn ? loggedInUser?.name || loggedInUser?.full_name || '' : '',
      phone: isLoggedIn ? sessionPhone || normalizePhone(lookupPhone) : normalizePhone(lookupPhone),
      addressLine: '',
      city: '',
    });
    setScreen('add');
  };

  const openEditScreen = () => {
    if (!activeAddress) return;
    setEditingAddressId(activeAddress.id);
    setAddressForm({
      fullName: activeAddress.full_name,
      phone: activeAddress.phone,
      addressLine: activeAddress.address_line,
      city: activeAddress.city,
    });
    setScreen('edit');
  };

  const handleSaveAddressForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneDigits = normalizePhone(
      addressForm.phone || (isLoggedIn ? sessionPhone : lookupPhone)
    );
    const fullName = addressForm.fullName.trim();
    const addressLine = addressForm.addressLine.trim();
    const city = addressForm.city.trim();

    if (!fullName || phoneDigits.length < 9 || !addressLine || !city) {
      alert('Vui lòng nhập đầy đủ Tên, Số điện thoại, Địa chỉ chi tiết và Tỉnh/Thành phố.');
      return;
    }

    setSavingAddress(true);
    try {
      if (screen === 'add') {
        let created: Address = {
          id: `addr_${Date.now()}`,
          customer_id: sessionCustomerId || undefined,
          full_name: fullName,
          phone: phoneDigits,
          address_line: addressLine,
          city,
          is_default: addresses.length === 0 ? 1 : 0,
        };

        try {
          const res = await fetch('/api/address', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: sessionCustomerId || undefined,
              fullName,
              phone: phoneDigits,
              addressLine,
              city,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.newAddress) {
              created = data.newAddress;
            }
          }
        } catch {
          // Vẫn lưu local nếu API chưa lưu được
        }

        if (!isLoggedIn) {
          saveLocalHistory(created);
        }
        setLookupPhone(phoneDigits);
        setHasSearched(true);
        setAddresses((prev) => [created, ...prev]);
        setSelectedAddressId(created.id);
        setScreen('select');
      } else if (screen === 'edit' && editingAddressId) {
        try {
          await fetch('/api/address', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              addressId: editingAddressId,
              userId: sessionCustomerId || undefined,
              fullName,
              phone: phoneDigits,
              addressLine,
              city,
            }),
          });
        } catch {
          // Cập nhật trên state & local
        }

        const updatedObj: Address = {
          id: editingAddressId,
          customer_id: sessionCustomerId || undefined,
          full_name: fullName,
          phone: phoneDigits,
          address_line: addressLine,
          city,
          is_default: activeAddress?.is_default || 0,
        };

        if (!isLoggedIn) {
          saveLocalHistory(updatedObj);
        }
        setLookupPhone(phoneDigits);
        setAddresses((prev) =>
          prev.map((item) => (item.id === editingAddressId ? updatedObj : item))
        );
        setSelectedAddressId(editingAddressId);
        setEditingAddressId(null);
        setScreen('select');
      }
    } finally {
      setSavingAddress(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!activeAddress) {
      alert('Vui lòng chọn hoặc thêm địa chỉ giao hàng!');
      return;
    }

    if (!cartItems || cartItems.length === 0) {
      alert('Giỏ hàng của bạn đang trống.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: sessionCustomerId || undefined,
          fullName: activeAddress.full_name,
          phone: normalizePhone(activeAddress.phone),
          addressLine: activeAddress.address_line,
          city: activeAddress.city,
          paymentMethod: 'COD',
          items: cartItems,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage = 'Không thể tạo đơn hàng.';
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.error || errorJson.message || errorMessage;
        } catch {
          console.error('Lỗi từ Server:', errorText);
        }
        throw new Error(errorMessage);
      }

      const data = await res.json();
      if (!isLoggedIn) {
        saveLocalHistory(activeAddress);
      }
      clearCart();
      router.push(`/checkout/success?orderId=${data.orderId || data.id || ''}`);
      router.refresh();
    } catch (error: any) {
      console.error('Lỗi đặt hàng:', error);
      alert(error.message || 'Đã có lỗi xảy ra trong quá trình đặt hàng. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  // GIAO DIỆN RIÊNG: THÊM HOẶC CHỈNH SỬA ĐỊA CHỈ
  if (screen === 'add' || screen === 'edit') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 text-white">
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between border-b border-neutral-800 pb-3">
            <h1 className="text-lg font-bold text-white">
              {screen === 'edit' ? '✏️ Sửa địa chỉ nhận hàng' : '➕ Thêm địa chỉ nhận hàng'}
            </h1>
            <button
              type="button"
              onClick={() => {
                setEditingAddressId(null);
                setScreen('select');
              }}
              className="rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-700 cursor-pointer"
            >
              ← Quay lại
            </button>
          </div>

          <form onSubmit={handleSaveAddressForm} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-400">
                  Tên người nhận *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Nguyễn Văn A"
                  value={addressForm.fullName}
                  onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                  className="w-full rounded-lg border border-neutral-700 bg-black p-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-400">
                  Số điện thoại người nhận *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="Ví dụ: 0912345678"
                  value={addressForm.phone}
                  onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-neutral-700 bg-black p-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-400">
                Địa chỉ chi tiết (Số nhà, tên đường, phường/xã) *
              </label>
              <input
                type="text"
                required
                placeholder="Ví dụ: 123 Đường ABC, Phường 1"
                value={addressForm.addressLine}
                onChange={(e) => setAddressForm({ ...addressForm, addressLine: e.target.value })}
                className="w-full rounded-lg border border-neutral-700 bg-black p-3 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-400">
                Tỉnh / Thành phố *
              </label>
              <input
                type="text"
                required
                placeholder="Ví dụ: TP. Hồ Chí Minh"
                value={addressForm.city}
                onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                className="w-full rounded-lg border border-neutral-700 bg-black p-3 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingAddress}
              className="w-full rounded-lg bg-blue-600 py-3 text-sm font-bold text-white transition hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
            >
              {savingAddress
                ? 'Đang lưu...'
                : screen === 'edit'
                ? 'Lưu thay đổi'
                : 'Lưu và sử dụng địa chỉ này'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // MÀN HÌNH CHÍNH: ĐÃ ĐĂNG NHẬP LẤY ĐỊA CHỈ THEO CUSTOMER_ID, CHƯA ĐĂNG NHẬP TRA THEO SĐT
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 text-white">
      <div className="mb-5 flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold sm:text-2xl">Thanh toán đơn hàng</h1>
      </div>

      <div className="mb-5 rounded-xl border border-neutral-800 bg-neutral-900/70 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
          <h2 className="text-base font-semibold text-white">📍 Địa chỉ nhận hàng</h2>

          <div className="flex items-center gap-3 text-xs sm:text-sm font-medium">
            {addresses.length > 0 && activeAddress && (
              <>
                <button
                  type="button"
                  onClick={openEditScreen}
                  className="text-amber-400 hover:text-amber-300 hover:underline cursor-pointer"
                >
                  Sửa địa chỉ
                </button>
                <span className="text-neutral-700">|</span>
              </>
            )}
            <button
              type="button"
              onClick={openAddScreen}
              className="text-blue-400 hover:text-blue-300 hover:underline cursor-pointer"
            >
              + Thêm địa chỉ
            </button>
          </div>
        </div>

        {/* Nếu chưa đăng nhập: nhập SĐT để tra địa chỉ */}
        {!isLoggedIn && (
          <div className="flex gap-2">
            <input
              type="tel"
              placeholder="Nhập số điện thoại liên hệ (VD: 0907526566)..."
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              className="flex-1 rounded-lg border border-neutral-700 bg-black px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={searchingPhone}
              onClick={() => handleLookupGuestByPhone()}
              className="shrink-0 rounded-lg bg-neutral-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-50 transition cursor-pointer"
            >
              {searchingPhone ? 'Đang tìm...' : 'Tra địa chỉ'}
            </button>
          </div>
        )}

        {searchingPhone && (
          <p className="text-xs text-neutral-400">Đang tải danh sách địa chỉ...</p>
        )}

        {addresses.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {addresses.map((item) => {
              const isSelected = item.id === selectedAddressId;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedAddressId(item.id)}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition ${
                    isSelected
                      ? 'border-blue-500 bg-neutral-950 text-white'
                      : 'border-neutral-800 bg-black text-neutral-400 hover:border-neutral-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="selected_address"
                    checked={isSelected}
                    onChange={() => setSelectedAddressId(item.id)}
                    className="mt-1 h-4 w-4 accent-blue-600 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-white">{item.full_name}</span>
                      <span className="text-neutral-500">|</span>
                      <span className="font-semibold text-blue-400">{item.phone}</span>
                    </div>
                    <p className="mt-1 text-xs sm:text-sm text-neutral-300">
                      {item.address_line}
                      {item.city ? `, ${item.city}` : ''}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {hasSearched && !searchingPhone && addresses.length === 0 && (
          <p className="text-xs text-amber-400">
            Chưa có địa chỉ nào. Bấm{' '}
            <button
              type="button"
              onClick={openAddScreen}
              className="underline font-semibold cursor-pointer"
            >
              + Thêm địa chỉ
            </button>{' '}
            để tạo mới.
          </p>
        )}
      </div>

      {/* TÓM TẮT & NÚT ĐẶT HÀNG */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between text-sm text-neutral-300">
          <span>Số lượng mặt hàng:</span>
          <span className="font-semibold text-white">{cartItems?.length || 0}</span>
        </div>
        <div className="flex items-center justify-between border-t border-neutral-800 pt-3 text-base font-bold">
          <span>Tổng tiền:</span>
          <span className="text-amber-400">{Number(totalAmount || 0).toLocaleString('vi-VN')} đ</span>
        </div>

        <button
          type="button"
          onClick={handleConfirmOrder}
          disabled={!activeAddress || submitting}
          className={`w-full rounded-xl py-3.5 text-center text-sm sm:text-base font-bold text-white transition ${
            !activeAddress || submitting
              ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-500 cursor-pointer'
          }`}
        >
          {submitting ? 'Đang xử lý đặt hàng...' : 'Đặt hàng'}
        </button>
      </div>
    </div>
  );
}