import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'], maximumFileSizeToCacheInBytes: 5_000_000 },
      manifest: {
        name: 'Antmill',
        short_name: 'Antmill',
        lang: 'ko',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#17110c',
        theme_color: '#17110c',
      },
    }),
  ],
});
