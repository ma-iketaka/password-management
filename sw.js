// 圏外でも開けるように、画面のファイルを端末に控えておく。登録データはここでは扱わない。
const CACHE = 'daicho-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('daicho-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// まずネットから最新版を取り、3秒で取れなければ控えを使う。
async function answer(req) {
  const cache = await caches.open(CACHE);
  const key = req.mode === 'navigate' ? './' : req;
  const saved = await cache.match(key);
  const net = fetch(req.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await cache.put(key, res.clone());
    return res.ok || !saved ? res : saved;
  });
  if (!saved) return net;
  const wait = new Promise(done => setTimeout(() => done(saved), 3000));
  return Promise.race([net.catch(() => saved), wait]);
}

// 文字のファイルは大きくて変わらないので、一度取ったら控えだけを使う。
async function font(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req.url);
  if (saved) return saved;
  const res = await fetch(req.url);
  if (res.ok) await cache.put(req.url, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && e.request.url.startsWith(self.registration.scope)) e.respondWith(e.request.url.endsWith('.woff2') ? font(e.request) : answer(e.request));
});
