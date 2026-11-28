import * as S from './store.js';
import { $, $$, esc, ic, ini, setBrand, tilt, estrellas, toast, h12 } from './ui.js';
import { mapa, CSS_MAPA, animarMapa, CIUDADES } from './mapa.js';
import { mapaReal, rating } from './mapareal.js';

/* Glow para clientes: buscar, explorar en el mapa, destacados (anuncios) y promos con cupos de los negocios cercanos */
const CATS = [['todos', 'Todo', '✦'], ['barberia', 'Barberías', '✂️'], ['salon', 'Salones', '💇'], ['unas', 'Uñas', '💅'], ['spa', 'Spa', '🌿'], ['estetica', 'Estética', '✨']];
const CENTRO_DEF = { lat: 8.993, lng: -79.515, nombre: 'Ciudad de Panamá' };

/* anuncios: vistas y clics de cada destacado (se ven en el panel de Glow) */
export function anuncioEvento(tid, tipo) {
  try { const k = 'glow.ads'; const a = JSON.parse(localStorage.getItem(k) || '{}'); const x = a[tid] = a[tid] || { v: 0, c: 0 };
    if (tipo === 'v') { const ss = 'glow.adv.' + tid; if (sessionStorage.getItem(ss)) return; sessionStorage.setItem(ss, 1); }
    x[tipo]++; localStorage.setItem(k, JSON.stringify(a)); } catch (e) {}
}

export function render(el) {
  setBrand(null); document.title = 'Glow · Reserva en barberías, salones y spas';
  const st = { cat: sessionStorage.getItem('glow.cat') || 'todos', q: '', radio: +(sessionStorage.getItem('glow.radio') || 10), sel: null };
  const ubic = () => { try { return JSON.parse(sessionStorage.getItem('glow.ubic')); } catch (e) { return null; } };
  let mr = null, pararSvg = null;

  const PAL = ['tu corte', 'tus uñas', 'tu masaje', 'tu barba', 'tu facial', 'tu color'];
  el.innerHTML = `
  <header class="top ex-top"><div class="wide in-top">
    <a class="logo" href="#/"><img src="img/glow-logo.png" alt="Glow" style="height:28px;display:block"></a><div class="g"></div>
    <a class="btn ghost sm hide-m" href="#ex-mapa-sec">${ic('globe', 16)} Mapa</a><a class="btn ghost sm" href="#/negocios">${ic('bolt', 16)} Para negocios</a>
  </div></header>
  <main class="ex" style="padding-bottom:90px">
    <section class="ex-hero2"><div class="ex-mesh"><i></i><i></i><i></i><i></i></div><div class="ex-grano"></div>
      <div class="wide ex-hero-in">
        <div class="ex-hero-txt">
          <span class="ex-live in"><i></i> <b id="ex-cnt">0</b> citas reservadas hoy en Glow</span>
          <h1 class="in2">Reserva <span class="ex-rot"><span id="ex-pal">${PAL[0]}</span></span><br>en segundos.</h1>
          <p class="in3">Las mejores barberías, salones, uñas, spas y estéticas cerca de ti. Estrellas reales, horas libres al instante y promos que no encuentras en otro lado.</p>
          <div class="ex-buscar in3"><span>${ic('search', 20)}</span><input id="q" placeholder="Corte, uñas acrílicas, masaje, barbería…" autocomplete="off"><button class="ex-loc" data-a="ubic">${ic('globe', 15)} <span id="loc-n"></span></button></div>
          <div class="ex-sug in4">${['Corte', 'Barba', 'Acrílicas', 'Masaje', 'Facial', 'Color'].map(x => `<button data-sug="${x}">${x}</button>`).join('')}</div>
        </div>
        <div class="ex-flota" id="ex-flota"></div>
      </div>
    </section>
    <div class="wide">
      <div class="ex-stats in" id="ex-stats"></div>
      <div id="ex-mias"></div>
      <section style="margin-top:34px"><div class="row sp"><h2>¿Qué te quieres hacer hoy?</h2></div><div class="ex-cats2" id="ex-cats"></div></section>
      <div id="ex-cuerpo"></div>
      <section style="margin-top:46px"><h2 class="c">Así de fácil</h2><div class="ex-pasos">${[['search', 'Encuentra', 'Busca por servicio o mira el mapa. Ves estrellas reales, precios y horas libres.'], ['cal', 'Reserva', 'Elige profesional y hora en 3 toques. Te llega la confirmación por WhatsApp.'], ['gift', 'Disfruta y gana', 'Cada visita suma un sello. Al completar tu tarjeta, te llevas un regalo.']].map(([i, t, d], n) => `<div class="ex-paso tilt"><div class="ex-pn">${n + 1}</div><div class="ex-pi">${ic(i, 26)}</div><h3>${t}</h3><p class="sm mut">${d}</p></div>`).join('')}</div></section>
      <section style="margin-top:46px" id="ex-voces"></section>
      <section class="ex-negcta" style="margin-top:46px"><div class="ex-mesh suave"><i></i><i></i><i></i></div><div class="ex-negin"><span class="pill" style="background:rgba(255,255,255,.15);color:#fff;border-color:rgba(255,255,255,.25)">Glow para negocios</span><h2>¿Tienes una barbería, salón o spa?</h2><p>Recibe reservas 24/7, cobra con Yappy, fideliza con tarjetas de sellos y aparece aquí, frente a miles de clientes cerca de ti.</p><a class="btn" href="#/negocios" style="background:#fff;color:#0F1420">Conoce Glow para negocios ${ic('next', 16)}</a></div></section>
      <p class="c dim xs" style="margin-top:26px">Glow · Hecho en Panamá para Latinoamérica · Versión demo: los negocios marcados como ejemplo son de muestra.</p>
    </div>
  </main>`;
  /* palabra que rota en el título */
  let pi = 0; const itPal = setInterval(() => { const e = $('#ex-pal', el); if (!e) return; pi = (pi + 1) % PAL.length; e.classList.add('sale'); setTimeout(() => { e.textContent = PAL[pi]; e.classList.remove('sale'); e.classList.add('entra'); setTimeout(() => e.classList.remove('entra'), 500); }, 350); }, 2400);
  if (!document.getElementById('css-mapa')) { const s0 = document.createElement('style'); s0.id = 'css-mapa'; s0.textContent = CSS_MAPA; document.head.append(s0); }
  const cuerpo = $('#ex-cuerpo', el);

  function datos() {
    const u = ubic() || CENTRO_DEF; const yo = [u.lat, u.lng]; const q = st.q.trim().toLowerCase();
    let lista = S.tenants().filter(t => t.estado === 'activo').map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(x => x.d <= st.radio);
    if (st.cat !== 'todos') lista = lista.filter(x => x.t.tipo === st.cat);
    if (q) lista = lista.filter(x => (x.t.nombre + ' ' + (S.TIPOS[x.t.tipo] || '') + ' ' + x.t.zona + ' ' + S.services(x.t.id).map(s => s.nombre).join(' ')).toLowerCase().includes(q));
    lista.sort((a, b) => a.d - b.d);
    const dest = Object.values(lista.filter(x => S.destacado(x.t)).reduce((o, x) => ((o[x.t.tipo] = o[x.t.tipo] || []).length < S.CUPOS_DEST && o[x.t.tipo].push(x), o), {})).flat();
    lista.forEach(x => x.dest = dest.includes(x));
    const promos = lista.flatMap(x => S.promos(x.t.id).filter(S.promoDisponible).map(p => ({ p, t: x.t, d: x.d }))).sort((a, b) => (a.p.precio / a.p.normal) - (b.p.precio / b.p.normal));
    return { u, yo, lista, dest, promos };
  }
  const prox = t => { const s0 = S.services(t.id)[0]; if (!s0) return ''; for (let i = 0; i < 3; i++) { const d = S.addDays(new Date(), i); const sl = S.slots(t.id, [s0.id], null, d)[0]; if (sl) return (i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : 'Pasado') + ' ' + h12(sl.hora); } return ''; };
  const animarNum = (e, n) => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / 1200); e.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  const contarN = root => root && root.querySelectorAll('[data-n]').forEach(e => animarNum(e, +e.dataset.n));
  const fechaCorta = iso => { const d = S.parse(iso); const h = S.ymd(new Date()); const k = iso.slice(0, 10); return k === h ? 'Hoy' : k === S.ymd(S.addDays(new Date(), 1)) ? 'Mañana' : ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d.getDay()] + ' ' + d.getDate(); };
  const km = d => d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km';
  const portada = (t, h) => t.portada ? `<div class="ex-cov" style="height:${h}px;background-image:url(${t.portada})"></div>` : `<div class="ex-cov pat-${t.tipo}" style="height:${h}px;--c:${t.color};--c2:${t.color2}"><span class="ex-cov-ic">${{ barberia: '✂️', unas: '💅', spa: '🌿', salon: '💇', estetica: '✨' }[t.tipo] || '✦'}</span></div>`;
  const logo = (t, cls = '') => `<div class="av ${cls}" style="--c:linear-gradient(135deg,${t.color2},${t.color})${t.logo ? `;background:#fff url(${t.logo}) center/contain no-repeat` : ''}">${t.logo ? '' : esc(ini(t.nombre))}</div>`;
  const tarjeta = ({ t, d, dest }) => { const [r, n] = rating(t); const p = prox(t); return `<a class="ex-card ${dest ? 'dest' : ''}" href="#/s/${t.slug}" data-t="${t.id}" ${dest ? 'data-ad="1"' : ''}>
      ${portada(t, 120)}${dest ? '<span class="tag-dest">Destacado</span>' : ''}${t.demo ? '<span class="ex-ej">ejemplo</span>' : ''}
      <div class="ex-cb">${logo(t, 'ex-logo')}<div class="b ex-nom">${esc(t.nombre)}</div>
        <div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · ${esc((t.zona || '').split(',')[0])} · ${km(d)}</div>
        <div class="row sp" style="margin-top:8px">${r ? `<span class="sm">${estrellas(r, 12)} <b>${r.toFixed(1)}</b> <span class="xs mut">(${n})</span></span>` : '<span class="xs mut">Nuevo en Glow</span>'}${p ? `<span class="pill ok">${p}</span>` : ''}</div></div></a>`; };

  const ICT = { barberia: '✂️', unas: '💅', spa: '🌿', salon: '💇', estetica: '✨' };
  const CATIMG = { todos: ['#0F1420', '#3B4256'], barberia: ['#1F2937', '#C8202F'], salon: ['#B8860B', '#F5D77A'], unas: ['#E0218A', '#FF9ACB'], spa: ['#2A9D8F', '#A8E6CF'], estetica: ['#6C63FF', '#C7C3FF'] };
  function libresHoy(lista) {
    const out = []; const ahora = new Date(); const m0 = ahora.getHours() * 60 + ahora.getMinutes();
    lista.slice(0, 10).forEach(({ t, d }, k) => { const sv = S.services(t.id); let desde = m0 + 20 + (k % 4) * 30; [sv[0], sv[1]].filter(Boolean).forEach(sv0 => { const sl = S.slots(t.id, [sv0.id], null, ahora).find(x => S.toMin(x.hora) >= desde); if (sl) { out.push({ t, d, sv: sv0, hora: sl.hora }); desde = S.toMin(sl.hora) + 75; } }); });
    return out.sort((a, b) => a.hora.localeCompare(b.hora)).slice(0, 14);
  }
  function misCitas() {
    const hoy = S.iso(new Date()); const out = [];
    S.tenants().forEach(t => { let y = null; try { y = JSON.parse(localStorage.getItem('glow.yo.' + t.id)); } catch (e) {} if (!y?.tel) return; const dg = String(y.tel).replace(/\D/g, '').slice(-8);
      const c = S.clients(t.id).find(x => x.tel.replace(/\D/g, '').slice(-8) === dg); if (!c) return;
      S.bookings(t.id).filter(b => b.cid === c.id && b.inicio >= hoy.slice(0, 16) && ['confirmada', 'llegó'].includes(b.estado)).forEach(b => out.push({ t, b }));
      S.premiosDe(t.id, c.id).forEach(v => out.push({ t, v })); });
    return out.sort((a, b) => (a.b?.inicio || 'z').localeCompare(b.b?.inicio || 'z')).slice(0, 6);
  }
  function cuenta(f) { const ms = Math.max(0, new Date(f + 'T23:59:59') - new Date()); const dd = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), mm = Math.floor(ms % 36e5 / 6e4); return dd > 0 ? `${dd}d ${hh}h` : `${hh}h ${mm}m`; }

  function pinta() {
    const { u, yo, lista, dest, promos } = datos();
    $('#loc-n', el).textContent = innerWidth < 640 ? (u.nombre || 'Aquí').split(' ').slice(-1)[0] : (u.nombre || 'Tu ubicación');
    mr && mr.quitar(); mr = null; pararSvg && pararSvg(); pararSvg = null;
    const todos = S.tenants().filter(t => t.estado === 'activo').map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(x => x.d <= st.radio);
    const libres = libresHoy(lista);
    const rts = todos.map(x => ({ ...x, r: rating(x.t) })).filter(x => x.r[1] >= 3).sort((a, b) => b.r[0] - a.r[0] || b.r[1] - a.r[1]).slice(0, 5);
    const resenas = todos.flatMap(x => S.reviews(x.t.id).slice(-4).map(r => ({ r, t: x.t }))).filter(x => x.r.texto).sort(() => Math.random() - .5).slice(0, 14);
    const hoyCnt = S.tenants().reduce((a, t) => a + S.bookings(t.id).filter(b => b.inicio.startsWith(S.ymd(new Date()))).length, 0);
    const rProm = todos.length ? (todos.map(x => rating(x.t)[0]).filter(Boolean).reduce((a, b, _, arr) => a + b / arr.length, 0)) : 0;

    /* tarjetas flotantes del héroe, con datos reales */
    const f1 = libres[0], f2 = promos[0], f3 = resenas[0], f4 = dest[0] || lista[0];
    $('#ex-flota', el).innerHTML = `
      ${f1 ? `<div class="fl fl1"><div class="row" style="gap:10px"><span class="fl-ok">${ic('check', 16)}</span><div><div class="b sm">¡Cita confirmada!</div><div class="xs mut">${esc(f1.sv.nombre)} · Hoy ${h12(f1.hora)}</div></div></div><div class="row xs" style="gap:6px;margin-top:8px">${logo(f1.t, 'ex-xs')}${esc(f1.t.nombre)}</div></div>` : ''}
      ${f2 ? `<div class="fl fl2" style="--c:${f2.t.color};--c2:${f2.t.color2}"><span class="ex-pct">-${Math.round((1 - f2.p.precio / f2.p.normal) * 100)}%</span><div class="b" style="margin-top:6px">${esc(f2.p.titulo)}</div><div class="row" style="gap:6px;align-items:baseline"><b style="font-size:22px">${S.money(f2.p.precio)}</b><s class="xs dim">${S.money(f2.p.normal)}</s></div><div class="xs" style="color:var(--bad);font-weight:600">🔥 Quedan ${f2.p.cupos - (f2.p.vendidos || 0)}</div></div>` : ''}
      ${f3 ? `<div class="fl fl3"><div style="color:#F5A623;letter-spacing:2px">${'★'.repeat(f3.r.estrellas)}</div><div class="sm" style="margin-top:4px">“${esc(f3.r.texto)}”</div><div class="xs mut" style="margin-top:4px">${esc((S.client(f3.r.cid)?.nombre || 'Cliente').split(' ')[0])} · ${esc(f3.t.nombre)}</div></div>` : ''}
      <div class="fl fl4"><div class="xs b" style="opacity:.85;letter-spacing:.08em">TU TARJETA</div><div class="fl-st">${Array.from({ length: 6 }, (_, i) => `<i class="${i < 4 ? 'on' : ''}" style="animation-delay:${1 + i * .25}s"></i>`).join('')}</div><div class="xs" style="margin-top:6px">4 de 12 · 🎁 regalo al completarla</div></div>
      ${f4 ? `<div class="fl fl5">${portada(f4.t, 90)}<div style="padding:10px 12px"><div class="row" style="gap:8px">${logo(f4.t, 'ex-xs')}<b class="sm">${esc(f4.t.nombre)}</b></div><div class="xs mut" style="margin-top:2px">${km(f4.d)} · ★ ${rating(f4.t)[0].toFixed(1)}</div></div></div>` : ''}`;
    $('#ex-stats', el).innerHTML = `<div><b data-n="${todos.length}">0</b><span>negocios cerca de ti</span></div><div><b data-n="${libres.length}">0</b><span>horas libres hoy</span></div><div><b>${rProm ? rProm.toFixed(1) : '—'} ★</b><span>calificación promedio</span></div><div><b data-n="${promos.length}">0</b><span>promos con cupos</span></div>`;
    contarN($('#ex-stats', el)); contarN($('#ex-live', el)); const cnt = $('#ex-cnt', el); if (cnt) animarNum(cnt, hoyCnt);
    const mias = misCitas();
    $('#ex-mias', el).innerHTML = mias.length ? `<section style="margin-top:26px"><h2>Lo tuyo</h2><div class="scroll-x" style="margin-top:10px">${mias.map(({ t, b, v }) => v ? `<a class="ex-mia prem" href="#/s/${t.slug}"><span style="font-size:26px">🎁</span><div><div class="b sm">Regalo listo</div><div class="xs">${esc(v.titulo)} · ${esc(t.nombre)}</div></div></a>`
      : `<a class="ex-mia" href="#/s/${t.slug}?cita=${b.id}">${logo(t, '')}<div><div class="b sm">${fechaCorta(b.inicio)} · ${h12(b.inicio.slice(11))}</div><div class="xs mut">${esc(b.items.map(i => S.service(i)?.nombre).join(' + '))} · ${esc(t.nombre)}</div></div><span class="pill ok">${b.estado === 'llegó' ? 'Llegaste' : 'Confirmada'}</span></a>`).join('')}</div></section>` : '';
    $('#ex-cats', el).innerHTML = CATS.map(([k, n, e]) => { const c = k === 'todos' ? todos.length : todos.filter(x => x.t.tipo === k).length; const [a, b] = CATIMG[k]; return `<button class="ex-cat2 tilt ${st.cat === k ? 'on' : ''}" data-cat="${k}" style="--a:${a};--b:${b}"><span class="ex-cat-e">${e}</span><b>${n}</b><span class="xs">${c} cerca</span></button>`; }).join('');
    cuerpo.innerHTML = `
      ${libres.length ? `<section style="margin-top:34px"><div class="row sp"><h2><span class="live-dot"></span> Libre hoy</h2><span class="xs mut">toca y reserva</span></div><div class="scroll-x" style="margin-top:12px">${libres.map(x => `<a class="ex-libre" href="#/s/${x.t.slug}" style="--c:${x.t.color}"><b>${h12(x.hora)}</b><span class="sm">${esc(x.sv.nombre)}</span><span class="xs mut">${esc(x.t.nombre)} · ${S.money(x.sv.precio)}</span></a>`).join('')}</div></section>` : ''}
      ${dest.length ? `<section style="margin-top:34px"><div class="row sp"><h2>Destacados cerca de ti</h2><span class="xs mut" title="Negocios que pagan para salir primero">Anuncio</span></div>
        <div class="scroll-x ex-dest" style="margin-top:12px">${dest.map(x => { const [r, n] = rating(x.t); const pr = S.promos(x.t.id).filter(S.promoDisponible)[0]; const sv = S.services(x.t.id).slice(0, 3); return `<a class="ex-big tilt" href="#/s/${x.t.slug}" data-t="${x.t.id}" data-ad="1">${portada(x.t, 190)}<span class="tag-dest">Destacado</span>
          <div class="ex-big-b">${logo(x.t, 'lg')}<div class="g" style="min-width:0"><div class="b" style="font-size:19px">${esc(x.t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[x.t.tipo] || '')} · ${km(x.d)}${r ? ` · <b style="color:var(--txt)">★ ${r.toFixed(1)}</b> (${n})` : ''}</div></div></div>
          <div class="ex-big-s">${sv.map(z => `<span>${esc(z.nombre)} <b>${S.money(z.precio)}</b></span>`).join('')}</div>${pr ? `<div class="promo-mini" style="margin:0 14px 14px"><span class="xs"><b style="color:${x.t.color}">-${Math.round((1 - pr.precio / pr.normal) * 100)}%</b> ${esc(pr.titulo)} · quedan ${pr.cupos - (pr.vendidos || 0)}</span></div>` : ''}</a>`; }).join('')}</div></section>` : ''}
      ${promos.length ? `<section style="margin-top:34px"><div class="row sp"><h2>🔥 Promos con cupos</h2><span class="xs mut">${promos.length} disponibles</span></div>
        <div class="scroll-x" style="margin-top:12px">${promos.slice(0, 12).map(({ p, t, d }) => { const q = p.cupos - (p.vendidos || 0); return `<a class="ex-promo tilt" href="#/s/${t.slug}?promo=${p.id}" style="--c:${t.color};--c2:${t.color2}"><div class="row sp"><span class="ex-pct">-${Math.round((1 - p.precio / p.normal) * 100)}%</span>${p.vence ? `<span class="ex-reloj" data-vence="${p.vence}">⏱ ${cuenta(p.vence)}</span>` : ''}</div>
          <div class="b" style="margin-top:10px;font-size:16px">${esc(p.titulo)}</div><div class="row xs mut" style="gap:6px;margin-top:3px">${logo(t, 'ex-xs')}${esc(t.nombre)} · ${km(d)}</div>
          <div class="row" style="gap:8px;align-items:baseline;margin-top:10px"><b style="font-size:26px">${S.money(p.precio)}</b><s class="xs dim">${S.money(p.normal)}</s></div>
          <div class="bar-c"><i style="width:${Math.min(100, (p.vendidos || 0) / p.cupos * 100)}%;background:linear-gradient(90deg,${t.color2},${t.color})"></i></div><div class="xs ${q <= 15 ? 'b' : 'mut'}" style="margin-top:6px;${q <= 15 ? 'color:var(--bad)' : ''}">${q <= 15 ? '🔥 ' : ''}Quedan ${q} de ${p.cupos}</div></a>`; }).join('')}</div></section>` : ''}
      ${rts.length ? `<section style="margin-top:34px"><h2>Los mejor calificados</h2><div class="ex-top5" style="margin-top:12px">${rts.map((x, i) => `<a class="ex-rank" href="#/s/${x.t.slug}"><span class="ex-med m${i}">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>${logo(x.t, '')}<div class="g" style="min-width:0"><div class="b sm">${esc(x.t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[x.t.tipo] || '')} · ${km(x.d)}</div></div><div style="text-align:right"><b>${x.r[0].toFixed(1)}</b> <span style="color:#F5A623">★</span><div class="xs mut">${x.r[1]} reseñas</div></div></a>`).join('')}</div></section>` : ''}
      <section style="margin-top:34px" id="ex-mapa-sec"><div class="row sp wrapx" style="gap:10px"><div><h2>Explora en el mapa</h2><p class="mut sm" style="margin:2px 0 0">${lista.length} negocio${lista.length === 1 ? '' : 's'} a menos de ${st.radio} km de ${esc(u.nombre || 'ti')}${st.cat !== 'todos' ? ' · ' + CATS.find(c => c[0] === st.cat)[1] : ''}</p></div>
        <div class="seg">${[3, 5, 10, 25].map(r => `<button class="${r === st.radio ? 'on' : ''}" data-r="${r}">${r} km</button>`).join('')}</div></div>
        <div class="ex-split" style="margin-top:14px">
          <div class="ex-mapa-w"><div id="ex-mapa" class="ex-mapa"><div class="ex-cargando">${ic('globe', 22)} Cargando mapa…</div></div><div id="ex-pop"></div></div>
          <div class="ex-lista">${lista.length ? lista.map(tarjeta).join('') : `<div class="card flat c" style="padding:30px"><h3>No encontramos negocios${st.q ? ` para “${esc(st.q)}”` : ''} a menos de ${st.radio} km</h3><p class="mut sm">Prueba otra categoría o un radio más grande.</p><button class="btn ghost sm" data-r="25">Ver hasta 25 km</button></div>`}</div>
        </div></section>`;
    $('#ex-voces', el).innerHTML = resenas.length ? `<h2 class="c">Lo que dicen los clientes</h2><div class="ex-marq"><div class="ex-marq-in">${[...resenas, ...resenas].map(({ r, t }) => `<div class="ex-voz"><div style="color:#F5A623;letter-spacing:2px">${'★'.repeat(r.estrellas)}</div><p>“${esc(r.texto)}”</p><div class="row xs mut" style="gap:6px">${logo(t, 'ex-xs')}<b style="color:var(--txt)">${esc((S.client(r.cid)?.nombre || 'Cliente').split(' ')[0])}</b> en ${esc(t.nombre)}</div></div>`).join('')}</div></div>` : '';
    tilt(el);
    $$('[data-ad]', cuerpo).forEach(a => anuncioEvento(a.dataset.t, 'v'));
    const box = $('#ex-mapa', cuerpo);
    const fallback = () => { box.innerHTML = mapa({ centro: yo, radio: st.radio, ids: lista.map(x => x.t.id), alto: box.clientHeight || 440 }); pararSvg = animarMapa(box); };
    mapaReal(box, { negocios: lista, centro: yo, yo: ubic() ? yo : null, radioKm: st.radio, zoom: st.radio <= 3 ? 14.2 : st.radio <= 5 ? 13.4 : st.radio <= 10 ? 12.4 : 11, onElegir: (t, d) => mostrar(t, d), onFallo: fallback }).then(m => { mr = m; });
  }
  function mostrar(t, d) {
    const [r, n] = rating(t); const p = prox(t); const pr = S.promos(t.id).filter(S.promoDisponible)[0];
    const pop = $('#ex-pop', cuerpo); pop.innerHTML = `<div class="ex-pop"><button class="ex-x" data-a="cerrarpop">${ic('x', 16)}</button><div class="row">${logo(t, 'lg')}<div class="g"><div class="b" style="font-size:17px">${esc(t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · ${km(d)}</div>${r ? `<div class="sm" style="margin-top:2px">${estrellas(r, 13)} <b>${r.toFixed(1)}</b> <span class="xs mut">(${n} reseñas)</span></div>` : ''}</div></div>
      <div class="row wrapx" style="gap:6px;margin-top:10px">${p ? `<span class="pill ok">${p}</span>` : ''}${pr ? `<span class="pill br">-${Math.round((1 - pr.precio / pr.normal) * 100)}% ${esc(pr.titulo)}</span>` : ''}</div>
      <div class="row" style="margin-top:12px"><a class="btn g" href="#/s/${t.slug}">Reservar</a><a class="btn ghost" target="_blank" href="https://waze.com/ul?ll=${S.geoDe(t)[0]},${S.geoDe(t)[1]}&navigate=yes"><span class="wz">W</span> Waze</a></div></div>`;
    $$('.ex-card', cuerpo).forEach(c => c.classList.toggle('sel', c.dataset.t === t.id));
    const c = $(`.ex-card[data-t="${t.id}"]`, cuerpo); if (c && innerWidth > 1000) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function cambiarUbic() {
    const s = document.createElement('div'); s.className = 'ex-ubic';
    s.innerHTML = `<div class="card"><h3>¿Dónde buscas?</h3><button class="btn w" data-a="gps" style="margin-top:12px">${ic('globe', 17)} Usar mi ubicación</button><div class="field" style="margin-top:12px"><select id="zona-sel"><option value="">…o elige una ciudad</option>${Object.entries(CIUDADES).map(([p, cs]) => `<optgroup label="${esc(p)}">${cs.map(([nm, la, lo]) => `<option value="${la},${lo}">${esc(nm)}</option>`).join('')}</optgroup>`).join('')}</select></div><p class="xs dim">Tu ubicación solo se usa en este celular para mostrarte lo que tienes cerca. No se guarda.</p><button class="btn ghost sm w" data-a="cerrarubic">Cerrar</button></div>`;
    document.body.append(s); const fin = () => s.remove();
    s.onclick = e => { if (e.target === s) return fin(); const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'cerrarubic') fin();
      if (a === 'gps') { if (!navigator.geolocation) return toast('Tu navegador no comparte ubicación', 'globe'); e.target.closest('button').textContent = 'Buscando…';
        navigator.geolocation.getCurrentPosition(p => { sessionStorage.setItem('glow.ubic', JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude, nombre: 'Tu ubicación' })); fin(); pinta(); }, () => { toast('No pudimos ver tu ubicación: elige una ciudad', 'globe'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }); } };
    s.querySelector('#zona-sel').onchange = e => { if (!e.target.value) return; const [la, lo] = e.target.value.split(',').map(Number); sessionStorage.setItem('glow.ubic', JSON.stringify({ lat: la, lng: lo, nombre: e.target.selectedOptions[0].text })); fin(); pinta(); };
  }
  el.onclick = e => {
    const ad = e.target.closest('[data-ad]'); if (ad) anuncioEvento(ad.dataset.t, 'c');
    const sg = e.target.closest('[data-sug]'); if (sg) { $('#q', el).value = sg.dataset.sug; st.q = sg.dataset.sug; pinta(); return $('#ex-mapa-sec', el)?.scrollIntoView({ behavior: 'smooth' }); }
    const x = e.target.closest('[data-cat],[data-r],[data-a]'); if (!x) return;
    if (x.dataset.cat) { st.cat = x.dataset.cat; sessionStorage.setItem('glow.cat', st.cat); pinta(); return $('#ex-mapa-sec', el)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (x.dataset.r) { st.radio = +x.dataset.r; sessionStorage.setItem('glow.radio', st.radio); return pinta(); }
    if (x.dataset.a === 'ubic') return cambiarUbic();
    if (x.dataset.a === 'cerrarpop') { $('#ex-pop', cuerpo).innerHTML = ''; $$('.ex-card', cuerpo).forEach(c => c.classList.remove('sel')); }
  };
  let tq = null; $('#q', el).oninput = e => { clearTimeout(tq); tq = setTimeout(() => { st.q = e.target.value; pinta(); }, 300); };
  pinta();
  const flota = $('#ex-flota', el); const par = e => { if (!flota) return; const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; flota.style.setProperty('--px', x); flota.style.setProperty('--py', y); };
  addEventListener('pointermove', par);
  const itReloj = setInterval(() => $$('[data-vence]', el).forEach(r => r.textContent = '⏱ ' + cuenta(r.dataset.vence)), 30000);
  if (!ubic() && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') navigator.geolocation.getCurrentPosition(p => { sessionStorage.setItem('glow.ubic', JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude, nombre: 'Tu ubicación' })); pinta(); }); }).catch(() => {});
  return () => { mr && mr.quitar(); pararSvg && pararSvg(); clearInterval(itPal); clearInterval(itReloj); removeEventListener('pointermove', par); };
}
