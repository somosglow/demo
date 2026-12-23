/* Página del cliente para negocios sin citas (cafeterías, tiendas…): su tarjeta de sellos, el menú y dónde queda. */
import * as S from './store.js';
import * as N from './nube.js';
import { botonGuardar } from './wallet.js';
import qrcode from '../vendor/qrcode.mjs';
import { $, esc, ic, ini, h12, DIAS, toast, setBrand, vibrar, tarjetaFid, wa } from './ui.js';

const qrSvg = (x, px) => { const q = qrcode(0, 'M'); q.addData(x); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace('<svg ', `<svg role="img" aria-label="Código de tu tarjeta" style="width:${px}px;height:${px}px;display:block" `); };
export function render(el, [slug]) {
  const t0 = S.tenant(slug), tid = t0.id, K = 'glow.yo.' + tid; const T = () => S.tenant(tid); setBrand(t0, true); document.title = t0.nombre + ' · Tarjeta';
  const yo = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const mio = () => { const d = String(yo().tel || '').replace(/\D/g, '').slice(-8); return d ? S.clients(tid).filter(c => String(c.tel || '').replace(/\D/g, '').slice(-8) === d).sort((a, b) => String(b.creado).localeCompare(String(a.creado)))[0] : null; };
  const horario = () => { const h = T().horario || {}; const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), x = (h[d.getDay()] || []).find(([a, b]) => S.toMin(a) <= m && m < S.toMin(b)); return [x ? `Abierto hasta las ${h12(x[1])}` : 'Cerrado ahora', !!x, h]; };
  let antes = -1;
  const pinta = () => {
    const t = T(), c = mio(), f = t.fidelidad || {}, meta = f.meta || 10, n = c?.sellos || 0, ps = c ? S.premiosDe(tid, c.id) : [], [txt, abierto, h] = horario(), prods = S.products(tid).filter(p => p.stock > 0);
    const dir = t.sucursales?.[0]?.dir || t.zona || '', pausa = t.estado !== 'activo' || S.faltaTarjeta(t);
    el.innerHTML = `<main class="wrap fi">
      <header class="fi-top">${t.portada ? `<div class="fi-foto" style="background-image:url(${t.portada})"></div>` : ''}<div class="row" style="gap:14px">${t.logo ? `<div class="av lg" style="background:#fff url(${t.logo}) center/contain no-repeat;border:1px solid var(--line)"></div>` : `<div class="av lg">${esc(ini(t.nombre))}</div>`}<div class="g"><h1>${esc(t.nombre)}</h1><div class="sm mut">${esc(S.TIPOS[t.tipo] || '')}${dir ? ' · ' + esc(dir.split(',')[0]) : ''}</div><div class="sm ${abierto ? 'fi-ab' : 'mut'}">${txt}</div></div></div></header>
      ${pausa ? `<div class="card flat"><b>Tarjeta en preparación</b><p class="sm mut" style="margin:4px 0 0">${esc(t.nombre)} la abre muy pronto.</p></div>` : c ? `
        ${ps.length ? `<section class="fi-pr"><div class="sm">Tienes un premio</div><h2>${esc(ps[0].titulo)}</h2><p class="sm">Muestra este código en caja.</p><div class="fi-qr">${qrSvg(ps[0].codigo, 132)}</div><div class="b" style="letter-spacing:.06em">${esc(ps[0].codigo)}</div></section>` : ''}
        <section>${tarjetaFid(t, { nombre: c.nombre, n, nuevo: antes >= 0 && n > antes ? n - 1 : -1 })}</section>
        <section class="fi-id"><div class="fi-qr">${qrSvg('GLOW-FID-' + c.id, 120)}</div><div class="g"><b>Muéstralo en caja</b><p class="sm mut" style="margin:4px 0 0">Te suman un sello por ${esc((f.por || 'cada visita'))}. ${meta - n === 1 ? 'Te falta solo uno.' : `Te faltan ${meta - n}.`}</p></div></section><div id="fi-w"></div>`
      : `<section>${tarjetaFid(t, { nombre: 'Tu nombre', n: 0 })}</section>
        <section class="card flat"><h2 style="font-size:20px">Abre tu tarjeta</h2><p class="sm mut" style="margin:4px 0 14px">${esc(f.premio || 'Un premio')} al juntar ${meta} sellos.${(f.regalo ?? 1) > 0 ? ` Empiezas con ${f.regalo ?? 1} de regalo.` : ''}</p>
          <div id="fi-g"></div><form id="fi-f"><div class="field"><label for="fi-n">Tu nombre</label><input id="fi-n" autocomplete="name" maxlength="60" value="${esc(yo().nombre || '')}" required></div><div class="field"><label for="fi-t">Tu WhatsApp</label><input id="fi-t" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="6000-0000" value="${esc(yo().telLocal || '')}" required></div>
          <label class="row xs" style="gap:10px;align-items:flex-start;margin:0 0 14px"><input type="checkbox" id="fi-p" style="width:20px;height:20px;flex:none"><span>Quiero recibir promociones por WhatsApp (opcional)</span></label><button class="btn w">Abrir mi tarjeta</button></form>
          <p class="xs mut" style="margin:12px 0 0">${esc(t.nombre)} usa tus datos solo para tu tarjeta. <a href="#/privacidad/${esc(t.slug)}">Privacidad</a></p></section>`}
      ${prods.length ? `<section><h2>Menú</h2><div class="fi-m">${prods.map(p => `<div><span>${esc(p.nombre)}</span><i></i><b>${p.precio ? S.money(p.precio) : ''}</b></div>`).join('')}</div></section>` : ''}
      <section><h2>Horario y ubicación</h2><div class="fi-m">${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="${new Date().getDay() === d ? 'b' : ''}"><span>${DIAS[d][0].toUpperCase() + DIAS[d].slice(1)}</span><i></i><span>${(h[d] || []).length ? h[d].map(([a, b]) => h12(a) + ' a ' + h12(b)).join(', ') : 'Cerrado'}</span></div>`).join('')}</div>
        <div class="row wrapx" style="margin-top:14px">${dir ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://waze.com/ul?${t.geoAprox || !t.geo ? 'q=' + encodeURIComponent(t.nombre + ' ' + dir) : `ll=${t.geo[0]},${t.geo[1]}`}&navigate=yes">${ic('pin', 16)} Cómo llegar</a>` : ''}${t.tel ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${wa(t.tel, 'Hola ' + t.nombre + ', tengo una pregunta.')}">${ic('wa', 16)} WhatsApp</a>` : ''}</div></section>
      ${c ? '<p class="c xs"><a href="#/mio">Ver todas mis tarjetas</a></p>' : ''}<p class="c xs dim">Tarjeta hecha con <img src="img/glow-logo-dark.png" alt="Glow" style="height:13px;vertical-align:-2px"></p></main>`;
    if (c && antes >= 0 && n > antes) { vibrar([20, 40, 20]); toast(`Sello sumado: ${n} de ${meta}`, 'check'); } antes = c ? n : -1; if (c) botonGuardar($('#fi-w'), t, { cid: c.id });
    const fm = $('#fi-f'); if (fm) { fm.onsubmit = e => { e.preventDefault(); const nombre = $('#fi-n').value.trim(), local = $('#fi-t').value.trim(); if (nombre.length < 2) return toast('Escribe tu nombre', 'user'); if (local.replace(/\D/g, '').length < 7) return toast('Revisa tu WhatsApp', 'wa');
      const pais = S.pais().tel, tel = '+' + pais + ' ' + local; localStorage.setItem(K, JSON.stringify({ ...yo(), nombre, tel, telLocal: local, pais, promos: $('#fi-p').checked })); S.abrirTarjeta(tid, { nombre, tel, promos: $('#fi-p').checked }); if (N.activa()) N.guardarPerfil({ nombre: N.nombreCuenta() || nombre, tel, pais }); vibrar(20); pinta(); scrollTo(0, 0); };
      if (N.activa() && !t.demo) import('./acceso.js').then(A => { const g = $('#fi-g'); if (!g) return; if (N.user() && !N.esAnonimo()) { if (!$('#fi-n').value) $('#fi-n').value = N.nombreCuenta(); return; }
        if (A.rapidos(g, { listo: async () => { N.abrirMias(tid); const p = await N.perfil() || {}; if (p.tel) { const m = String(p.tel).match(/^\+(\d{1,3}) (.+)$/); localStorage.setItem(K, JSON.stringify({ ...yo(), nombre: p.nombre, tel: p.tel, telLocal: m ? m[2] : p.tel, pais: m ? m[1] : S.pais().tel })); setTimeout(pinta, 900); } else { $('#fi-n').value = p.nombre || ''; toast('Solo falta tu WhatsApp', 'wa'); $('#fi-t').focus(); } } })) g.insertAdjacentHTML('beforeend', '<div class="o-linea"><span>o escribe tus datos</span></div>'); }); }
  };
  const off = S.onChange(() => { if (['fi-n', 'fi-t'].includes(document.activeElement?.id)) return; pinta(); }); pinta(); return () => off();
}
