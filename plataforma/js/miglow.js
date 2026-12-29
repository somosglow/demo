/* Mi Glow: todas las tarjetas, premios y citas de la persona en un solo lugar, de cualquier negocio de Glow. */
import * as AYU from './ayuda.js';
import * as S from './store.js';
import * as M from './mio.js';
import * as N from './nube.js';
import * as MK from './mercado.js';
import { img3d } from './tres.js';
import { OFICIOS } from './oficios.js';
import { pedir } from './pedir.js';
import qrcode from '../vendor/qrcode.mjs';
import { $, $$, esc, ic, ini, h12, setBrand, tarjetaFid, toast } from './ui.js';
const qr = (x, px) => { const q = qrcode(0, 'M'); q.addData(x); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace('<svg ', `<svg role="img" aria-label="Código de tu tarjeta" style="width:${px}px;height:${px}px;display:block" `); };
const DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dias = iso => Math.round((new Date(S.ymd(new Date()) + 'T12:00') - new Date(iso.slice(0, 10) + 'T12:00')) / 864e5);
const cuando = iso => { const n = -dias(iso), d = S.parse(iso); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : `${DIA[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; };
export const hace = n => n < 1 ? 'hoy' : n === 1 ? 'ayer' : n < 14 ? `hace ${n} días` : n < 60 ? `hace ${Math.round(n / 7)} semanas` : `hace ${Math.round(n / 30)} meses`;
const logo = t => `<span class="mio-l" style="${t.logo ? `background:#fff url(${t.logo}) center/contain no-repeat` : `background:${t.color}`}">${t.logo ? '' : esc(ini(t.nombre))}</span>`;
export function render(el) {
  setBrand(null); document.title = 'Mi Glow · Tus tarjetas y citas'; let abierta = null;
  const pinta = () => {
    const l = M.lista(), tj = l.filter(x => x.n != null), citas = l.flatMap(x => x.citas.filter(c => c.inicio.slice(0, 10) >= S.ymd(new Date())).map(c => ({ ...c, t: x.t }))).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const pr = l.flatMap(x => x.premios.filter(p => !p.vence || p.vence >= S.ymd(new Date())).map(p => ({ ...p, t: x.t }))), con = new Set(citas.map(c => c.t.id));
    const otra = l.filter(x => x.ult?.svc && !con.has(x.t.id) && S.conCitas(x.t)).sort((a, b) => a.ult.inicio.localeCompare(b.ult.inicio)), fav = M.favs().map(id => S.tenant(id) || M.fotos()[id]?.t).filter(t => t && t.estado !== 'pausado');
    if (abierta === null) abierta = tj[0]?.t.id || '';
    const nom = (l.find(x => x.nombre)?.nombre || N.nombreCuenta() || '').split(' ')[0], nada = !l.length && !fav.length;
    el.innerHTML = `<header class="top"><div class="wrap in-top"><a class="ico" href="#/" aria-label="Volver">${ic('back')}</a><div class="g"></div><img src="img/glow-logo-dark.png" alt="Glow" style="height:24px"></div></header>
    <main class="wrap mio"><h1>${nom ? 'Lo tuyo, ' + esc(nom) : 'Mi Glow'}</h1>
      ${nada ? `<div class="mio-0"><div class="mio-0i">${['cafeteria', 'barberia', 'unas'].map(k => img3d(k, 96)).join('')}</div><h2>Una sola tarjeta para todos tus lugares</h2><p class="mut">Cuando reserves o abras una tarjeta de sellos en un negocio de Glow, aparece aquí con tu cita, tus sellos y tus premios. No tienes que descargar nada.</p><a class="btn w" href="#/">Buscar un negocio</a></div>`
      : `<p class="mut mio-r">${[citas.length && (citas.length === 1 ? '1 cita' : citas.length + ' citas'), tj.length && (tj.length === 1 ? '1 tarjeta' : tj.length + ' tarjetas'), pr.length && (pr.length === 1 ? '1 premio por usar' : pr.length + ' premios por usar')].filter(Boolean).join(', ') || 'Tus lugares guardados'}</p>`}
      ${pr.length ? `<section>${pr.map(p => `<a class="mio-p" href="#/s/${esc(p.t.slug)}">${img3d(OFICIOS[p.t.tipo] ? p.t.tipo : 'otrofid', 64)}<div class="g"><b>${esc(p.titulo || 'Tu premio')}</b><span>${esc(p.t.nombre)}${p.vence ? ', hasta el ' + +p.vence.slice(8) + ' de ' + MES[+p.vence.slice(5, 7) - 1] : ''}</span></div><span class="mio-c">${esc(p.codigo)}</span></a>`).join('')}</section>` : ''}
      ${citas.length ? `<section><h2>Tus citas</h2>${citas.map(c => `<a class="mio-f" href="#/s/${esc(c.t.slug)}?cita=${esc(c.cod)}${c.bid ? '&b=' + esc(c.bid) : ''}">${logo(c.t)}<div class="g"><b>${cuando(c.inicio)}, ${h12(c.inicio.slice(11, 16))}</b><span>${esc(c.txt || 'Cita')}${c.con ? ' con ' + esc(c.con) : ''}</span><span>${esc(c.t.nombre)}${c.estado === 'pendiente' ? ' · por confirmar' : ''}</span></div>${ic('next', 18)}</a>`).join('')}</section>` : ''}
      ${tj.length ? `<section><h2>Tus tarjetas</h2><div class="mio-s">${tj.map(x => { const meta = x.t.fidelidad?.meta || 12, ab = x.t.id === abierta; return `<div class="mio-t ${ab ? 'ab' : ''}" data-tj="${x.t.id}"><button class="mio-h" aria-expanded="${ab}" aria-label="Tarjeta de ${esc(x.t.nombre)}, ${x.n} de ${meta} sellos"><span>${x.n}/${meta}</span></button><div class="mio-b">${tarjetaFid(x.t, { nombre: x.nombre, n: x.n })}</div>${ab ? `<div class="mio-q"><div class="fi-qr">${qr('GLOW-FID-' + x.cid, 104)}</div><div class="g"><p class="sm">Muéstralo en caja para sumar tu sello.${x.t.demo ? ' <b>Es un ejemplo.</b>' : ''}</p><a class="btn sm" href="#/s/${esc(x.t.slug)}">${S.conCitas(x.t) ? 'Reservar' : 'Ver el negocio'}</a></div></div>` : ''}</div>`; }).join('')}</div></section>` : ''}
      ${otra.length ? `<section><h2>Repite lo de siempre</h2>${otra.map(x => `<a class="mio-f" href="#/s/${esc(x.t.slug)}?svc=${esc(x.ult.svc)}">${logo(x.t)}<div class="g"><b>${esc(x.ult.txt || 'Tu último servicio')}</b><span>${esc(x.t.nombre)}, ${hace(dias(x.ult.inicio))}</span></div><span class="btn ghost sm">Repetir</span></a>`).join('')}</section>` : ''}
      ${fav.length ? `<section><h2>Guardados</h2>${fav.map(t => `<div class="mio-f"><a class="mio-fa" href="#/s/${esc(t.slug)}">${logo(t)}<div class="g"><b>${esc(t.nombre)}</b><span>${esc(S.TIPOS[t.tipo] || '')}${t.horario && MK.abierto(t) ? ', ' + MK.abierto(t).t.toLowerCase() : ''}</span></div></a><button class="ico mio-x" data-fav="${t.id}" aria-label="Quitar ${esc(t.nombre)} de guardados">${ic('heart', 19)}</button></div>`).join('')}</section>` : ''}
      <section class="mio-fin" id="mio-cta"></section>
      <section><button class="mio-f mio-pd" data-pedir>${ic('plus', 22)}<div class="g"><b>¿Falta tu lugar favorito?</b><span>Dinos cuál es y lo invitamos</span></div></button><button class="mio-f mio-pd" data-ayuda>${ic('spark', 22)}<div class="g"><b>¿Tienes una duda?</b><span>Escríbele o háblale al asistente de Glow</span></div></button></section></main>`;
    cuenta();
  };
  /* con cuenta, las tarjetas aparecen en cualquier celular */
  async function cuenta() { const d = $('#mio-cta', el); if (!d || !N.activa()) return; if (N.user() && !N.esAnonimo()) { d.innerHTML = `<p class="xs mut">Guardado en tu cuenta ${esc(N.correoCuenta())}.</p>`; return; }
    d.innerHTML = (Object.keys(M.fotos()).length ? '<h2>Que no se pierdan</h2><p class="mut sm" style="margin:4px 0 12px">Ahora viven solo en este celular. Entra con tu cuenta y las tendrás en cualquiera.</p>' : '<h2>¿Ya tienes tarjetas en otro celular?</h2><p class="mut sm" style="margin:4px 0 12px">Entra con la misma cuenta y aparecen aquí.</p>') + '<div id="mio-g"></div>';
    const A = await import('./acceso.js'), g = $('#mio-g', el); if (g && !A.rapidos(g, { listo: async () => { toast('Listo, tus tarjetas quedan en tu cuenta', 'check'); await traer(); pinta(); } })) d.remove(); }
  async function traer() { if (!N.activa()) return; try { await N.iniciar(); if (!N.user()) return; const h = Object.keys(M.fotos()).filter(id => !S.tenant(id)?.demo); for (const id of await N.refrescarMios([...h, ...M.favs()], h)) M.foto(id); } catch (e) { console.warn('mi glow', e.code || e.message); } }
  el.onclick = e => { const h = e.target.closest('.mio-h'); if (h) { const id = h.parentElement.dataset.tj; abierta = abierta === id ? '' : id; return pinta(); }
    const f = e.target.closest('[data-fav]'); if (f) { M.cambiarFav(f.dataset.fav); toast('Quitado de guardados', 'heart'); return pinta(); } if (e.target.closest('[data-ayuda]')) return AYU.abrir('clientes'); if (e.target.closest('[data-pedir]')) pedir(); };
  pinta(); let vivo = true; traer().then(() => vivo && pinta()); return () => { vivo = false; el.onclick = null; };
}
