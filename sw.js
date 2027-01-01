// Copia para jugar sin conexión. Primero la red (así siempre se ve la última versión) y, si no hay
// o tarda, la copia. Las fuentes y el audio salen directamente de la copia: si
// se regenera el audio, sube el número de CACHE.
const CACHE = 'cubilete-v5';
const FILES = [
  './', 'index.html', 'css/style.css', 'manifest.json',
  'js/app.js', 'js/aspecto.js', 'js/audio.js', 'js/audio-data.js', 'js/audio-player.js', 'js/ayuda.js', 'js/bot.js', 'js/cabeza.js', 'js/caras.js', 'js/compartir.js', 'js/cubos.js',
  'js/dice3d.js', 'js/editor.js', 'js/gorros.js', 'js/mano.js', 'js/network.js', 'js/portada.js', 'js/room.js', 'js/rules.js', 'js/sala.js', 'js/version.js',
  'audio/sfx.m4a', 'audio/music-lobby.m4a', 'audio/music-game.m4a', 'audio/music-final.m4a',
  'favicon.png', 'icon-192.png', 'apple-touch-icon.png', 'img/sobremesa.png',
  'img/ayuda/sala.webp', 'img/ayuda/tira.webp', 'img/ayuda/relanza.webp', 'img/ayuda/apunta.webp', 'img/ayuda/pasa.webp', 'img/ayuda/gana.webp',
  'fonts/fredoka-latin-600-normal.woff2', 'fonts/fredoka-latin-700-normal.woff2', 'fonts/gochi-hand-latin-400-normal.woff2',
  'fonts/nunito-latin-700-normal.woff2', 'fonts/nunito-latin-800-normal.woff2', 'fonts/nunito-latin-900-normal.woff2',
];
const SLOW_MS = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cubilete-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/_vercel/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    if (saved && /^\/(fonts|audio)\//.test(url.pathname)) return saved;
    const net = fetch(e.request).then((res) => {
      if (res.ok) cache.put(e.request.mode === 'navigate' ? './' : e.request, res.clone());
      return res;
    });
    if (!saved) return net;
    net.catch(() => {});
    return Promise.race([net.catch(() => saved), new Promise((r) => setTimeout(() => r(saved), SLOW_MS))]);
  })());
});
