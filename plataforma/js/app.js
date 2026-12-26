import * as S from './store.js';
import { $, $$, esc, ic, ini, tilt, setBrand, contar, closeSheet } from './ui.js';
import * as N from './nube.js';

/* Anti-clickjacking: la app no se deja meter dentro de otra página (salvo páginas de Glow en el mismo sitio). */
try { if (window.self !== window.top && window.top.location.origin !== location.origin) throw 0; } catch (e) { document.documentElement.style.display = 'none'; window.top.location = location.href; }
const app = $('#app');
let limpiar = null;
const rutas = [
  [/^#?\/?$/, () => import('./inicio.js')],
  [/^#\/s\/([^/]+)\/?$/, () => import('./cliente.js')],
  [/^#\/s\/([^/]+)\/equipo\/?$/, () => import('./equipo.js')],
  [/^#\/s\/([^/]+)\/panel(?:\/(\w+))?\/?$/, () => import('./dueno.js')],
  [/^#\/glow(?:\/(\w+))?\/?$/, () => import('./glow.js')],
  [/^#\/(crear)\/?$/, () => import('./glow.js')],
  [/^#\/mio\/?$/, () => import('./miglow.js')],
  /* Glow para negocios es la página principal: ya no hay dos. */
  [/^#\/negocios\/?$/, async () => ({ render: () => { location.replace(new URL('../', location.href.split('#')[0].split('?')[0])); } })],
  [/^#\/s\/([^/]+)\/tv\/?$/, () => import('./tv.js')],
  [/^#\/s\/([^/]+)\/recepcion\/?$/, () => import('./recepcion.js')],
  [/^#\/s\/([^/]+)\/accesos\/?$/, () => import('./accesos.js')],
  [/^#\/guia\/?$/, () => import('./guia.js')],
  [/^#\/videos\/?$/, () => import('./videos.js')],
  [/^#\/aliado\/([A-Za-z0-9]+)\/?$/, () => import('./aliado.js')],
  [/^#\/unete\/([A-Za-z0-9]+)\/?$/, () => import('./unete.js')],
  [/^#\/pagar\/([^/?]+)\/?(?:\?.*)?$/, () => import('./pagar.js')],
  [/^#\/privacidad(?:\/([^/]+))?\/?$/, () => import('./privacidad.js')],
  [/^#\/terminos\/?$/, () => import('./terminos.js')],
];
/* Con la nube activa: el panel pide sesión del negocio; la app del cliente entra como invitado; la portada lee el directorio. */
async function guardia(hq) {
  if (!N.activa()) return true;
  document.querySelector('.badge-demo')?.remove();
  await N.iniciar();
  const A = await import('./acceso.js'); const otra = () => ir();
  const mp = hq.match(/^#\/s\/([^/]+)\/(panel|equipo|recepcion|tv|accesos)/), mc = hq.match(/^#\/s\/([^/]+)\/?$/), mg = /^#\/glow/.test(hq);
  if (mp || mg) {
    if (!N.user() || N.esAnonimo()) { if (N.esAnonimo()) await N.salir(); A.login(app, { titulo: mg ? 'Panel de Glow' : 'Entra a tu panel', listo: otra }); return false; }
    if (mg) { if (!(await N.esAdmin())) { A.aviso(app, 'Solo para el equipo de Glow', 'Esta cuenta no tiene acceso al panel de Glow.'); return false; } await N.abrirGlow(); return true; }
    const tid = await N.tidPorSlug(decodeURIComponent(mp[1])); if (!tid) { A.aviso(app, 'No encontramos ese negocio', 'Revisa el enlace o escríbele a Glow.'); return false; }
    if (!(await N.esMiembro(tid))) { A.unirse(app, { tid, nombre: S.tenant(tid)?.nombre, listo: otra }); return false; }
    await N.abrirNegocio(tid); return true;
  }
  if (/^#\/crear/.test(hq)) { // registro público: primero la cuenta del dueño, luego arma su app
    if (!N.user() || N.esAnonimo()) { if (N.esAnonimo()) await N.salir(); A.login(app, { titulo: 'Crea tu app gratis', modo: 'crear', texto: 'Tu cuenta para entrar a tu panel. Luego armas tu app en menos de 10 minutos: 15 días gratis (solo verificas tu tarjeta con $1) y sin instalación.', listo: otra }); return false; }
    return true;
  }
  const ma = hq.match(/^#\/aliado\/([A-Za-z0-9]+)/);
  if (ma) {
    const cod = ma[1].toUpperCase();
    if (!N.user() || N.esAnonimo()) { if (N.esAnonimo()) await N.salir(); A.login(app, { titulo: 'Panel de aliado', listo: otra }); return false; }
    if (!(await N.esAdmin()) && !(await N.esCuentaAliado(cod))) { A.unirse(app, { nombre: 'tu panel de aliado', listo: otra, unir: c => N.unirseAliado(cod, c), verificar: () => N.esCuentaAliado(cod) }); return false; }
    await N.abrirAliado(cod); return true;
  }
  if (mc) {
    if (!N.user()) await Promise.race([N.anonimo(), new Promise(r => setTimeout(r, 5000))]);
    const tid = await N.tidPorSlug(decodeURIComponent(mc[1])); if (!tid) { A.aviso(app, 'No encontramos ese negocio', 'Revisa el enlace.'); return false; }
    if (!N.esAnonimo() && await N.esMiembro(tid)) await N.abrirNegocio(tid); else await N.abrirCliente(tid);
    return true;
  }
  const mpg = hq.match(/^#\/pagar\/([^/?]+)/);
  if (mpg) { if (!N.user()) await N.anonimo(); const tid = await N.tidPorSlug(decodeURIComponent(mpg[1])); if (tid) await N.refrescar(tid); return true; } // link de pago a Glow: carga el negocio de la nube
  if (/^#?\/?$/.test(hq) || /^#\/(negocios|mio)/.test(hq)) { await N.abrirDirectorio(); }
  return true;
}
let yaPinto = false;
/* De dónde llega la visita a un negocio: del cartel (?via=qr), de Google (?via=google) o de la portada de Glow. */
let hqAntes = null;
function anotarVia(h, hq) {
  const m = hq.match(/^#\/s\/([^/?]+)\/?$/), antes = hqAntes; hqAntes = hq; if (!m) return; const slug = decodeURIComponent(m[1]);
  const via = new URLSearchParams(h.split('?')[1] || '').get('via') || (/^#?\/?$/.test(antes ?? 'x') ? 'glow' : ''); if (!S.marcarVia(slug, via)) return;
  setTimeout(() => { const t = S.tenant(slug); if (t && !t.demo) import('./pagos.js').then(P => fetch(P.servidor() + '/mercado/visita', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid: t.id, via }) })).catch(() => {}); }, 4000);
}
/* Adornos de temporada: portada de Glow, página de cada negocio (con sus colores) y panel. Cada negocio los puede apagar. */
function adornar(hq = (location.hash || '#/').split('?')[0]) {
  const G = window.GlowTemporada; if (!G?.modo) return; const m = hq.match(/^#\/s\/([^/]+)(?:\/(panel|equipo|recepcion|tv|accesos))?/), t = m && S.tenant(decodeURIComponent(m[1]));
  if (/^#?\/?$/.test(hq)) return G.poner({ tipo: 'hub' }); if (!t || t.adornos === false || ['tv', 'equipo', 'recepcion', 'accesos'].includes(m[2])) return G.quitar();
  G.poner(m[2] === 'panel' ? { tipo: 'panel' } : { tipo: t.estilo === 'elegante' ? 'cliente' : 'claro', color: t.color, color2: t.color2 });
}
addEventListener('glow:adornos', () => adornar());
let turno = 0;
async function ir() {
  const n = ++turno; // si la persona cambia de pantalla mientras esta carga, la vieja ya no se dibuja
  let h = location.hash || '#/';
  const q = new URLSearchParams(location.search); if (q.get('s') && h === '#/') { h = '#/s/' + q.get('s'); history.replaceState(null, '', location.pathname + h); }
  /* un link viejo puede llegar como #/s/negocio&fbclid=…: lo que sigue al primer & son parámetros, no el nombre */
  if (/^#\/[^?]*&/.test(h)) { h = h.replace('&', '?'); history.replaceState(null, '', location.pathname + location.search + h); }
  const hq = h.split('?')[0]; anotarVia(h, hq);
  for (const [re, mod] of rutas) {
    const m = hq.match(re); if (!m) continue;
    try { limpiar && limpiar(); } catch (e) {}
    limpiar = null; closeSheet(); document.querySelectorAll('.gift-veil').forEach(x => x.remove()); window.scrollTo(0, 0);
    const g = guardia(hq).catch(e => { console.warn('nube', e); import('./pagos.js').then(P => P.reportar('nube-inicio', e)).catch(() => {}); return true; });
    /* negocio que ya está guardado en este celular: si la base tarda, se abre con lo guardado y se pone al día solo */
    const mc = hq.match(/^#\/s\/([^/]+)\/?$/), tl = mc && S.tenant(decodeURIComponent(mc[1])), listoYa = tl && !tl.demo && S.services(tl.id).length;
    if (!(await (listoYa ? Promise.race([g, new Promise(r => setTimeout(r, 2500, true))]) : g))) return; if ((location.hash || '#/').split('?')[0] !== hq && listoYa) return;
    fijarPais(hq);
    const M = await mod(); if (n !== turno) return;
    const pinta = () => { if (n !== turno) return; limpiar = M.render(app, m.slice(1)) || null; tilt(app); contar(app); adornar(hq); };
    /* cambio de pantalla como en una app nativa: la que sale se aleja y la que entra se acerca */
    if (document.startViewTransition && yaPinto && !document.hidden && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const v = document.startViewTransition(pinta), q = () => {}; v.ready.catch(q); v.finished.catch(q); } else { app.classList.remove('vt'); void app.offsetWidth; app.classList.add('vt'); pinta(); }
    yaPinto = true; fotoMia();
    return;
  }
  location.hash = '#/';
}
/* Multipaís: moneda e impuesto del negocio que se está viendo (en el panel de Glow y la página general, dólares). */
/* En la página de un negocio, guarda en este celular cómo van mis sellos y mis citas (Mi Glow). */
let tFoto = null; function fotoMia() { const m = location.hash.match(/^#\/s\/([^/?]+)\/?(\?|$)/); if (!m || tFoto) return; tFoto = setTimeout(() => { tFoto = null; const t = S.tenant(decodeURIComponent(m[1])); if (t) import('./mio.js').then(M => M.foto(t.id)).catch(() => {}); }, 900); }
S.onChange(fotoMia);
let slugPais = null;
function fijarPais(hq) { const m = hq.match(/^#\/s\/([^/?]+)/); slugPais = m ? decodeURIComponent(m[1]).toLowerCase() : null; aplicarPais(); }
function aplicarPais() { try { const t = slugPais && S.tenant(slugPais); S.usarPais(t || null); } catch (e) {} }
S.onChange(aplicarPais);
import('./wallet.js');
/* En la página de un negocio, "Agregar a inicio" guarda esa página y no la portada de Glow. */
const mani = document.querySelector('link[rel=manifest]'); const inicioDe = () => { const s = /^#\/s\/[^/?]+\/?(\?|$)/.test(location.hash); if (s) mani?.remove(); else if (mani && !mani.isConnected) document.head.append(mani); }; addEventListener('hashchange', inicioDe); inicioDe();
import('./ui.js').then(U => U.usarRiesgo && U.usarRiesgo(S.riesgo)).catch(() => {});
let versionNueva = false, aplicar = () => location.reload(); addEventListener('hashchange', () => versionNueva && !document.querySelector('.sheet') ? aplicar() : ir()); ir();
/* Enlaces que solo bajan a una sección de la misma pantalla (sin cambiar de ruta). */
/* Botones de imprimir (la CSP no deja usar onclick en el HTML). */
document.addEventListener('click', e => { if (e.target.closest('[data-imprimir]')) window.print(); });
document.addEventListener('click', e => { const a = e.target.closest('[data-ir]'); if (!a) return; e.preventDefault(); document.getElementById(a.dataset.ir)?.scrollIntoView({ behavior: 'smooth' }); });
const st = document.createElement('style'); st.textContent = '#app.vt{animation:fade .35s ease both}'; document.head.append(st);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || window.__probarSW)) {
  const SW = navigator.serviceWorker, habia = !!SW.controller, t0 = Date.now(); let toco = false; ['pointerdown', 'keydown'].forEach(k => addEventListener(k, () => { toco = true; }, { once: true, capture: true }));
  /* Llegó una versión nueva: si la persona todavía no ha tocado nada se aplica ya; si está usando la app, se le avisa y se aplica al cambiar de pantalla o al volver.
     A veces el navegador baja la versión nueva y la deja esperando: por eso aplicar() borra las copias viejas, y así lo que abre es siempre lo último. */
  let aplicando = false, escribio = false;
  aplicar = async () => { if (aplicando) return; aplicando = true;
    try { const ks = (await caches.keys()).filter(k => k.startsWith('glow-plataforma-')).sort(); await Promise.all(ks.slice(0, -1).map(k => caches.delete(k))); sessionStorage.setItem('glow.aplicada', ks.pop() || ''); } catch (e) {}
    location.reload(); };
  const llego = async () => { if (versionNueva) return; try { const ult = (await caches.keys()).filter(k => k.startsWith('glow-plataforma-')).sort().pop(); if (ult && sessionStorage.getItem('glow.aplicada') === ult) return; } catch (e) {} // esa ya se aplicó: no se recarga dos veces por la misma
    if (versionNueva) return; versionNueva = true; if (!toco && Date.now() - t0 < 15000) return aplicar();
    const b = document.createElement('div'); b.className = 'vn'; b.setAttribute('role', 'status'); b.innerHTML = '<span>Hay una versión nueva de Glow</span><button type="button">Actualizar</button>'; b.querySelector('button').onclick = aplicar; document.body.append(b); };
  if (habia) SW.addEventListener('controllerchange', llego);
  addEventListener('input', () => { escribio = true; }, true); addEventListener('hashchange', () => { escribio = false; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && versionNueva && !escribio && !document.querySelector('.sheet,.un')) aplicar(); });
  const vigila = r => { const mira = w => { if (!w || !habia) return; const v = () => w.state === 'installed' && setTimeout(llego, 1200); v(); w.addEventListener('statechange', v); }; mira(r.waiting); mira(r.installing); r.addEventListener('updatefound', () => mira(r.installing)); };
  setTimeout(() => SW.register('sw.js', { updateViaCache: 'none' }).then(r => { vigila(r); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {}), habia ? 0 : 3500);
}
export { S };
