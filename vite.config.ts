/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// The version sent with feedback: package version and, on Vercel or GitHub Actions, the commit.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};
const commit = (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? '').slice(0, 7);
const APP_VERSION = commit ? `${pkg.version}+${commit}` : pkg.version;

export default defineConfig({
  // Each course language's snapshot is loaded with a top-level await, so only the chosen one is
  // downloaded (decision 296). Top-level await needs Safari 15, Chrome 89 or Firefox 89.
  build: { target: 'es2022' },
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  plugins: [
    react(),
    // The phone install: a manifest, and a service worker that keeps the app and its audio
    // for offline use. New versions wait for the learner to tap Update (src/routes/Update.tsx).
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Kinyarwanda',
        short_name: 'Kinyarwanda',
        description: 'Learn Kinyarwanda one card at a time.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#f3f5ff',
        background_color: '#f3f5ff',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The app carries the course for offline use; with 1,000 words its script is over
        // workbox's 2 MiB default, and a script left out would break the app offline. 2,000 words
        // and 125 phrases (decision 209) took it past 4 MiB.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        // Reminders arrive as web push; public/push.js shows them and opens the app.
        importScripts: ['/push.js'],
        runtimeCaching: [
          {
            // Course and story audio, kept once played or downloaded on Profile.
            urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/public/audio/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio',
              rangeRequests: true,
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 20000, maxAgeSeconds: 365 * 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    // React loads its production build (which has no act) if the shell has NODE_ENV=production.
    env: { NODE_ENV: 'test' },
  },
});
