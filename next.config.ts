import type { NextConfig } from 'next';

/** Pages that belong to one person or to the team. Search engines are told to leave them out. */
const PRIVATE = ['account', 'activity', 'api', 'auth', 'deals', 'messages', 'navon', 'saved', 'sell', 'sign-in', 'stop-emails', 'team', 'forgot'];

const config: NextConfig = {
  poweredByHeader: false,
  // Going back shows the page at once. Saving something clears it, so nobody sees their own change missing.
  experimental: { staleTimes: { dynamic: 30 } },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), display-capture=()' },
        ],
      },
      ...PRIVATE.map((path) => ({ source: `/${path}/:rest*`, headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] })),
    ];
  },
};
export default config;
