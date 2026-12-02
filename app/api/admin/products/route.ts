import { createClient } from '@libsql/client';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const MAX_SUB_IMAGES = 10; // Cho phép tối đa 10 ảnh phụ

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || '',
  authToken: process.env.TURSO_AUTH_TOKEN || '',
});

// Lấy thông tin người thao tác hiện tại từ cookie customer_session
async function getActorFromSession(): Promise<string> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get('customer_session')?.value;
    if (!raw) return 'unknown';

    const parsed = JSON.parse(raw);
    return (
      String(parsed?.email || '').trim() ||
      String(parsed?.name || '').trim() ||
      String(parsed?.id || '').trim() ||
      'unknown'
    );
  } catch {
    return 'unknown';
  }
}

// Hàm hỗ trợ tính toán min_price và max_price từ danh sách biến thể
function calculatePrices(variants: any[]) {
  if (!Array.isArray(variants) || variants.length === 0) {
    return { minPrice: 0, maxPrice: 0 };
  }

  const prices = variants
    .map((v) => Number(v.amount) || 0)
    .filter((price) => price > 0);

  if (prices.length === 0) {
    return { minPrice: 0, maxPrice: 0 };
  }

  return {
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
  };
}

function normalizeAttributes(attrs: any): { name: string; value: string }[] {
  if (!Array.isArray(attrs)) return [];
  return attrs
    .filter((a) => a && String(a.name || '').trim() && String(a.value || '').trim())
    .map((a) => ({
      name: String(a.name).trim(),
      value: String(a.value).trim(),
    }));
}

function isSameAttributes(
  a: { name: string; value: string }[],
  b: { name: string; value: string }[]
): boolean {
  if (a.length !== b.length) return false;
  const sortFn = (x: { name: string; value: string }, y: { name: string; value: string }) =>
    `${x.name}:${x.value}`.localeCompare(`${y.name}:${y.value}`);
  const sa = [...a].sort(sortFn);
  const sb = [...b].sort(sortFn);
  return sa.every((item, idx) => {
    const target = sb[idx];
    return target !== undefined && item.name === target.name && item.value === target.value;
  });
}

// 1. GET: Lấy danh sách HOẶC Lấy chi tiết 1 sản phẩm
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    // === TRƯỜNG HỢP 1: LẤY CHI TIẾT 1 SẢN PHẨM THEO ID ===
    if (id) {
      const productRes = await db.execute(
        'SELECT id, handle, title, description, featured_image_url, featured_image_alt, is_active FROM products WHERE id = ?',
        [id]
      );

      if (!productRes.rows.length) {
        return NextResponse.json({ error: 'Không tìm thấy sản phẩm' }, { status: 404 });
      }

      const p = productRes.rows[0] as Record<string, any>;

      // Chạy song song các truy vấn lấy dữ liệu phụ để tối ưu tốc độ và giảm rows read
      const [categoriesRes, imagesRes, variantsRes] = await Promise.all([
        db.execute('SELECT category_code FROM product_categories WHERE product_id = ?', [id]),
        db.execute('SELECT url FROM product_images WHERE product_id = ? ORDER BY position ASC, id ASC', [id]),
        db.execute('SELECT id, title, amount, quantity_available FROM product_variants WHERE product_id = ?', [id]),
      ]);

      const categories = categoriesRes.rows.map((r) => String(r.category_code || ''));
      const images = imagesRes.rows.map((r) => String(r.url || ''));
      const variantIds = variantsRes.rows.map((v) => (v as any).id);

      // Lấy toàn bộ attributes của các variants trong 1 câu lệnh duy nhất (tránh N+1 query)
      let allAttrsMap: Record<string, { name: string; value: string }[]> = {};
      if (variantIds.length > 0) {
        const placeholders = variantIds.map(() => '?').join(', ');
        const attrsRes = await db.execute(
          `SELECT variant_id, name, value FROM variant_attributes WHERE variant_id IN (${placeholders})`,
          variantIds
        );
        attrsRes.rows.forEach((row) => {
          const a = row as Record<string, any>;
          const vId = String(a.variant_id);
          if (!allAttrsMap[vId]) allAttrsMap[vId] = [];
          allAttrsMap[vId].push({
            name: String(a.name || ''),
            value: String(a.value || ''),
          });
        });
      }

      const variants = variantsRes.rows.map((row) => {
        const v = row as Record<string, any>;
        const vId = String(v.id);
        return {
          id: vId,
          title: String(v.title || 'Mặc định'),
          amount: Number(v.amount || 0),
          quantity_available: Number(v.quantity_available || 0),
          attributes: allAttrsMap[vId] || [],
        };
      });

      return NextResponse.json({
        product: {
          id: String(p.id),
          handle: String(p.handle || ''),
          title: String(p.title || ''),
          description: String(p.description || ''),
          categories,
          category: categories[0] || '',
          featured_image_url: String(p.featured_image_url || ''),
          featured_image_alt: String(p.featured_image_alt || ''),
          is_active: p.is_active === 1 || p.is_active === true,
          images: images.length > 0 ? images : [''],
          variants:
            variants.length > 0
              ? variants
              : [
                  {
                    title: 'Mặc định',
                    amount: 0,
                    quantity_available: 0,
                    attributes: [],
                  },
                ],
        },
      });
    }

    // === TRƯỜNG HỢP 2: LẤY DANH SÁCH TẤT CẢ SẢN PHẨM ===
    const [result, allCategoriesRes] = await Promise.all([
      db.execute(`
        SELECT 
          p.id, 
          p.handle,
          p.title, 
          p.description, 
          p.featured_image_url, 
          p.is_active,
          COALESCE(p.min_price, MIN(v.amount), 0) as price,
          COALESCE(SUM(v.quantity_available), 0) as stock
        FROM products p
        LEFT JOIN product_variants v ON p.id = v.product_id
        GROUP BY p.id
        ORDER BY p.id DESC
      `),
      db.execute('SELECT product_id, category_code FROM product_categories'),
    ]);

    const categoriesMap: Record<string, string[]> = {};
    allCategoriesRes.rows.forEach((row) => {
      const r = row as Record<string, any>;
      const pId = String(r.product_id);
      if (!categoriesMap[pId]) categoriesMap[pId] = [];
      categoriesMap[pId].push(String(r.category_code));
    });

    const products = result.rows.map((row) => {
      const r = row as Record<string, any>;
      const pId = String(r.id);
      const productCategories = categoriesMap[pId] || [];
      return {
        id: pId,
        handle: String(r.handle || ''),
        title: String(r.title || ''),
        description: String(r.description || ''),
        price: Number(r.price || 0),
        stock: Number(r.stock || 0),
        categories: productCategories,
        category: productCategories[0] || '',
        image_url: String(r.featured_image_url || ''),
        is_active: r.is_active === 1 || r.is_active === true,
      };
    });

    return NextResponse.json({ products });
  } catch (error: any) {
    console.error('Lỗi GET /api/admin/products:', error);
    return NextResponse.json(
      { error: 'Lỗi tải dữ liệu sản phẩm: ' + error.message },
      { status: 500 }
    );
  }
}

// 2. POST: Thêm sản phẩm (gom batch + ghi created_by / updated_by)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      title,
      handle,
      categories,
      category,
      featured_image_url,
      featured_image_alt,
      description,
      images,
      variants,
    } = body;

    if (!title) {
      return NextResponse.json({ error: 'Tên sản phẩm là bắt buộc' }, { status: 400 });
    }

    const sanitizedImages = Array.isArray(images)
      ? images.map((img) => String(img || '').trim()).filter(Boolean)
      : [];

    if (sanitizedImages.length > MAX_SUB_IMAGES) {
      return NextResponse.json(
        { error: `Không được lưu quá ${MAX_SUB_IMAGES} ảnh phụ` },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();
    const now = Date.now();
    const productId = `prod-${now}`;
    const { minPrice, maxPrice } = calculatePrices(variants);
    const statements: { sql: string; args: any[] }[] = [
      {
        sql: `INSERT INTO products (id, handle, title, description, min_price, max_price, featured_image_url, featured_image_alt, is_active) 
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [
          productId,
          handle || `slug-${now}`,
          title,
          description || '',
          minPrice,
          maxPrice,
          featured_image_url || '',
          featured_image_alt || '',
        ],
      },
    ];

    let listCategories: string[] = [];
    if (Array.isArray(categories)) {
      listCategories = categories;
    } else if (category) {
      listCategories = [category];
    } else {
      listCategories = ['Thời Trang Nam'];
    }

    const uniqueCats = Array.from(
      new Set(listCategories.map((c) => String(c || '').trim()).filter(Boolean))
    );
    for (const catCode of uniqueCats) {
      statements.push({
        sql: `INSERT INTO product_categories (product_id, category_code, updated_at) 
              VALUES (?, ?, datetime('now', '+7 hours'))`,
        args: [productId, catCode],
      });
    }

    sanitizedImages.forEach((url, i) => {
      statements.push({
        sql: 'INSERT INTO product_images (product_id, url, position) VALUES (?, ?, ?)',
        args: [productId, url, i],
      });
    });

    if (Array.isArray(variants)) {
      variants.forEach((v, i) => {
        const variantId = `var-${productId}-${i}`;
        statements.push({
          sql: `INSERT INTO product_variants (id, product_id, title, amount, quantity_available, created_by, updated_by)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            variantId,
            productId,
            v.title || 'Mặc định',
            Number(v.amount) || 0,
            Number(v.quantity_available) || 0,
            actor,
            actor,
          ],
        });

        const attrs = normalizeAttributes(v.attributes);
        for (const attr of attrs) {
          statements.push({
            sql: 'INSERT INTO variant_attributes (variant_id, name, value) VALUES (?, ?, ?)',
            args: [variantId, attr.name, attr.value],
          });
        }
      });
    }

    await db.batch(statements, 'write');

    return NextResponse.json({ message: 'Thêm sản phẩm thành công', id: productId }, { status: 201 });
  } catch (error: any) {
    console.error('Lỗi POST /api/admin/products:', error);
    return NextResponse.json({ error: 'Lỗi thêm sản phẩm: ' + error.message }, { status: 500 });
  }
}

// 3. PUT: Cập nhật sản phẩm theo cơ chế Diffing theo ID + db.batch() + ghi updated_by
export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const {
      id,
      title,
      handle,
      categories,
      category,
      featured_image_url,
      featured_image_alt,
      description,
      images,
      variants,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Thiếu ID sản phẩm' }, { status: 400 });
    }

    const nextImages = Array.isArray(images)
      ? images.map((u) => String(u || '').trim()).filter(Boolean)
      : [];

    if (nextImages.length > MAX_SUB_IMAGES) {
      return NextResponse.json(
        { error: `Không được lưu quá ${MAX_SUB_IMAGES} ảnh phụ` },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();

    // 1. Đọc trạng thái hiện tại trong DB để so sánh (diff) thay vì xóa trắng toàn bộ
    const [existingCatsRes, existingImgsRes, existingVarsRes] = await Promise.all([
      db.execute('SELECT category_code FROM product_categories WHERE product_id = ?', [id]),
      db.execute('SELECT id, url, position FROM product_images WHERE product_id = ? ORDER BY position ASC, id ASC', [id]),
      db.execute('SELECT id, title, amount, quantity_available FROM product_variants WHERE product_id = ?', [id]),
    ]);

    const existingVariantRows = existingVarsRes.rows as Record<string, any>[];
    const existingVariantIds = existingVariantRows.map((v) => String(v.id));

    let existingAttrsMap: Record<string, { name: string; value: string }[]> = {};
    if (existingVariantIds.length > 0) {
      const placeholders = existingVariantIds.map(() => '?').join(', ');
      const attrsRes = await db.execute(
        `SELECT variant_id, name, value FROM variant_attributes WHERE variant_id IN (${placeholders})`,
        existingVariantIds
      );
      attrsRes.rows.forEach((row) => {
        const a = row as Record<string, any>;
        const vId = String(a.variant_id);
        if (!existingAttrsMap[vId]) existingAttrsMap[vId] = [];
        existingAttrsMap[vId].push({
          name: String(a.name || ''),
          value: String(a.value || ''),
        });
      });
    }

    const { minPrice, maxPrice } = calculatePrices(variants);
    const statements: { sql: string; args: any[] }[] = [
      {
        sql: `UPDATE products 
              SET title = ?, handle = ?, description = ?, min_price = ?, max_price = ?, featured_image_url = ?, featured_image_alt = ?
              WHERE id = ?`,
        args: [
          title,
          handle || '',
          description || '',
          minPrice,
          maxPrice,
          featured_image_url || '',
          featured_image_alt || '',
          id,
        ],
      },
    ];

    // 2. Diff danh mục: chỉ thêm mới và chỉ xóa mục đã bỏ
    let nextCatsList: string[] = [];
    if (Array.isArray(categories)) {
      nextCatsList = categories;
    } else if (category) {
      nextCatsList = [category];
    }
    const nextCatsSet = new Set(
      nextCatsList.map((c) => String(c || '').trim()).filter(Boolean)
    );
    const existingCatsSet = new Set(
      existingCatsRes.rows.map((r: any) => String(r.category_code || '').trim()).filter(Boolean)
    );

    for (const oldCat of existingCatsSet) {
      if (!nextCatsSet.has(oldCat)) {
        statements.push({
          sql: 'DELETE FROM product_categories WHERE product_id = ? AND category_code = ?',
          args: [id, oldCat],
        });
      }
    }
    for (const newCat of nextCatsSet) {
      if (!existingCatsSet.has(newCat)) {
        statements.push({
          sql: `INSERT INTO product_categories (product_id, category_code, updated_at) 
                VALUES (?, ?, datetime('now', '+7 hours'))`,
          args: [id, newCat],
        });
      }
    }

    // 3. Diff ảnh: chỉ cập nhật/thêm/xóa các vị trí ảnh thực sự thay đổi
    const existingImgRows = existingImgsRes.rows as Record<string, any>[];

    const maxImgLen = Math.max(nextImages.length, existingImgRows.length);
    for (let i = 0; i < maxImgLen; i++) {
      const nextUrl = nextImages[i];
      const oldRow = existingImgRows[i];

      if (nextUrl && oldRow) {
        if (String(oldRow.url) !== nextUrl || Number(oldRow.position) !== i) {
          statements.push({
            sql: 'UPDATE product_images SET url = ?, position = ? WHERE id = ?',
            args: [nextUrl, i, oldRow.id],
          });
        }
      } else if (nextUrl && !oldRow) {
        statements.push({
          sql: 'INSERT INTO product_images (product_id, url, position) VALUES (?, ?, ?)',
          args: [id, nextUrl, i],
        });
      } else if (!nextUrl && oldRow) {
        statements.push({
          sql: 'DELETE FROM product_images WHERE id = ?',
          args: [oldRow.id],
        });
      }
    }

    // 4. Diff biến thể theo ID: UPDATE cái cũ giữ ID, INSERT cái mới, DELETE cái bị loại bỏ
    const existingVarMap = new Map<string, Record<string, any>>();
    for (const row of existingVariantRows) {
      existingVarMap.set(String(row.id), row);
    }

    const incomingVariants = Array.isArray(variants) ? variants : [];
    const keptVariantIds = new Set<string>();

    incomingVariants.forEach((v, idx) => {
      const rawId = v?.id ? String(v.id).trim() : '';
      const vTitle = String(v?.title || 'Mặc định');
      const vAmount = Number(v?.amount) || 0;
      const vStock = Number(v?.quantity_available) || 0;
      const nextAttrs = normalizeAttributes(v?.attributes);

      if (rawId && existingVarMap.has(rawId)) {
        keptVariantIds.add(rawId);
        const oldVar = existingVarMap.get(rawId)!;

        // Chỉ UPDATE biến thể khi có thay đổi thực sự
        if (
          String(oldVar.title) !== vTitle ||
          Number(oldVar.amount) !== vAmount ||
          Number(oldVar.quantity_available) !== vStock
        ) {
          statements.push({
            sql: `UPDATE product_variants
                  SET title = ?, amount = ?, quantity_available = ?, updated_by = ?
                  WHERE id = ? AND product_id = ?`,
            args: [vTitle, vAmount, vStock, actor, rawId, id],
          });
        }

        // Chỉ cập nhật attributes nếu bộ thuộc tính thay đổi
        const oldAttrs = existingAttrsMap[rawId] || [];
        if (!isSameAttributes(oldAttrs, nextAttrs)) {
          statements.push({
            sql: 'DELETE FROM variant_attributes WHERE variant_id = ?',
            args: [rawId],
          });
          for (const attr of nextAttrs) {
            statements.push({
              sql: 'INSERT INTO variant_attributes (variant_id, name, value) VALUES (?, ?, ?)',
              args: [rawId, attr.name, attr.value],
            });
          }
        }
      } else {
        const newVarId = rawId || `var-${id}-${idx}-${Date.now()}`;
        keptVariantIds.add(newVarId);
        statements.push({
          sql: `INSERT INTO product_variants (id, product_id, title, amount, quantity_available, created_by, updated_by)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [newVarId, id, vTitle, vAmount, vStock, actor, actor],
        });

        for (const attr of nextAttrs) {
          statements.push({
            sql: 'INSERT INTO variant_attributes (variant_id, name, value) VALUES (?, ?, ?)',
            args: [newVarId, attr.name, attr.value],
          });
        }
      }
    });

    // Xóa các biến thể không còn nằm trong danh sách gửi lên
    for (const oldId of existingVariantIds) {
      if (!keptVariantIds.has(oldId)) {
        statements.push({
          sql: 'DELETE FROM variant_attributes WHERE variant_id = ?',
          args: [oldId],
        });
        statements.push({
          sql: 'DELETE FROM product_variants WHERE id = ? AND product_id = ?',
          args: [oldId, id],
        });
      }
    }

    await db.batch(statements, 'write');

    return NextResponse.json({ message: 'Cập nhật sản phẩm thành công' });
  } catch (error: any) {
    console.error('Lỗi PUT /api/admin/products:', error);
    return NextResponse.json({ error: 'Lỗi cập nhật sản phẩm: ' + error.message }, { status: 500 });
  }
}

// 4. DELETE: Xóa sản phẩm (gom batch)
export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Thiếu ID sản phẩm cần xóa' }, { status: 400 });
    }

    await db.batch(
      [
        {
          sql: 'DELETE FROM variant_attributes WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id = ?)',
          args: [id],
        },
        { sql: 'DELETE FROM product_variants WHERE product_id = ?', args: [id] },
        { sql: 'DELETE FROM product_categories WHERE product_id = ?', args: [id] },
        { sql: 'DELETE FROM product_images WHERE product_id = ?', args: [id] },
        { sql: 'DELETE FROM products WHERE id = ?', args: [id] },
      ],
      'write'
    );

    return NextResponse.json({ message: 'Xóa sản phẩm thành công' });
  } catch (error: any) {
    console.error('Lỗi DELETE /api/admin/products:', error);
    return NextResponse.json({ error: 'Lỗi xóa sản phẩm: ' + error.message }, { status: 500 });
  }
}