import type { NextConfig } from 'next';

/* M43 (B-41-02): Content-Security-Policy.
   - Production (`next build` + `next start`) always ENFORCES the policy below.
   - Development ships no CSP by default (Next dev needs HMR websocket + react-refresh
     eval); `CSP_REPORT_ONLY=1 npm run dev` emits the same policy as Report-Only for
     diagnostics without breaking tooling. The M43 acceptance ran a Report-Only pass
     first and only then enforced it in production — zero violations were observed.
   Deliberate inclusions (documented, minimal scope):
   - script-src 'unsafe-inline': Next.js App Router emits inline flight/bootstrap scripts
     (self.__next_f) on every page; nonce adoption needs request-scoped middleware and is
     recorded as future hardening. 'unsafe-eval' is NEVER present in production.
   - style-src 'unsafe-inline': pervasive React inline style={{}} attributes and Next
     style tags; affects styles only, scripts stay governed above.
   - img-src https: + media-src https: / frame-src video hosts: editorial content
     (blog covers, page-builder media blocks) may reference absolute https media; video
     embeds are restricted to the audited hosts in blocks/media-blocks.jsx.
   - connect-src 'self': API calls and SSE (/api/events) are same-origin only. */
const isProd = process.env.NODE_ENV === 'production';
const reportOnly = process.env.CSP_REPORT_ONLY === '1';
const scriptSrc = ["'self'", "'unsafe-inline'", ...(isProd ? [] : ["'unsafe-eval'"])].join(' ');
const connectSrc = ["'self'", ...(isProd ? [] : ['ws:', 'wss:'])].join(' ');
const csp = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src ${connectSrc}`,
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.aparat.com",
  "media-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // frame-ancestors: block every remote framing origin EXCEPT the two documented
  // embedding scenarios — the local preview iframe fixture (E2E contract:
  // localhost/127.0.0.1 preview page embedding the login iframe) and the official
  // *.e2b.app preview origin mirrored by allowedDevOrigins. All other sites are refused.
  "frame-ancestors 'self' http://localhost:* http://127.0.0.1:* https://*.e2b.app",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
].join('; ');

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
        // Security baseline on every page response (CSP: enforcing in production,
        // opt-in Report-Only in development via CSP_REPORT_ONLY=1).
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          ...(isProd
            ? [{ key: 'Content-Security-Policy', value: csp }]
            : reportOnly
              ? [{ key: 'Content-Security-Policy-Report-Only', value: csp }]
              : []),
        ],
      },
      {
        // Self-hosted fonts: stable URLs with a weekly revalidate window.
        source: '/fonts/:file*.woff2',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
      {
        // m35 (item 53): content-stable public images/icons get the same weekly
        // window as fonts (file names are not hashed, so no immutable caching).
        source: '/images/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
      {
        source: '/icons/:path*',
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
