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

  el.innerHTML = `
  <header class="top"><div class="wide in-top">
    <a class="logo" href="#/"><img src="img/glow-logo-dark.png" alt="Glow" style="height:28px;display:block"></a><div class="g"></div>
    <a class="btn ghost sm" href="#/negocios">${ic('bolt', 16)} Para negocios</a>
  </div></header>
  <main class="wide ex" style="padding-bottom:90px">
    <section class="ex-hero in">
      <div class="ex-hero-bg"></div>
      <h1>Reserva tu próxima cita <span class="grad-t">en segundos.</span></h1>
      <p class="mut">Barberías, salones, uñas, spas y estéticas cerca de ti, con estrellas reales y horas libres al instante.</p>
      <div class="ex-buscar"><span>${ic('search', 20)}</span><input id="q" placeholder="Busca un negocio o servicio: corte, uñas, masaje…" autocomplete="off"><button class="ex-loc" data-a="ubic">${ic('globe', 15)} <span id="loc-n"></span></button></div>
      <div class="ex-cats">${CATS.map(([k, n, e]) => `<button class="ex-cat" data-cat="${k}"><span>${e}</span>${n}</button>`).join('')}</div>
    </section>
    <div id="ex-cuerpo"></div>
    <section class="card glass ex-neg in" style="margin-top:46px"><div class="row wrapx" style="gap:18px"><div class="ico" style="width:58px;height:58px;border-radius:18px;background:var(--grad);color:var(--ink);border:0">${ic('bolt', 26)}</div><div class="g" style="min-width:220px"><h2>¿Tienes una barbería, salón o spa?</h2><p class="mut sm" style="margin:4px 0 0">Recibe reservas 24/7, cobra, fideliza y aparece aquí para miles de clientes.</p></div><a class="btn" href="#/negocios">Conoce Glow para negocios</a></div></section>
    <p class="c dim xs" style="margin-top:26px">Glow · Hecho en Panamá para Latinoamérica · Versión demo: los negocios marcados como ejemplo son de muestra.</p>
  </main>`;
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
  const km = d => d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km';
  const portada = (t, h) => t.portada ? `<div class="ex-cov" style="height:${h}px;background-image:url(${t.portada})"></div>` : `<div class="ex-cov" style="height:${h}px;background:radial-gradient(90% 120% at 100% 0%,${t.color2},transparent 60%),linear-gradient(135deg,${t.color},${t.color2})"><span class="ex-cov-ic">${{ barberia: '✂️', unas: '💅', spa: '🌿', salon: '💇', estetica: '✨' }[t.tipo] || '✦'}</span></div>`;
  const logo = (t, cls = '') => `<div class="av ${cls}" style="--c:linear-gradient(135deg,${t.color2},${t.color})${t.logo ? `;background:#fff url(${t.logo}) center/contain no-repeat` : ''}">${t.logo ? '' : esc(ini(t.nombre))}</div>`;
  const tarjeta = ({ t, d, dest }) => { const [r, n] = rating(t); const p = prox(t); return `<a class="ex-card ${dest ? 'dest' : ''}" href="#/s/${t.slug}" data-t="${t.id}" ${dest ? 'data-ad="1"' : ''}>
      ${portada(t, 120)}${dest ? '<span class="tag-dest">Destacado</span>' : ''}${t.demo ? '<span class="ex-ej">ejemplo</span>' : ''}
      <div class="ex-cb">${logo(t, 'ex-logo')}<div class="b ex-nom">${esc(t.nombre)}</div>
        <div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · ${esc((t.zona || '').split(',')[0])} · ${km(d)}</div>
        <div class="row sp" style="margin-top:8px">${r ? `<span class="sm">${estrellas(r, 12)} <b>${r.toFixed(1)}</b> <span class="xs mut">(${n})</span></span>` : '<span class="xs mut">Nuevo en Glow</span>'}${p ? `<span class="pill ok">${p}</span>` : ''}</div></div></a>`; };

  function pinta() {
    const { u, yo, lista, dest, promos } = datos();
    $('#loc-n', el).textContent = u.nombre || 'Tu ubicación';
    $$('.ex-cat', el).forEach(b => b.classList.toggle('on', b.dataset.cat === st.cat));
    mr && mr.quitar(); mr = null; pararSvg && pararSvg(); pararSvg = null;
    cuerpo.innerHTML = `
      ${dest.length ? `<section class="in2" style="margin-top:30px"><div class="row sp"><h2>Destacados cerca de ti</h2><span class="xs mut" title="Negocios que pagan para salir primero">Anuncio</span></div>
        <div class="scroll-x ex-dest" style="margin-top:12px">${dest.map(x => { const [r, n] = rating(x.t); const pr = S.promos(x.t.id).filter(S.promoDisponible)[0]; return `<a class="ex-big" href="#/s/${x.t.slug}" data-t="${x.t.id}" data-ad="1">${portada(x.t, 170)}<span class="tag-dest">Destacado</span>
          <div class="ex-big-b">${logo(x.t, 'lg')}<div class="g" style="min-width:0"><div class="b" style="font-size:18px">${esc(x.t.nombre)}</div><div class="xs mut">${esc(S.TIPOS[x.t.tipo] || '')} · ${km(x.d)}${r ? ` · <b style="color:var(--txt)">★ ${r.toFixed(1)}</b> (${n})` : ''}</div>${pr ? `<div class="promo-mini" style="margin-top:8px"><span class="xs"><b style="color:${x.t.color}">-${Math.round((1 - pr.precio / pr.normal) * 100)}%</b> ${esc(pr.titulo)} · quedan ${pr.cupos - (pr.vendidos || 0)}</span></div>` : ''}</div></div></a>`; }).join('')}</div></section>` : ''}
      ${promos.length ? `<section class="in3" style="margin-top:30px"><div class="row sp"><h2>Promos con cupos</h2><span class="xs mut">${promos.length} disponibles</span></div>
        <div class="scroll-x" style="margin-top:12px">${promos.slice(0, 12).map(({ p, t, d }) => { const q = p.cupos - (p.vendidos || 0); return `<a class="ex-promo" href="#/s/${t.slug}?promo=${p.id}" style="--c:${t.color};--c2:${t.color2}"><div class="row sp"><span class="ex-pct">-${Math.round((1 - p.precio / p.normal) * 100)}%</span><span class="xs mut">${km(d)}</span></div>
          <div class="b" style="margin-top:8px">${esc(p.titulo)}</div><div class="row xs mut" style="gap:6px;margin-top:2px">${logo(t, 'ex-xs')}${esc(t.nombre)}</div>
          <div class="row" style="gap:8px;align-items:baseline;margin-top:8px"><b style="font-size:24px">${S.money(p.precio)}</b><s class="xs dim">${S.money(p.normal)}</s></div>
          <div class="bar-c"><i style="width:${Math.min(100, (p.vendidos || 0) / p.cupos * 100)}%;background:linear-gradient(90deg,${t.color2},${t.color})"></i></div><div class="xs ${q <= 10 ? 'b' : 'mut'}" style="margin-top:6px;${q <= 10 ? 'color:var(--bad)' : ''}">Quedan ${q} de ${p.cupos}</div></a>`; }).join('')}</div></section>` : ''}
      <section class="in3" style="margin-top:30px"><div class="row sp wrapx" style="gap:10px"><div><h2>Explora cerca de ti</h2><p class="mut sm" style="margin:2px 0 0">${lista.length} negocio${lista.length === 1 ? '' : 's'} a menos de ${st.radio} km de ${esc(u.nombre || 'ti')}</p></div>
        <div class="seg">${[3, 5, 10, 25].map(r => `<button class="${r === st.radio ? 'on' : ''}" data-r="${r}">${r} km</button>`).join('')}</div></div>
        <div class="ex-split" style="margin-top:14px">
          <div class="ex-mapa-w"><div id="ex-mapa" class="ex-mapa"><div class="ex-cargando">${ic('globe', 22)} Cargando mapa…</div></div><div id="ex-pop"></div></div>
          <div class="ex-lista">${lista.length ? lista.map(tarjeta).join('') : `<div class="card flat c" style="padding:30px"><h3>No encontramos negocios${st.q ? ` para “${esc(st.q)}”` : ''} a menos de ${st.radio} km</h3><p class="mut sm">Prueba otra categoría o un radio más grande.</p><button class="btn ghost sm" data-r="25">Ver hasta 25 km</button></div>`}</div>
        </div></section>`;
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
    const x = e.target.closest('[data-cat],[data-r],[data-a]'); if (!x) return;
    if (x.dataset.cat) { st.cat = x.dataset.cat; sessionStorage.setItem('glow.cat', st.cat); return pinta(); }
    if (x.dataset.r) { st.radio = +x.dataset.r; sessionStorage.setItem('glow.radio', st.radio); return pinta(); }
    if (x.dataset.a === 'ubic') return cambiarUbic();
    if (x.dataset.a === 'cerrarpop') { $('#ex-pop', cuerpo).innerHTML = ''; $$('.ex-card', cuerpo).forEach(c => c.classList.remove('sel')); }
  };
  let tq = null; $('#q', el).oninput = e => { clearTimeout(tq); tq = setTimeout(() => { st.q = e.target.value; pinta(); }, 300); };
  pinta();
  if (!ubic() && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') navigator.geolocation.getCurrentPosition(p => { sessionStorage.setItem('glow.ubic', JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude, nombre: 'Tu ubicación' })); pinta(); }); }).catch(() => {});
  return () => { mr && mr.quitar(); pararSvg && pararSvg(); };
}
