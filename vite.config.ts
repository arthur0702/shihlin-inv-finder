import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages 部署設定：
// 若部署至 https://<username>.github.io/<repo-name>/，請將 base 設為 '/<repo-name>/'
// 亦可透過環境變數 VITE_BASE_PATH 動態指定（預設 './' 兼容子目錄與根目錄）
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const base = env.VITE_BASE_PATH || './';

  return {
    base,
    server: {
      watch: {
        ignored: ['**/*.tsbuildinfo', '**/manuals/**', '**/Josn/**'],
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icons/icon.svg', 'data/*.json'],
        manifest: {
          name: '士林電機變頻器參數與異常快速查詢助手',
          short_name: '士林變頻器助手',
          description: '支援 SS2 / SA3 / SE3 / SC3 / SE5 / SF3 離線參數、I/O 端子與異常代碼查詢 (PWA)',
          theme_color: '#0f172a',
          background_color: '#020617',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: './',
          scope: './',
          icons: [
            {
              src: 'icons/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          // 預先快取所有靜態資源與 /data/*.json，確保首次開啟後即可完全離線使用
          globPatterns: ['**/*.{js,css,html,svg,png,ico,json,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/data\/.*\.json$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'shihlin-manual-json-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
  };
});
