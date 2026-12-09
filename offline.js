'use strict';

const prefix = 'trama-urbana-';
const cacheName = prefix + 'v1';
const files = ['./', './index.html', './estilos.css', './app.js'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const staticFile = files.find(file => new URL(file, self.registration.scope).href === event.request.url);
  if (!staticFile) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(new URL(staticFile, self.registration.scope).href);
    return cached ?? fetch(event.request);
  })());
});
