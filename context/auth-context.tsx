'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

// 1. Khai báo kiểu dữ liệu Admin chi tiết
export type AdminData = {
  role_id?: string;
  role_name?: string;
  roleName?: string;
  allowed_menus?: string[];
  allowedMenus?: string[];
} | null;

// 2. Thêm thuộc tính admin vào type Customer
export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  admin?: AdminData;
} | null;

type AuthContextType = {
  customer: Customer;
  setCustomer: (customer: Customer) => void;
  logout: () => Promise<void>;
  checkAuth: (options?: { force?: boolean }) => Promise<void>;
};

const AUTH_CACHE_KEY = 'shop_auth_me_v1';
const AUTH_TTL_MS = 5 * 60 * 1000; // 5 phút

function readAuthCache(): { hit: boolean; customer: Customer } {
  if (typeof window === 'undefined') return { hit: false, customer: null };
  try {
    const raw = sessionStorage.getItem(AUTH_CACHE_KEY);
    if (!raw) return { hit: false, customer: null };
    const parsed = JSON.parse(raw) as { savedAt?: number; data?: Customer };
    if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt < AUTH_TTL_MS) {
      return { hit: true, customer: parsed.data ?? null };
    }
  } catch {}
  return { hit: false, customer: null };
}

function writeAuthCache(customer: Customer): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(AUTH_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data: customer }));
  } catch {}
}

function clearAuthCache(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(AUTH_CACHE_KEY);
  } catch {}
}

const AuthContext = createContext<AuthContextType>({
  customer: null,
  setCustomer: () => {},
  logout: async () => {},
  checkAuth: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomerState] = useState<Customer>(null);
  const inFlightRef = useRef<Promise<Customer> | null>(null);

  const setCustomer = useCallback((nextCustomer: Customer) => {
    setCustomerState(nextCustomer);
    writeAuthCache(nextCustomer);
  }, []);

  // Hàm gọi API lấy thông tin session người dùng từ Cookie (có cache + dedupe)
  const checkAuth = useCallback(async (options?: { force?: boolean }) => {
    const force = Boolean(options?.force);

    if (!force) {
      const cached = readAuthCache();
      if (cached.hit) {
        setCustomerState(cached.customer);
        return;
      }
    }

    if (inFlightRef.current) {
      const result = await inFlightRef.current;
      setCustomerState(result);
      return;
    }

    const requestPromise = (async (): Promise<Customer> => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          const nextCustomer: Customer = data?.customer || null;
          writeAuthCache(nextCustomer);
          return nextCustomer;
        }
        writeAuthCache(null);
        return null;
      } catch (err) {
        console.error('Lỗi kết nối Auth Context:', err);
        return null;
      } finally {
        inFlightRef.current = null;
      }
    })();

    inFlightRef.current = requestPromise;
    const result = await requestPromise;
    setCustomerState(result);
  }, []);

  // Tự động kiểm tra có cache trước khi gọi API khi F5
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      console.error('Lỗi đăng xuất:', e);
    }
    clearAuthCache();
    setCustomerState(null);
    window.location.href = '/';
  }, []);

  return (
    <AuthContext.Provider value={{ customer, setCustomer, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);