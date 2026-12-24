/* Pagos en línea con Tilopay (tarjetas, Amex y Yappy). PagueloFacil quedó desconectado (dic 2026).
   La app solo lleva al cliente a la página segura que cree el servidor. Mientras el servidor no esté publicado (o en negocios
   de ejemplo), la app sigue con el pago simulado del prototipo. */
export const servidor = () => String((typeof localStorage !== 'undefined' && localStorage.getItem('glow.servidor')) || window.GLOW_SERVIDOR || 'https://glow-asistente.somosglowapp.workers.dev').replace(/\/$/, '');
/** ¿Este negocio cobra de verdad? (servidor publicado y no es un negocio de ejemplo) */
export const real = t => !!(servidor() && t && !t.demo);
/** ¿El negocio ya conectó su pasarela para recibir abonos? */
export const PROVEEDOR = 'tilopay';
export const abonoEnLinea = t => !!PROVEEDOR && real(t) && !!t?.pagos?.enLinea;
/** ¿El negocio conectó su Yappy Comercial (Botón de Pago) para recibir abonos directo? */
export const yappyEnLinea = t => real(t) && !!t?.pagos?.yappy;
/** ¿Cobra abonos en línea por algún medio (tarjeta con Tilopay o Yappy directo)? */
/** La cita del link, desde cualquier celular: el servidor la busca por su id y comprueba el código. accion: ver | confirmar | cancelar | mover | llegue */
export async function miCita(tid, b, accion, extra = {}) {
  const r = await fetch(servidor() + '/citas/mia', { method: 'POST', signal: AbortSignal.timeout(12000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid, bid: b.id, codigo: b.codigo, accion, ...extra }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'No se pudo en este momento. Intenta otra vez.'); return j;
}
export const abonoReal = t => abonoEnLinea(t) || yappyEnLinea(t);
/** Pide al servidor el enlace de pago y lleva al cliente a la página segura de pago. Reintenta si la cita todavía no llegó a la nube. */
export async function irAPagar(ruta, datos, intentos = 6) {
  let ultimo = 'No pudimos abrir la página de pago';
  /* Primero sube ya a la nube lo pendiente (la cita recién creada): en el celular la red es más lenta. */
  try { const N = await import('./nube.js'); if (N.activa()) N.vaciar().catch(() => {}); } catch (e) {} // se sube en paralelo; el servidor ya recibe la cita
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(servidor() + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) { location.href = j.url; return true; }
      ultimo = j.error || ultimo; if (r.status !== 404) break;
    } catch (e) { ultimo = 'Sin conexión. Intenta de nuevo.'; }
    await new Promise(z => setTimeout(z, 1200));
  }
  throw new Error(ultimo);
}
/** El dueño prueba sus datos de API de Tilopay antes de guardarlos. */
export async function probar(datos) {
  const r = await fetch(servidor() + '/pagos/probar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
  return r.json().catch(() => ({ ok: false, error: 'Sin respuesta del servidor' }));
}

/** El dueño prueba su Botón de Pago Yappy (ID de comercio + clave) antes de guardarlo. */
export async function probarYappy(datos) {
  try { const r = await fetch(servidor() + '/pagos/yappy/probar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) }); return await r.json(); }
  catch (e) { return { ok: false, error: 'Sin conexión con el servidor' }; }
}
/** ¿Google Wallet está activado en el servidor? (se pregunta una vez) */
let walletP = null;
export const walletDisponible = () => walletP ||= fetch(servidor() + '/pagos/wallet?estado').then(r => r.json()).catch(() => ({ google: false, apple: false }));
export const walletUrl = ({ tid, bid, cid }) => `${servidor()}/pagos/wallet?tid=${encodeURIComponent(tid)}&${bid ? 'bid=' + encodeURIComponent(bid) : 'cid=' + encodeURIComponent(cid)}`;
/** Reporta al servidor un error de la app (solo queda en su registro) para saber qué falla en cada celular. */
export function reportar(donde, e) {
  try { if (!servidor()) return; fetch(servidor() + '/diag', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ donde, codigo: e?.code || e?.name || '', detalle: String(e?.message || e || '').slice(0, 300) }) }).catch(() => {}); } catch (x) {}
}
/** Aparta la hora en el servidor justo antes de confirmar. false = otra persona la acaba de tomar. Si no hay señal o tarda, se sigue como siempre. */
let quien = '';
export async function apartar(t, { staffId, inicio, dur, excl, tel = '' }) {
  if (!real(t) || !staffId) return true; quien ||= 'cl' + Math.random().toString(36).slice(2, 14);
  try { const r = await fetch(servidor() + '/citas/apartar', { method: 'POST', signal: AbortSignal.timeout(5000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid: t.id, quien, staffId, inicio, dur, excl: excl || '', tel }) });
    if (!r.ok) return true; const j = await r.json(); return j.vetado ? 'vetado' : j.libre !== false; } catch (e) { return true; }
}
/** Respaldo: la reserva del cliente también va al servidor, así el negocio la recibe aunque el celular no logre escribir en la nube. */
export function respaldarCita(t, b, cliente) {
  if (!real(t) || !b?.id) return;
  /* unos segundos después: primero la guarda el celular, con todos sus detalles y a nombre del cliente. Si cierra la página, sale enseguida. */
  let ya = false; const va = () => { if (ya) return; ya = true; removeEventListener('pagehide', va); mandar(t, b, cliente); }; addEventListener('pagehide', va); setTimeout(va, 6000);
}
function mandar(t, b, cliente) {
  fetch(servidor() + '/citas/guardar', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid: t.id, cita: b, cliente: cliente ? { id: cliente.id, nombre: cliente.nombre, tel: cliente.tel } : null }) })
    .then(r => { if (!r.ok) r.json().then(j => reportar('respaldo', { message: j.error || r.status })).catch(() => {}); }).catch(e => reportar('respaldo', e));
}

/** Calienta el servidor y la sesión con Tilopay antes de que el cliente toque pagar (al llegar a confirmar la cita). */
let calentado = '';
export function calentar(t) {
  if (!abonoEnLinea(t) || calentado === t.id) return; calentado = t.id;
  try { fetch(servidor() + '/pagos/calentar?tid=' + encodeURIComponent(t.id), { cache: 'no-store' }).catch(() => {}); } catch (e) {}
}
