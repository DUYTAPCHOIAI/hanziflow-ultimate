import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'inline',
      includeAssets: ['pwa-icon.svg'],
      manifest: {
        name: 'HanziFlow Ultimate — Học Tiếng Trung FSRS-5',
        short_name: 'HanziFlow',
        description:
          'Ứng dụng học tiếng Trung offline-first tích hợp FSRS-5, HanziWriter, phân tách từ 1 chạm và AI Essay Workshop cho người Việt.',
        theme_color: '#C83E37',
        background_color: '#FAFAF8',
        display: 'standalone',
        orientation: 'portrait-primary',
        lang: 'vi',
        start_url: './',
        icons: [
          {
            src: './pwa-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/npm\/hanzi-writer-data.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'hanzi-writer-strokes',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
    viteSingleFile(),
  ],
  server: {
    host: '::',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    cors: true,
  },
  preview: {
    host: '::',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    cors: true,
  },
  build: {
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 3000,
  },
});
