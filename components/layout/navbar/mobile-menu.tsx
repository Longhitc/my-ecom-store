"use client";

import { Bars3Icon } from "@heroicons/react/24/outline";
import { Menu } from "lib/shopify/types";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

function getMenuIcon(path: string, title: string) {
  const p = path.toLowerCase();
  const t = title.toLowerCase();

  if (p.includes("trang-chu") || t.includes("trang chủ") || p === "/search") return "🏠";
  if (p.includes("nam") && p.includes("nu")) return "👫";
  if (p.includes("nam")) return "👔";
  if (p.includes("nu") || p.includes("vay") || p.includes("ao-nu")) return "👗";
  if (p.includes("tre-em") || t.includes("trẻ em")) return "👶";
  if (p.includes("crocs") || p.includes("giay")) return "👟";
  if (p.includes("phu-kien") || p.includes("pk")) return "👜";
  if (p.includes("giai-tri") || p.includes("music")) return "🎵";
  if (p.includes("order")) return "📦";
  if (p.includes("co-san")) return "✨";
  return "✦";
}

interface MobileMenuProps {
  menu: Menu[];
  isAdmin?: boolean;
}

export default function MobileMenu({ menu, isAdmin = false }: MobileMenuProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isMounted, setIsMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [openSubMenus, setOpenSubMenus] = useState<Record<string, boolean>>({});
  const [headerBottom, setHeaderBottom] = useState<number>(isAdmin ? 145 : 64);

  const syncHeaderOffset = () => {
    const headerEl = document.querySelector("header");
    if (headerEl) {
      const rect = headerEl.getBoundingClientRect();
      const bottom = Math.max(56, Math.round(rect.bottom));
      setHeaderBottom(bottom);
      return;
    }
    setHeaderBottom(isAdmin ? 145 : 64);
  };

  const toggleMobileMenu = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        syncHeaderOffset();
      }
      return next;
    });
  };

  const closeMobileMenu = () => setIsOpen(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    syncHeaderOffset();

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsOpen(false);
        return;
      }
      syncHeaderOffset();
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isOpen, isAdmin]);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname, searchParams]);

  const toggleSubMenu = (title: string) => {
    setOpenSubMenus((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const drawerContent =
    isMounted && isOpen
      ? createPortal(
          <div className="fixed inset-x-0 bottom-0 z-[90] md:hidden" style={{ top: `${headerBottom}px` }}>
            <div
              onClick={closeMobileMenu}
              className="fixed inset-x-0 bottom-0 bg-black/45"
              style={{ top: `${headerBottom}px` }}
              aria-hidden="true"
            />

            <aside
              style={{
                top: `${headerBottom}px`,
                height: `calc(100dvh - ${headerBottom}px)`,
              }}
              className="fixed bottom-0 left-0 right-0 z-[95] flex w-full flex-col overflow-y-auto border-t border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-950"
            >
              <div className="p-4 pt-4 pb-12">
                <ul className="flex w-full flex-col gap-2.5">
                  {menu.map((item: any) => {
                    const hasChildren = item.items && item.items.length > 0;
                    const isSubOpen = openSubMenus[item.title];
                    const iconSymbol = getMenuIcon(item.path, item.title);

                    return (
                      <li
                        key={item.title}
                        className="overflow-hidden rounded-2xl border border-neutral-100 bg-neutral-50/60 shadow-sm transition-all dark:border-neutral-900 dark:bg-neutral-900/40"
                      >
                        <div className="flex items-center justify-between p-3.5">
                          <Link
                            href={item.path}
                            prefetch={false}
                            onClick={closeMobileMenu}
                            className="flex flex-1 items-center gap-3.5 text-sm font-semibold text-neutral-800 transition-colors hover:text-amber-500 dark:text-neutral-100"
                          >
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-lg text-amber-600 shadow-inner dark:text-amber-400">
                              {iconSymbol}
                            </span>
                            <span className="truncate">{item.title}</span>
                          </Link>

                          {hasChildren && (
                            <button
                              type="button"
                              onClick={() => toggleSubMenu(item.title)}
                              className="rounded-lg p-2 text-neutral-400 transition-colors hover:text-neutral-700 dark:hover:text-neutral-200"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth="2.5"
                                stroke="currentColor"
                                className={`h-4 w-4 transition-transform duration-300 ${isSubOpen ? "rotate-180 text-amber-500" : ""}`}
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                              </svg>
                            </button>
                          )}
                        </div>

                        {hasChildren && isSubOpen && (
                          <ul className="flex flex-col gap-1 border-t border-neutral-100 bg-white px-3.5 pb-3.5 pt-1 dark:border-neutral-900/80 dark:bg-black/40">
                            {item.items.map((subItem: any) => (
                              <li key={subItem.title}>
                                <Link
                                  href={subItem.path}
                                  prefetch={false}
                                  onClick={closeMobileMenu}
                                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-amber-500 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-amber-400"
                                >
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                  <span className="truncate">{subItem.title}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </aside>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={toggleMobileMenu}
        aria-label="Toggle mobile menu"
        aria-expanded={isOpen}
        className={`flex h-11 w-11 items-center justify-center rounded-xl border text-black shadow-sm transition-colors dark:text-white md:hidden ${
          isOpen
            ? "border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-400"
            : "border-neutral-200 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900"
        }`}
      >
        <Bars3Icon className="h-5 w-5" />
      </button>

      {drawerContent}
    </>
  );
}