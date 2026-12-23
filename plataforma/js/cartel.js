/* Cartel con QR para imprimir (hoja carta): el cliente lo escanea y llega a la app del negocio. Lleva ?via=qr para contar cuántos clientes trajo. */
import qrcode from '../vendor/qrcode.mjs';
import * as S from './store.js';
import { esc } from './ui.js';

export const linkQR = t => S.linkSalon(t.slug) + (S.linkSalon(t.slug).includes('?') ? '&' : '?') + 'via=qr';
const qr = (txt) => { const q = qrcode(0, 'Q'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); };
const lum = c => { const n = parseInt(String(c || '#000').slice(1).padEnd(6, '0').slice(0, 6), 16), f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
const tinta = c => lum(c) > .36 ? '#17140F' : '#FFFFFF';
export const CSS = `@page{size:letter portrait;margin:0}
.cartel{box-sizing:border-box;width:8.5in;height:11in;padding:.62in .62in .5in;display:flex;flex-direction:column;background:var(--f);color:var(--t);font-family:Poppins,'Hanken Grotesk',system-ui,sans-serif;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;page-break-after:always;break-after:page}
.cartel *{box-sizing:border-box}.cartel .c-n{font-size:25pt;font-weight:600;line-height:1.15;color:var(--a);margin:0}.cartel .c-l{height:.8in;max-width:3in;object-fit:contain;object-position:left;margin-bottom:.12in}
.cartel h1{font-size:64pt;line-height:.98;letter-spacing:-.035em;font-weight:800;margin:.3in 0 0;max-width:7.2in}
.cartel .c-m{display:grid;grid-template-columns:4.1in 1fr;gap:.42in;align-items:end;margin-top:auto}.cartel .c-q{background:#fff;border-radius:.22in;padding:.3in}.cartel.claro .c-q{padding:0;border-radius:0}.cartel .c-q svg{display:block;width:100%;height:auto}
.cartel ol{list-style:none;margin:0;padding:0;font-size:17pt;line-height:1.3;font-weight:500}.cartel li{counter-increment:p;padding-left:.36in;position:relative}.cartel li::before{content:counter(p);position:absolute;left:0;font-weight:800;color:var(--a)}.cartel ol{counter-reset:p}.cartel li+li{margin-top:.17in}
.cartel .c-r{margin-top:.36in;background:var(--a);color:var(--at);border-radius:.18in;padding:.24in .3in;font-size:20pt;font-weight:700;line-height:1.25}.cartel .c-r small{display:block;font-size:12.5pt;font-weight:500;margin-top:.04in}
.cartel .c-p{display:flex;justify-content:space-between;align-items:center;margin-top:.26in;font-size:12.5pt;opacity:.85}`;
/** HTML de un cartel. `claro` = fondo blanco, para gastar menos tinta. */
export function cartel(t, claro = false) {
  const c1 = /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#17140F', f = claro ? '#FFFFFF' : c1, a0 = claro ? c1 : /^#[0-9a-f]{6}$/i.test(t.color2) ? t.color2 : '#FFB547', cont = (x, y) => { const p = lum(x), q = lum(y); return (Math.max(p, q) + .05) / (Math.min(p, q) + .05); };
  const a = cont(f, a0) >= 3 ? a0 : tinta(f), citas = S.conCitas(t), fi = t.fidelidad || {}, sellos = S.daSellos(t), reg = fi.regalo ?? (citas ? 2 : 1);
  return `<section class="cartel${claro ? ' claro' : ''}" style="--f:${f};--t:${tinta(f)};--a:${a};--at:${tinta(a)}">
    ${t.logo ? `<img class="c-l" src="${esc(t.logo)}" alt="">` : ''}<p class="c-n">${esc(t.nombre)}</p>
    <h1>${citas ? 'Tu próxima cita, sin llamar.' : 'Cada visita te acerca a un regalo.'}</h1>
    <div class="c-m"><div class="c-q">${qr(linkQR(t))}</div><ol>${(citas ? ['Abre la cámara y apunta al código.', 'Elige tu servicio y con quién.', 'Escoge la hora y listo.'] : ['Abre la cámara y apunta al código.', 'Pon tu nombre y tu WhatsApp.', 'Muestra tu tarjeta al pagar.']).map(x => `<li>${x}</li>`).join('')}</ol></div>
    ${sellos && reg > 0 ? `<div class="c-r">${reg === 1 ? '1 sello' : reg + ' sellos'} de regalo ${citas ? 'en tu primera reserva' : 'al abrir tu tarjeta'}<small>Junta ${+fi.meta || 12} y te ganas: ${esc(fi.premio || 'un servicio gratis')}</small></div>` : ''}
    <div class="c-p"><span>${esc(S.linkSalon(t.slug).replace(/^https?:\/\//, ''))}</span><span>Con Glow</span></div></section>`;
}
/** Imprime solo el cartel, sin el resto de la pantalla. */
export function imprimir(t) {
  document.getElementById('hoja-cartel')?.remove(); const d = document.createElement('div'); d.id = 'hoja-cartel'; d.innerHTML = cartel(t);
  const s = document.createElement('style'); s.textContent = CSS + `#hoja-cartel{display:none}@media print{body>*:not(#hoja-cartel){display:none!important}#hoja-cartel{display:block!important}html,body{margin:0;padding:0;background:#fff}}`; d.append(s); document.body.append(d);
  addEventListener('afterprint', () => d.remove(), { once: true }); const im = d.querySelector('img'); const ir = () => window.print(); im && !im.complete ? (im.onload = im.onerror = ir) : ir();
}
