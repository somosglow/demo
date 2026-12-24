/* Llévame: de tu ubicación al negocio, calle por calle y con voz.
   La ruta se calcula en el celular (rutas.js); tu ubicación no se guarda ni se envía. */
import { esc, h12 } from './ui.js';
const RAD = Math.PI / 180;
export const metros = (a, b) => Math.hypot((b[0] - a[0]) * 111320 * Math.cos(a[1] * RAD), (b[1] - a[1]) * 110570);
const rumboA = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(a[1] * RAD), b[1] - a[1]) / RAD + 360) % 360, giro = (a, b) => ((b - a + 540) % 360) - 180;
export const largo = m => m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(m < 9950 ? 1 : 0) + ' km';
const dicho = m => { if (m < 950) { const n = m < 100 ? Math.max(10, Math.round(m / 10) * 10) : Math.round(m / 50) * 50; return n + ' metros'; } const k = Math.round(m / 100) / 10; return k === 1 ? 'un kilómetro' : k < 10 ? String(k).replace('.', ' punto ') + ' kilómetros' : Math.round(k) + ' kilómetros'; };
export const dura = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
const llegada = s => { const d = new Date(Date.now() + s * 1000); return h12(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')); };
const ORD = ['', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta'];
export function frase(p, corta) {
  const en = p.nombre ? ' en ' + p.nombre : '', ha = p.nombre ? ' hacia ' + p.nombre : '';
  switch (p.tipo) {
    case 'gira': return `Gira a la ${p.lado}${en}`; case 'leve': return `Gira un poco a la ${p.lado}${en}`; case 'cerrado': return `Gira cerrado a la ${p.lado}${en}`;
    case 'mantente': return `Mantente a la ${p.lado}${ha}`; case 'salida': return `Toma la salida a la ${p.lado}${ha}`; case 'vuelta': return `Da la vuelta${en}`;
    case 'rotonda': return corta ? `Rotonda: ${p.n}.ª salida${ha}` : `En la rotonda, toma la ${ORD[p.n] || p.n + 'ª'} salida${ha}`; default: return p.lado ? `Tu destino está a la ${p.lado}` : 'Llegas a tu destino';
  }
}
const sv = (d, x = '') => `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${x}><path d="${d}"/></svg>`;
export const flecha = p => { const z = p.lado === 'izquierda' ? 'style="transform:scaleX(-1)"' : ''; return p.tipo === 'gira' ? sv('M15 41V25q0-8 8-8h15M30 9l8 8-8 8', z) : ['leve', 'mantente', 'salida'].includes(p.tipo) ? sv('M17 42V29q0-4 3-7L33 9M21 9h12v12', z) : p.tipo === 'cerrado' ? sv('M14 42V14l20 20M34 21v13H21', z) : p.tipo === 'vuelta' ? sv('M33 42V19a9 9 0 0 0-18 0v13M8 25l7 8 7-8') : p.tipo === 'rotonda' ? sv('M24 43V33M24 33a10 10 0 1 1 7-3M31 18l7-8M29 9h9v9') : p.tipo === 'llegada' ? sv('M13 43V7M13 9h22l-6 8 6 8H13') : sv('M24 42V8M13 19 24 8l11 11'); };
const bocina = si => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor"/>${si ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5m0-5-5 5"/>'}</svg>`;
const MI = { carro: 'M5 16h14M4 16v-4l2-5.5A2 2 0 0 1 8 5h8a2 2 0 0 1 2 1.5l2 5.5v4a1 1 0 0 1-1 1h-1.5M4 12h16M6.5 19v-2M17.5 19v-2', pie: 'M13 4.500h.01M9 21l2.5-6 -2-3 1-4.5 3.5 1.5 1.5 2.5 2.5 1M11.5 15l3 2 1 4M10.5 7.5 7.5 9.5 7 12.5', bus: 'M6 4h12a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2ZM4 11h16M7.5 14h.01M16.5 14h.01M7 17v3M17 17v3' };
const im = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${MI[k]}"/></svg>`;

let W = null, nW = 0; const esp = new Map();
function pedirRuta(de, a, modo, rb = null) {
  if (!W) { W = new Worker(new URL('./rutas.js', import.meta.url), { type: 'module' }); W.onmessage = e => { const f = esp.get(e.data.id); esp.delete(e.data.id); f && (e.data.error ? f[1](new Error(e.data.error)) : f[0](e.data.r)); }; W.onerror = () => { esp.forEach(f => f[1](new Error('rutas'))); esp.clear(); W = null; }; }
  return new Promise((ok, mal) => { const id = ++nW; esp.set(id, [ok, mal]); W.postMessage({ id, de, a, modo, rb }); setTimeout(() => { if (esp.delete(id)) mal(new Error('tarda mucho')); }, 25000); });
}
/** Dónde vas dentro de la ruta. Mira primero cerca de donde ibas, para no saltar a otra parte de la misma calle. */
export function proyecta(r, ll, desde = 0) {
  const kx = 111320 * Math.cos(ll[1] * RAD), mira = (i0, i1) => { let b = null; for (let i = i0; i < i1; i++) { const a = r.g[i], c = r.g[i + 1], ax = (a[0] - ll[0]) * kx, ay = (a[1] - ll[1]) * 110570, dx = (c[0] - a[0]) * kx, dy = (c[1] - a[1]) * 110570, L = dx * dx + dy * dy || .01, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)), d = Math.hypot(ax + t * dx, ay + t * dy); if (!b || d < b.lejos - .5) b = { i, lejos: d, p: [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], d: r.dm[i] + (r.dm[i + 1] - r.dm[i]) * t, s: r.ts[i] + (r.ts[i + 1] - r.ts[i]) * t, r: rumboA(a, c) }; } return b; };
  const n = r.g.length - 1; let hasta = desde; while (hasta < n && r.dm[hasta] < r.dm[desde] + 700) hasta++; const c = mira(Math.max(0, desde - 2), Math.min(n, hasta + 1)); return c && c.lejos < 45 ? c : [c, mira(0, n)].filter(Boolean).sort((a, b) => a.lejos - b.lejos)[0];
}

/** ctx: { map, M, cont, quieto, onGuia, elige(p), vuelve(t) } */
export function crearGuia(ctx) {
  const { map, M, cont, quieto } = ctx; let g = null;
  let voz = true, modoAnt = 'carro'; try { voz = localStorage.getItem('glow.mapaVoz') !== '0'; modoAnt = localStorage.getItem('glow.mapaVoy') || 'carro'; } catch (e) {}
  const di = (x, ya = true) => { if (!voz || !window.speechSynthesis) return; try { if (ya) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(x), vs = speechSynthesis.getVoices(); u.lang = 'es-US'; u.voice = vs.find(v => /es[-_](US|MX|419)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null; u.rate = 1.03; speechSynthesis.speak(u); } catch (e) {} };
  const q = k => g.ui.querySelector(k), FC = f => ({ type: 'FeatureCollection', features: f }), LS = (c, p = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: c } });
  const brujula = e => { if (!g?.p || g.p.vel > 4) return; const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null) return; const r = (h + (screen.orientation?.angle || 0)) % 360; if (Math.abs(giro(g.p.r, r)) > 6) g.p.r = r; };
  const BR = ['deviceorientationabsolute', 'deviceorientation'];

  /* línea de la ruta: lo que falta en coral, lo recorrido en gris; punteada donde se camina fuera de la calle */
  function linea() {
    const S = map.getSource('ruta'), P = map.getSource('guia'); if (!S) return; const r = g?.r; if (!g) { S.setData(FC([])); P?.setData(FC([])); return; }
    if (!r) { S.setData(FC([])); P?.setData(FC(g.v && g.fase === 'voy' ? [LS([g.v.ll, g.d])] : [])); return; }
    const pr = g.pr, k = r.modo === 'pie' ? 'pie' : 'carro', f = []; if (pr && g.fase === 'voy') { const p0 = g.v && metros(g.v.ll, pr.p) < 60 ? g.v.ll : pr.p; let j = pr.i; while (j > 0 && r.dm[pr.i] - r.dm[j] < 1500) j--; f.push(LS([...r.g.slice(j, pr.i + 1), p0], { k: 'ya' })); f.push(LS([p0, ...r.g.slice(pr.i + 1)], { k })); } else f.push(LS(r.g, { k }));
    S.setData(FC(f)); const u = r.g[r.g.length - 1], o = []; if (r.final > 12) o.push(LS([u, g.d])); if (g.fase === 'plan' && r.acceso > 12 && g.p) o.push(LS([g.p.ll, r.g[0]])); P?.setData(FC(o));
  }

  function guiar(p) {
    if (!p || !navigator.geolocation) return false; terminar();
    const el = document.createElement('div'); el.className = 'mv-flecha'; el.innerHTML = '<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M24 4 41 42 24 33 7 42Z" fill="#FF7A59" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>';
    const ui = document.createElement('div'); ui.className = 'mv-guia plan'; cont.append(ui); cont.classList.add('guiando'); ctx.onGuia?.(true); ctx.elige(p);
    g = { neg: p, t: p.t, d: p.ll, ui, el, fase: 'plan', modo: ['carro', 'pie', 'bus'].includes(modoAnt) ? modoAnt : 'carro', rs: {}, m: new M.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }), p: null, v: null, z: 17, ult: 0, sin: 0, k: 1, ta: 0, te: 0, av: {}, fuera: 0 };
    ui.onclick = toque; plan();
    g.w = navigator.geolocation.watchPosition(x => g && fijo(x), e => { if (!g || g.p) return; g.error = e.code === 1 ? 'Activa tu ubicación para llevarte' : 'No encuentro tu ubicación'; plan(); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    const u = ctx.ultima?.(); if (u) fijo(u); // el mapa ya sabía dónde estás
    return true;
  }
  const waze = () => `https://waze.com/ul?ll=${g.d[1]},${g.d[0]}&navigate=yes`, gmaps = () => `https://www.google.com/maps/dir/?api=1&destination=${g.d[1]},${g.d[0]}&travelmode=transit`;

  /* ---------- antes de salir: de dónde a dónde, cómo vas y a qué hora llegas ---------- */
  function plan() {
    const T = [['carro', 'Carro'], ['pie', 'A pie'], ['bus', 'Transporte']], r = g.rs[g.modo], dt = x => { const y = g.rs[x]; return x === 'bus' ? 'Metro y bus' : y === undefined ? '…' : y ? dura(y.s) : '—'; };
    const recta = g.p && metros(g.p.ll, g.d), cerca = g.rs.carro?.calle || g.rs.pie?.calle; g.r = g.modo === 'bus' || (r && r.modo === 'carro' && !r.sentidos) ? null : r || null; // sin saber el sentido de las calles no se guía en carro
    g.ui.innerHTML = `<div class="mv-de"><div class="mv-ab2"><p><i class="a"></i><span><small>Desde</small><b>${g.p ? 'Tu ubicación' : esc(g.error || 'Buscando tu ubicación…')}</b>${g.p && cerca ? `<em>${esc(cerca)}</em>` : ''}</span></p><p><i class="b"></i><span><small>Hasta</small><b>${esc(g.t.nombre)}</b>${g.t.zona ? `<em>${esc(g.t.zona)}</em>` : ''}</span></p></div><button data-gx aria-label="Cerrar">✕</button></div>
      <div class="mv-hoja"><div class="mv-tabs" role="group" aria-label="Cómo vas">${T.map(([k, n]) => `<button data-gm="${k}" aria-pressed="${g.modo === k}">${im(k)}<span>${n}</span><b>${dt(k)}</b></button>`).join('')}</div>
      ${g.modo === 'bus' ? `<p class="mv-res">Google Maps te muestra qué Metro o MiBus tomar, dónde subirte y a qué hora llegas.</p><a class="mv-ir" target="_blank" rel="noopener" href="${gmaps()}">Ver Metro y buses</a>`
        : r ? `<p class="mv-res"><b>Llegas a las ${llegada(r.s)}</b> <span>${largo(r.m)}${r.modo === 'carro' ? ' · aproximado, sin contar tranques' : ''}</span></p>${g.modo === 'carro' && !r.sentidos ? `<a class="mv-ir" target="_blank" rel="noopener" href="${waze()}">Ir con Waze</a>` : g.modo === 'carro' ? `<div class="mv-dos"><a class="mv-ir" target="_blank" rel="noopener" href="${waze()}">Ir con Waze</a><button data-gv>Guiarme aquí</button></div>` : '<div class="mv-dos"><button class="mv-ir" data-gv>Empezar</button></div>'}`
        : r === null ? `<p class="mv-res">No encontré una ruta ${g.modo === 'pie' ? 'a pie' : 'por calle'}${recta ? `. En línea recta son ${largo(recta)}` : ''}.</p><div class="mv-dos"><button class="mv-ir" data-gv>Seguir en el mapa</button><a target="_blank" rel="noopener" href="${waze()}">Waze</a></div>`
        : `<p class="mv-res">${g.p ? 'Buscando la mejor ruta…' : g.error ? 'Permite la ubicación en tu navegador y vuelve a intentar.' : 'Un momento…'}</p>`}</div>`;
    linea();
  }
  function encuadra() { if (!g?.p) return; const b = new M.LngLatBounds(); (g.r?.g || []).forEach(x => b.extend(x)); b.extend(g.p.ll); b.extend(g.d); const h = cont.clientHeight; map.fitBounds(b, { padding: { top: Math.min((q('.mv-de')?.offsetHeight || 150) + 100, h * .36), bottom: Math.min((q('.mv-hoja')?.offsetHeight || 230) + 50, h * .42), left: 50, right: 50 }, maxZoom: 16.5, pitch: 0, bearing: 0, duration: quieto ? 0 : 1100 }); }
  async function calcula() {
    const yo = g, de = [...g.p.ll]; const uno = async m => { try { const r = await pedirRuta(de, yo.d, m); if (g === yo) yo.rs[m] = r; } catch (e) { console.warn('ruta', e.message); if (g === yo) yo.rs[m] = null; } if (g === yo && yo.fase === 'plan') { plan(); if (yo.modo === m) encuadra(); } };
    await uno(yo.modo === 'pie' ? 'pie' : 'carro'); if (g === yo) await uno(yo.modo === 'pie' ? 'carro' : 'pie');
  }
  function toque(e) {
    e.stopPropagation(); const c = k => e.target.closest(k); if (c('[data-gx]')) return terminar(true); if (c('[data-ga]')) return terminar();
    const m = c('[data-gm]'); if (m) { g.modo = m.dataset.gm; try { localStorage.setItem('glow.mapaVoy', modoAnt = g.modo); } catch (x) {} plan(); encuadra(); return; }
    if (c('[data-gv]')) return empezar(); if (c('[data-gr]')) { g.sin = 0; g.vuelve = true; q('[data-gr]').hidden = true; }
    const z = c('[data-gz]'); if (z) { voz = !voz; try { localStorage.setItem('glow.mapaVoz', voz ? '1' : '0'); } catch (x) {} z.innerHTML = bocina(voz); z.setAttribute('aria-pressed', voz); voz ? di('Voz activada') : window.speechSynthesis?.cancel(); }
  }

  /* ---------- en camino ---------- */
  function empezar() {
    g.fase = 'voy'; g.r = g.rs[g.modo] || null; g.ui.classList.remove('plan'); g.el.style.display = '';
    g.ui.innerHTML = `<div class="mv-gt"><span class="mv-gd" aria-hidden="true">${flecha({ tipo: 'recto' })}</span><div class="g"><b data-gdist></b><span data-gtxt></span><small data-gsig></small></div><button data-gz aria-label="Voz" aria-pressed="${voz}">${bocina(voz)}</button></div>
      <div><div class="mv-gb"><span class="mv-gc" hidden></span><button data-gr hidden>Volver a mí</button><a data-ga href="#/s/${esc(g.t.slug)}" hidden>Ya llegué</a>${g.neg.avisar ? `<a target="_blank" rel="noopener" href="${esc(g.neg.avisar)}">Avisar que voy</a>` : ''}</div>
      <div class="mv-pie"><span class="mv-gv"><b>0</b>km/h</span><div class="g"><b data-ghora></b><span data-gfalta></span></div><button data-gx>Salir</button></div></div>`;
    const r = g.r, p0 = r?.pasos[0]; di(`Vamos a ${g.t.nombre}.` + (r ? ` Llegas en ${dura(r.s).replace(' h', ' horas').replace(/^1 horas/, 'una hora').replace('min', 'minutos')}.` + (p0 ? ` ${p0.d > 40 ? 'En ' + dicho(p0.d) + ', ' + frase(p0).replace(/^./, x => x.toLowerCase()) : frase(p0)}.` : '') : ''));
    if (p0) g.av[0] = 1; const DO = window.DeviceOrientationEvent, oir = () => BR.forEach(k => addEventListener(k, brujula)); if (DO?.requestPermission) DO.requestPermission().then(x => x === 'granted' && g && oir()).catch(() => {}); else if (DO) oir();
    const yo = g; navigator.wakeLock?.request('screen').then(l => { if (g === yo) g.luz = l; else l.release(); }).catch(() => {});
    if (g.p) { g.pr = r && proyecta(r, g.p.ll); if (g.pr) g.p.r = g.pr.r; arranca(); pinta(); }
  }
  function arranca() { const c = g.p.pos || g.p.ll; g.v = { ll: [...c], r: g.p.r }; g.m.setLngLat(c).setRotation(g.p.r).addTo(map); g.sin = performance.now() + (quieto ? 0 : 1900); g.vuelve = true; map.flyTo({ center: c, zoom: g.z, pitch: 60, bearing: g.p.r, offset: [0, cont.clientHeight * .18], duration: quieto ? 0 : 1800, essential: true }); cancelAnimationFrame(g.raf); g.raf = requestAnimationFrame(cuadro); }
  function fijo(x) {
    const c = x.coords, ll = [c.longitude, c.latitude], ah = x.timestamp || Date.now(), a = g.p, mueve = a ? metros(a.ll, ll) : 0, seg = a ? Math.max(.5, (ah - a.ah) / 1000) : 1, dv = a && mueve > 4 && seg < 30 ? mueve / seg * 3.6 : 0, vel = c.speed != null && c.speed >= 0 ? c.speed * 3.6 : dv < 160 ? dv : 0;
    let r = a ? a.r : rumboA(ll, g.d); if (c.heading != null && !isNaN(c.heading) && vel > 3) r = c.heading; else if (mueve > 8) r = rumboA(a.ll, ll); else if (a && mueve < 3 && vel < 2) ll.splice(0, 2, ...a.ll); // quieto: el GPS tiembla, la flecha no
    g.p = { ll, r, vel, ah, acc: c.accuracy || 10 }; const primera = !a; if (primera) { if (g.fase === 'plan') { g.m.setLngLat(ll).setRotation(r).addTo(map); g.v = { ll: [...ll], r }; plan(); encuadra(); calcula(); } else arranca(); return; }
    if (g.fase === 'plan') { g.m.setLngLat(ll).setRotation(r); g.v = { ll: [...ll], r }; return; }
    if (g.r && !g.llego) {
      const pr = proyecta(g.r, ll, g.pr?.i || 0), tol = Math.max(g.modo === 'pie' ? 28 : 38, Math.min(80, g.p.acc * 1.2)), contra = g.modo !== 'pie' && vel > 12 && Math.abs(giro(r, pr.r)) > 120;
      if (pr.lejos < tol && !contra) { const av = pr.s - (g.pr?.s ?? pr.s); if (av >= 0 && av < 600) { g.ta = g.ta * .97 + seg; g.te = g.te * .97 + av; g.k = Math.max(.6, Math.min(4, (g.ta + 150) / (g.te + 150))); } g.pr = pr; g.fuera = 0; g.p.pos = pr.p; if (vel > 3 || g.modo !== 'pie') g.p.r = pr.r; }
      else if (++g.fuera >= 3 && !g.calc && ah - (g.uRec || 0) > 8000) recalcula();
    }
    pinta();
  }
  async function recalcula() {
    const yo = g; g.calc = true; g.uRec = g.p.ah; di('Recalculando'); q('[data-gtxt]').textContent = 'Recalculando la ruta…';
    try { const r = await pedirRuta([...g.p.ll], g.d, g.modo, g.p.vel > 8 ? g.p.r : null); if (g !== yo) return; if (r) { g.r = g.rs[g.modo] = r; g.av = {}; g.fuera = 0; g.pr = proyecta(r, g.p.ll); linea(); pinta(); } } catch (e) {} finally { yo.calc = false; }
  }
  function pinta() {
    const { vel, ll } = g.p, r = g.r, recta = metros(ll, g.d), pie = g.modo === 'pie'; const falta = r && g.pr ? Math.max(0, r.m - g.pr.d) + (r.final > 12 ? r.final : 0) : recta;
    q('.mv-gv b').textContent = Math.round(vel); q('.mv-gv').hidden = pie; g.z = pie ? 17.6 : vel > 80 ? 15.3 : vel > 55 ? 15.9 : vel > 25 ? 16.6 : 17.2;
    const lleg = recta < (pie ? 25 : 45) || (r && g.pr && r.m - g.pr.d < 22); if (lleg && !g.llego) { g.llego = true; g.ui.classList.add('llego'); q('[data-ga]').hidden = false; const u = r?.pasos[r.pasos.length - 1]; di(`Llegaste a ${g.t.nombre}.` + (u?.lado ? ` Está a la ${u.lado}.` : '')); navigator.vibrate?.(60); } else if (g.llego && recta > 150) { g.llego = false; g.ui.classList.remove('llego'); q('[data-ga]').hidden = true; }
    if (g.llego) { q('.mv-gd').innerHTML = flecha({ tipo: 'llegada' }); q('[data-gdist]').textContent = 'Llegaste'; q('[data-gtxt]').textContent = g.t.nombre; q('[data-gsig]').textContent = ''; q('[data-ghora]').textContent = 'Ya estás aquí'; q('[data-gfalta]').textContent = ''; return; }
    if (!r || !g.pr) { q('[data-gdist]').textContent = largo(recta) + ' en línea recta'; q('[data-gtxt]').textContent = g.t.nombre; q('[data-ghora]').textContent = largo(recta); q('[data-gfalta]').textContent = ''; return; }
    const s = Math.max(20, (r.s - g.pr.s) * g.k); q('[data-ghora]').textContent = llegada(s); q('[data-gfalta]').textContent = `${dura(s)} · ${largo(falta)}`;
    const n = r.pasos.findIndex(p => p.d > g.pr.d + 4), p = r.pasos[n < 0 ? r.pasos.length - 1 : n], d = Math.max(0, p.d - g.pr.d), sig = r.pasos[n + 1]; if (g.calc) return;
    if (g.n !== n) { g.n = n; q('.mv-gd').innerHTML = flecha(p); } q('[data-gdist]').textContent = largo(d); q('[data-gtxt]').textContent = p.tipo === 'llegada' ? g.t.nombre : frase(p, true); q('[data-gsig]').textContent = sig && sig.d - p.d < 250 ? 'Luego: ' + (sig.tipo === 'llegada' ? 'llegas' : frase(sig, true).replace(/^./, x => x.toLowerCase())) : g.p.acc > 90 ? 'Señal de GPS débil' : '';
    if (d < 160 && !pie) g.z += .5; const cal = q('.mv-gc'); try { const o = map.project(ll), f = map.queryRenderedFeatures([[o.x - 60, o.y - 60], [o.x + 60, o.y + 60]], { layers: ['n-calle', 'n-calle2'] })[0], nm = f && (f.properties['name:es'] || f.properties.name); cal.hidden = !nm; if (nm) cal.textContent = nm; } catch (e) {}
    /* avisos: con tiempo, otra vez llegando y justo en el giro; más lejos si vas rápido */
    const ya = pie ? 14 : Math.max(30, vel / 3.6 * 5), pre = pie ? 70 : vel > 75 ? 700 : vel > 45 ? 400 : 220, lej = pie ? 0 : vel > 75 ? 2000 : 0, a = g.av[n] || 0, fr = frase(p), min = fr.replace(/^./, x => x.toLowerCase()), lig = sig && sig.d - p.d < 90 && sig.tipo !== 'llegada' ? ', y luego ' + frase(sig).replace(/^./, x => x.toLowerCase()) : '';
    if (d <= ya && a < 4) { g.av[n] = 4; if (p.tipo !== 'llegada') di(fr + lig); } else if (d <= pre && d > ya * 1.7 && a < 3) { g.av[n] = 3; di(p.tipo === 'llegada' ? `En ${dicho(d)} llegas a tu destino` : `En ${dicho(d)}, ${min}`); } else if (lej && d <= lej && d > pre * 1.6 && a < 2) { g.av[n] = 2; di(`En ${dicho(d)}, ${min}`); } else if (!a) { g.av[n] = 1; if (d > (pie ? 400 : 1500)) di(`Sigue derecho ${dicho(d)}`, false); }
  }
  function cuadro(ts) {
    if (!g || g.fase !== 'voy') return; g.raf = requestAnimationFrame(cuadro); const dt = Math.min(.1, (ts - (g.ult || ts)) / 1000); g.ult = ts; if (document.hidden || !g.p) return; const ob = g.p.pos || g.p.ll;
    const k = quieto ? 1 : 1 - Math.exp(-dt * 2.2), v = g.v, dr = giro(v.r, g.p.r), lejos = metros(v.ll, ob), libre = performance.now() > g.sin, dz = g.z - map.getZoom();
    if (lejos > 400) v.ll = [...ob]; else if (lejos > .15) v.ll = [v.ll[0] + (ob[0] - v.ll[0]) * k, v.ll[1] + (ob[1] - v.ll[1]) * k]; v.r = (v.r + dr * k + 360) % 360;
    if (lejos > .15 || Math.abs(dr) > .2 || !g.ln) { g.m.setLngLat(v.ll).setRotation(v.r); if (ts - (g.ln || 0) > 300) { g.ln = ts; linea(); } }
    const br = q('[data-gr]'); if (!libre) return; if (!br.hidden) br.hidden = true;
    if (lejos > .15 || Math.abs(giro(map.getBearing(), v.r)) > .3 || Math.abs(dz) > .02 || Math.abs(map.getPitch() - 60) > .5 || g.vuelve) { g.vuelve = false; const kz = quieto ? 1 : 1 - Math.exp(-dt * 1.4); map.easeTo({ center: v.ll, zoom: map.getZoom() + dz * kz, pitch: map.getPitch() + (60 - map.getPitch()) * kz, bearing: map.getBearing() + giro(map.getBearing(), v.r) * k, offset: [0, cont.clientHeight * .18], duration: 0, animate: false }); }
  }
  /* si mueves el mapa con el dedo, espera 8 segundos y vuelve a ti */
  const toca = () => { if (g?.fase !== 'voy' || !g.p) return; g.sin = performance.now() + 8000; g.vuelve = true; q('[data-gr]').hidden = false; };
  ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart'].forEach(k => map.on(k, e => e.originalEvent && toca()));
  function terminar(vuelve) { if (!g) return; const x = g; g = null; navigator.geolocation.clearWatch(x.w); window.speechSynthesis?.cancel(); BR.forEach(k => removeEventListener(k, brujula)); cancelAnimationFrame(x.raf); x.luz?.release?.().catch?.(() => {}); x.m.remove(); x.ui.remove(); cont.classList.remove('guiando'); linea(); ctx.onGuia?.(false); if (vuelve) ctx.vuelve(x.t); }
  return { guiar, terminar, linea, toca, get activa() { return !!g; } };
}
