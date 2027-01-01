/** Use Mercado Libre's full-size (F) variant instead of its 500px (O) variant. */
export function fullSizeMercadoLibreImageUrl(value?: string): string | null {
  if (!value) return null;
  const secure = value.replace(/^http:\/\//, 'https://');

  try {
    const url = new URL(secure);
    // Leave placeholders, thumbnails and URLs from other hosts unchanged.
    if (url.hostname === 'http2.mlstatic.com' && /^\/D_(?:NQ_NP_)?[\w-]+-O\.(?:jpe?g|webp|png)$/i.test(url.pathname)) {
      url.pathname = url.pathname.replace(/-O\./i, '-F.');
      return url.toString();
    }
  } catch {
    // Local fallback images are relative paths.
  }

  return secure;
}

/**
 * Mercado Libre's own WebP of a full-size (F) photo: the same pixels as its JPEG at about a third of
 * the size. Null for any other URL, which is shown as is.
 */
export function mercadoLibreWebpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.hostname === 'http2.mlstatic.com' && /^\/D_(?:NQ_NP_)?[\w-]+-F\.(?:jpe?g|png)$/i.test(url.pathname)) {
      url.pathname = url.pathname.replace(/\.(?:jpe?g|png)$/i, '.webp');
      return url.toString();
    }
  } catch {
    // Local fallback images are relative paths.
  }
  return null;
}

/** The JPEG of a full-size (F) WebP, for the social card: ImageResponse leaves WebP photos out. Null for any other URL. */
export function mercadoLibreJpegUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.hostname === 'http2.mlstatic.com' && /^\/D_(?:NQ_NP_)?[\w-]+-F\.webp$/i.test(url.pathname)) {
      url.pathname = url.pathname.replace(/\.webp$/i, '.jpg');
      return url.toString();
    }
  } catch {
    // Local fallback images are relative paths.
  }
  return null;
}

/** Mercado Libre's WebP sizes the site uses, by the length of the photo's longest side. Every photo has them all. */
const PHOTO_SIZES: ReadonlyArray<[longestSide: number, prefix: string, variant: string]> = [
  [120, '', 'G'],
  [200, '', 'N'],
  [320, '', 'V'],
  [400, '', 'C'],
  [500, '', 'O'],
  [640, '', 'L'],
  [800, '', 'B'],
  [1000, '2X_', 'O'],
  [1200, '', 'F'],
];

/**
 * Mercado Libre's own WebP of a photo at about `width` pixels, or its full size when nothing is as wide.
 * Without the NQ_NP prefix some sizes are cropped to a square. Null for any other URL.
 */
export function sizedMercadoLibreImageUrl(value: string, width: number): string | null {
  try {
    const url = new URL(value);
    const photo = url.pathname.match(
      /^\/D_(?:NQ_NP_)?(?:2X_)?(\d+-[A-Z]{3}\d+_\d+)-[A-Z]{1,2}\.(?:jpe?g|webp|png)$/i,
    )?.[1];
    if (url.hostname !== 'http2.mlstatic.com' || !photo) return null;
    // 5% short of the asked width is not visible, and saves the next file up (500 for 512, 800 for 828).
    const [, prefix, variant] = PHOTO_SIZES.find(([side]) => side >= width * 0.95) ?? PHOTO_SIZES.at(-1)!;
    return `https://http2.mlstatic.com/D_NQ_NP_${prefix}${photo}-${variant}.webp`;
  } catch {
    // Local images are relative paths.
    return null;
  }
}
