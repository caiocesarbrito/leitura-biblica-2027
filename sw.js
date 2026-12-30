// Guarda o site no aparelho para funcionar sem internet.
// Ao alterar qualquer arquivo, mude a versão abaixo.
const PREFIXO = 'leitura-biblica-2027-';
const CACHE = `${PREFIXO}v3`;
const ARQUIVOS = [
  './', 'index.html', 'app.js', 'plano.json', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png',
  'fonts/figtree-latin-wght-normal.woff2', 'fonts/literata-latin-600-normal.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});

// A página manda esta mensagem quando a pessoa toca em "Nova versão disponível"
self.addEventListener('message', (e) => {
  if (e.data === 'atualizar') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith(PREFIXO) && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.open(CACHE)
      .then((c) => c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }))
      .then((salvo) => salvo || fetch(e.request)),
  );
});
