import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import prerender from './scripts/prerender.mjs';

export default defineConfig({
  server: {
    port: 3001,        
    strictPort: true,  // 被占用就直接報錯，不要自動跳號
  },
  plugins: [
    react(),
    prerender(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['llms.txt', 'resume.json'],
      manifest: {
        name: '張溦珊｜AI 產品工程師',
        short_name: '張溦珊',
        description: '張溦珊的履歷與作品集',
        lang: 'zh-Hant',
        start_url: '/',
        display: 'standalone',
        background_color: '#1C1B19',
        theme_color: '#A9492A',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webp,json,txt}'],
        globIgnores: ['404.html'],
        runtimeCaching: [{
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
          handler: 'CacheFirst',
          options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
        }],
      },
    }),
  ],
});
