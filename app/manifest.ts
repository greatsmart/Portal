import type { MetadataRoute } from 'next';

// Lets people add Portal to their phone's home screen and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Portal', short_name: 'Portal', description: 'Homes, cars, gadgets, lessons and services, near you or online',
    start_url: '/', display: 'standalone', background_color: '#f3f6fa', theme_color: '#0d1b2a',
    // Puts Portal in the phone's Share menu, so a post on another app can be sent straight here.
    share_target: { action: '/post/new', method: 'get', enctype: 'application/x-www-form-urlencoded', params: { title: 'title', text: 'text', url: 'url' } },
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
