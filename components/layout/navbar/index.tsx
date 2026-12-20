'use client';

import OpenCart from "components/cart/open-cart";
import LogoSquare from "components/logo-square";
import MiniPlayer from "components/MiniPlayer";
import { useAuth } from "context/auth-context";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import MobileMenu from "./mobile-menu";

interface MenuItem {
  title: string;
  path: string;
  items?: MenuItem[];
}

function AdminMenu({ user, isMounted }: { user: any; isMounted: boolean }) {
  const pathname = usePathname();

  if (!isMounted) return null;

  const isAdmin = user?.is_admin === true || Number(user?.is_admin) === 1;

  if (!isAdmin) return null;

  const allowedMenus = user?.admin?.allowed_menus || user?.admin?.allowedMenus || [];

  if (!allowedMenus.length) return null;

  return (
    <div className="w-full border-b border-neutral-800 bg-neutral-900 px-2 py-1.5 text-xs text-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1.5 sm:flex-row">

        <div className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-amber-400 sm:text-xs">
          <span>🛠️</span>
          <span>Quản trị : {user?.admin?.role_name || user?.admin?.roleName || 'Admin'}</span>
        </div>

        <div className="grid w-full grid-cols-4 items-center justify-end gap-1 rounded-lg bg-neutral-800/60 p-1 text-[10px] font-medium sm:flex sm:w-auto sm:flex-wrap sm:text-xs">

          <Link
            href="/admin/dashboard"
            className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
              pathname === '/admin/dashboard'
                ? 'bg-neutral-700 font-bold text-amber-400'
                : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
            }`}
          >
            <span>📊</span>
            <span>Dashboard</span>
          </Link>

          {allowedMenus.includes('orders') && (
            <Link
              href="/admin/orders"
              className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
                pathname === '/admin/orders'
                  ? 'bg-neutral-700 font-bold text-amber-400'
                  : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
              }`}
            >
              <span>📦</span>
              <span>Đơn hàng</span>
            </Link>
          )}

          {allowedMenus.includes('products') && (
            <Link
              href="/admin/products"
              className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
                pathname === '/admin/products'
                  ? 'bg-neutral-700 font-bold text-amber-400'
                  : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
              }`}
            >
              <span>🏷️</span>
              <span>Sản phẩm</span>
            </Link>
          )}

          {allowedMenus.includes('promotions') && (
            <Link
              href="/admin/promotions"
              className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
                pathname?.startsWith('/admin/promotions')
                  ? 'bg-neutral-700 font-bold text-amber-400'
                  : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
              }`}
            >
              <span>🔥</span>
              <span>Khuyến mãi</span>
            </Link>
          )}

          {allowedMenus.includes('customers') && (
            <Link
              href="/admin/customers"
              className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
                pathname === '/admin/customers'
                  ? 'bg-neutral-700 font-bold text-amber-400'
                  : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
              }`}
            >
              <span>👥</span>
              <span>Khách hàng</span>
            </Link>
          )}

          {allowedMenus.includes('roles') && (
            <Link
              href="/admin/roles"
              className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
                pathname === '/admin/roles'
                  ? 'bg-neutral-700 font-bold text-amber-400'
                  : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
              }`}
            >
              <span>🔐</span>
              <span>Phân quyền</span>
            </Link>
          )}

          <Link
            href="/admin/store-menus"
            className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
              pathname === '/admin/store-menus'
                ? 'bg-neutral-700 font-bold text-amber-400'
                : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
            }`}
          >
            <span>📑</span>
            <span>Menu Shop</span>
          </Link>

          <Link
            href="/admin/chats"
            className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded px-1.5 py-1 transition-colors sm:gap-1 ${
              pathname === '/admin/chats'
                ? 'bg-neutral-700 font-bold text-amber-400'
                : 'text-neutral-300 hover:bg-neutral-700/50 hover:text-white'
            }`}
          >
            <span>💬</span>
            <span>Chat</span>
          </Link>
        </div>

      </div>
    </div>
  );
}

function SubMenuItem({ subItem, onClose }: { subItem: MenuItem; onClose: () => void }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <li className="w-full">
      <Link
        href={subItem.path}
        onClick={onClose}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium transition-colors ${
          isHovered
            ? 'bg-neutral-200 font-semibold text-black dark:bg-neutral-800 dark:text-white'
            : 'text-neutral-700 hover:bg-neutral-200 dark:text-neutral-300 dark:hover:bg-neutral-800'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
            isHovered ? 'bg-amber-500' : 'bg-neutral-400 dark:bg-neutral-500'
          }`}
        ></span>
        <span className="truncate">{subItem.title}</span>
      </Link>
    </li>
  );
}

interface NavbarProps {
  menu?: MenuItem[];
}

export default function Navbar({ menu = [] }: NavbarProps) {
  const auth = useAuth() as any;
  const customer = auth?.customer;
  const logoutFn = auth?.logout || auth?.signOut;
  const router = useRouter();

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const userName: string =
    customer?.name || customer?.full_name || customer?.fullName || customer?.username || '';
  const isLoggedIn = Boolean(isMounted && customer && (customer?.id || userName));
  const iconTargetHref = isLoggedIn ? '/account' : '/login';

  const handleSignOut = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      if (typeof logoutFn === 'function') {
        await logoutFn();
      } else {
        await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
      }
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header
      suppressHydrationWarning
      className="sticky top-0 z-[100] mb-2 w-full max-w-full overflow-x-clip border-b border-neutral-200/80 bg-white shadow-[0_1px_6px_rgba(0,0,0,0.03)] dark:border-neutral-800/80 dark:bg-black sm:mb-3"
    >
      <AdminMenu user={customer} isMounted={isMounted} />

      <nav className="relative z-[100] flex min-h-[48px] w-full max-w-full items-center justify-between gap-2 bg-white px-2 dark:bg-black sm:px-3">

        {/* Cột Trái: Logo + Tên + Menu */}
        <div className="flex shrink-0 items-stretch gap-1 lg:gap-1.5">
          <div className="flex flex-none items-center md:hidden">
            <Suspense fallback={null}>
              <MobileMenu
                isAdmin={Boolean(
                  isMounted &&
                  customer &&
                  ((customer as any)?.is_admin === true || Number((customer as any)?.is_admin) === 1) &&
                  ((customer as any)?.admin?.allowed_menus || (customer as any)?.admin?.allowedMenus || []).length > 0
                )}
                menu={[
                  { title: 'Trang Chủ', path: '/search' },
                  ...menu.filter(item => item.path !== '/search')
                ] as any}
              />
            </Suspense>
          </div>

          <Link
            href="/"
            prefetch={false}
            className="flex shrink-0 items-center justify-center py-2"
          >
            <LogoSquare />
            <div className="ml-1.5 hidden shrink-0 whitespace-nowrap text-xs font-bold uppercase text-black dark:text-white xl:block">
              ĐẸP VÀ XINH SHOP
            </div>
          </Link>

          {menu.length ? (
            <ul className="hidden items-stretch overflow-visible bg-transparent md:flex">
              {menu.map((item) => {
                const hasChildren = item.items && item.items.length > 0;
                const isOpen = openMenu === item.title;
                const isHighlighted = isOpen || hoveredMenu === item.title;

                return (
                  <li
                    key={item.title}
                    className="relative flex items-stretch"
                    onMouseEnter={() => {
                      setHoveredMenu(item.title);
                      if (hasChildren) setOpenMenu(item.title);
                    }}
                    onMouseLeave={() => {
                      setHoveredMenu((prev) => (prev === item.title ? null : prev));
                      if (hasChildren) setOpenMenu((prev) => (prev === item.title ? null : prev));
                    }}
                  >
                    <Link
                      href={item.path}
                      prefetch={false}
                      onClick={() => {
                        setOpenMenu(null);
                        setHoveredMenu(null);
                      }}
                      className={`flex h-full items-center gap-0.5 whitespace-nowrap px-1.5 text-xs font-medium transition-colors xl:px-2 xl:text-sm ${
                        isHighlighted
                          ? 'bg-neutral-200 font-semibold text-black dark:bg-neutral-800 dark:text-white'
                          : 'bg-transparent text-neutral-700 hover:bg-neutral-200 hover:text-black dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white'
                      }`}
                    >
                      {item.title}
                      {hasChildren && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth="1.5"
                          stroke="currentColor"
                          className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                        </svg>
                      )}
                    </Link>

                    {hasChildren && isOpen && (
                      <div className="absolute left-0 top-full z-[999999] w-52 bg-white shadow-[0_8px_20px_-4px_rgba(0,0,0,0.08)] dark:bg-neutral-900">
                        <ul className="flex flex-col py-1">
                          {item.items!.map((subItem) => (
                            <SubMenuItem
                              key={subItem.title}
                              subItem={subItem}
                              onClose={() => {
                                setOpenMenu(null);
                                setHoveredMenu(null);
                              }}
                            />
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        {/* Khu vực giữa: MiniPlayer tự co giãn vừa khoảng trống để không đẩy giỏ hàng */}
        <div className="mx-2 hidden min-w-0 max-w-[240px] flex-1 items-center justify-center overflow-hidden py-2 lg:flex xl:max-w-[300px]">
          <MiniPlayer variant="desktop" />
        </div>

        {/* Khu vực Tên người dùng trên Mobile: chữ xanh dịu, không khung bọc */}
        {isMounted && isLoggedIn && (
          <div className="flex flex-1 items-center justify-center px-1 md:hidden">
            <span className="truncate text-xs font-normal text-sky-700/90 dark:text-sky-300/85">
              {userName || 'Tài khoản'}
            </span>
          </div>
        )}

        {/* Cột Phải: luôn giữ nguyên vị trí không bị đẩy tràn mép */}
        <div className="flex shrink-0 items-center justify-end gap-1.5 py-2 pr-0.5">
          {isMounted && (
            isLoggedIn ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden max-w-[105px] truncate text-xs font-normal text-sky-700/90 dark:text-sky-300/85 md:inline">
                  {userName || 'Tài khoản'}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={loggingOut}
                  className="shrink-0 rounded-md bg-rose-50 px-2 py-1 text-xs font-normal text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-950/50 dark:text-rose-400 dark:hover:bg-rose-950 cursor-pointer"
                >
                  {loggingOut ? '...' : 'Thoát'}
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="shrink-0 whitespace-nowrap text-xs font-normal text-sky-700/90 transition-colors hover:text-sky-800 dark:text-sky-300/85 dark:hover:text-sky-200"
              >
                Đăng nhập
              </Link>
            )
          )}

          <Link
            href={iconTargetHref}
            title={isLoggedIn ? 'Thông tin tài khoản' : 'Đăng nhập'}
            aria-label={isLoggedIn ? 'Thông tin tài khoản' : 'Đăng nhập'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-neutral-200 text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-100 hover:text-black dark:border-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="1.6"
              stroke="currentColor"
              className="h-4 w-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
              />
            </svg>
          </Link>

          <div className="flex shrink-0 items-center">
            <OpenCart />
          </div>
        </div>
      </nav>

      {/* Dải MiniPlayer dưới thanh điều hướng trên Mobile khi đang phát nhạc */}
      {isMounted && (
        <div className="border-t border-neutral-100 px-3 py-1.5 dark:border-neutral-900 lg:hidden">
          <MiniPlayer variant="mobile" />
        </div>
      )}
    </header>
  );
}