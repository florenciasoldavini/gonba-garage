import type { NextConfig } from 'next';

// Features the site never uses. Clipboard, fullscreen and Web Share keep their browser defaults.
const permissionsPolicy = [
  'accelerometer=()',
  'browsing-topics=()',
  'camera=()',
  'geolocation=()',
  'gyroscope=()',
  'magnetometer=()',
  'microphone=()',
  'payment=()',
  'usb=()',
].join(', ');

// Framing and object/base/form restrictions only: a script-src policy would need per-request nonces
// for Next's inline bootstrap, the JSON-LD blocks and PostHog.
const contentSecurityPolicy = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";

const nextConfig: NextConfig = {
  images: {
    // AVIF first for browsers that accept it; the rest keep WebP.
    formats: ['image/avif', 'image/webp'],
    // Next's defaults plus 512: desktop catalog photos render at 460–500px, between 384 and 640.
    imageSizes: [32, 48, 64, 96, 128, 256, 384, 512],
    // No remotePatterns: car photos load from Mercado Libre directly (components/ui/skeleton-image.tsx).
    // Through the optimizer they used up the plan's monthly quota, and the uncached ones broke.
  },
  // The vehicle social card and Apple icon read local files from disk; ship them with the function.
  outputFileTracingIncludes: {
    '/og/vehiculos/*': ['./public/*.{jpg,jpeg}', './public/brand/gonba-garage-logo-mark.png', './app/fonts/*.woff'],
    '/apple-icon': ['./public/brand/gonba-garage-apple-icon.png'],
  },
  async redirects() {
    return [
      {
        // The Vercel hostname stays reachable for /api: the Mercado Libre callback and webhook and links
        // in alert emails already sent use it. /_next stays too, for pages already open there.
        source: '/:path((?!api(?:/|$)|_next(?:/|$)).*)',
        has: [{ type: 'host', value: 'gonba-garage.vercel.app' }],
        destination: 'https://gonbagarage.com.ar/:path',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Permissions-Policy', value: permissionsPolicy },
        ],
      },
      {
        // Config headers are written before a route handler's own headers, and Next skips a handler
        // header whose name is already set. API routes keep their stricter CSP and Referrer-Policy.
        source: '/:path((?!api(?:/|$)).*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
