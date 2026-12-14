import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { version } from './package.json';

export default defineConfig({
  base: './',
  // shown at the foot of the title screen; bump package.json's version with every change that ships
  define: { __VERSION__: JSON.stringify(version), __BUILT__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      workbox: { globPatterns: ['**/*.{js,css,html,glb,png,webp,mp3}'], maximumFileSizeToCacheInBytes: 5_000_000 },
      manifest: {
        name: 'ISLES: 왕좌 없는 바다',
        short_name: 'Isles',
        lang: 'ko',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#1d3b4a',
        theme_color: '#1d3b4a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
