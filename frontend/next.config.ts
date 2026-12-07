import type { NextConfig } from 'next';

const config: NextConfig = {
  allowedDevOrigins: ['*.e2b.app'],
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        // Self-hosted fonts: stable URLs with a weekly revalidate window.
        source: '/fonts/:file*.woff2',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
      {
        // Fallback pages must never be served stale by an intermediary cache.
        source: '/:fallback(offline|service-unavailable).html',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ];
  },
};
export default config;
