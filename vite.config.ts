import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,glb}'], maximumFileSizeToCacheInBytes: 5_000_000 },
      manifest: {
        name: 'Isles',
        short_name: 'Isles',
        lang: 'ko',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#1d3b4a',
        theme_color: '#1d3b4a',
      },
    }),
  ],
});
