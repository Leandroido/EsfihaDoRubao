/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const envFilePath = path.resolve(import.meta.dirname, '.env');
  if (fs.existsSync(envFilePath)) {
    const raw = fs.readFileSync(envFilePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*(VITE_FIREBASE_[A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/);
      if (match && match[2].trim()) {
        process.env[match[1]] = match[2].trim();
      }
    }
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'og-image.jpg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifestFilename: 'manifest.webmanifest',
        manifest: {
          id: '/',
          name: 'Esfiha do Rubão',
          short_name: 'Esfiha do Rubão',
          description: 'Sistema para registro de pedidos de delivery.',
          theme_color: '#B73116',
          background_color: '#FAF9F6',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          lang: 'pt-BR',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,webmanifest}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: process.env.DISABLE_HMR !== 'true',
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
      // Guards Vite 8 client ws.send when HMR/WebSocket is unavailable in preview iframes.
      {
        name: 'guard-vite-client-ws-send',
        apply: 'serve',
        transform(code: string, id: string) {
          if (!id.endsWith('/vite/dist/client/client.mjs') && !id.endsWith('\\vite\\dist\\client\\client.mjs')) {
            return null;
          }
          if (!code.includes('ws.send(JSON.stringify(data));')) return null;
          return {
            code: code.replace('ws.send(JSON.stringify(data));', 'if (ws?.readyState === 1) ws.send(JSON.stringify(data));'),
            map: null,
          };
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'firebase', test: /[\\/]node_modules[\\/](firebase|@firebase)[\\/]/ },
              { name: 'vendor-ui', test: /[\\/]node_modules[\\/](react|react-dom|lucide-react|qrcode\.react)[\\/]/ },
            ],
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    test: {
      globals: true,
      projects: [
        {
          extends: true,
          test: {
            name: 'node',
            environment: 'node',
            include: [
              'src/utils/**/*.test.ts',
              'src/services/**/*.test.ts',
              'tests/security/**/*.test.ts',
            ],
            exclude: [
              'node_modules',
              'dist',
              'src/utils/backupSerializer.test.ts',
              'src/utils/databaseSizeCalculator.test.ts',
              'src/utils/orderTabsHelpers.test.ts',
              'src/utils/orderTabsStorage.test.ts',
              'src/utils/receiptPrintPrefs.test.ts',
              'src/utils/zoneLookup.test.ts',
              'src/services/authService.test.ts',
              'src/services/databaseSizeService.test.ts',
              'src/services/errorLogService.test.ts',
              'src/services/orderMotoboyBatchService.test.ts',
              'src/services/orderService.test.ts',
              'src/services/orderStatusService.test.ts',
            ],
          },
        },
        {
          extends: true,
          test: {
            name: 'jsdom',
            environment: 'jsdom',
            setupFiles: ['./src/test/setup.ts'],
            include: [
              'src/**/*.test.tsx',
              'tests/ui/**/*.test.tsx',
              'src/hooks/**/*.test.ts',
              'src/utils/backupSerializer.test.ts',
              'src/utils/databaseSizeCalculator.test.ts',
              'src/utils/orderTabsHelpers.test.ts',
              'src/utils/orderTabsStorage.test.ts',
              'src/utils/receiptPrintPrefs.test.ts',
              'src/utils/zoneLookup.test.ts',
              'src/services/authService.test.ts',
              'src/services/databaseSizeService.test.ts',
              'src/services/errorLogService.test.ts',
              'src/services/orderMotoboyBatchService.test.ts',
              'src/services/orderService.test.ts',
              'src/services/orderStatusService.test.ts',
            ],
            exclude: ['node_modules', 'dist'],
          },
        },
      ],
    },
  };
});
