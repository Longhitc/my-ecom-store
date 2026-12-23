import { db } from 'lib/turso';
import { unstable_cache } from 'next/cache';

export const MENU_CACHE_TAG = 'store-menus';

async function fetchStoreMenusFromDb() {
  try {
    const result = await db.execute(`
      SELECT id, title, path, parent_id, sort_order, is_active
      FROM navigation_menus
      WHERE is_active = 1
      ORDER BY parent_id ASC, sort_order ASC
    `);

    return buildMenuTree(result.rows as any[]);
  } catch (error) {
    console.error('Failed to fetch navigation menus:', error);
    return [];
  }
}

export const getStoreMenus = unstable_cache(
  fetchStoreMenusFromDb,
  ['store-menus-tree'],
  {
    revalidate: 3600, // 1 tiếng tự làm mới
    tags: [MENU_CACHE_TAG],
  }
);

function buildMenuTree(flatMenus: any[]) {
  const sortedMenus = [...flatMenus].sort(
    (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
  );
  const map = new Map<string | number, any>();
  const roots: any[] = [];

  for (const menu of sortedMenus) {
    map.set(menu.id, { ...menu, items: [] });
  }

  for (const menu of sortedMenus) {
    const node = map.get(menu.id);
    const parentId = menu.parent_id;

    if (parentId === null || parentId === undefined || parentId === 0 || parentId === '') {
      roots.push(node);
    } else {
      const parent = map.get(parentId);
      if (parent) {
        parent.items.push(node);
      } else {
        roots.push(node);
      }
    }
  }

  return roots;
}