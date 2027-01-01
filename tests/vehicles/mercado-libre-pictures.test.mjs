import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  mercadoLibreJpegUrl,
  mercadoLibreWebpUrl,
  sizedMercadoLibreImageUrl,
} from '@/lib/integrations/mercado-libre/pictures';

describe('mercadoLibreWebpUrl', () => {
  it("points a full-size JPEG or PNG photo at Mercado Libre's own WebP", () => {
    assert.equal(
      mercadoLibreWebpUrl('https://http2.mlstatic.com/D_985717-MLA111679209460_062026-F.jpg'),
      'https://http2.mlstatic.com/D_985717-MLA111679209460_062026-F.webp',
    );
    assert.equal(
      mercadoLibreWebpUrl('https://http2.mlstatic.com/D_NQ_NP_985717-MLA111679209460_062026-F.png'),
      'https://http2.mlstatic.com/D_NQ_NP_985717-MLA111679209460_062026-F.webp',
    );
  });

  it('leaves photos that are already WebP, smaller variants, other hosts and local files alone', () => {
    assert.equal(mercadoLibreWebpUrl('https://http2.mlstatic.com/D_985717-MLA111679209460_062026-F.webp'), null);
    assert.equal(mercadoLibreWebpUrl('https://http2.mlstatic.com/D_985717-MLA111679209460_062026-O.jpg'), null);
    assert.equal(mercadoLibreWebpUrl('https://example.com/D_985717-MLA111679209460_062026-F.jpg'), null);
    assert.equal(mercadoLibreWebpUrl('/vehicle-photo-placeholder.jpg'), null);
  });
});

describe('mercadoLibreJpegUrl', () => {
  it("points a full-size WebP photo at Mercado Libre's own JPEG", () => {
    assert.equal(
      mercadoLibreJpegUrl('https://http2.mlstatic.com/D_985717-MLA111679209460_062026-F.webp'),
      'https://http2.mlstatic.com/D_985717-MLA111679209460_062026-F.jpg',
    );
  });

  it('leaves photos that are already JPEG, smaller variants, other hosts and local files alone', () => {
    assert.equal(mercadoLibreJpegUrl('https://http2.mlstatic.com/D_985717-MLA111679209460_062026-F.jpg'), null);
    assert.equal(mercadoLibreJpegUrl('https://http2.mlstatic.com/D_985717-MLA111679209460_062026-O.webp'), null);
    assert.equal(mercadoLibreJpegUrl('https://example.com/D_985717-MLA111679209460_062026-F.webp'), null);
    assert.equal(mercadoLibreJpegUrl('/vehicle-photo-placeholder.jpg'), null);
  });
});

describe('sizedMercadoLibreImageUrl', () => {
  const sized = (variant, prefix = '') =>
    `https://http2.mlstatic.com/D_NQ_NP_${prefix}985717-MLA111679209460_062026-${variant}.webp`;

  it('picks the smallest WebP that covers the width, from any variant of the photo', () => {
    for (const source of ['D_985717-MLA111679209460_062026-F.jpg', 'D_NQ_NP_2X_985717-MLA111679209460_062026-O.webp']) {
      const url = `https://http2.mlstatic.com/${source}`;
      assert.equal(sizedMercadoLibreImageUrl(url, 32), sized('G'));
      assert.equal(sizedMercadoLibreImageUrl(url, 384), sized('C'));
      assert.equal(sizedMercadoLibreImageUrl(url, 512), sized('O'));
      assert.equal(sizedMercadoLibreImageUrl(url, 640), sized('L'));
      assert.equal(sizedMercadoLibreImageUrl(url, 828), sized('B'));
      assert.equal(sizedMercadoLibreImageUrl(url, 900), sized('O', '2X_'));
    }
  });

  it('gives the full size when no variant is as wide', () => {
    assert.equal(sizedMercadoLibreImageUrl(sized('O'), 3840), sized('F'));
  });

  it('leaves other hosts, other files and local images alone', () => {
    assert.equal(sizedMercadoLibreImageUrl('https://example.com/D_985717-MLA111679209460_062026-F.jpg', 640), null);
    assert.equal(sizedMercadoLibreImageUrl('https://http2.mlstatic.com/resources/frontend/no-photo.jpg', 640), null);
    assert.equal(sizedMercadoLibreImageUrl('/vehicle-photo-placeholder.jpg', 640), null);
  });
});
