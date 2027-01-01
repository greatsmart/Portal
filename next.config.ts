import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // Going back shows the page at once. Saving something clears it, so nobody sees their own change missing.
  experimental: { staleTimes: { dynamic: 30 } },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), display-capture=()' },
        ],
      },
    ];
  },
};
export default config;
