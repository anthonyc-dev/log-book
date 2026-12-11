import type { MetadataRoute } from 'next'
 
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Digital Logbook',
    short_name: 'Logbook',
    description: 'High-precision activity logging system',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b0a0c',
    theme_color: '#0b0a0c',
    icons: [
      {
        src: '/logo-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/logo-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}
