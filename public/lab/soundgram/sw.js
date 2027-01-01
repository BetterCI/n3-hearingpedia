/* n³ SoundGram. Only fixed application assets are eligible for offline storage. */
'use strict';
const root = self.registration.scope;
const prefix = 'n3-soundgram:' + root + ':';
const version = prefix + 'c969bd38af7bdeca';
const files = [
  './', './style.css', './manifest.webmanifest', './assets/icons.js', './assets/logo.svg',
  './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png',
  './assets/aurora.mp3', './js/dsp.js', './js/atomic.js', './js/explore.js', './js/audio.js',
  './js/morph.js', './js/labviews.js', './js/draw.js', './js/mobile.js', './js/app.js',
  './guide.css', './js/guide.js', './js/chart-guide.js',
  './SonicCube.html', './SonicKnots.html', './SonicCosmos.html'
].map(path => new URL(path,root).href);

self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(version);
    await cache.addAll(files.map(u=>new Request(u,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith(prefix)&&name!==version).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if(event.request.method!=='GET')return;
  const u=new URL(event.request.url);
  u.search='';u.hash='';
  if(u.href===root+'index.html')u.href=root;
  if(!files.includes(u.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(version);
    const saved=await cache.match(u.href);
    if(saved)return saved;
    return fetch(event.request);
  })());
});
