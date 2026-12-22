import * as S from './store.js';
import { $, $$, esc, ic, ini, setBrand, tilt, estrellas, toast, h12 } from './ui.js';
import { mapa, CSS_MAPA, animarMapa, CIUDADES } from './mapa.js';
import { rating, radar } from './mapareal.js';
import { mapaGlow } from './mapaglow.js';

/* Glow para clientes: buscar, explorar en el mapa, destacados (anuncios) y promos con cupos de los negocios cercanos */
const CATS = [['todos', 'Todo', '✦'], ['barberia', 'Barberías', '✂️'], ['salon', 'Salones', '💇'], ['unas', 'Uñas', '💅'], ['spa', 'Spa', '🌿'], ['estetica', 'Estética', '✨']];
/* Estas categorías solo salen en la portada cuando ya hay algún negocio de ese tipo. */
const CATS_MAS = [['pestanas', 'Cejas y pestañas', '👁️'], ['facial', 'Faciales', '🫧'], ['tatuajes', 'Tatuajes', '🖋️'], ['dental', 'Dentistas', '🦷'], ['fisio', 'Fisioterapia', '💪']];
const cats = () => [...CATS, ...CATS_MAS.filter(([k]) => S.tenants().some(t => t.tipo === k))];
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
  let mr = null, pararSvg = null, mrPrev = null;

  const PAL = ['tu corte', 'tus uñas', 'tu masaje', 'tu barba', 'tu facial', 'tu color'];
  el.innerHTML = `
  <header class="top ex-top"><div class="wide in-top">
    <a class="logo" href="#/"><img src="img/glow-logo.png" alt="Glow" style="height:28px;display:block"></a><div class="g"></div>
    <button class="btn ghost sm hide-m" data-a="mapa">${ic('globe', 16)} Mapa</button><a class="btn ghost sm" href="#/negocios">${ic('bolt', 16)} Para negocios</a>
  </div></header>
  <main class="ex" style="padding-bottom:90px">
    <section class="ex-hero2" id="ex-hero"><div class="ex-mesh"><i></i><i></i><i></i><i></i></div><div class="ex-grano"></div><div class="ex-luz"></div><div class="ex-estrellas">${Array.from({ length: 40 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;animation-delay:${(i % 7) * .6}s;--s:${1 + (i % 3)}px"></i>`).join('')}</div>
      <div class="wide ex-v3">
        <span class="ex-live in"><i></i> <b id="ex-cnt">0</b> citas reservadas hoy en Glow</span>
        <h1 class="in2">Reserva <span class="ex-rot"><span id="ex-pal">${PAL[0]}</span></span><br>en segundos.</h1>
        <div class="ai-box in3" id="ai-box"><div class="ai-lbl"><span class="ai-orb"></span> Asistente Glow <span class="ai-tag">IA</span></div>
          <div class="ai-in"><input id="q" autocomplete="off" aria-label="Dime qué buscas"><span class="ai-ph" id="ai-ph"></span><button class="ai-go" data-a="ai" aria-label="Buscar">${ic('next', 20)}</button></div>
          <div class="ai-ej">${['Corte hoy después de las 5', 'Uñas acrílicas mañana', 'Masaje barato cerca', 'La barbería mejor calificada'].map(x => `<button data-ej="${x}">${x}</button>`).join('')}<button class="ex-loc" data-a="ubic">${ic('globe', 14)} <span id="loc-n"></span></button></div>
          <div id="ai-res"></div></div>
      </div>
      <div class="ex-orb-w in4"><div class="ex-orb" id="ex-orb"></div><div class="ex-orb-piso"></div><div class="ex-orb-tip">Arrastra para girar · toca para entrar</div></div>
    </section>
    <div class="wide">
      <div class="ex-stats in" id="ex-stats"></div>
      <section class="rv" style="margin-top:26px"><div class="row sp"><h2>Historias</h2><span class="xs mut">lo nuevo de los negocios cerca</span></div><div class="ex-hist" id="ex-hist"></div></section>
      <div id="ex-mias"></div>
      <section style="margin-top:34px"><div class="row sp"><h2>¿Qué te quieres hacer hoy?</h2></div><div class="ex-cats2" id="ex-cats"></div></section>
      <section class="rv"><button class="ex-mapa-prev" id="ex-mapa-prev" data-a="mapa"></button></section>
      <div id="ex-cuerpo"></div>
      <section style="margin-top:46px"><h2 class="c">Así de fácil</h2><div class="ex-pasos">${[['search', 'Encuentra', 'Busca por servicio o mira el mapa. Ves estrellas reales, precios y horas libres.'], ['cal', 'Reserva', 'Elige profesional y hora en 3 toques. Te llega la confirmación por WhatsApp.'], ['gift', 'Disfruta y gana', 'Cada visita suma un sello. Al completar tu tarjeta, te llevas un regalo.']].map(([i, t, d], n) => `<div class="ex-paso tilt"><div class="ex-pn">${n + 1}</div><div class="ex-pi">${ic(i, 26)}</div><h3>${t}</h3><p class="sm mut">${d}</p></div>`).join('')}</div></section>
      <section style="margin-top:46px" id="ex-voces"></section>
      <section class="ex-negcta" style="margin-top:46px"><div class="ex-mesh suave"><i></i><i></i><i></i></div><div class="ex-negin"><span class="pill" style="background:rgba(255,255,255,.15);color:#fff;border-color:rgba(255,255,255,.25)">Glow para negocios</span><h2>¿Tienes una barbería, salón o spa?</h2><p>Recibe reservas 24/7, cobra con Yappy, fideliza con tarjetas de sellos y aparece aquí, frente a miles de clientes cerca de ti.</p><a class="btn" href="#/negocios" style="background:#fff;color:#0F1420">Conoce Glow para negocios ${ic('next', 16)}</a></div></section>
      <nav class="ex-nav"><a href="#/" data-nav="top">${ic('home', 20)}<span>Inicio</span></a><a href="#/" data-nav="ai">${ic('spark', 20)}<span>Asistente</span></a><a href="#/" data-nav="mapa">${ic('globe', 20)}<span>Mapa</span></a><a href="#/" data-nav="promos">${ic('gift', 20)}<span>Promos</span></a></nav>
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
  const CATIMG = { todos: ['#0F1420', '#3B4256'], barberia: ['#1F2937', '#C8202F'], salon: ['#B8860B', '#F5D77A'], unas: ['#E0218A', '#FF9ACB'], spa: ['#2A9D8F', '#A8E6CF'], estetica: ['#6C63FF', '#C7C3FF'], pestanas: ['#9D4EDD', '#E0AAFF'], facial: ['#3A86A8', '#BDE0EC'], tatuajes: ['#111827', '#6B7280'], dental: ['#1D7FBF', '#A9D8F5'], fisio: ['#2F7D4F', '#B5E2C4'] };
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

  /* ===== Asistente Glow: entiende lo que escribes (servicio, día, hora, precio, cerca, mejor) ===== */
  const SVC_KW = [['corte', /cort|fade|degrad|pelo|cabello/], ['barba', /barba/], ['uñas', /uñ|unas|manicur|pedicur|acr[ií]lic|gel|esmalt/], ['masaje', /masaj|relaj|descontract/], ['facial', /facial|limpieza|hidrafacial|piel/], ['cejas', /ceja|pesta/], ['color', /color|tinte|mechas|balayage|rubio/], ['keratina', /keratin|alisad/], ['depilación', /depil|cera/]];
  function entender(txt) {
    const t = txt.toLowerCase(); const r = { svc: null, re: null, dia: 0, desde: null, hasta: null, max: null, orden: 'cerca', tipo: null };
    for (const [n, re] of SVC_KW) if (re.test(t)) { r.svc = n; r.re = re; break; }
    if (/barber/.test(t)) r.tipo = 'barberia'; else if (/spa\b/.test(t)) r.tipo = 'spa'; else if (/sal[oó]n/.test(t)) r.tipo = 'salon'; else if (/est[eé]tica/.test(t)) r.tipo = 'estetica';
    if (/pasado ma[nñ]ana/.test(t)) r.dia = 2; else if (/ma[nñ]ana/.test(t) && !/en la ma[nñ]ana|por la ma[nñ]ana/.test(t)) r.dia = 1;
    const m = t.match(/(despu[eé]s de las|desde las|a partir de las|a las|tipo|como a las)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
    if (m) { let h = +m[2]; if (!m[4] && h <= 8) h += 12; if (m[4] === 'pm' && h < 12) h += 12; r.desde = h * 60 + (+m[3] || 0); if (/^a las|tipo|como/.test(m[1])) r.hasta = r.desde + 60; }
    else if (/en la tarde|por la tarde/.test(t)) { r.desde = 13 * 60; r.hasta = 18 * 60; } else if (/en la ma[nñ]ana|por la ma[nñ]ana/.test(t)) { r.desde = 8 * 60; r.hasta = 12 * 60; } else if (/noche/.test(t)) r.desde = 17 * 60; else if (/ahora|ya mismo|lo antes/.test(t)) r.desde = -1;
    const p = t.match(/(menos de|hasta|m[aá]ximo|no m[aá]s de)\s*\$?\s*(\d+)/); if (p) r.max = +p[2];
    if (/barat|econ[oó]mic/.test(t)) r.orden = 'precio'; if (/mejor|top|calificad|recomend/.test(t)) r.orden = 'mejor';
    return r;
  }
  function asistente(txt) {
    txt = (txt || '').trim(); const box = $('#ai-box', el), res = $('#ai-res', el); if (!txt) { $('#q', el).focus(); return; }
    const q0 = entender(txt); box.classList.add('abierto');
    res.innerHTML = `<div class="ai-pensando"><span></span><span></span><span></span> Buscando lo mejor para ti…</div>`;
    setTimeout(() => {
      const { lista } = datos(); const ahora = new Date(); const m0 = ahora.getHours() * 60 + ahora.getMinutes();
      const buscar = (off, conHora) => { const dia = S.addDays(ahora, off); const hoy = off === 0; const o = [];
        lista.filter(x => !q0.tipo || x.t.tipo === q0.tipo).forEach(({ t, d }) => {
          const svs = S.services(t.id).filter(sv => !q0.re || q0.re.test((sv.nombre + ' ' + (sv.cat || '')).toLowerCase())).filter(sv => !q0.max || sv.precio <= q0.max);
          svs.slice(0, 3).forEach(sv => { const desde = Math.max(conHora ? (q0.desde > 0 ? q0.desde : 0) : 0, hoy ? m0 + 15 : 0); const sl = S.slots(t.id, [sv.id], null, dia).find(x => S.toMin(x.hora) >= desde && (!conHora || !q0.hasta || S.toMin(x.hora) <= q0.hasta)); if (sl) o.push({ t, d, sv, sl, r: rating(t)[0] }); });
        }); return o; };
      /* si ese día ya no hay espacio, busca el siguiente día con espacio (y avisa) */
      let off = q0.dia, out = buscar(off, true), nota = '';
      const NOMD = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      for (let k = 1; !out.length && k <= 5; k++) { out = buscar(q0.dia + k, true); if (out.length) { off = q0.dia + k; nota = `${q0.dia === 0 ? 'Hoy' : q0.dia === 1 ? 'Mañana' : 'Ese día'} ya no hay espacio${q0.desde > 0 ? ' a esa hora' : ''}. Lo más pronto es el ${NOMD[S.addDays(ahora, off).getDay()]}:`; } }
      if (!out.length) { out = buscar(q0.dia, false); if (out.length) { off = q0.dia; nota = 'A esa hora no hay espacio, pero tengo estas horas:'; } }
      const dia = S.addDays(ahora, off);
      const uno = {}; out = out.filter(x => (uno[x.t.id] = (uno[x.t.id] || 0) + 1) <= 1);
      out.sort(q0.orden === 'precio' ? (a, b) => a.sv.precio - b.sv.precio : q0.orden === 'mejor' ? (a, b) => b.r - a.r || a.d - b.d : (a, b) => a.d - b.d || a.sl.hora.localeCompare(b.sl.hora));
      const DIAS = ['Hoy', 'Mañana', 'Pasado mañana']; const diaTxt = off <= 1 || (off === 2 && !nota) ? DIAS[off] : NOMD[dia.getDay()].replace(/^./, c => c.toUpperCase()) + ' ' + dia.getDate();
      const chips = [q0.svc && `${{ corte: '✂️', barba: '🧔', 'uñas': '💅', masaje: '💆', facial: '✨', cejas: '👁️', color: '🎨', keratina: '💇', 'depilación': '🪒' }[q0.svc] || '✦'} ${q0.svc}`, q0.tipo && '🏠 ' + (S.TIPOS[q0.tipo] || q0.tipo), '📅 ' + DIAS[q0.dia], q0.desde > 0 && `🕔 ${q0.hasta && q0.hasta - q0.desde <= 60 ? 'a las ' : 'desde '}${h12(S.fromMin(q0.desde))}`, q0.desde === -1 && '⚡ lo antes posible', q0.max && `💲 hasta $${q0.max}`, q0.orden === 'precio' && '💸 más barato', q0.orden === 'mejor' && '🏆 mejor calificado', q0.orden === 'cerca' && '📍 más cerca'].filter(Boolean);
      res.innerHTML = `<div class="ai-res"><div class="row sp"><div class="ai-ent">${chips.map(c => `<span>${esc(c)}</span>`).join('')}</div><button class="ex-x" data-a="aicerrar" style="position:static">${ic('x', 15)}</button></div>
        ${out.length ? `<div class="xs" style="opacity:.85;margin:10px 0 8px">${nota || `Encontré ${out.length} opci${out.length > 1 ? 'ones' : 'ón'} para ti:`}</div><div class="ai-lista">${out.slice(0, 6).map((x, i) => `<a class="ai-op" style="--c:${x.t.color};--c2:${x.t.color2};animation-delay:${i * .07}s" href="#/s/${x.t.slug}?svc=${x.sv.id}&dia=${S.ymd(dia)}&hora=${x.sl.hora}&pro=${x.sl.staffId}">
          ${i === 0 ? '<span class="ai-best">✦ Mejor opción</span>' : ''}<div class="row" style="gap:10px">${logo(x.t, '')}<div class="g" style="min-width:0"><div class="b sm">${esc(x.sv.nombre)} · ${S.money(x.sv.precio)}</div><div class="xs" style="opacity:.75">${esc(x.t.nombre)} · ${km(x.d)}${x.r ? ' · ★ ' + x.r.toFixed(1) : ''}</div></div></div>
          <div class="ai-hora"><b>${diaTxt} ${h12(x.sl.hora)}</b><span>con ${esc(S.member(x.sl.staffId)?.nombre || '')}</span><span class="ai-cta">Reservar ${ic('next', 14)}</span></div></a>`).join('')}</div>`
        : `<p class="sm" style="margin:12px 0 4px">No encontré espacios con eso${q0.desde ? ' a esa hora' : ''}. Prueba otro día, otra hora o un radio más grande.</p>`}</div>`;
    }, 650);
  }

  /* ===== Órbita 3D de negocios en el héroe: gira sola, se arrastra y se toca ===== */
  let orbStop = null;
  function orbita(lista) {
    const o = $('#ex-orb', el); if (!o) return; orbStop && orbStop();
    const xs = lista.slice(0, 12); const n = Math.max(xs.length, 1); const w = innerWidth < 700 ? 150 : 210; const R = Math.max(w * n / (2 * Math.PI) * 1.12, innerWidth < 700 ? 230 : 380);
    o.style.setProperty('--w', w + 'px');
    o.innerHTML = `<div class="ex-ring" id="ex-ring">${xs.map(({ t, d }, i) => { const [r] = rating(t); const pr = S.promos(t.id).filter(S.promoDisponible)[0]; return `<a class="ex-oc" href="#/s/${t.slug}" style="transform:rotateY(${i * 360 / n}deg) translateZ(${R}px);--c:${t.color};--c2:${t.color2}">${portada(t, innerWidth < 700 ? 74 : 104)}<div class="ex-oc-b">${logo(t, 'ex-oc-l')}<div class="b" style="font-size:13px;line-height:1.2">${esc(t.nombre)}</div><div class="xs" style="opacity:.75">${r ? '★ ' + r.toFixed(1) + ' · ' : ''}${km(d)}</div>${pr ? `<span class="ex-oc-p">-${Math.round((1 - pr.precio / pr.normal) * 100)}% ${esc(pr.titulo)}</span>` : ''}</div></a>`; }).join('')}</div>`;
    const ring = o.querySelector('#ex-ring'); let ang = 0, vel = .12, arr = false, lx = 0, mov = 0, raf;
    const loop = () => { if (!arr) { ang += vel; vel += (.12 - vel) * .02; } ring.style.transform = `translateZ(-${R}px) rotateX(-6deg) rotateY(${ang}deg)`; raf = requestAnimationFrame(loop); };
    const down = e => { arr = true; lx = e.clientX; mov = 0; o.setPointerCapture?.(e.pointerId); };
    const move = e => { if (!arr) return; const dx = e.clientX - lx; lx = e.clientX; mov += Math.abs(dx); ang += dx * .25; vel = dx * .25; };
    const up = () => { arr = false; };
    o.onpointerdown = down; o.onpointermove = move; o.onpointerup = up; o.onpointercancel = up; o.onclick = e => { if (mov > 6) { e.preventDefault(); e.stopPropagation(); } };
    raf = requestAnimationFrame(loop); orbStop = () => cancelAnimationFrame(raf);
  }

  /* ===== Historias: lo nuevo de cada negocio, a pantalla completa ===== */
  let histT = null, histOn = null;
  const cerrarHist = () => { clearTimeout(histT); histOn && histOn.remove(); histOn = null; };
  let histLista = [];
  function historias(todos) {
    histLista = todos.slice().sort((a, b) => (S.destacado(b.t) - S.destacado(a.t)) || a.d - b.d).slice(0, 12);
    let vistos = []; try { vistos = JSON.parse(sessionStorage.getItem('glow.hist') || '[]'); } catch (e) {}
    $('#ex-hist', el).innerHTML = histLista.map(({ t }, i) => `<button class="ex-h ${vistos.includes(t.id) ? 'visto' : ''}" data-hist="${i}" style="--c:${t.color};--c2:${t.color2}"><span class="ex-h-ring">${logo(t, 'ex-h-av')}</span><span class="xs">${esc(t.nombre.split(' ').slice(0, 2).join(' '))}</span>${S.destacado(t) ? '<i class="ex-h-ad">Destacado</i>' : ''}</button>`).join('');
  }
  function slidesDe(t) {
    const [r, n] = rating(t); const pr = S.promos(t.id).filter(S.promoDisponible); const sv = S.services(t.id).slice(0, 4); const rv = S.reviews(t.id).filter(x => x.texto).slice(-1)[0];
    const out = [`<div class="hs-c">${logo(t, 'hs-logo')}<div class="hs-t">${esc(t.nombre)}</div><div class="hs-s">${esc(S.TIPOS[t.tipo] || '')} · ${esc((t.zona || '').split(',')[0])}</div>${r ? `<div class="hs-big">★ ${r.toFixed(1)}</div><div class="hs-s">${n} reseñas verificadas</div>` : ''}</div>`];
    pr.slice(0, 2).forEach(p => out.push(`<div class="hs-c"><div class="hs-pct">-${Math.round((1 - p.precio / p.normal) * 100)}%</div><div class="hs-t">${esc(p.titulo)}</div><div class="hs-big">${S.money(p.precio)} <s style="font-size:22px;opacity:.6">${S.money(p.normal)}</s></div><div class="hs-s">🔥 Quedan ${p.cupos - (p.vendidos || 0)} de ${p.cupos}</div><a class="hs-btn" href="#/s/${t.slug}?promo=${p.id}">Comprar cupón</a></div>`));
    if (sv.length) out.push(`<div class="hs-c"><div class="hs-t">Lo que más piden</div><div class="hs-lista">${sv.map(x => `<div><span>${esc(x.nombre)}</span><b>${S.money(x.precio)}</b></div>`).join('')}</div></div>`);
    if (rv) out.push(`<div class="hs-c"><div style="font-size:30px;color:#FFD166;letter-spacing:4px">${'★'.repeat(rv.estrellas)}</div><div class="hs-q">“${esc(rv.texto)}”</div><div class="hs-s">${esc((S.client(rv.cid)?.nombre || 'Cliente').split(' ')[0])}, cliente verificado</div></div>`);
    return out;
  }
  function abrirHist(idx) {
    cerrarHist(); let bi = idx, si = 0;
    const v = document.createElement('div'); v.className = 'hs-veil'; document.body.append(v); histOn = v;
    const marcar = t => { let vs = []; try { vs = JSON.parse(sessionStorage.getItem('glow.hist') || '[]'); } catch (e) {} if (!vs.includes(t.id)) { vs.push(t.id); sessionStorage.setItem('glow.hist', JSON.stringify(vs)); } $(`.ex-h[data-hist="${bi}"]`, el)?.classList.add('visto'); };
    const ver = () => { const x = histLista[bi]; if (!x) return cerrarHist(); const t = x.t; const sl = slidesDe(t); if (si >= sl.length) { bi++; si = 0; return ver(); } if (si < 0) { bi = Math.max(0, bi - 1); si = 0; return ver(); }
      marcar(t); if (S.destacado(t)) anuncioEvento(t.id, 'v');
      v.innerHTML = `<div class="hs" style="--c:${t.color};--c2:${t.color2}"><div class="hs-bg pat-${t.tipo}"></div><div class="hs-barras">${sl.map((_, i) => `<i class="${i < si ? 'ok' : i === si ? 'va' : ''}"><b></b></i>`).join('')}</div>
        <div class="hs-top">${logo(t, 'ex-xs')}<b class="sm">${esc(t.nombre)}</b>${S.destacado(t) ? '<span class="hs-ad">Destacado</span>' : ''}<button class="hs-x" data-hx>${ic('x', 18)}</button></div>
        <div class="hs-slide" data-k="${si}">${sl[si]}</div><button class="hs-prev" data-hp></button><button class="hs-next" data-hn></button>
        <a class="hs-res" href="#/s/${t.slug}" ${S.destacado(t) ? `data-adc="${t.id}"` : ''}>Reservar en ${esc(t.nombre)} ${ic('next', 16)}</a></div>`;
      clearTimeout(histT); histT = setTimeout(() => { si++; ver(); }, 4500); };
    v.onclick = e => { if (e.target.closest('[data-hx]') || e.target === v) return cerrarHist(); if (e.target.closest('[data-hn]')) { si++; return ver(); } if (e.target.closest('[data-hp]')) { si--; return ver(); }
      const a = e.target.closest('a'); if (a) { if (a.dataset.adc) anuncioEvento(a.dataset.adc, 'c'); cerrarHist(); } };
    let y0 = null; v.ontouchstart = e => { y0 = e.touches[0].clientY; }; v.ontouchend = e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 90) cerrarHist(); y0 = null; };
    ver();
  }

  function pinta() {
    const { u, yo, lista, dest, promos } = datos();
    $('#loc-n', el).textContent = innerWidth < 640 ? (u.nombre || 'Aquí').split(' ').slice(-1)[0] : (u.nombre || 'Tu ubicación');
    mr && mr.quitar(); mr = null; pararSvg && pararSvg(); pararSvg = null; mrPrev && mrPrev.quitar(); mrPrev = null;
    const todos = S.tenants().filter(t => t.estado === 'activo').map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(x => x.d <= st.radio);
    const libres = libresHoy(lista);
    const rts = todos.map(x => ({ ...x, r: rating(x.t) })).filter(x => x.r[1] >= 3).sort((a, b) => b.r[0] - a.r[0] || b.r[1] - a.r[1]).slice(0, 5);
    const resenas = todos.flatMap(x => S.reviews(x.t.id).slice(-4).map(r => ({ r, t: x.t }))).filter(x => x.r.texto).sort(() => Math.random() - .5).slice(0, 14);
    const hoyCnt = S.tenants().reduce((a, t) => a + S.bookings(t.id).filter(b => b.inicio.startsWith(S.ymd(new Date()))).length, 0);
    const rProm = todos.length ? (todos.map(x => rating(x.t)[0]).filter(Boolean).reduce((a, b, _, arr) => a + b / arr.length, 0)) : 0;

    orbita(lista.length ? lista : todos); historias(todos);
    $('#ex-stats', el).innerHTML = `<div><b data-n="${todos.length}">0</b><span>negocios cerca de ti</span></div><div><b data-n="${todos.reduce((a, x) => a + S.reviews(x.t.id).length, 0)}">0</b><span>reseñas verificadas</span></div><div><b>${rProm ? rProm.toFixed(1) : '—'} ★</b><span>calificación promedio</span></div><div><b data-n="${promos.length}">0</b><span>promos con cupos</span></div>`;
    contarN($('#ex-stats', el)); contarN($('#ex-live', el)); const cnt = $('#ex-cnt', el); if (cnt) { $('.ex-live', el).style.display = hoyCnt ? '' : 'none'; animarNum(cnt, hoyCnt); }
    const mias = misCitas();
    $('#ex-mias', el).innerHTML = mias.length ? `<section style="margin-top:26px"><h2>Lo tuyo</h2><div class="scroll-x" style="margin-top:10px">${mias.map(({ t, b, v }) => v ? `<a class="ex-mia prem" href="#/s/${t.slug}"><span style="font-size:26px">🎁</span><div><div class="b sm">Regalo listo</div><div class="xs">${esc(v.titulo)} · ${esc(t.nombre)}</div></div></a>`
      : `<a class="ex-mia" href="#/s/${t.slug}?cita=${b.id}">${logo(t, '')}<div><div class="b sm">${fechaCorta(b.inicio)} · ${h12(b.inicio.slice(11))}</div><div class="xs mut">${esc(b.items.map(i => S.service(i)?.nombre).join(' + '))} · ${esc(t.nombre)}</div></div><span class="pill ok">${b.estado === 'llegó' ? 'Llegaste' : 'Confirmada'}</span></a>`).join('')}</div></section>` : '';
    $('#ex-cats', el).innerHTML = cats().map(([k, n, e]) => { const c = k === 'todos' ? todos.length : todos.filter(x => x.t.tipo === k).length; const [a, b] = CATIMG[k]; return `<button class="ex-cat2 tilt ${st.cat === k ? 'on' : ''}" data-cat="${k}" style="--a:${a};--b:${b}"><span class="ex-cat-e">${e}</span><b>${n}</b><span class="xs">${c} cerca</span></button>`; }).join('');
    cuerpo.innerHTML = `
      ${dest.length ? `<section style="margin-top:34px"><div class="row sp"><h2>Destacados cerca de ti</h2><span class="xs mut" title="Negocios que pagan para salir primero">Anuncio</span></div>
        <div class="scroll-x ex-dest" style="margin-top:12px">${dest.map(x => { const [r, n] = rating(x.t); const pr = S.promos(x.t.id).filter(S.promoDisponible)[0]; const sv = S.services(x.t.id).slice(0, 3); return `<a class="ex-big tilt" href="#/s/${x.t.slug}" data-t="${x.t.id}" data-ad="1">${portada(x.t, 190)}<span class="tag-dest">Destacado</span>
          <div class="ex-big-b">${logo(x.t, 'lg')}<div class="g" style="min-width:0"><div class="b" style="font-size:19px">${esc(x.t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[x.t.tipo] || '')} · ${km(x.d)}${r ? ` · <b style="color:var(--txt)">★ ${r.toFixed(1)}</b> (${n})` : ''}</div></div></div>
          <div class="ex-big-s">${sv.map(z => `<span>${esc(z.nombre)} <b>${S.money(z.precio)}</b></span>`).join('')}</div>${pr ? `<div class="promo-mini" style="margin:0 14px 14px"><span class="xs"><b style="color:${x.t.color}">-${Math.round((1 - pr.precio / pr.normal) * 100)}%</b> ${esc(pr.titulo)} · quedan ${pr.cupos - (pr.vendidos || 0)}</span></div>` : ''}</a>`; }).join('')}</div></section>` : ''}
      ${promos.length ? `<section style="margin-top:34px" id="ex-promos"><div class="row sp"><h2>🔥 Promos con cupos</h2><span class="xs mut">${promos.length} disponibles</span></div>
        <div class="scroll-x" style="margin-top:12px">${promos.slice(0, 12).map(({ p, t, d }) => { const q = p.cupos - (p.vendidos || 0); return `<a class="ex-promo tilt" href="#/s/${t.slug}?promo=${p.id}" style="--c:${t.color};--c2:${t.color2}"><div class="row sp"><span class="ex-pct">-${Math.round((1 - p.precio / p.normal) * 100)}%</span>${p.vence ? `<span class="ex-reloj" data-vence="${p.vence}">⏱ ${cuenta(p.vence)}</span>` : ''}</div>
          <div class="b" style="margin-top:10px;font-size:16px">${esc(p.titulo)}</div><div class="row xs mut" style="gap:6px;margin-top:3px">${logo(t, 'ex-xs')}${esc(t.nombre)} · ${km(d)}</div>
          <div class="row" style="gap:8px;align-items:baseline;margin-top:10px"><b style="font-size:26px">${S.money(p.precio)}</b><s class="xs dim">${S.money(p.normal)}</s></div>
          <div class="bar-c"><i style="width:${Math.min(100, (p.vendidos || 0) / p.cupos * 100)}%;background:linear-gradient(90deg,${t.color2},${t.color})"></i></div><div class="xs ${q <= 15 ? 'b' : 'mut'}" style="margin-top:6px;${q <= 15 ? 'color:var(--bad)' : ''}">${q <= 15 ? '🔥 ' : ''}Quedan ${q} de ${p.cupos}</div></a>`; }).join('')}</div></section>` : ''}
      ${rts.length ? `<section style="margin-top:34px"><h2>Los mejor calificados</h2><div class="ex-top5" style="margin-top:12px">${rts.map((x, i) => `<a class="ex-rank" href="#/s/${x.t.slug}"><span class="ex-med m${i}">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>${logo(x.t, '')}<div class="g" style="min-width:0"><div class="b sm">${esc(x.t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[x.t.tipo] || '')} · ${km(x.d)}</div></div><div style="text-align:right"><b>${x.r[0].toFixed(1)}</b> <span style="color:#F5A623">★</span><div class="xs mut">${x.r[1]} reseñas</div></div></a>`).join('')}</div></section>` : ''}
      <section style="margin-top:34px" id="ex-mapa-sec"><div class="row sp wrapx" style="gap:10px"><div><h2>Cerca de ti</h2><p class="mut sm" style="margin:2px 0 0">${lista.length} negocio${lista.length === 1 ? '' : 's'} a menos de ${st.radio} km de ${esc(u.nombre || 'ti')}${st.cat !== 'todos' ? ' · ' + cats().find(c => c[0] === st.cat)?.[1] : ''}</p></div>
        <div class="seg">${[3, 5, 10, 25].map(r => `<button class="${r === st.radio ? 'on' : ''}" data-r="${r}">${r} km</button>`).join('')}</div></div>
        <div class="ex-lista" style="margin-top:14px">${lista.length ? lista.map(tarjeta).join('') : `<div class="card flat c" style="padding:30px"><h3>No encontramos negocios a menos de ${st.radio} km</h3><p class="mut sm">Prueba otra categoría o un radio más grande.</p><button class="btn ghost sm" data-r="25">Ver hasta 25 km</button></div>`}</div></section>`;
    $('#ex-voces', el).innerHTML = resenas.length ? `<h2 class="c">Lo que dicen los clientes</h2><div class="ex-marq"><div class="ex-marq-in">${[...resenas, ...resenas].map(({ r, t }) => `<div class="ex-voz"><div style="color:#F5A623;letter-spacing:2px">${'★'.repeat(r.estrellas)}</div><p>“${esc(r.texto)}”</p><div class="row xs mut" style="gap:6px">${logo(t, 'ex-xs')}<b style="color:var(--txt)">${esc((S.client(r.cid)?.nombre || 'Cliente').split(' ')[0])}</b> en ${esc(t.nombre)}</div></div>`).join('')}</div></div>` : '';
    tilt(el);
    $$('[data-ad]', cuerpo).forEach(a => anuncioEvento(a.dataset.t, 'v'));
    /* vista previa animada del mapa (abre el mapa a pantalla completa) */
    const prev = $('#ex-mapa-prev', el); if (prev) { prev.innerHTML = `<div class="mp-svg" id="mp-radar"></div><div class="mp-cap"><div><span class="ex-live" style="background:rgba(15,20,32,.75);color:#fff;border:0"><i></i> En vivo</span><h2>El mapa de Glow</h2><p>${lista.length} negocios cerca con su estrella, promos y horas libres. Toca un pin y reserva.</p></div><span class="btn">${ic('globe', 17)} Abrir el mapa</span></div>`; const mini = prev.querySelector('#mp-radar'); mapaGlow(mini, { negocios: lista.slice(0, 14), centro: yo, zoom: st.radio <= 5 ? 13.2 : st.radio <= 10 ? 12.2 : 11, yo: ubic() ? yo : null, radioKm: st.radio, estatico: true }).then(x => { mrPrev = x; }); }
  }
  /* ===== Mapa a pantalla completa: mapa 3D + tarjetas abajo sincronizadas (desliza y el mapa vuela) ===== */
  function abrirMapa(modo = 'cerca') {
    const d0 = datos(); const yo = d0.yo;
    /* si hay pocos negocios cerca, amplía el radio solo (y lo avisa); "Todo Panamá" muestra todos */
    let lista = d0.lista, radioV = st.radio, aviso = '';
    if (modo === 'cerca' && lista.length < 5) { for (const r of [25, 50, 120]) { const l2 = S.tenants().filter(t => t.estado === 'activo' && (st.cat === 'todos' || t.tipo === st.cat)).map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(x => x.d <= r).sort((a, b) => a.d - b.d); if (l2.length > lista.length) { lista = l2; radioV = r; } if (l2.length >= 5) break; } if (radioV !== st.radio) aviso = `Solo ${d0.lista.length} a ${st.radio} km · te muestro hasta ${radioV} km`; }
    if (modo === 'pais') { lista = S.tenants().filter(t => t.estado === 'activo' && (st.cat === 'todos' || t.tipo === st.cat)).map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).sort((a, b) => a.d - b.d); radioV = 0; }
    lista.forEach(x => x.dest = S.destacado(x.t));
    const v = document.createElement('div'); v.className = 'mp-full';
    v.innerHTML = `<div class="mp-map" id="mp-map"><div class="ex-cargando">${ic('globe', 22)} Cargando mapa…</div></div>
      <div class="mp-top"><button class="mp-b" data-mp="cerrar">${ic('back', 18)}</button><div class="mp-modo"><button class="${modo === 'cerca' ? 'on' : ''}" data-mpm="cerca">📍 Cerca de mí</button><button class="${modo === 'pais' ? 'on' : ''}" data-mpm="pais">🗺️ Todo Panamá</button></div></div>
      <div class="mp-top2"><div class="mp-chips">${cats().map(([k, n, e]) => `<button class="${st.cat === k ? 'on' : ''}" data-mpcat="${k}">${e} ${n}</button>`).join('')}</div>${aviso ? `<div class="mp-aviso">${esc(aviso)}</div>` : ''}<div class="mp-aviso" style="background:#0F1420;color:#fff">${lista.length} negocio${lista.length === 1 ? '' : 's'}</div></div>
      <div class="mp-cards" id="mp-cards">${lista.map(({ t, d, dest }, i) => { const [r, n] = rating(t); const p = prox(t); const pr = S.promos(t.id).filter(S.promoDisponible)[0]; return `<div class="mp-card ${i === 0 ? 'on' : ''}" data-i="${i}">${portada(t, 86)}${dest ? '<span class="tag-dest">Destacado</span>' : ''}<div class="mp-cb">${logo(t, 'ex-logo')}<div class="g" style="min-width:0"><div class="b">${esc(t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · ${km(d)}${r ? ` · <b style="color:var(--txt)">★ ${r.toFixed(1)}</b> (${n})` : ''}</div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${p ? `<span class="pill ok">${p}</span>` : ''}${pr ? `<span class="pill br">-${Math.round((1 - pr.precio / pr.normal) * 100)}%</span>` : ''}</div></div></div><div class="row mp-acc"><a class="btn sm g" href="#/s/${t.slug}">Reservar</a><a class="btn ghost sm" target="_blank" href="https://waze.com/ul?ll=${S.geoDe(t)[0]},${S.geoDe(t)[1]}&navigate=yes"><span class="wz">W</span></a></div></div>`; }).join('') || '<div class="mp-card"><div class="mp-cb" style="padding:16px">No hay negocios en esta categoría.</div></div>'}</div>`;
    document.body.append(v); document.body.style.overflow = 'hidden'; let m = null, svg = null;
    const box = v.querySelector('#mp-map'), cards = v.querySelector('#mp-cards');
    const cerrar = () => { m && m.quitar(); svg && svg(); v.remove(); document.body.style.overflow = ''; v._pop && removeEventListener('popstate', v._pop); };
    const marcar = i => { cards.querySelectorAll('.mp-card').forEach(c => c.classList.toggle('on', +c.dataset.i === i)); };
    const ir = i => { const c = cards.querySelector(`[data-i="${i}"]`); c && c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); marcar(i); };
    const pais = modo === 'pais';
    mapaGlow(box, { negocios: lista, centro: pais ? [8.6, -80.1] : yo, yo: ubic() ? yo : null, radioKm: pais ? 0 : radioV, zoom: pais ? 7.5 : radioV <= 5 ? 13.4 : radioV <= 10 ? 12.4 : radioV <= 25 ? 11 : 9.4, vista: pais ? 'pais' : null, onElegir: t => ir(lista.findIndex(x => x.t === t)) }).then(x => { m = x; if (m && lista[0] && !pais) setTimeout(() => {}, 0); });
    let tsc = null; cards.onscroll = () => { clearTimeout(tsc); tsc = setTimeout(() => { const r = cards.getBoundingClientRect(); const cx = r.left + r.width / 2; let best = 0, bd = 1e9; cards.querySelectorAll('.mp-card[data-i]').forEach(c => { const b = c.getBoundingClientRect(); const dd = Math.abs(b.left + b.width / 2 - cx); if (dd < bd) { bd = dd; best = +c.dataset.i; } }); marcar(best); if (m && lista[best]) m.volar(lista[best].t); }, 140); };
    v.onclick = e => { if (e.target.closest('[data-mp=cerrar]')) { if (history.state?.mapa) history.back(); else cerrar(); return; } const mm = e.target.closest('[data-mpm]'); if (mm) { cerrar(); return abrirMapa(mm.dataset.mpm); } const c = e.target.closest('[data-mpcat]'); if (c) { st.cat = c.dataset.mpcat; sessionStorage.setItem('glow.cat', st.cat); cerrar(); pinta(); return abrirMapa(modo); } if (e.target.closest('a')) cerrar(); };
    if (!history.state?.mapa) history.pushState({ mapa: 1 }, ''); const pop = () => { cerrar(); }; addEventListener('popstate', pop); v._pop = pop;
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
    const nv = e.target.closest('[data-nav]'); if (nv) { e.preventDefault(); const k = nv.dataset.nav; if (k === 'top') scrollTo({ top: 0, behavior: 'smooth' }); if (k === 'ai') { $('#ai-box', el).scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('#q', el).focus(), 500); } if (k === 'mapa') abrirMapa(); if (k === 'promos') ($('#ex-promos', el) || $('#ex-mapa-sec', el))?.scrollIntoView({ behavior: 'smooth' }); return; }
    const ej = e.target.closest('[data-ej]'); if (ej) { $('#q', el).value = ej.dataset.ej; return asistente(ej.dataset.ej); }
    const hs = e.target.closest('[data-hist]'); if (hs) return abrirHist(+hs.dataset.hist);
    if (e.target.closest('[data-a=ai]')) return asistente($('#q', el).value);
    if (e.target.closest('[data-a=aicerrar]')) { $('#ai-res', el).innerHTML = ''; $('#ai-box', el).classList.remove('abierto'); return; }
    const x = e.target.closest('[data-cat],[data-r],[data-a]'); if (!x) return;
    if (x.dataset.cat) { st.cat = x.dataset.cat; sessionStorage.setItem('glow.cat', st.cat); pinta(); return $('#ex-mapa-sec', el)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (x.dataset.r) { st.radio = +x.dataset.r; sessionStorage.setItem('glow.radio', st.radio); return pinta(); }
    if (x.dataset.a === 'ubic') return cambiarUbic();
    if (x.dataset.a === 'mapa') return abrirMapa();
    if (x.dataset.a === 'cerrarpop') { $('#ex-pop', cuerpo).innerHTML = ''; $$('.ex-card', cuerpo).forEach(c => c.classList.remove('sel')); }
  };
  $('#q', el).onkeydown = e => { if (e.key === 'Enter') asistente(e.target.value); };
  pinta();
  const hero = $('#ex-hero', el); const par = e => { if (!hero) return; const r = hero.getBoundingClientRect(); hero.style.setProperty('--mx', (e.clientX - r.left) + 'px'); hero.style.setProperty('--my', (e.clientY - r.top) + 'px'); };
  addEventListener('pointermove', par);
  /* aparecer al hacer scroll */
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('vis'); io.unobserve(x.target); } }), { threshold: .12 });
  const observar = () => $$('.rv:not(.vis), #ex-cuerpo > section, #ex-voces, .ex-pasos, .ex-negcta', el).forEach(x => { x.classList.add('rv'); io.observe(x); });
  observar(); new MutationObserver(observar).observe(cuerpo, { childList: true });
  /* el placeholder del asistente se escribe solo */
  const EJ = ['Quiero un corte hoy después de las 5…', 'Uñas acrílicas para mañana…', 'Un masaje barato cerca de mí…', 'Diseño de barba en la tarde…', 'La barbería mejor calificada…'];
  let ei = 0, ec = 0, borrando = false; const ph = $('#ai-ph', el);
  const itPh = setInterval(() => { if (!ph) return; const q0 = $('#q', el); ph.style.display = q0.value || document.activeElement === q0 ? 'none' : ''; const w = EJ[ei]; if (!borrando) { ec++; if (ec > w.length + 18) borrando = true; } else { ec -= 2; if (ec <= 0) { borrando = false; ec = 0; ei = (ei + 1) % EJ.length; } } ph.textContent = w.slice(0, Math.min(ec, w.length)); }, 55);
  const itReloj = setInterval(() => $$('[data-vence]', el).forEach(r => r.textContent = '⏱ ' + cuenta(r.dataset.vence)), 30000);
  if (!ubic() && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') navigator.geolocation.getCurrentPosition(p => { sessionStorage.setItem('glow.ubic', JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude, nombre: 'Tu ubicación' })); pinta(); }); }).catch(() => {});
  return () => { mr && mr.quitar(); pararSvg && pararSvg(); clearInterval(itPal); clearInterval(itReloj); clearInterval(itPh); io.disconnect(); orbStop && orbStop(); cerrarHist(); removeEventListener('pointermove', par); };
}
