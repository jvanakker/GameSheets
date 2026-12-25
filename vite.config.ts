import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  plugins: [{
    name: 'offline-game-sheet',
    apply: 'build',
    generateBundle(_, bundle) {
      // Vite copies public files separately from the hashed build assets.
      const publicFiles = ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
      const files = ['./', './index.html', ...publicFiles, ...Object.keys(bundle).map(file => `./${file}`)];
      const version = createHash('sha256').update(JSON.stringify(files)).update(readFileSync('index.html'));
      for (const file of publicFiles) {
        version.update(readFileSync(`public/${file}`));
      }
      const cache = `game-sheets-${version.digest('hex').slice(0, 16)}`;

      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: `
const cacheName = ${JSON.stringify(cache)};
const files = ${JSON.stringify(files)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('game-sheets-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    // The pre-cached files are static. Request headers such as Origin can differ
    // between pre-caching and loading JavaScript modules during navigation.
    const cached = await cache.match(event.request, { ignoreVary: true });
    if (cached) return cached;
    try {
      return await fetch(event.request);
    } catch (error) {
      if (event.request.mode === 'navigate') {
        return cache.match('./index.html', { ignoreVary: true });
      }
      throw error;
    }
  }));
});
`,
      });
    },
  }],
});
