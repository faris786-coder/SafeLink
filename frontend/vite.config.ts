import tailwindcss from '@tailwindcss/vite'
import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // JS-level safety net for older Android WebViews: transpiles modern
    // syntax and polyfills missing APIs (Promise.allSettled,
    // Object.fromEntries, etc.) so an old engine gets a working bundle
    // instead of a blank white screen on a syntax error. This does NOT
    // fix CSS: Tailwind v4 itself targets Chrome 111+/Safari 16.4+, so a
    // WebView far below that will still render with visual glitches even
    // though the JS and app logic keep working - most real Android 6+
    // devices avoid this because WebView auto-updates via Play Store
    // independently of OS version.
    legacy({
      targets: ['android >= 5', 'chrome >= 60', 'safari >= 11'],
      modernPolyfills: true,
    }),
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
          {
            // MapLibre/OpenFreeMap vector tiles, style JSON, fonts, and
            // sprites for the 3D Mesh Map (High tier) - cache-first so a
            // city already viewed in 3D stays usable offline too.
            urlPattern: ({ url }) => url.hostname === 'tiles.openfreemap.org',
            handler: 'CacheFirst',
            options: {
              cacheName: 'safelink-vector-tiles',
              expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Esri World Imagery satellite tiles for the Satellite base-layer
            // toggle - cache-first for the same offline-reuse reason.
            urlPattern: ({ url }) => url.hostname === 'server.arcgisonline.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'safelink-satellite-tiles',
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  // maplibre-gl loads its tile-parsing logic in a Web Worker whose URL
  // breaks if Vite pre-bundles the package into .vite/deps - excluding it
  // lets the worker resolve correctly from node_modules directly, in both
  // dev and the production build.
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
})
