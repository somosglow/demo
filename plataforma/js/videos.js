/* Capacitación en 8 videos cortos (sin reuniones). El avance se guarda en este celular. */
import { $, $$, esc, ic, setBrand } from './ui.js';

export const VIDEOS = [
  ['b1', 'Bienvenida a Glow', 'Cómo funciona y qué vas a lograr', 29],
  ['b2', 'Crea tu app', 'Tu cuenta, tu marca, servicios, equipo y clientes', 54],
  ['b3', 'Servicios y precios', 'Cambia, agrega y pon precio por profesional', 32],
  ['b4', 'Tu equipo y horarios', 'Fotos, PIN, días libres y horario del negocio', 30],
  ['b5', 'Comparte tu link y tu QR', 'Instagram, WhatsApp, Google y tu local', 29],
  ['b6', 'Tus citas', 'Ver, mover, crear y marcar citas', 28],
  ['b7', 'Cobra y fideliza', 'Caja, cierre del día, clientes y sellos', 29],
  ['b8', 'Activa tu prueba', 'Verificación de $1 y qué pasa el día 15', 32],
];
const K = 'glow.videos';
const leer = () => { try { return JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) { return []; } };
export const vistos = () => leer().filter(k => VIDEOS.some(v => v[0] === k)).length;
const marcar = k => { const v = leer(); if (!v.includes(k)) try { localStorage.setItem(K, JSON.stringify([...v, k])); } catch (e) { /* sin espacio: no pasa nada */ } };

export function render(el) {
  setBrand && setBrand('#FF7A59', '#FFB347');
  let act = VIDEOS.find(v => !leer().includes(v[0]))?.[0] || 'b1';
  const pinta = (tocar = false) => {
    const v = leer(), i = VIDEOS.findIndex(x => x[0] === act), a = VIDEOS[i], sig = VIDEOS[i + 1];
    el.innerHTML = `<header class="top"><div class="wrap in-top"><button class="ico" data-atras aria-label="Volver">${ic('back')}</button><div class="g b">Aprende en 8 videos</div><img src="img/glow-logo-dark.png" style="height:22px" alt="Glow"></div></header>
    <main class="wrap" style="padding-bottom:60px;max-width:560px">
      <div class="row sp" style="margin:16px 0 8px"><span class="sm mut">Mira uno, hazlo en tu app y pasa al siguiente.</span><b class="sm">${vistos()} de ${VIDEOS.length}</b></div>
      <div class="bar-c"><i style="width:${vistos() / VIDEOS.length * 100}%"></i></div>
      <video id="vd" src="videos/${a[0]}.mp4" poster="videos/${a[0]}.jpg" controls playsinline preload="none" style="width:100%;max-height:72vh;aspect-ratio:9/16;border-radius:24px;background:#12141c;margin-top:14px;display:block;object-fit:contain"></video>
      <h2 style="margin-top:14px">${i + 1}. ${esc(a[1])}</h2><p class="mut sm">${esc(a[2])}</p>
      ${sig ? `<button class="btn w" data-v="${sig[0]}" style="margin-top:6px">Siguiente: ${esc(sig[1])} ${ic('next', 16)}</button>` : ''}
      <div class="card flat" style="margin-top:16px">${VIDEOS.map((x, n) => `<button class="li" data-v="${x[0]}" style="width:100%;text-align:left;background:none;border:0;color:inherit;font:inherit;cursor:pointer"><div class="av" style="width:34px;height:34px;font-size:13px;${v.includes(x[0]) ? 'background:var(--ok);color:#fff' : ''}">${v.includes(x[0]) ? ic('check', 16) : n + 1}</div><div class="g"><div class="sm ${x[0] === act ? 'b' : ''}">${esc(x[1])}</div><div class="xs mut">${esc(x[2])}</div></div><span class="xs mut">0:${String(x[3]).padStart(2, '0')}</span></button>`).join('')}</div>
      <p class="xs mut c" style="margin-top:14px">¿Una duda? En tu panel toca Más y entra a Ayuda de Glow.</p>
    </main>`;
    const vd = $('#vd', el); vd.onended = () => { marcar(act); pinta(); };
    if (tocar) vd.play().catch(() => {});
  };
  el.onclick = e => {
    if (e.target.closest('[data-atras]')) { if (history.length > 1) history.back(); else location.hash = '#/'; return; }
    const b = e.target.closest('[data-v]'); if (!b) return; act = b.dataset.v; pinta(true); scrollTo(0, 0);
  };
  pinta();
  return () => { el.onclick = null; };
}
