'use client';

import OpenCart from "components/cart/open-cart";
import LogoSquare from "components/logo-square";
import MiniPlayer from "components/MiniPlayer";
import { useAuth } from "context/auth-context";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const { customer, logout } = useAuth();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <header
      suppressHydrationWarning
      className="sticky top-0 z-[100] mb-2 w-full border-b border-neutral-200/80 bg-white shadow-[0_1px_6px_rgba(0,0,0,0.03)] dark:border-neutral-800/80 dark:bg-black sm:mb-3"
    >
      <AdminMenu user={customer} isMounted={isMounted} />

      <nav className="relative z-[100] flex min-h-[48px] w-full items-stretch justify-between gap-2 bg-white px-2.5 dark:bg-black sm:px-3">

        {/* Cột Trái: Logo + Tên + Menu */}
        <div className="flex shrink-0 items-stretch gap-2 lg:gap-3">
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
            prefetch={true}
            className="flex shrink-0 items-center justify-center py-2"
          >
            <LogoSquare />
            <div className="ml-1.5 hidden shrink-0 text-xs font-bold uppercase text-black dark:text-white xl:block">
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
                      prefetch={true}
                      onClick={() => {
                        setOpenMenu(null);
                        setHoveredMenu(null);
                      }}
                      className={`flex h-full items-center gap-1 whitespace-nowrap px-2 text-xs font-medium transition-colors lg:px-2.5 lg:text-sm ${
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

        {/* Khu vực giữa: MiniPlayer */}
        <div className="ml-2 mr-3 hidden shrink-0 items-center justify-center py-2 md:flex lg:ml-4 lg:mr-5">
          <MiniPlayer variant="desktop" />
        </div>

        {/* Khu vực Mobile User */}
        <div className="flex flex-1 items-center justify-center px-1 py-2 md:hidden">
          {isMounted && customer ? (
            <Link
              href="/account"
              className="truncate text-center text-xs font-semibold text-neutral-800 transition-colors hover:text-amber-500 dark:text-neutral-200"
              title={customer.name}
            >
              {customer.name}
            </Link>
          ) : null}
        </div>

        {/* Cột Phải: Giỏ hàng hiển thị trọn vẹn */}
        <div className="flex shrink-0 items-center justify-end gap-1 py-2 text-xs sm:gap-1.5">
          {!isMounted ? (
            <div className="h-6 w-20" />
          ) : customer ? (
            <div className="flex items-center gap-1">
              <Link
                href="/account"
                className="hidden max-w-[84px] truncate whitespace-nowrap text-xs font-medium text-neutral-800 transition-colors hover:text-amber-500 dark:text-neutral-200 md:inline-block"
                title={customer.name}
              >
                {customer.name}
              </Link>
              <button
                onClick={logout}
                className="rounded bg-red-500/10 px-1.5 py-0.5 text-[10px] font-medium text-red-600 transition-colors hover:bg-red-500/20 dark:bg-red-500/20 dark:text-red-400"
              >
                Thoát
              </button>
            </div>
          ) : (
            <>
              <Link href="/register" className="whitespace-nowrap text-xs text-neutral-700 hover:text-black dark:text-neutral-300 dark:hover:text-white">
                Đăng ký
              </Link>
              <span className="text-neutral-300 dark:text-neutral-700">|</span>
              <Link href="/login" className="whitespace-nowrap text-xs text-neutral-700 hover:text-black dark:text-neutral-300 dark:hover:text-white">
                Đăng nhập
              </Link>
            </>
          )}
          <Link
            href="/account"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-neutral-200 text-black transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:text-white dark:hover:bg-neutral-800"
            title="Tài khoản"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-3.5 w-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
            </svg>
          </Link>
          <div className="origin-right scale-90 shrink-0">
            <OpenCart />
          </div>
        </div>
      </nav>

      {/* Dải MiniPlayer dưới thanh điều hướng trên Mobile khi đang phát nhạc */}
      {isMounted && (
        <div className="border-t border-neutral-100 px-3 py-1.5 dark:border-neutral-900 md:hidden">
          <MiniPlayer variant="mobile" />
        </div>
      )}
    </header>
  );
}