import * as AYU from './ayuda.js';
import * as S from './store.js';
import { OFICIOS, icoTipo } from './oficios.js';
import { img3d } from './tres.js';
import { $, $$, esc, ic, ini, setBrand, tilt, estrellas, toast, h12, wa } from './ui.js';
import { mapa, CSS_MAPA, animarMapa, CIUDADES } from './mapa.js';
import * as MK from './mercado.js';
const rating = MK.nota;
import { mapaVivo, LLAMA } from './mapavivo.js';
import * as M from './mio.js';
import { hace } from './miglow.js';
import { pedir } from './pedir.js';
import { abrir as apurado } from './apurado.js';

/* Glow para clientes: buscar, explorar en el mapa, destacados (anuncios) y promos con cupos de los negocios cercanos */
const BASE = ['barberia', 'salon', 'unas'];
/* Las demás categorías solo salen cuando ya hay algún negocio de ese tipo. */
const cats = () => [['todos', 'Todo'], ...Object.entries(OFICIOS).filter(([k]) => (!MK.lanzado() && BASE.includes(k)) || MK.visibles().some(t => t.tipo === k)).map(([k, o]) => [k, o.n])];
const CENTRO_DEF = { lat: 8.993, lng: -79.515, nombre: 'Ciudad de Panamá' };

/* anuncios: vistas y clics de cada destacado (se ven en el panel de Glow) */
export function anuncioEvento(tid, tipo) {
  try { const k = 'glow.ads'; const a = JSON.parse(localStorage.getItem(k) || '{}'); const x = a[tid] = a[tid] || { v: 0, c: 0 };
    if (tipo === 'v') { const ss = 'glow.adv.' + tid; if (sessionStorage.getItem(ss)) return; sessionStorage.setItem(ss, 1); }
    x[tipo]++; localStorage.setItem(k, JSON.stringify(a)); } catch (e) {}
}

export function render(el) {
  setBrand(null); document.title = 'Glow · Reserva en barberías, salones y spas';
  const st = { cat: sessionStorage.getItem('glow.cat') || 'todos', q: '', get radio() { return +sessionStorage.getItem('glow.radio') || MK.radioInicial(); }, set radio(v) { sessionStorage.setItem('glow.radio', v); }, sel: null, f: new Set(JSON.parse(sessionStorage.getItem('glow.filtros') || '[]')), orden: sessionStorage.getItem('glow.orden') || 'cerca' };
  const ubic = () => { try { return JSON.parse(sessionStorage.getItem('glow.ubic')); } catch (e) { return null; } };
  let mr = null, pararSvg = null, mrPrev = null;

  const PAL = ['tu corte', 'tus uñas', 'tu masaje', 'tu barba', 'tu facial', 'tu color'];
  const cerca = (r, n) => r >= MK.TODO ? 'en Panamá' : `a menos de ${r} km${n ? ' de ' + esc(n) : ''}`;
  el.innerHTML = `
  <header class="top ex-top"><div class="wide in-top">
    <a class="logo nv-logo" href="#/"><img src="img/glow-logo.png" alt="Glow" style="height:28px;display:block"></a><div class="g"></div>
    <button class="btn ghost sm hide-m" data-a="mapa">${ic('globe', 16)} Mapa</button><a class="btn ghost sm" href="#/mio">${ic('wallet', 16)} Mi Glow</a>
  </div></header>
  <main class="ex" style="padding-bottom:90px">
    <section class="ex-hero2" id="ex-hero">
      <div class="wide ex-v3">
        <nav class="gsw" aria-label="¿Qué buscas en Glow?"><a href="#/" aria-current="page">Reservar</a><a href="../">Tengo un negocio</a></nav>
        <h1>Tu cita, sin llamar.</h1>
        <p class="ex-sub">Barberías, salones, clínicas, cafeterías, mascotas y más. Mira precios y horarios, y reserva en 3 toques.</p>
        <div class="ai-box in3" id="ai-box"><div class="ai-lbl">Escribe qué necesitas, como se lo dirías a un amigo</div>
          <div class="ai-in"><input id="q" autocomplete="off" aria-label="Dime qué buscas"><span class="ai-ph" id="ai-ph"></span><button class="ai-go" data-a="ai" aria-label="Buscar">${ic('next', 20)}</button></div>
          <div class="ai-ej"><button class="ap-b" data-a="apurado">${ic('bolt', 15)} Voy apurado</button>${['Corte hoy después de las 5', 'Uñas acrílicas mañana', 'Masaje barato cerca', 'La barbería mejor calificada'].map(x => `<button data-ej="${x}">${x}</button>`).join('')}<button class="ex-loc" data-a="ubic">${ic('globe', 14)} <span id="loc-n"></span></button></div>
          <div id="ai-res"></div></div>
      </div>
      <div class="wide"><div class="ex-cats2" id="ex-cats"></div><div class="ex-orb" id="ex-orb"></div></div>
    </section>
    <div class="wide">
      <div class="ex-stats in" id="ex-stats"></div>
      <section class="rv" style="margin-top:26px"><div class="row sp"><h2>Historias</h2><span class="xs mut">lo nuevo de los negocios cerca</span></div><div class="ex-hist" id="ex-hist"></div></section>
      <div id="ex-mias"></div>
      <section class="rv"><button class="ex-mapa-prev" id="ex-mapa-prev" data-a="mapa"></button></section>
      <div id="ex-cuerpo"></div>
      <section style="margin-top:46px"><h2 class="c">Así de fácil</h2><div class="ex-pasos">${[['search', 'Encuentra', 'Busca por servicio o mira el mapa. Ves precios, horario y las estrellas que dejan sus clientes.'], ['cal', 'Reserva', 'Elige profesional y hora en 3 toques. Tu hora queda confirmada al instante.'], ['gift', 'Disfruta y gana', 'Cada visita suma un sello. Al completar tu tarjeta, te llevas un regalo.']].map(([i, t, d], n) => `<div class="ex-paso tilt"><div class="ex-pn">${n + 1}</div><div class="ex-pi">${ic(i, 26)}</div><h3>${t}</h3><p class="sm mut">${d}</p></div>`).join('')}</div></section>
      <section style="margin-top:46px" id="ex-voces"></section>
      <section class="ex-negcta" style="margin-top:46px"><div class="ex-negin"><span class="pill" style="background:rgba(255,255,255,.15);color:#fff;border-color:rgba(255,255,255,.25)">Glow para negocios</span><h2>¿Tienes un negocio?</h2><p>Recibe reservas a toda hora, da tu tarjeta de sellos y aparece aquí cuando alguien busca cerca de ti.</p><a class="btn" href="../" style="background:#fff;color:#0F1420">Conoce Glow para negocios ${ic('next', 16)}</a></div></section>
      <nav class="ex-nav"><a href="#/" data-nav="top">${ic('home', 20)}<span>Inicio</span></a><a href="#/" data-nav="ai">${ic('spark', 20)}<span>Asistente</span></a><a href="#/" data-nav="mapa">${ic('globe', 20)}<span>Mapa</span></a><a href="#/mio">${ic('wallet', 20)}<span>Mi Glow</span></a></nav>
      <p class="c" style="margin-top:26px"><button class="btn ghost" data-a="ayuda">${ic('spark', 16)} ¿Tienes una duda? Pregúntale a Glow</button></p>
      <p class="c dim xs" style="margin-top:16px">Glow · Hecho en Panamá para Latinoamérica · Los negocios marcados como ejemplo son de muestra.</p>
    </div>
  </main>`;
  if (!document.getElementById('css-mapa')) { const s0 = document.createElement('style'); s0.id = 'css-mapa'; s0.textContent = CSS_MAPA; document.head.append(s0); }
  const cuerpo = $('#ex-cuerpo', el);

  const desde = t => { const p = MK.servicios(t).map(s => +s.precio).filter(x => x > 0); return p.length ? Math.min(...p) : 0; };
  function datos() {
    const u = ubic() || CENTRO_DEF; const yo = [u.lat, u.lng]; const q = st.q.trim().toLowerCase();
    let lista = MK.visibles().map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(x => x.d <= st.radio);
    if (st.cat !== 'todos') lista = lista.filter(x => x.t.tipo === st.cat);
    if (q) lista = lista.filter(x => (x.t.nombre + ' ' + (S.TIPOS[x.t.tipo] || '') + ' ' + x.t.zona + ' ' + MK.servicios(x.t).map(s => s.nombre).join(' ')).toLowerCase().includes(q));
    if (st.f.has('abierto')) lista = lista.filter(x => MK.abierto(x.t)?.si);
    if (st.f.has('promo')) lista = lista.filter(x => MK.promos(x.t).length);
    if (st.f.has('sellos')) lista = lista.filter(x => S.daSellos(x.t));
    if (st.f.has('casa')) lista = lista.filter(x => S.domicilioDe(x.t));
    if (st.f.has('fav')) lista = lista.filter(x => M.esFav(x.t.id));
    /* los negocios reales siempre van antes que los de ejemplo */
    const por = { cerca: (a, b) => a.d - b.d, mejor: (a, b) => rating(b.t)[0] - rating(a.t)[0] || a.d - b.d, precio: (a, b) => (desde(a.t) || 1e9) - (desde(b.t) || 1e9) || a.d - b.d }[st.orden] || ((a, b) => a.d - b.d);
    lista.sort((a, b) => !!a.t.demo - !!b.t.demo || por(a, b));
    const dest = Object.values(lista.filter(x => MK.destacado(x.t)).reduce((o, x) => ((o[x.t.tipo] = o[x.t.tipo] || []).length < S.CUPOS_DEST && o[x.t.tipo].push(x), o), {})).flat();
    lista.forEach(x => x.dest = dest.includes(x));
    const promos = lista.flatMap(x => MK.promos(x.t).map(p => ({ p, t: x.t, d: x.d }))).sort((a, b) => (a.p.precio / a.p.normal) - (b.p.precio / b.p.normal));
    return { u, yo, lista, dest, promos };
  }
  /* con la agenda cargada se ve la próxima hora libre; en los demás, si está abierto */
  const prox = t => { const s0 = S.conCitas(t) && S.services(t.id)[0]; if (s0) for (let i = 0; i < 3; i++) { const d = S.addDays(new Date(), i); const sl = S.slots(t.id, [s0.id], null, d)[0]; if (sl) return (i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()] + ' ' + d.getDate()) + ' ' + h12(sl.hora); } return MK.abierto(t)?.t || ''; };
  const animarNum = (e, n) => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / 1200); e.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  const contarN = root => root && root.querySelectorAll('[data-n]').forEach(e => animarNum(e, +e.dataset.n));
  const fechaCorta = iso => { const d = S.parse(iso); const h = S.ymd(new Date()); const k = iso.slice(0, 10); return k === h ? 'Hoy' : k === S.ymd(S.addDays(new Date(), 1)) ? 'Mañana' : ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d.getDay()] + ' ' + d.getDate(); };
  const km = d => d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km';
  const portada = (t, h) => t.portada ? `<div class="ex-cov" style="height:${h}px;background-image:url(${t.portada})"></div>` : `<div class="ex-cov pat-${t.tipo}" style="height:${h}px;--c:${t.color};--c2:${t.color2}">${img3d(OFICIOS[t.tipo] ? t.tipo : 'otro', Math.min(150, h * 1.02), 'ex-3d')}</div>`;
  const logo = (t, cls = '') => `<div class="av ${cls}" style="--c:linear-gradient(135deg,${t.color2},${t.color})${t.logo ? `;background:#fff url(${t.logo}) center/contain no-repeat` : ''}">${t.logo ? '' : esc(ini(t.nombre))}</div>`;
  const tarjeta = ({ t, d, dest }) => { const [r, n] = rating(t), p = prox(t), pd = desde(t), fv = M.esFav(t.id); return `<div class="ex-cw"><a class="ex-card ${dest ? 'dest' : ''}" href="#/s/${t.slug}" data-t="${t.id}" ${dest ? 'data-ad="1"' : ''}>
      ${portada(t, 120)}${dest ? '<span class="tag-dest">Destacado</span>' : ''}${t.demo ? '<span class="ex-ej">ejemplo</span>' : ''}
      <div class="ex-cb">${logo(t, 'ex-logo')}<div class="b ex-nom">${esc(t.nombre)}</div>
        <div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · ${esc((t.zona || '').split(',')[0])} · ${km(d)}${pd ? ' · desde ' + S.money(pd) : ''}</div>
        <div class="row sp" style="margin-top:8px">${r ? `<span class="sm">${estrellas(r, 12)} <b>${r.toFixed(1)}</b> <span class="xs mut">(${n})</span></span>` : `<span class="xs mut">${t.demo ? 'Negocio de ejemplo' : 'Nuevo en Glow'}</span>`}${p ? `<span class="pill ok">${p}</span>` : ''}</div></div></a><button class="ex-fav ${fv ? 'on' : ''}" data-fav="${t.id}" aria-pressed="${fv}" aria-label="Guardar ${esc(t.nombre)}">${ic('heart', 19)}</button></div>`; };

  function libresHoy(lista) {
    const out = []; const ahora = new Date(); const m0 = ahora.getHours() * 60 + ahora.getMinutes();
    lista.slice(0, 10).forEach(({ t, d }, k) => { const sv = S.services(t.id); let desde = m0 + 20 + (k % 4) * 30; [sv[0], sv[1]].filter(Boolean).forEach(sv0 => { const sl = S.slots(t.id, [sv0.id], null, ahora).find(x => S.toMin(x.hora) >= desde); if (sl) { out.push({ t, d, sv: sv0, hora: sl.hora }); desde = S.toMin(sl.hora) + 75; } }); });
    return out.sort((a, b) => a.hora.localeCompare(b.hora)).slice(0, 14);
  }
  /* lo tuyo sale de la foto guardada en este celular: funciona aunque el negocio no esté cargado */
  function misCitas() {
    const h = S.ymd(new Date()), l = M.lista(), out = [];
    l.forEach(x => { x.citas.filter(c => c.inicio.slice(0, 10) >= h).forEach(c => out.push({ k: c.inicio, t: x.t, c })); x.premios.forEach(v => out.push({ k: '0', t: x.t, v })); });
    const con = new Set(out.filter(x => x.c).map(x => x.t.id)); l.filter(x => x.ult?.svc && !con.has(x.t.id) && S.conCitas(x.t)).forEach(x => out.push({ k: 'x' + x.ult.inicio, t: x.t, u: x.ult })); l.filter(x => x.n > 0 && !out.some(y => y.t.id === x.t.id)).forEach(x => out.push({ k: 'z', t: x.t, n: x.n }));
    return out.sort((a, b) => a.k.localeCompare(b.k)).slice(0, 6);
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
      /* lo de mascotas y lo de personas no se mezclan: «corte» no trae peluquería de perros, y «corte para mi perro» solo trae esa */
      const animal = /perr|gat[oa]|mascota|cachorr|veterinari/i.test(txt), deAnimal = t => ['mascotas', 'veterinaria'].includes(t.tipo), cabe = x => q0.re || animal ? deAnimal(x.t) === animal : true;
      const lista = datos().lista.filter(cabe); const ahora = new Date(); const m0 = ahora.getHours() * 60 + ahora.getMinutes();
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
      /* negocios que calzan por nombre, oficio, zona o servicio aunque su agenda no esté cargada aquí */
      const ya = new Set(out.map(y => y.t.id)), otros = (q0.re ? lista.filter(y => (!q0.tipo || y.t.tipo === q0.tipo) && MK.servicios(y.t).some(z => q0.re.test((z.nombre + ' ' + (z.cat || '')).toLowerCase()) && (!q0.max || z.precio <= q0.max))) : q0.tipo ? lista.filter(y => y.t.tipo === q0.tipo) : []).concat(MK.buscar(MK.visibles().map(t => ({ t, d: S.km(datos().yo, S.geoDe(t)) })).filter(cabe), txt)).filter(y => !ya.has(y.t.id) && ya.add(y.t.id)).sort((a, b) => !!a.t.demo - !!b.t.demo || a.d - b.d).slice(0, 8);
      const exacto = !q0.re && !q0.tipo && otros.length; if (exacto) out = [];
      const filaN = ({ t, d }) => { const z = q0.re && MK.servicios(t).find(y => q0.re.test((y.nombre + ' ' + (y.cat || '')).toLowerCase())), [r] = rating(t); return `<a class="ai-op" style="--c:${t.color};--c2:${t.color2}" href="#/s/${t.slug}${z && S.conCitas(t) ? '?svc=' + z.id : ''}"><div class="row" style="gap:10px">${logo(t, '')}<div class="g" style="min-width:0"><div class="b sm">${z ? esc(z.nombre) + ' · ' + S.money(z.precio) : esc(t.nombre)}</div><div class="xs" style="opacity:.75">${z ? esc(t.nombre) : esc(S.TIPOS[t.tipo] || '')} · ${km(d)}${r ? ' · ★ ' + r.toFixed(1) : ''}${t.demo ? ' · ejemplo' : ''}</div></div></div><div class="ai-hora"><b>${esc(MK.abierto(t)?.t || '')}</b><span class="ai-cta">${S.conCitas(t) ? 'Ver horas libres' : MK.accion(t)} ${ic('next', 14)}</span></div></a>`; };
      const uno = {}; out = out.filter(x => (uno[x.t.id] = (uno[x.t.id] || 0) + 1) <= 1);
      out.sort(q0.orden === 'precio' ? (a, b) => a.sv.precio - b.sv.precio : q0.orden === 'mejor' ? (a, b) => b.r - a.r || a.d - b.d : (a, b) => a.d - b.d || a.sl.hora.localeCompare(b.sl.hora));
      const DIAS = ['Hoy', 'Mañana', 'Pasado mañana']; const diaTxt = off <= 1 || (off === 2 && !nota) ? DIAS[off] : NOMD[dia.getDay()].replace(/^./, c => c.toUpperCase()) + ' ' + dia.getDate();
      const chips = exacto ? [txt.slice(0, 40)] : [q0.svc && `${q0.svc}`, q0.tipo && (S.TIPOS[q0.tipo] || q0.tipo), DIAS[q0.dia], q0.desde > 0 && `${q0.hasta && q0.hasta - q0.desde <= 60 ? 'a las ' : 'desde '}${h12(S.fromMin(q0.desde))}`, q0.desde === -1 && 'lo antes posible', q0.max && `hasta $${q0.max}`, q0.orden === 'precio' && 'más barato', q0.orden === 'mejor' && 'mejor calificado', q0.orden === 'cerca' && 'más cerca'].filter(Boolean);
      res.innerHTML = `<div class="ai-res"><div class="row sp"><div class="ai-ent">${chips.map(c => `<span>${esc(c)}</span>`).join('')}</div><button class="ex-x" data-a="aicerrar" style="position:static">${ic('x', 15)}</button></div>
        ${out.length ? `<div class="xs" style="opacity:.85;margin:10px 0 8px">${nota || `Encontré ${out.length} opci${out.length > 1 ? 'ones' : 'ón'} para ti:`}</div><div class="ai-lista">${out.slice(0, 6).map((x, i) => `<a class="ai-op" style="--c:${x.t.color};--c2:${x.t.color2};animation-delay:${i * .07}s" href="#/s/${x.t.slug}?svc=${x.sv.id}&dia=${S.ymd(dia)}&hora=${x.sl.hora}&pro=${x.sl.staffId}">
          ${i === 0 ? '<span class="ai-best">Mejor opción</span>' : ''}<div class="row" style="gap:10px">${logo(x.t, '')}<div class="g" style="min-width:0"><div class="b sm">${esc(x.sv.nombre)} · ${S.money(x.sv.precio)}</div><div class="xs" style="opacity:.75">${esc(x.t.nombre)} · ${km(x.d)}${x.r ? ' · ★ ' + x.r.toFixed(1) : ''}</div></div></div>
          <div class="ai-hora"><b>${diaTxt} ${h12(x.sl.hora)}</b><span>con ${esc(S.member(x.sl.staffId)?.nombre || '')}</span><span class="ai-cta">Reservar ${ic('next', 14)}</span></div></a>`).join('')}</div>`
        : otros.length ? '' : `<p class="sm" style="margin:12px 0 4px">${q0.re || q0.tipo ? `No encontré espacios con eso${q0.desde ? ' a esa hora' : ''}. Prueba otro día, otra hora o un radio más grande.` : 'Todavía no hay eso en Glow cerca de ti. Prueba con otra palabra o un radio más grande.'}</p><button class="btn ghost sm" style="margin-top:8px" data-a="pedir" data-n="${q0.re || q0.tipo ? '' : esc(txt.slice(0, 40))}">${ic('plus', 15)} Pedir un negocio</button>`}${otros.length ? `<div class="xs" style="opacity:.85;margin:12px 0 8px">${out.length ? 'También en Glow:' : 'Esto encontré en Glow:'}</div><div class="ai-lista">${otros.map(filaN).join('')}</div>` : ''}</div>`;
    }, 650);
  }

  /* ===== Órbita 3D de negocios en el héroe: gira sola, se arrastra y se toca ===== */
  /* negocios cerca, en una fila que se desliza */
  function orbita(lista) {
    const o = $('#ex-orb', el); if (!o) return;
    o.innerHTML = lista.slice(0, 12).map(({ t, d }) => { const [r] = rating(t); const pr = MK.promos(t)[0]; return `<a class="ex-oc" href="#/s/${t.slug}" style="--c:${t.color};--c2:${t.color2}">${portada(t, 92)}<div class="ex-oc-b"><div class="b">${esc(t.nombre)}</div><div class="xs mut">${t.demo ? 'Ejemplo · ' : r ? '★ ' + r.toFixed(1) + ' · ' : ''}${km(d)}</div>${pr ? `<div class="xs ex-oc-p">-${Math.round((1 - pr.precio / pr.normal) * 100)}% en ${esc(pr.titulo)}</div>` : ''}</div></a>`; }).join('');
  }

  /* ===== Historias: lo nuevo de cada negocio, a pantalla completa ===== */
  let histT = null, histOn = null;
  const cerrarHist = () => { clearTimeout(histT); histOn && histOn.remove(); histOn = null; };
  let histLista = [];
  function historias(todos) {
    histLista = todos.slice().sort((a, b) => !!a.t.demo - !!b.t.demo || (MK.destacado(b.t) - MK.destacado(a.t)) || a.d - b.d).slice(0, 12);
    let vistos = []; try { vistos = JSON.parse(sessionStorage.getItem('glow.hist') || '[]'); } catch (e) {}
    $('#ex-hist', el).innerHTML = histLista.map(({ t }, i) => `<button class="ex-h ${vistos.includes(t.id) ? 'visto' : ''}" data-hist="${i}" style="--c:${t.color};--c2:${t.color2}"><span class="ex-h-ring">${logo(t, 'ex-h-av')}</span><span class="xs">${esc(t.nombre.split(' ').slice(0, 2).join(' '))}</span>${MK.destacado(t) ? '<i class="ex-h-ad">Destacado</i>' : ''}</button>`).join('');
  }
  function slidesDe(t) {
    const [r, n] = rating(t); const pr = MK.promos(t); const sv = MK.servicios(t).slice(0, 4); const rv = t.demo ? null : S.reviews(t.id).filter(x => x.texto).slice(-1)[0];
    const out = [`<div class="hs-c">${logo(t, 'hs-logo')}<div class="hs-t">${esc(t.nombre)}</div><div class="hs-s">${esc(S.TIPOS[t.tipo] || '')} · ${esc((t.zona || '').split(',')[0])}</div>${r ? `<div class="hs-big">★ ${r.toFixed(1)}</div><div class="hs-s">${n} reseña${n === 1 ? '' : 's'}</div>` : ''}</div>`];
    pr.slice(0, 2).forEach(p => out.push(`<div class="hs-c"><div class="hs-pct">-${Math.round((1 - p.precio / p.normal) * 100)}%</div><div class="hs-t">${esc(p.titulo)}</div><div class="hs-big">${S.money(p.precio)} <s style="font-size:22px;opacity:.6">${S.money(p.normal)}</s></div><div class="hs-s">Quedan ${p.cupos - (p.vendidos || 0)} de ${p.cupos}</div><a class="hs-btn" href="#/s/${t.slug}?promo=${p.id}">Comprar cupón</a></div>`));
    if (sv.length) out.push(`<div class="hs-c"><div class="hs-t">Lo que más piden</div><div class="hs-lista">${sv.map(x => `<div><span>${esc(x.nombre)}</span><b>${S.money(x.precio)}</b></div>`).join('')}</div></div>`);
    if (rv) out.push(`<div class="hs-c"><div style="font-size:30px;color:#FFD166;letter-spacing:4px">${'★'.repeat(rv.estrellas)}</div><div class="hs-q">“${esc(rv.texto)}”</div><div class="hs-s">${esc((S.client(rv.cid)?.nombre || 'Cliente').split(' ')[0])}</div></div>`);
    return out;
  }
  function abrirHist(idx) {
    cerrarHist(); let bi = idx, si = 0;
    const v = document.createElement('div'); v.className = 'hs-veil'; document.body.append(v); histOn = v;
    const marcar = t => { let vs = []; try { vs = JSON.parse(sessionStorage.getItem('glow.hist') || '[]'); } catch (e) {} if (!vs.includes(t.id)) { vs.push(t.id); sessionStorage.setItem('glow.hist', JSON.stringify(vs)); } $(`.ex-h[data-hist="${bi}"]`, el)?.classList.add('visto'); };
    const ver = () => { const x = histLista[bi]; if (!x) return cerrarHist(); const t = x.t; const sl = slidesDe(t); if (si >= sl.length) { bi++; si = 0; return ver(); } if (si < 0) { bi = Math.max(0, bi - 1); si = 0; return ver(); }
      marcar(t); if (MK.destacado(t)) anuncioEvento(t.id, 'v');
      v.innerHTML = `<div class="hs" style="--c:${t.color};--c2:${t.color2}"><div class="hs-bg pat-${t.tipo}"></div><div class="hs-barras">${sl.map((_, i) => `<i class="${i < si ? 'ok' : i === si ? 'va' : ''}"><b></b></i>`).join('')}</div>
        <div class="hs-top">${logo(t, 'ex-xs')}<b class="sm">${esc(t.nombre)}</b>${MK.destacado(t) ? '<span class="hs-ad">Destacado</span>' : ''}<button class="hs-x" data-hx>${ic('x', 18)}</button></div>
        <div class="hs-slide" data-k="${si}">${sl[si]}</div><button class="hs-prev" data-hp></button><button class="hs-next" data-hn></button>
        <a class="hs-res" href="#/s/${t.slug}" ${MK.destacado(t) ? `data-adc="${t.id}"` : ''}>${S.conCitas(t) ? 'Reservar en ' + esc(t.nombre) : MK.accion(t)} ${ic('next', 16)}</a></div>`;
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
    const todos = MK.visibles().map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(x => x.d <= st.radio);
    const libres = libresHoy(lista);
    const rts = todos.map(x => ({ ...x, r: rating(x.t) })).filter(x => x.r[1] >= 3).sort((a, b) => b.r[0] - a.r[0] || b.r[1] - a.r[1]).slice(0, 5);
    const resenas = todos.filter(x => !x.t.demo).flatMap(x => S.reviews(x.t.id).slice(-4).map(r => ({ r, t: x.t }))).filter(x => x.r.texto).sort(() => Math.random() - .5).slice(0, 14);
    const hoyCnt = S.tenants().reduce((a, t) => a + S.bookings(t.id).filter(b => b.inicio.startsWith(S.ymd(new Date()))).length, 0);
    const rProm = todos.length ? (todos.map(x => rating(x.t)[0]).filter(Boolean).reduce((a, b, _, arr) => a + b / arr.length, 0)) : 0;

    orbita(lista.length ? lista : todos); historias(todos);
    /* las cifras salen solo con negocios reales: nada de contar ejemplos */
    const re = todos.filter(x => !x.t.demo), nr = re.reduce((a, x) => a + rating(x.t)[1], 0); $('#ex-stats', el).hidden = re.length < MK.MINIMO;
    if (re.length >= MK.MINIMO) $('#ex-stats', el).innerHTML = `<div><b data-n="${re.length}">0</b><span>negocios cerca de ti</span></div><div><b data-n="${re.reduce((a, x) => a + MK.cuantosServicios(x.t), 0)}">0</b><span>servicios con precio</span></div>${nr ? `<div><b>${rProm.toFixed(1)} ★</b><span>${nr} reseñas de clientes</span></div>` : ''}${promos.length ? `<div><b data-n="${promos.length}">0</b><span>${promos.length === 1 ? 'promo' : 'promos'} con cupos</span></div>` : ''}`;
    contarN($('#ex-stats', el));
    const mias = misCitas(), dd = iso => Math.round((new Date(S.ymd(new Date()) + 'T12:00') - new Date(iso.slice(0, 10) + 'T12:00')) / 864e5);
    $('#ex-mias', el).innerHTML = mias.length ? `<section style="margin-top:26px"><div class="row sp"><h2>Lo tuyo</h2><a class="sm" href="#/mio">Ver todo en Mi Glow</a></div><div class="scroll-x" style="margin-top:10px">${mias.map(({ t, c, v, u, n }) => { const [b1, b2, url] = v ? [v.titulo || 'Premio listo', t.nombre + ', úsalo cuando quieras', ''] : c ? [`${fechaCorta(c.inicio)} · ${h12(c.inicio.slice(11, 16))}`, `${c.txt || 'Cita'}, ${t.nombre}`, '?cita=' + c.cod] : u ? ['Repetir: ' + (u.txt || 'tu servicio'), `${t.nombre}, ${hace(dd(u.inicio))}`, '?svc=' + u.svc] : [`${n} de ${t.fidelidad?.meta || 12} sellos`, t.nombre, ''];
      return `<a class="ex-mia ${v ? 'prem' : ''}" href="#/s/${esc(t.slug)}${esc(url)}">${v ? `<span class="ic-g">${ic('gift', 26)}</span>` : logo(t, '')}<div><div class="b sm">${esc(b1)}</div><div class="xs mut">${esc(b2)}</div></div></a>`; }).join('')}</div></section>` : '';
    $('#ex-cats', el).innerHTML = cats().map(([k, n]) => { const c = k === 'todos' ? todos.length : todos.filter(x => x.t.tipo === k).length; return `<button class="ex-cat2 tilt ${st.cat === k ? 'on' : ''}" data-cat="${k}"><span class="ex-cat-e">${k === 'todos' ? img3d('otrofid', 84) : img3d(k, 84)}</span><b>${n}</b><span class="xs">${c} ${st.radio >= MK.TODO ? (c === 1 ? 'negocio' : 'negocios') : 'cerca'}</span></button>`; }).join('');
    cuerpo.innerHTML = `
      ${dest.length ? `<section style="margin-top:34px"><div class="row sp"><h2>Destacados cerca de ti</h2><span class="xs mut" title="Negocios que pagan para salir primero">Anuncio</span></div>
        <div class="scroll-x ex-dest" style="margin-top:12px">${dest.map(x => { const [r, n] = rating(x.t); const pr = S.promos(x.t.id).filter(S.promoDisponible)[0]; const sv = MK.servicios(x.t).slice(0, 3); return `<a class="ex-big tilt" href="#/s/${x.t.slug}" data-t="${x.t.id}" data-ad="1">${portada(x.t, 190)}<span class="tag-dest">Destacado</span>
          <div class="ex-big-b">${logo(x.t, 'lg')}<div class="g" style="min-width:0"><div class="b" style="font-size:19px">${esc(x.t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[x.t.tipo] || '')} · ${km(x.d)}${r ? ` · <b style="color:var(--txt)">★ ${r.toFixed(1)}</b> (${n})` : ''}</div></div></div>
          <div class="ex-big-s">${sv.map(z => `<span>${esc(z.nombre)} <b>${S.money(z.precio)}</b></span>`).join('')}</div>${pr ? `<div class="promo-mini" style="margin:0 14px 14px"><span class="xs"><b style="color:${x.t.color}">-${Math.round((1 - pr.precio / pr.normal) * 100)}%</b> ${esc(pr.titulo)} · quedan ${pr.cupos - (pr.vendidos || 0)}</span></div>` : ''}</a>`; }).join('')}</div></section>` : ''}
      ${promos.length ? `<section style="margin-top:34px" id="ex-promos"><div class="row sp"><h2>Promos con cupos</h2><span class="xs mut">${promos.length} disponibles</span></div>
        <div class="scroll-x" style="margin-top:12px">${promos.slice(0, 12).map(({ p, t, d }) => { const q = p.cupos - (p.vendidos || 0); return `<a class="ex-promo tilt" href="#/s/${t.slug}?promo=${p.id}" style="--c:${t.color};--c2:${t.color2}"><div class="row sp"><span class="ex-pct">-${Math.round((1 - p.precio / p.normal) * 100)}%</span>${p.vence ? `<span class="ex-reloj" data-vence="${p.vence}">${cuenta(p.vence)}</span>` : ''}</div>
          <div class="b" style="margin-top:10px;font-size:16px">${esc(p.titulo)}</div><div class="row xs mut" style="gap:6px;margin-top:3px">${logo(t, 'ex-xs')}${esc(t.nombre)} · ${km(d)}</div>
          <div class="row" style="gap:8px;align-items:baseline;margin-top:10px"><b style="font-size:26px">${S.money(p.precio)}</b><s class="xs dim">${S.money(p.normal)}</s></div>
          <div class="bar-c"><i style="width:${Math.min(100, (p.vendidos || 0) / p.cupos * 100)}%;background:linear-gradient(90deg,${t.color2},${t.color})"></i></div><div class="xs ${q <= 15 ? 'b' : 'mut'}" style="margin-top:6px;${q <= 15 ? 'color:var(--bad)' : ''}">${q <= 15 ? '' : ''}Quedan ${q} de ${p.cupos}</div></a>`; }).join('')}</div></section>` : ''}
      ${rts.length ? `<section style="margin-top:34px"><h2>Los mejor calificados</h2><div class="ex-top5" style="margin-top:12px">${rts.map((x, i) => `<a class="ex-rank" href="#/s/${x.t.slug}"><span class="ex-med m${i}">${i < 3 ? ['', '', ''][i] : i + 1}</span>${logo(x.t, '')}<div class="g" style="min-width:0"><div class="b sm">${esc(x.t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[x.t.tipo] || '')} · ${km(x.d)}</div></div><div style="text-align:right"><b>${x.r[0].toFixed(1)}</b> <span style="color:#F5A623">★</span><div class="xs mut">${x.r[1]} reseñas</div></div></a>`).join('')}</div></section>` : ''}
      <section style="margin-top:34px" id="ex-mapa-sec"><div class="row sp wrapx" style="gap:10px"><div><h2>${st.radio >= MK.TODO ? 'Negocios en Glow' : 'Cerca de ti'}</h2><p class="mut sm" style="margin:2px 0 0">${lista.length} negocio${lista.length === 1 ? '' : 's'} ${cerca(st.radio, u.nombre || 'ti')}${st.cat !== 'todos' ? ' · ' + cats().find(c => c[0] === st.cat)?.[1] : ''}</p></div>
        <div class="seg">${(MK.lanzado() ? [5, 25, MK.TODO] : [3, 5, 10, 25]).map(r => `<button class="${r === st.radio ? 'on' : ''}" data-r="${r}">${r >= MK.TODO ? 'Todo Panamá' : r + ' km'}</button>`).join('')}</div></div>
        <div class="ex-fl" role="group" aria-label="Filtros">${[['abierto', 'Abierto ahora'], ['casa', 'A domicilio'], ['promo', 'Con promo'], ['sellos', 'Da sellos'], ['fav', 'Guardados']].filter(([k]) => st.f.has(k) || k === 'abierto' || k === 'fav' || (k === 'casa' ? todos.some(x => S.domicilioDe(x.t)) : k === 'promo' ? todos.some(x => MK.promos(x.t).length) : todos.some(x => S.daSellos(x.t)))).map(([k, n]) => `<button class="${st.f.has(k) ? 'on' : ''}" aria-pressed="${st.f.has(k)}" data-f="${k}">${n}</button>`).join('')}<label class="ex-or">Orden <select id="ex-or">${[['cerca', 'Más cerca'], ['precio', 'Menor precio'], ['mejor', 'Mejor calificado']].map(([k, n]) => `<option value="${k}" ${st.orden === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
        <div class="ex-lista" style="margin-top:14px">${lista.length ? lista.map(tarjeta).join('') : `<div class="card flat c" style="padding:30px"><h3>${st.f.size ? 'Nada cumple esos filtros ahora' : `No encontramos negocios ${cerca(st.radio)}`}</h3><p class="mut sm">${st.f.size ? 'Quita alguno para ver más negocios.' : 'Prueba otra categoría o un radio más grande.'}</p>${st.f.size ? '<button class="btn ghost sm" data-f="">Quitar filtros</button>' : `<button class="btn ghost sm" data-r="${MK.lanzado() ? MK.TODO : 25}">${MK.lanzado() ? 'Ver todo Panamá' : 'Ver hasta 25 km'}</button>`}</div>`}
          <button class="ex-pide" data-a="pedir">${ic('plus', 24)}<b>¿Falta tu lugar favorito?</b><span>Dinos cuál es y lo invitamos a entrar.</span></button></div></section>`;
    $('#ex-voces', el).innerHTML = resenas.length ? `<h2 class="c">Lo que dicen los clientes</h2><div class="ex-marq"><div class="ex-marq-in">${[...resenas, ...resenas].map(({ r, t }) => `<div class="ex-voz"><div style="color:#F5A623;letter-spacing:2px">${'★'.repeat(r.estrellas)}</div><p>“${esc(r.texto)}”</p><div class="row xs mut" style="gap:6px">${logo(t, 'ex-xs')}<b style="color:var(--txt)">${esc((S.client(r.cid)?.nombre || 'Cliente').split(' ')[0])}</b> en ${esc(t.nombre)}</div></div>`).join('')}</div></div>` : '';
    tilt(el);
    $$('[data-ad]', cuerpo).forEach(a => anuncioEvento(a.dataset.t, 'v'));
    /* vista previa animada del mapa (abre el mapa a pantalla completa) */
    const prev = $('#ex-mapa-prev', el); if (prev) { prev.innerHTML = `<div class="mp-svg" id="mp-radar"></div><div class="mp-cap"><div><h2>El mapa de Glow</h2><p>${lista.some(x => x.t.demo) ? 'Así se ven los negocios en Glow.' : (lista.length === 1 ? '1 negocio' : lista.length + ' negocios') + ' ' + (st.radio >= MK.TODO ? 'reales en Glow.' : 'de Glow cerca.')} Toca uno para ver precios, horario y reservar.</p></div><span class="btn">${ic('globe', 17)} Abrir el mapa</span></div>`; const mini = prev.querySelector('#mp-radar'); mapaVivo(mini, { negocios: lista.slice(0, 14), centro: yo, zoom: st.radio <= 5 ? 13.2 : st.radio <= 10 ? 12.2 : st.radio >= MK.TODO ? 8.6 : 11, yo: ubic() ? yo : null, radioKm: 0, estatico: true }).then(x => { mrPrev = x; }); }
  }
  /* ===== Mapa a pantalla completa: mapa 3D + tarjetas abajo sincronizadas (desliza y el mapa vuela) ===== */
  function abrirMapa(modo = 'cerca') {
    const d0 = datos(); const yo = d0.yo;
    /* si hay pocos negocios cerca, amplía el radio solo (y lo avisa); "Todo Panamá" muestra todos */
    const real = (a, b) => !!a.t.demo - !!b.t.demo || a.d - b.d, enCat = r => MK.visibles().filter(t => (st.cat === 'todos' || t.tipo === st.cat)).map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(x => x.d <= r).sort(real);
    let lista = enCat(st.radio), radioV = st.radio, aviso = ''; const n0 = lista.length;
    if (radioV >= MK.TODO) modo = 'pais'; if (modo === 'cerca' && lista.length < 5) { for (const r of [25, 50, 120]) { const l2 = enCat(r); if (l2.length > lista.length) { lista = l2; radioV = r; } if (l2.length >= 5) break; } if (radioV !== st.radio) aviso = `${n0 ? `Solo ${n0}` : 'Nada'} a ${st.radio} km. Te muestro hasta ${radioV} km`; }
    if (modo === 'pais') { lista = enCat(1e9); radioV = 0; }
    lista.forEach(x => { x.dest = MK.destacado(x.t); x.ab = !!MK.abierto(x.t)?.si; x.fg = MK.enLlamas(x.t); x.top = MK.top(x.t); const w = !x.t.demo && (x.t.whatsapp || x.t.tel); x.avisar = w ? wa(w, `Hola, voy en camino a ${x.t.nombre}.`) : ''; });
    const FM = { fuego: x => x.fg, top: x => x.top, abierto: x => x.ab, casa: x => S.domicilioDe(x.t), promo: x => MK.promos(x.t).length, sellos: x => S.daSellos(x.t), fav: x => M.esFav(x.t.id) };
    const FN = [['abierto', 'Abierto ahora'], ['fuego', 'En llamas'], ['top', 'Mejor calificados'], ['casa', 'A domicilio'], ['promo', 'Con promo'], ['sellos', 'Da sellos'], ['fav', 'Guardados']].filter(([k]) => st.f.has(k) || k === 'abierto' || lista.some(FM[k]));
    const v = document.createElement('div'); v.className = 'mp-full';
    v.innerHTML = `<div class="mp-map" id="mp-map"><div class="ex-cargando">${ic('globe', 22)} Cargando mapa…</div></div>
      <div class="mp-top"><button class="mp-b" data-mp="cerrar">${ic('back', 18)}</button><label class="mp-q">${ic('search', 18)}<input type="search" id="mp-q" enterkeyhint="search" autocomplete="off" placeholder="Negocio, servicio o zona" aria-label="Buscar en el mapa" value="${esc(st.mq || '')}"></label></div>
      <div class="mp-top2"><div class="mp-chips mp-fil"><button class="ap-b" data-apurado>${ic('bolt', 15)} Voy apurado</button><div class="mp-modo"><button class="${modo === 'cerca' ? 'on' : ''}" data-mpm="cerca">Cerca de mí</button><button class="${modo === 'pais' ? 'on' : ''}" data-mpm="pais">Todo Panamá</button></div>${FN.map(([k, n]) => `<button class="${st.f.has(k) ? 'on' : ''}" aria-pressed="${st.f.has(k)}" data-mpf="${k}">${n}</button>`).join('')}</div><div class="mp-chips">${cats().map(([k, n]) => `<button class="${st.cat === k ? 'on' : ''}" data-mpcat="${k}">${n}</button>`).join('')}</div>${aviso ? `<div class="mp-aviso">${esc(aviso)}</div>` : ''}<div class="mp-aviso" id="mp-n" role="status" style="background:#0F1420;color:#fff"></div></div>
      <div class="mp-cards" id="mp-cards">${lista.map(({ t, d, dest }, i) => { const [r, n] = rating(t); const p = prox(t); const pr = MK.promos(t)[0]; return `<div class="mp-card ${i === 0 ? 'on' : ''}" data-i="${i}">${portada(t, 86)}${dest ? '<span class="tag-dest">Destacado</span>' : ''}<div class="mp-cb">${logo(t, 'ex-logo')}<div class="g" style="min-width:0"><div class="b">${esc(t.nombre)}${t.demo ? ' <span class="pill" style="font-size:10.5px">ejemplo</span>' : ''}</div><div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · <span class="mp-km">${km(d)}</span>${r ? ` · <b style="color:var(--txt)">★ ${r.toFixed(1)}</b> (${n})` : ''}</div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${p ? `<span class="pill ok">${p}</span>` : ''}${MK.enLlamas(t) ? `<span class="pill pl-fg">${LLAMA} En llamas esta semana</span>` : ''}${S.domicilioDe(t) ? '<span class="pill">Va a tu casa</span>' : ''}${pr ? `<span class="pill br">-${Math.round((1 - pr.precio / pr.normal) * 100)}%</span>` : ''}</div></div></div><div class="row mp-acc"><a class="btn sm g" href="#/s/${t.slug}">${MK.accion(t)}</a><button class="btn ghost sm" data-guia="${i}">Llévame</button></div></div>`; }).join('') }<div class="mp-card on mp-nada" hidden><div style="padding:16px"><b>Nada por aquí con esa búsqueda</b><p class="mut sm" style="margin:4px 0 12px">Prueba otra palabra o quita los filtros.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-mplimpia>Quitar filtros</button>${modo === 'pais' ? '' : '<button class="btn ghost sm" data-mpm="pais">Buscar en todo Panamá</button>'}</div></div></div></div>`;
    document.body.append(v); document.body.style.overflow = 'hidden'; let m = null, svg = null;
    const box = v.querySelector('#mp-map'), cards = v.querySelector('#mp-cards');
    /* filtra sin volver a dibujar el mapa */
    const filtrar = (mover = true) => {
      const q = (st.mq || '').trim(); let l = lista.filter(x => [...st.f].every(k => !FM[k] || FM[k](x))); if (q) l = MK.buscar(l, q);
      const ok = new Set(l); cards.querySelectorAll('.mp-card[data-i]').forEach(c => c.hidden = !ok.has(lista[+c.dataset.i])); v.querySelector('.mp-nada').hidden = !!l.length;
      v.querySelector('#mp-n').textContent = `${l.length} negocio${l.length === 1 ? '' : 's'}`; if (l[0]) marcar(lista.indexOf(l[0])); if (mover) { quietoSc = performance.now() + 700; cards.scrollLeft = 0; m?.filtrar?.(l.map(x => x.t)); }
    }; let tq = null, quietoSc = 0, sucio = false; v.querySelector('#mp-q').oninput = e => { st.mq = e.target.value; clearTimeout(tq); tq = setTimeout(filtrar, 260); }; v.querySelector('#mp-q').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
    /* los controles del mapa siempre quedan justo encima de las tarjetas, midan lo que midan */
    const alto = new ResizeObserver(() => v.style.setProperty('--hc', cards.offsetHeight + 'px')); alto.observe(cards);
    const cerrar = () => { alto.disconnect(); clearTimeout(tq); m && m.quitar(); svg && svg(); v.remove(); document.body.style.overflow = ''; v._pop && removeEventListener('popstate', v._pop); if (sucio && el.isConnected) { sucio = false; pinta(); } };
    const marcar = i => { cards.querySelectorAll('.mp-card').forEach(c => c.classList.toggle('on', +c.dataset.i === i)); };
    const ir = i => { const c = cards.querySelector(`[data-i="${i}"]`); c && c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); marcar(i); };
    const pais = modo === 'pais';
    mapaVivo(box, { negocios: lista, centro: pais ? [8.6, -80.1] : yo, yo: ubic() ? yo : null, radioKm: pais ? 0 : radioV, zoom: pais ? 7.5 : radioV <= 5 ? 13.4 : radioV <= 10 ? 12.4 : radioV <= 25 ? 11 : 9.4, vista: pais ? 'pais' : null, onGuia: on => v.classList.toggle('guia', on), onYo: p => {
      /* tu ubicación real: las distancias se corrigen solas; si estabas en otra zona, el mapa se abre de nuevo donde estás */
      const lejos = S.km(yo, p); sessionStorage.setItem('glow.ubic', JSON.stringify({ lat: p[0], lng: p[1], nombre: 'Tu ubicación' })); sucio = true; if (!pais && lejos > 3 && !v.classList.contains('guia')) { cerrar(); return abrirMapa(modo); }
      lista.forEach((x, i) => { x.d = S.km(p, S.geoDe(x.t)); const c = cards.querySelector(`[data-i="${i}"] .mp-km`); if (c) c.textContent = km(x.d); });
    }, onElegir: t => ir(lista.findIndex(x => x.t === t)) }).then(x => { m = x; if (!v.isConnected) return m?.quitar(); if (st.f.size || st.mq) filtrar(); }); filtrar(false);
    let tsc = null; cards.onscroll = () => { if (performance.now() < quietoSc) return; clearTimeout(tsc); tsc = setTimeout(() => { const r = cards.getBoundingClientRect(); const cx = r.left + r.width / 2; let best = 0, bd = 1e9; cards.querySelectorAll('.mp-card[data-i]:not([hidden])').forEach(c => { const b = c.getBoundingClientRect(); const dd = Math.abs(b.left + b.width / 2 - cx); if (dd < bd) { bd = dd; best = +c.dataset.i; } }); marcar(best); if (m && lista[best]) m.volar(lista[best].t); }, 140); };
    v.onclick = e => { if (e.target.closest('[data-apurado]')) return apurado({ negocios: () => lista, km, logo, llevar: t => { ir(lista.findIndex(x => x.t === t)); if (!m?.guiar?.(t)) window.open(`https://waze.com/ul?ll=${S.geoDe(t)[0]},${S.geoDe(t)[1]}&navigate=yes`, '_blank'); } }); const gu = e.target.closest('[data-guia]'); if (gu) { const x = lista[+gu.dataset.guia].t; if (!m?.guiar?.(x)) window.open(`https://waze.com/ul?ll=${S.geoDe(x)[0]},${S.geoDe(x)[1]}&navigate=yes`, '_blank'); return; } if (e.target.closest('[data-mp=cerrar]')) { if (history.state?.mapa) history.back(); else cerrar(); return; } const ff = e.target.closest('[data-mpf]'); if (ff) { const k = ff.dataset.mpf; st.f.has(k) ? st.f.delete(k) : st.f.add(k); sessionStorage.setItem('glow.filtros', JSON.stringify([...st.f])); ff.classList.toggle('on', st.f.has(k)); ff.setAttribute('aria-pressed', st.f.has(k)); sucio = true; return filtrar(); } if (e.target.closest('[data-mplimpia]')) { st.f.clear(); st.mq = ''; v.querySelector('#mp-q').value = ''; sessionStorage.removeItem('glow.filtros'); v.querySelectorAll('[data-mpf]').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', false); }); sucio = true; return filtrar(); } const mm = e.target.closest('[data-mpm]'); if (mm) { cerrar(); return abrirMapa(mm.dataset.mpm); } const c = e.target.closest('[data-mpcat]'); if (c) { st.cat = c.dataset.mpcat; sessionStorage.setItem('glow.cat', st.cat); cerrar(); pinta(); return abrirMapa(modo); } if (e.target.closest('a:not([target])')) cerrar(); };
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
    const fv = e.target.closest('[data-fav]'); if (fv) { const on = M.cambiarFav(fv.dataset.fav); $$(`[data-fav="${fv.dataset.fav}"]`, el).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); return toast(on ? 'Guardado en Mi Glow' : 'Quitado de guardados', 'heart'); }
    const fl = e.target.closest('[data-f]'); if (fl) { const k = fl.dataset.f; if (!k) st.f.clear(); else st.f.has(k) ? st.f.delete(k) : st.f.add(k); sessionStorage.setItem('glow.filtros', JSON.stringify([...st.f])); return pinta(); }
    const ej = e.target.closest('[data-ej]'); if (ej) { $('#q', el).value = ej.dataset.ej; return asistente(ej.dataset.ej); }
    const hs = e.target.closest('[data-hist]'); if (hs) return abrirHist(+hs.dataset.hist);
    if (e.target.closest('[data-a=ai]')) return asistente($('#q', el).value);
    if (e.target.closest('[data-a=aicerrar]')) { $('#ai-res', el).innerHTML = ''; $('#ai-box', el).classList.remove('abierto'); return; }
    const x = e.target.closest('[data-cat],[data-r],[data-a]'); if (!x) return;
    if (x.dataset.cat) { st.cat = x.dataset.cat; sessionStorage.setItem('glow.cat', st.cat); pinta(); return $('#ex-mapa-sec', el)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (x.dataset.r) { st.radio = +x.dataset.r; sessionStorage.setItem('glow.radio', st.radio); return pinta(); }
    if (x.dataset.a === 'apurado') return apurado({ negocios: () => { const { yo } = datos(); return MK.visibles().map(t => ({ t, d: S.km(yo, S.geoDe(t)) })).filter(y => y.d <= Math.max(25, st.radio)); }, km, logo });
    if (x.dataset.a === 'pedir') return pedir(x.dataset.n || '');
    if (x.dataset.a === 'ubic') return cambiarUbic();
    if (x.dataset.a === 'ayuda') return AYU.abrir('clientes');
    if (x.dataset.a === 'mapa') return abrirMapa();
    if (x.dataset.a === 'cerrarpop') { $('#ex-pop', cuerpo).innerHTML = ''; $$('.ex-card', cuerpo).forEach(c => c.classList.remove('sel')); }
  };
  el.onchange = e => { if (e.target.id === 'ex-or') { st.orden = e.target.value; sessionStorage.setItem('glow.orden', st.orden); pinta(); } };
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
  const itReloj = setInterval(() => $$('[data-vence]', el).forEach(r => r.textContent = '' + cuenta(r.dataset.vence)), 30000);
  if (!ubic() && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') navigator.geolocation.getCurrentPosition(p => { sessionStorage.setItem('glow.ubic', JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude, nombre: 'Tu ubicación' })); pinta(); }); }).catch(() => {});
  /* los negocios llegan de la nube después de dibujar la portada: se vuelve a pintar solo si cambió algo de lo que se ve */
  const firma = () => JSON.stringify(MK.visibles().map(t => [t.id, t.nombre, t.color, t.zona, t.mk?.f || 0, S.services(t.id).length])); let fAntes = firma(), tPinta = null;
  const quitarOir = S.onChange(() => { if (tPinta) return; tPinta = setTimeout(() => { tPinta = null; const f = firma(); if (f === fAntes) return; fAntes = f; pinta(); }, 250); });
  return () => { quitarOir(); clearTimeout(tPinta); mr && mr.quitar(); pararSvg && pararSvg(); clearInterval(itReloj); clearInterval(itPh); io.disconnect(); cerrarHist(); removeEventListener('pointermove', par); };
}
