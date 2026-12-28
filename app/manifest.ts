import type { MetadataRoute } from 'next';

// Lets people add Portal to their phone's home screen and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Portal', short_name: 'Portal', description: 'Homes, cars and repairs in Port Harcourt',
    start_url: '/', display: 'standalone', background_color: '#f2f5fa', theme_color: '#1746a2',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
