/* Guardar la tarjeta o la cita en el celular: Google Wallet en Android; en iPhone, acceso en la pantalla de inicio (hasta tener Apple Wallet). */
import { ic, sheet, esc } from './ui.js';
import * as PG from './pagos.js';
export const enIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
/** Pone en `caja` el botón que sí funciona en ese celular (o nada). */
export async function botonGuardar(caja, t, { cid, bid } = {}) {
  if (!caja || !PG.real(t) || !(cid || bid)) return;
  if (enIphone()) { if (bid || instalada()) return; caja.innerHTML = `<button type="button" class="btn w wl-b">${ic('wallet', 17)} Guardar en mi iPhone</button>`; caja.firstChild.onclick = () => guia(t); return; }
  const w = await PG.walletDisponible(); if (!w.google || !caja.isConnected) return;
  caja.innerHTML = `<a class="btn w wl-b" href="${PG.walletUrl({ tid: t.id, bid, cid })}" target="_blank" rel="noopener">${ic('wallet', 17)} ${bid ? 'Guardar cita en Google Wallet' : 'Guardar en Google Wallet'}</a>`;
}
export function guia(t) {
  sheet(`<h2>Guárdala en tu iPhone</h2><p class="mut sm">Queda como una app en tu pantalla de inicio y se abre directo en ${esc(t.nombre)}.</p>
    <ol class="wl-p"><li>En Safari, toca <b>Compartir</b> (el cuadro con la flecha hacia arriba).</li><li>Baja y toca <b>Agregar a inicio</b>.</li><li>Toca <b>Agregar</b>.</li></ol>
    <p class="xs mut">La primera vez que la abras escribe el mismo WhatsApp y aparecen tus sellos.</p>`);
}
/* Cada vez que cambian los sellos de un cliente, la tarjeta que tenga guardada en Google Wallet se pone al día. */
const cola = new Map();
addEventListener('glow:sellos', e => { const { tid, cid } = e.detail, k = tid + cid; clearTimeout(cola.get(k)); cola.set(k, setTimeout(() => { cola.delete(k); PG.walletDisponible().then(w => w.google && fetch(`${PG.servidor()}/pagos/wallet/actualizar?tid=${encodeURIComponent(tid)}&cid=${encodeURIComponent(cid)}`, { method: 'POST', keepalive: true })).catch(() => {}); }, 3500)); });
