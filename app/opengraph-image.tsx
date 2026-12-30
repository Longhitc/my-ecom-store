import { ImageResponse } from 'next/og';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

function formatCollectionLabel(slug?: string): string {
  if (!slug) return 'Dep va Xinh Shop';
  return decodeURIComponent(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default async function OpengraphImage(context?: {
  params?: Promise<{ collection?: string }> | { collection?: string };
}) {
  try {
    const resolvedParams = context?.params ? await context.params : undefined;
    const collectionTitle = formatCollectionLabel(resolvedParams?.collection);
    const siteName = (process.env.SITE_NAME || 'Dep va Xinh Shop').replace(/[^\x20-\x7E]/g, ' ');
    const title = collectionTitle ? `${collectionTitle} - ${siteName}` : siteName;

    return new ImageResponse(
      (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0a0a0a',
            color: '#ffffff',
            padding: '48px',
            textAlign: 'center',
            fontSize: 56,
            fontWeight: 700,
          }}
        >
          <div>{title}</div>
        </div>
      ),
      size
    );
  } catch {
    return new ImageResponse(
      (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0a0a0a',
            color: '#ffffff',
            fontSize: 48,
            fontWeight: 700,
          }}
        >
          <div>Dep va Xinh Shop</div>
        </div>
      ),
      size
    );
  }
}