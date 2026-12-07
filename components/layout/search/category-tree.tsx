'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

interface RawStoreMenu {
  id: number | string;
  title: string;
  path: string;
  parent_id: number | string | null;
  sort_order?: number;
  is_active?: number | boolean;
}

interface ChildNode {
  id: string;
  title: string;
  path: string;
  children?: ChildNode[];
}

function normalizePath(p?: string): string {
  if (!p) return '/';
  const cleaned = p.trim().replace(/\/+$/, '');
  return cleaned || '/';
}

function buildCategoryTree(rows: RawStoreMenu[]): ChildNode[] {
  const activeRows = rows
    .filter((item) => item.is_active === undefined || item.is_active === null || Number(item.is_active) === 1 || item.is_active === true)
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || Number(a.id) - Number(b.id));

  const nodeMap = new Map<string, ChildNode>();
  for (const row of activeRows) {
    nodeMap.set(String(row.id), {
      id: String(row.id),
      title: row.title,
      path: normalizePath(row.path),
      children: [],
    });
  }

  const roots: ChildNode[] = [];
  for (const row of activeRows) {
    const currentNode = nodeMap.get(String(row.id));
    if (!currentNode) continue;

    const parentKey = row.parent_id === null || row.parent_id === undefined || row.parent_id === '' ? null : String(row.parent_id);
    if (parentKey && nodeMap.has(parentKey)) {
      nodeMap.get(parentKey)!.children!.push(currentNode);
    } else {
      roots.push(currentNode);
    }
  }

  return roots.map((node) => ({
    ...node,
    children: node.children && node.children.length > 0 ? node.children : undefined,
  }));
}

export default function CategoryTree() {
  const pathname = usePathname();
  const currentPath = normalizePath(pathname);
  const [rawMenus, setRawMenus] = useState<RawStoreMenu[]>([]);

  useEffect(() => {
    fetch('/api/admin/store-menus')
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.menus) ? data.menus : [];
        setRawMenus(list);
      })
      .catch((err) => console.error('Lỗi tải cây danh mục:', err));
  }, []);

  const categories = useMemo(() => buildCategoryTree(rawMenus), [rawMenus]);

  // 1. TRƯỜNG HỢP Ở TRANG SEARCH TỔNG (/search)
  if (currentPath === '/search') {
    return (
      <div className="order-first w-full flex-none md:w-[80px] border-b border-neutral-200 dark:border-neutral-800 pb-2">
        <h3 className="text-xs font-semibold tracking-wider uppercase text-neutral-900 dark:text-neutral-400 whitespace-nowrap text-center">
          Tất cả sản phẩm
        </h3>
      </div>
    );
  }

  // 2. TRƯỜNG HỢP VÀO DANH MỤC CỤ THỂ
  const activeCategory = categories.find((cat) => {
    if (normalizePath(cat.path) === currentPath) return true;
    return cat.children?.some((sub) => normalizePath(sub.path) === currentPath);
  });

  if (!activeCategory) return null;

  const activeSubChild = activeCategory.children?.find((sub) => normalizePath(sub.path) === currentPath);

  return (
    <div className="order-first w-full flex-none md:w-[200px]">
      <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-400">
          Danh mục đang xem
        </h3>
        <div className="space-y-2 text-sm">
          {/* Danh mục chính */}
          <Link
            href={activeCategory.path}
            className={`block text-base font-bold transition-colors ${
              normalizePath(activeCategory.path) === currentPath && !activeSubChild
                ? 'text-blue-500'
                : 'text-white hover:text-blue-400'
            }`}
          >
            {activeCategory.title}
          </Link>

          {/* Các danh mục con bên trong (nếu có) */}
          {activeCategory.children && (
            <ul className="ml-2 space-y-1.5 border-l-2 border-neutral-800 pl-3 pt-2">
              {activeCategory.children.map((sub) => {
                const isSubActive = normalizePath(sub.path) === currentPath;
                return (
                  <li key={sub.id}>
                    <Link
                      href={sub.path}
                      className={`block text-xs font-medium transition-colors ${
                        isSubActive ? 'text-blue-400 font-bold' : 'text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      • {sub.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}