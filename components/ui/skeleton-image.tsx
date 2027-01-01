'use client';

import Image, { type ImageLoaderProps, type ImageProps } from 'next/image';
import { useState } from 'react';
import { VEHICLE_PHOTO_PLACEHOLDER } from '@/features/vehicles/domain/vehicle';
import { sizedMercadoLibreImageUrl } from '@/lib/integrations/mercado-libre/pictures';
import './skeleton-image.css';

type SkeletonImageProps = Omit<ImageProps, 'src' | 'loader' | 'unoptimized'> & { src: string };

const mercadoLibreLoader = ({ src, width }: ImageLoaderProps) => sizedMercadoLibreImageUrl(src, width) ?? src;

/**
 * A `fill` image that shimmers in its slot until the photo arrives. The slot must be positioned, as
 * `fill` already requires.
 *
 * Car photos come straight from Mercado Libre, which serves every size the site needs. Only the site's
 * own images go through Vercel's image optimizer: its monthly quota is small, and once it runs out every
 * photo it has not cached fails. A photo that fails is asked for once more as the original file, and then
 * gives way to the no-photo placeholder (car photos) or an empty slot, never the browser's broken image.
 */
export function SkeletonImage(props: SkeletonImageProps) {
  // A new photo in the same slot starts over.
  return <LoadingImage key={props.src} {...props} />;
}

function LoadingImage({ src, alt, onLoad, onError, ...props }: SkeletonImageProps) {
  const [settled, setSettled] = useState(false);
  const [attempt, setAttempt] = useState<'sized' | 'original' | 'failed'>('sized');
  const isRemote = !src.startsWith('/');
  const hasSizes = sizedMercadoLibreImageUrl(src, 0) !== null;
  const failed = attempt === 'failed';

  return (
    <>
      {!settled && <span className="image-skeleton" aria-hidden="true" />}
      {(!failed || isRemote) && (
        <Image
          {...props}
          // A new element per attempt: the failed one would show its alt text while the next loads.
          key={attempt}
          src={failed ? VEHICLE_PHOTO_PLACEHOLDER : src}
          alt={failed && alt ? `${alt}: foto no disponible` : alt}
          loader={attempt === 'sized' && hasSizes ? mercadoLibreLoader : undefined}
          unoptimized={attempt !== 'sized' || (isRemote && !hasSizes)}
          onLoad={event => {
            setSettled(true);
            onLoad?.(event);
          }}
          onError={event => {
            if (attempt === 'sized') return setAttempt('original');
            setAttempt('failed');
            // Nothing else to wait for: the site's own images leave the slot empty.
            if (failed || !isRemote) setSettled(true);
            onError?.(event);
          }}
        />
      )}
    </>
  );
}
