import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/hanyubutainan.thaotrang/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '汉语不太难',
        short_name: '汉语不太难',
        description: 'Ứng dụng học tiếng Trung cá nhân – Thảo Trang 加油',
        lang: 'vi',
        theme_color: '#0f766e',
        background_color: '#fbf9f3',
        display: 'standalone',
        start_url: '/hanyubutainan.thaotrang/',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: { navigateFallback: '/hanyubutainan.thaotrang/index.html', globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] }
    })
  ]
});
