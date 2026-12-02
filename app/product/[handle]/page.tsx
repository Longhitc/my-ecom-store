import { db } from 'lib/turso';
import type { Metadata } from 'next';
import ProductDetailClient from './ProductDetailClient';

// Cache metadata để bot Zalo / Messenger phản hồi nhanh, tránh timeout
export const revalidate = 3600;

const BASE_URL = 'https://depvaxinhshop.com';
const DEFAULT_OG_IMAGE = `${BASE_URL}/logo.png`;

async function getProductForMetadata(handle: string) {
  try {
    const result = await db.execute({
      sql: `
        SELECT id, handle, title, description, featured_image_url, featured_image_alt
        FROM products
        WHERE handle = ? OR id = ?
        LIMIT 1
      `,
      args: [handle, handle],
    });
    return result.rows[0] || null;
  } catch (error) {
    console.error('Lỗi lấy metadata sản phẩm:', error);
    return null;
  }
}

function normalizeImageUrl(rawUrl: unknown): string {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!value) return '';

  let normalized =
    value.startsWith('http://') || value.startsWith('https://')
      ? value.replace(/^http:\/\//i, 'https://')
      : `${BASE_URL}${value.startsWith('/') ? '' : '/'}${value}`;

  // Bot mạng xã hội (Messenger/Zalo) kén định dạng .avif -> xuất .jpg cho og:image
  if (/\.avif(\?.*)?$/i.test(normalized)) {
    normalized = normalized.replace(/\.avif(\?.*)?$/i, '.jpg$1');
  }

  return normalized;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const product: any = await getProductForMetadata(resolvedParams.handle);

  if (!product) {
    return {
      metadataBase: new URL(BASE_URL),
      title: 'Sản phẩm | Đẹp và Xinh Shop',
      description: 'Hệ thống thời trang và giày dép, phụ kiện',
      openGraph: {
        title: 'Sản phẩm | Đẹp và Xinh Shop',
        description: 'Hệ thống thời trang và giày dép, phụ kiện',
        url: `${BASE_URL}/product/${resolvedParams.handle}`,
        siteName: 'Đẹp và Xinh Shop',
        locale: 'vi_VN',
        type: 'website',
        images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'Đẹp và Xinh Shop' }],
      },
    };
  }

  const title = String(product.title || product.featured_image_alt || 'Sản phẩm mới').trim();
  const rawDescription = String(product.description || '')
    .replace(/\s+/g, ' ')
    .trim();
  const description =
    rawDescription.length > 0
      ? rawDescription.slice(0, 160)
      : `Xem chi tiết ${title} và mua sắm tại Đẹp và Xinh Shop.`;

  const normalizedImg = normalizeImageUrl(product.featured_image_url);
  const imageUrl = normalizedImg || DEFAULT_OG_IMAGE;
  const productHandle = String(product.handle || product.id || resolvedParams.handle);
  const productUrl = `${BASE_URL}/product/${productHandle}`;

  return {
    metadataBase: new URL(BASE_URL),
    title,
    description,
    alternates: {
      canonical: productUrl,
    },
    openGraph: {
      title,
      description,
      url: productUrl,
      siteName: 'Đẹp và Xinh Shop',
      locale: 'vi_VN',
      type: 'website',
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 1200,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const resolvedParams = await params;
  return <ProductDetailClient handle={resolvedParams.handle} />;
}