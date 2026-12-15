/* Pagos en línea. PagueloFacil quedó desconectado (dic 2026): la pasarela de Glow será Tilopay (tarjetas, Amex y Yappy).
   Hasta conectar Tilopay no hay abono real; la app solo lleva al cliente a la página segura que cree el servidor. Mientras el servidor no esté publicado (o en negocios
   de ejemplo), la app sigue con el pago simulado del prototipo. */
export const servidor = () => String((typeof localStorage !== 'undefined' && localStorage.getItem('glow.servidor')) || window.GLOW_SERVIDOR || '').replace(/\/$/, '');
/** ¿Este negocio cobra de verdad? (servidor publicado y no es un negocio de ejemplo) */
export const real = t => !!(servidor() && t && !t.demo);
/** ¿El negocio ya conectó su pasarela para recibir abonos? */
export const PROVEEDOR = null; // 'tilopay' cuando esté conectado
export const abonoEnLinea = t => !!PROVEEDOR && real(t) && !!t?.pagos?.enLinea;
/** Pide al servidor el enlace de pago y lleva al cliente a la página segura de pago. Reintenta si la cita todavía no llegó a la nube. */
export async function irAPagar(ruta, datos, intentos = 4) {
  let ultimo = 'No pudimos abrir la página de pago';
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(servidor() + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) { location.href = j.url; return true; }
      ultimo = j.error || ultimo; if (r.status !== 404) break;
    } catch (e) { ultimo = 'Sin conexión. Intenta de nuevo.'; }
    await new Promise(z => setTimeout(z, 1500));
  }
  throw new Error(ultimo);
}
/** El dueño prueba sus llaves de PagueloFacil antes de guardarlas. */
export async function probar(datos) {
  const r = await fetch(servidor() + '/pagos/probar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
  return r.json().catch(() => ({ ok: false, error: 'Sin respuesta del servidor' }));
}
