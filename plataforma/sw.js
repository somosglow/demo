// Glow abre al instante: la app completa se guarda en el celular por versión y se abre desde ahí; la versión nueva baja sola por detrás.
// Cada versión se guarda entera (nunca se mezclan archivos de dos versiones). Los datos del negocio NO pasan por aquí: siempre vienen en vivo.
const C = 'glow-plataforma-v202612260538', IMG = 'glow-img-1';
const V = C.split('-v')[1];
const BASE = ['./', 'css/app.css', 'css/fonts.css', 'vendor/qrcode.mjs', 'vendor/firebase.mjs', ...['arranque', 'app', 'store', 'ui', 'nube', 'nube-config', 'acceso', 'oficios', 'fiel', 'tres', 'wallet', 'paises', 'vitrina', 'flujos', 'cliente', 'pagos', 'checkout', 'agendar', 'temporada', 'cobro'].map(x => `js/${x}.js`)];
const clave = u => { const x = new URL(u, self.registration.scope); return x.origin + x.pathname; };
const traer = u => fetch(clave(u) + (u.startsWith('vendor/') ? '' : '?v=' + V), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status + ' ' + u); return r; });
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => Promise.all(BASE.map(u => traer(u).then(r => c.put(clave(u), r))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('glow-') && k !== C && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !r.url.startsWith(self.registration.scope) || u.pathname.endsWith('.mp4') || r.headers.has('range')) return;
  if (/\.(png|jpe?g|webp|svg|gif|ico)$/i.test(u.pathname)) return e.respondWith(imagen(e, r));
  if (r.mode === 'navigate' || /\.(js|mjs|css|woff2?|html)$/i.test(u.pathname) || u.href.split(/[?#]/)[0] === self.registration.scope) e.respondWith(app(r));
});
async function app(r) {
  const k = clave(r.url).replace(/index\.html$/, ''); const c = await caches.open(C); const g = await c.match(k); if (g) return g;
  try { const n = await fetch(k + '?v=' + V, { cache: 'no-cache' }); if (n.ok && !n.redirected) c.put(k, n.clone()); return n; } catch (x) { return (r.mode === 'navigate' && await c.match(clave('./'))) || Response.error(); }
}
async function imagen(e, r) { // sale la guardada y se actualiza por detrás
  const c = await caches.open(IMG); const g = await c.match(r, { ignoreSearch: true }); const red = fetch(r).then(n => { if (n.ok && n.status === 200) c.put(r, n.clone()); return n; });
  if (g) { e.waitUntil(red.catch(() => {})); return g; } return red;
}

/* Avisos con la app cerrada: el servidor manda el título, el texto y a dónde ir al tocarlo. */
self.addEventListener('push', e => { let j = {}; try { j = e.data.json(); } catch (x) {} const d = j.data || {}, n = j.notification || {};
  e.waitUntil(self.registration.showNotification(d.titulo || n.title || 'Glow', { body: d.texto || n.body || '', tag: d.tag || undefined, icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [120, 60, 120], data: { url: d.url || self.registration.scope } })); });
self.addEventListener('notificationclick', e => { e.notification.close(); const u = new URL(e.notification.data?.url || self.registration.scope, self.registration.scope); if (u.origin !== location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => u.hash && new URL(x.url).hash.startsWith(u.hash)); return c ? c.focus() : self.clients.openWindow(u.href); })); });
