import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { version } from './package.json';

export default defineConfig({
  base: './',
  // shown at the foot of the title screen; bump package.json's version with every change that ships
  define: { __VERSION__: JSON.stringify(version), __BUILT__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  plugins: [
    // version.json: what the Windows app reads to see whether a newer version is out when GitHub's API turns it away (its
    // unsigned limit is 60 looks an hour from one address)
    { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) }); } },
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      workbox: {
        // Keep the install/update precache small; large art and models are cached as the player encounters them.
        globPatterns: ['**/*.{js,css,html,png,cur}'],
        maximumFileSizeToCacheInBytes: 5_000_000,
        runtimeCaching: [{
          urlPattern: /\.(?:glb|webp|mp3)$/i,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'isles-media',
            expiration: { maxEntries: 450, maxAgeSeconds: 60 * 60 * 24 * 30 },
            cacheableResponse: { statuses: [0, 200] },
          },
        }],
      },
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
