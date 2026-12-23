/* NAVE — funciona sem internet. Página: busca a versão nova quando há internet; sem internet usa a última guardada. */
const CACHE = 'nave-__VERSAO__';
const BASE = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png', './apple-touch-icon.png', './jsqr.js', './zxing.min.js', './ficha.html', './lablogo.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // banco e login nunca vêm do cache
  /* OPS-003 (23/12/2026): site com erro (5xx) ou que não responde em 8 s abre a cópia guardada, não a página de erro nem tela em branco.
     A cópia do index só serve para abrir página: antes ela também era devolvida no lugar do versao.txt e, sem internet, o app se recarregava à toa. */
  const pagina = e.request.mode === 'navigate';
  const guardada = () => caches.match(e.request).then(r => r || (pagina ? caches.match('./index.html') : null));
  const rede = fetch(e.request, { cache: 'no-store' }).then(r => {
    if (r.status >= 500) throw new Error('servidor ' + r.status);
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); }
    return r;
  }).catch(() => guardada().then(r => r || Response.error()));
  e.respondWith(pagina ? Promise.race([rede, new Promise(ok => setTimeout(() => guardada().then(r => { if (r) ok(r); }), 8000))]) : rede);
});
