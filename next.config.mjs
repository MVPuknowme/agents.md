// Resolve the advisory routes before static files, including the health mirror.
const routes = [
  '/health.json', '/dispatch', '/scenarios', '/rates', '/base', '/pay',
  '/highway', '/interface', '/api/pay/quote', '/api/rates/base',
  '/api/highway/status', '/api/highway/flasks', '/api/highway/postman',
];

const cache = (source, value) => ({ source, headers: [{ key: 'Cache-Control', value }] });

/** @type {import('next').NextConfig} */
export default {
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/',
          missing: [{ type: 'header', key: 'accept', value: '.*text/html.*' }],
          destination: '/api/runtime/manifest',
        },
        ...routes.map(source => ({ source, destination: '/api/runtime' + source })),
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Aura-Core-Mode', value: 'local-first-cloud-reserve' },
          { key: 'X-SKYGRID-Option', value: 'option-b-local-first-dc-reserve' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      { source: '/', headers: [{ key: 'Vary', value: 'Accept' }] },
      { source: '/health.json', headers: [{ key: 'X-SKYGRID-Health', value: 'edge-readable' }] },
      ...['/assets/:path*', '/logos/:path*'].map(source =>
        cache(source, 'public, max-age=31536000, immutable')),
      ...['/favicon.ico', '/og.png'].map(source =>
        cache(source, 'public, max-age=86400, s-maxage=604800')),
    ];
  },
};
