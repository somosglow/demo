/* Panel · Tarjetas de sellos: buscar o escanear al cliente, sumar su sello y entregar su premio. Es la pantalla principal de los negocios sin citas. */
import * as S from './store.js';
import { $, $$, esc, ic, ini, toast, sheet, closeSheet, vibrar, h12, confetti, wa } from './ui.js';
import { hayCamara, escanear } from './escaner.js';
import { canjear } from './canje.js';

const dig = v => String(v || '').replace(/\D/g, '').slice(-8);
const plano = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const hace = f => { const m = Math.round((Date.now() - S.parse(f)) / 6e4); return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : f.slice(0, 10) === S.ymd(new Date()) ? 'hoy ' + h12(f.slice(11)) : f.slice(8, 10) + '/' + f.slice(5, 7); };
let filtro = '';

export function pagina({ el, tid, layout, head, compartir }) {
  const t = S.tenant(tid), meta = t.fidelidad?.meta || 10, premio = t.fidelidad?.premio || 'Premio', hoy = S.ymd(new Date()), mes = hoy.slice(0, 7);
  const vs = S.visitas(tid).filter(v => !v.anulada), cs = S.clients(tid), P = S.premiosPendientes(tid), url = `${location.origin}/${t.slug}`;
  const repetir = () => pagina({ el, tid, layout, head, compartir });
  layout(`${head('Tarjetas', `${esc(premio)} al juntar ${meta} sellos`, `<button class="btn ghost sm" data-ts="link">${ic('qr', 16)} Compartir la tarjeta</button>`)}
    <div class="ts-caja"><div class="ts-bus">${ic('search', 20)}<input id="ts-q" type="search" inputmode="search" autocomplete="off" aria-label="Buscar cliente por nombre o WhatsApp" placeholder="Nombre o WhatsApp del cliente" value="${esc(filtro)}"></div>
      ${hayCamara() ? `<button class="btn" data-ts="scan">${ic('qr', 19)} Escanear</button>` : ''}</div>
    <div id="ts-r" class="ts-lista"></div>
    <div class="ts-num"><div><b>${vs.filter(v => v.fecha.startsWith(hoy)).length}</b><span>sellos hoy</span></div><div><b>${new Set(vs.filter(v => v.fecha.startsWith(mes)).map(v => v.cid)).size}</b><span>clientes este mes</span></div><div><b>${cs.filter(c => c.bienvenida || c.sellos > 0 || c.premios > 0).length}</b><span>tarjetas activas</span></div><div><b>${P.length}</b><span>premios por entregar</span></div></div>
    <div class="grid g2 rsp" style="margin-top:14px;align-items:start">
      <div class="card flat"><h3>Últimos sellos</h3>${vs.length ? vs.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 8).map(v => `<div class="li"><div class="g"><div class="sm b">${esc(S.client(v.cid)?.nombre || 'Cliente')}</div><div class="xs mut">${hace(v.fecha)}${v.n > 1 ? ` · ${v.n} sellos` : ''}${v.lleno ? ' · completó su tarjeta' : ''}</div></div>${!v.lleno && v.fecha.startsWith(hoy) ? `<button class="btn ghost sm" data-ts="quitar" data-v="${v.id}">Deshacer</button>` : ''}</div>`).join('') : `<p class="sm mut" style="margin:10px 0 0">Aquí verás cada sello que sumes.</p>`}</div>
      <div class="card flat"><h3>Premios por entregar</h3>${P.length ? P.slice(0, 8).map(v => `<div class="li"><div class="g"><div class="sm b">${esc(S.client(v.cid)?.nombre || 'Cliente')}</div><div class="xs mut">${esc(v.titulo)} · vence el ${v.vence.slice(8, 10)}/${v.vence.slice(5, 7)}</div></div><button class="btn sm" data-ts="premio" data-cod="${esc(v.codigo)}">Entregar</button></div>`).join('') : `<p class="sm mut" style="margin:10px 0 0">Nadie tiene un premio pendiente.</p>`}</div></div>`);

  const fila = c => { const n = c.sellos || 0, pr = S.premiosDe(tid, c.id).length; return `<div class="ts-c"><div class="av r">${esc(ini(c.nombre))}</div><div class="g"><div class="b">${esc(c.nombre)}</div><div class="xs mut">${esc(c.tel || 'Sin WhatsApp')}${S.ultimaVisita(tid, c.id) ? ' · última vez ' + hace(S.ultimaVisita(tid, c.id)) : ''}</div>
      <div class="ts-p" role="img" aria-label="${n} de ${meta} sellos">${Array.from({ length: meta }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></div>
      <div class="ts-b">${pr ? `<button class="btn ghost sm" data-ts="premio" data-cod="${esc(S.premiosDe(tid, c.id)[0].codigo)}">${ic('gift', 15)} Entregar premio</button>` : ''}<button class="btn" data-ts="sumar" data-c="${c.id}"><span><b>${n}</b>/${meta}</span> Sumar sello</button></div></div>`; };
  const buscar = () => { const q = $('#ts-q').value.trim(); filtro = q; const r = $('#ts-r'); if (!q) { r.innerHTML = ''; return; } const d = q.replace(/\D/g, ''), p = plano(q);
    const ls = cs.filter(c => (d.length >= 3 && String(c.tel || '').replace(/\D/g, '').includes(d)) || (p.length >= 2 && !/^\d+$/.test(p) && plano(c.nombre).includes(p))).slice(0, 6);
    const rep = d.length >= 7 && ls.length > 1 && new Set(ls.map(c => dig(c.tel))).size === 1;
    r.innerHTML = ls.map(fila).join('') + (rep ? `<div class="ts-n"><span class="sm">Este número tiene ${ls.length} tarjetas.</span><button class="btn ghost sm" data-ts="unir" data-tel="${esc(ls[0].tel)}">Unirlas en una</button></div>` : '')
      + (ls.length && d.length < 7 ? '' : ls.length ? '' : `<div class="ts-n"><span class="sm">No hay una tarjeta con “${esc(q)}”.</span><button class="btn ghost sm" data-ts="nuevo">${ic('plus', 15)} Crear su tarjeta</button></div>`); };
  $('#ts-q').oninput = buscar; if (filtro) buscar(); else if (innerWidth > 900) $('#ts-q').focus();

  const sumar = (cid, b) => { const c = S.client(cid); if (!c) return toast('No encontramos esa tarjeta', 'x'); const u = S.ultimaVisita(tid, cid);
    if (u && Date.now() - S.parse(u) < 30 * 6e4 && !(b && b.dataset.ok)) { if (b) { b.dataset.ok = 1; b.textContent = `Ya sumó ${hace(u)}. ¿Otro?`; return; } }
    const r = S.sellar(tid, cid, 1); vibrar(r.lleno ? [30, 60, 30] : 20); filtro = '';
    if (r.lleno) { confetti([t.color, t.color2, '#fff']); const v = S.premiosDe(tid, cid).slice(-1)[0];
      sheet(`<div class="c"><div class="xs mut">Tarjeta completa</div><h2 style="margin:6px 0">${esc(c.nombre.split(' ')[0])} ganó: ${esc(premio)}</h2><p class="mut sm">Puedes entregarlo ahora o en su próxima visita. Su tarjeta empieza de nuevo.</p><button class="btn w" id="ts-ya" style="margin-top:12px">Entregar ahora</button><button class="btn ghost w" id="ts-lu" style="margin-top:8px">En su próxima visita</button></div>`);
      $('#ts-ya').onclick = () => { closeSheet(); if (v) canjear(tid, v.codigo); repetir(); }; $('#ts-lu').onclick = () => { closeSheet(); repetir(); };
    } else toast(`${c.nombre.split(' ')[0]}: ${r.sellos} de ${r.meta}`, 'check'); repetir(); };
  const nuevo = () => { const q = filtro, esTel = /^[\d\s+-]{6,}$/.test(q);
    sheet(`<h2>Crear tarjeta</h2><div class="field" style="margin-top:12px"><label for="tn-n">Nombre</label><input id="tn-n" value="${esTel ? '' : esc(q)}" autocomplete="off"></div><div class="field"><label for="tn-t">WhatsApp</label><input id="tn-t" type="tel" inputmode="tel" value="${esTel ? esc(q) : ''}" placeholder="6000-0000" autocomplete="off"></div><button class="btn w" id="tn-ok">Crear y sumar su primer sello</button>`);
    $('#tn-ok').onclick = () => { const nombre = $('#tn-n').value.trim(), tel = $('#tn-t').value.trim(); if (nombre.length < 2) return toast('Escribe su nombre', 'user'); if (dig(tel).length < 7) return toast('Revisa el WhatsApp', 'wa'); const c = S.abrirTarjeta(tid, { nombre, tel }); closeSheet(); sumar(c.id); }; };
  const compartirQr = () => compartir ? compartir() : navigator.clipboard?.writeText(url);
  const scan = async () => { sheet(`<h2>Escanear tarjeta</h2><p class="mut sm">Apunta al código QR de la tarjeta de tu cliente.</p><div id="ts-cam" class="cj-cam" hidden><video playsinline muted></video><i class="cj-marco"></i></div>`);
    try { const parar = await escanear($('#ts-cam'), x => { const m = x.match(/GLOW-FID-([\w-]+)/); if (/^(PROMO|PREMIO)-/i.test(x)) { closeSheet(); canjear(tid, x); return true; } if (!m) return false; closeSheet(); if (!S.client(m[1]) || S.client(m[1]).tid !== tid) { toast('Esa tarjeta es de otro negocio', 'x'); return true; } filtro = ''; const c = S.client(m[1]); filtro = c.tel || c.nombre; repetir(); return true; }); const veil = document.querySelector('.veil'); if (veil) veil.addEventListener('click', parar, { once: true }); }
    catch (e) { closeSheet(); toast('No se pudo abrir la cámara. Busca por nombre o WhatsApp.', 'x'); } };
  const raiz = el.querySelector('.main') || el; raiz.addEventListener('click', e => { const b = e.target.closest('[data-ts]'); if (!b) return; e.stopPropagation(); const k = b.dataset.ts;
    if (k === 'sumar') return sumar(b.dataset.c, b); if (k === 'nuevo') return nuevo(); if (k === 'scan') return scan(); if (k === 'link') return compartirQr();
    if (k === 'premio') { canjear(tid, b.dataset.cod); return; }
    if (k === 'unir') { S.unirTarjetas(tid, b.dataset.tel); toast('Tarjetas unidas', 'check'); return repetir(); }
    if (k === 'quitar') { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = '¿Quitarlo?'; return; } S.quitarSello(b.dataset.v); toast('Sello quitado', 'check'); return repetir(); } });
}
