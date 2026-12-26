import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pwa-icon.svg'],
      manifest: {
        name: 'SafeLink — Emergency Resource Network',
        short_name: 'SafeLink',
        description: 'Offline-first emergency resource coordination network.',
        theme_color: '#D97757',
        background_color: '#FAF9F5',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/pwa-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/alerts'),
            handler: 'NetworkFirst',
            options: { cacheName: 'safelink-api-cache', networkTimeoutSeconds: 3 },
          },
          {
            // Mesh Map basemap tiles - cache-first so a city you've already
            // viewed stays visible offline instead of showing a black void.
            urlPattern: ({ url }) => url.hostname.endsWith('basemaps.cartocdn.com'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'safelink-map-tiles',
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Nearby-hospital lookups - short-lived network-first cache so a
            // repeat visit to the same area doesn't wait on Overpass again.
            urlPattern: ({ url }) => url.hostname.endsWith('overpass-api.de'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'safelink-hospital-lookup',
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 6 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
