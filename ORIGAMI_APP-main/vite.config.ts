import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'remove-crossorigin',
        enforce: 'post',
        transformIndexHtml(html) {
          return html.replace(/<(script|link)[^>]*>/g, (match) => {
            return match.replace(/\scrossorigin(="anonymous")?/g, '');
          });
        }
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'favicon.ico', 'robots.txt', 'apple-touch-icon.png'],
        manifest: {
          name: 'Oristep - Premium Origami Lab',
          short_name: 'Oristep',
          description: 'Oristep is a premium mobile-first origami learning app.',
          theme_color: '#f8f6f0',
          background_color: '#f8f6f0',
          display: 'standalone',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,mp3,webmanifest}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            }
          ]
        }
      })
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    // Keep preview working
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true,
      hmr: process.env.DISABLE_HMR !== 'true'
    },
    build: {
      cssCodeSplit: false,
      // Raise the warning threshold — Android WebView handles this well
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          // Function form is required to intercept React internals by file path
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            // Animation library — heaviest dep, split first
            if (id.includes('motion')) return 'vendor-motion';
            // Lucide icons — large static set
            if (id.includes('lucide')) return 'vendor-icons';
            // Router (includes @remix-run internals)
            if (id.includes('react-router') || id.includes('@remix-run')) return 'vendor-router';
            // React core + react-dom + scheduler + sync external store
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('react/jsx') ||
              id.includes('scheduler') ||
              id.includes('use-sync-external-store')
            ) return 'vendor-react';
            // All other node_modules (clsx, etc.)
            return 'vendor-misc';
          },
        },
      },
    },
  };
});
