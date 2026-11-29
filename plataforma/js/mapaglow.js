import * as S from './store.js';
import { esc, ini } from './ui.js';

/* ================================================================
   Mapa Glow: mapa propio, dibujado por nosotros en el navegador.
   Sin proveedores ni pagos. Datos libres (Natural Earth, dominio público)
   para toda América: costas, países, provincias, ríos, lagos, parques,
   zonas urbanas, carreteras y ciudades. Si existe data/calles-<pais>.json
   (calles de OpenStreetMap que convertimos nosotros), también dibuja cada calle.
   ================================================================ */
let DATA = null, cargando = null; const CALLES = {};
function cargar() {
  if (DATA) return Promise.resolve(DATA);
  if (cargando) return cargando;
  cargando = fetch('data/mapa-america.json').then(r => r.json()).then(d => { DATA = prep(d); return DATA; });
  return cargando;
}
function cargarCalles(pais) {
  if (CALLES[pais] !== undefined) return Promise.resolve(CALLES[pais]);
  return fetch(`data/calles-${pais}.json`).then(r => r.ok ? r.json() : null).then(d => (CALLES[pais] = d ? prepCalles(d) : null)).catch(() => (CALLES[pais] = null));
}
/* proyección Web Mercator a "mundo" 0..256 */
const MX = lon => (lon + 180) / 360 * 256;
const MY = lat => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256; };
const LON = x => x / 256 * 360 - 180;
const LAT = y => { const n = Math.PI - 2 * Math.PI * y / 256; return 180 / Math.PI * Math.atan(.5 * (Math.exp(n) - Math.exp(-n))); };
function proj(flat) { const n = flat.length / 2, a = new Float32Array(flat.length); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const x = MX(flat[2 * i]), y = MY(flat[2 * i + 1]); a[2 * i] = x; a[2 * i + 1] = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { a, b: [x0, y0, x1, y1] }; }
function prep(d) {
  return {
    countries: d.countries.map(([n, c]) => ({ n, ...proj(c) })), lakes: d.lakes.map(proj), urban: d.urban.map(proj), parks: d.parks.map(proj),
    rivers: d.rivers.map(([r, c]) => ({ r, ...proj(c) })), states: d.states.map(proj), roads: d.roads.map(([t, c]) => ({ t, ...proj(c) })),
    cities: d.cities.map(([n, lon, lat, r, cap]) => ({ n, x: MX(lon), y: MY(lat), r, cap })).sort((a, b) => a.r - b.r),
  };
}
function prepCalles(d) { return { calles: d.calles.map(([t, c, n]) => ({ t, n, ...proj(c) })), agua: (d.agua || []).map(proj), verde: (d.verde || []).map(proj), edif: (d.edif || []).map(proj) }; }

/* estilo tipo Waze */
const C = { mar: '#A9DBF7', tierra: '#F5F2EC', borde: '#C3B5A4', prov: 'rgba(150,130,110,.35)', urbano: '#FCEFC7', parque: '#CDEBBF', rio: '#8CCFF2', vial1: '#FFB627', vial1b: '#E09400', vial2: '#FFD966', vial2b: '#E6B640', vial3: '#FFFFFF', vial3b: '#D9D2C5', txt: '#3B3F4A', halo: 'rgba(255,255,255,.92)', edif: '#E7E1D6' };

export async function mapaGlow(cont, { negocios = [], centro = [8.98, -79.52], zoom = 12, yo = null, radioKm = 0, onElegir = null, estatico = false, vista = null } = {}) {
  cont.innerHTML = `<div class="mg-cargando">Dibujando el mapa…</div>`; cont.classList.add('mg');
  let D; try { D = await cargar(); } catch (e) { cont.innerHTML = '<div class="mg-cargando">No se pudo cargar el mapa</div>'; return null; }
  cont.innerHTML = `<canvas class="mg-c"></canvas><div class="mg-pins"></div>${estatico ? '' : '<div class="mg-ctrl"><button data-z="1">+</button><button data-z="-1">−</button><button data-z="yo" title="Mi ubicación">◎</button></div>'}<div class="mg-attr">Mapa Glow · datos Natural Earth${'' } y OpenStreetMap</div>`;
  const cv = cont.querySelector('canvas'), ctx = cv.getContext('2d'), capa = cont.querySelector('.mg-pins');
  let W = 0, H = 0, dpr = Math.min(2, devicePixelRatio || 1);
  /* cámara: centro en coordenadas de mundo y zoom (escala = 2^z) */
  const cam = { x: MX(centro[1]), y: MY(centro[0]), z: zoom };
  const tam = () => { const r = cont.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  tam();
  const escala = () => Math.pow(2, cam.z);
  const aPant = (x, y) => { const k = escala(); return [(x - cam.x) * k + W / 2, (y - cam.y) * k + H / 2]; };
  const vista0 = () => { const k = escala(); return [cam.x - W / 2 / k, cam.y - H / 2 / k, cam.x + W / 2 / k, cam.y + H / 2 / k]; };
  const ve = (b, v) => !(b[2] < v[0] || b[0] > v[2] || b[3] < v[1] || b[1] > v[3]);
  let calles = null; cargarCalles('pa').then(c => { calles = c; pedir(); });

  function camino(a, cerrar) { const k = escala(), ox = W / 2 - cam.x * k, oy = H / 2 - cam.y * k; ctx.moveTo(a[0] * k + ox, a[1] * k + oy); const n = a.length; const paso = cam.z < 6 ? 4 : 2; for (let i = 2; i < n; i += paso) ctx.lineTo(a[i] * k + ox, a[i + 1] * k + oy); if (cerrar) ctx.closePath(); }
  function rellenar(lista, color, v, alpha = 1) { ctx.beginPath(); for (const f of lista) { const b = f.b; if (ve(b, v)) camino(f.a, true); } ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill('evenodd'); ctx.globalAlpha = 1; }
  function lineas(lista, color, ancho, v, filtro = null, dash = null) { ctx.beginPath(); for (const f of lista) { if (filtro && !filtro(f)) continue; if (ve(f.b, v)) camino(f.a, false); } ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); }
  function etiqueta(t, x, y, tam, peso = 600, color = C.txt) { ctx.font = `${peso} ${tam}px Poppins, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3.5; ctx.strokeStyle = C.halo; ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y); }

  function dibujar() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const z = cam.z, v = vista0();
    ctx.fillStyle = C.mar; ctx.fillRect(0, 0, W, H);
    /* olas suaves del mar */
    rellenar(D.countries, C.tierra, v);
    if (z >= 5) rellenar(D.parks, C.parque, v, .9);
    if (z >= 5) rellenar(D.urban, C.urbano, v);
    if (calles) { if (z >= 11) rellenar(calles.verde, C.parque, v); if (z >= 11) rellenar(calles.agua, C.mar, v); if (z >= 15) rellenar(calles.edif, C.edif, v); }
    rellenar(D.lakes, C.mar, v);
    lineas(D.rivers, C.rio, Math.max(.6, (z - 3) * .45), v, f => f.r <= z + 2);
    if (z >= 5) lineas(D.states, C.prov, 1, v, null, [3, 4]);
    lineas(D.countries, C.borde, z < 5 ? .8 : 1.4, v);
    /* calles de la ciudad (cuando existen) */
    if (calles && z >= 11) {
      const w = (base) => Math.max(.6, base * Math.pow(1.6, z - 14));
      lineas(calles.calles, C.vial3b, w(5.2), v, f => f.t >= 3 && (z >= 13 || f.t <= 3)); lineas(calles.calles, C.vial3, w(4), v, f => f.t >= 3 && (z >= 13 || f.t <= 3));
      lineas(calles.calles, C.vial2b, w(7), v, f => f.t === 2); lineas(calles.calles, C.vial2, w(5.6), v, f => f.t === 2);
      lineas(calles.calles, C.vial1b, w(9), v, f => f.t === 1); lineas(calles.calles, C.vial1, w(7.4), v, f => f.t === 1);
    }
    /* carreteras de toda América */
    const rw = t => Math.max(.7, (t === 1 ? 2.6 : t === 2 ? 1.8 : 1.2) * Math.min(3, Math.pow(1.35, z - 7)));
    if (z >= 4) { lineas(D.roads, C.vial2b, rw(2) + 1.4, v, f => f.t >= 2 && z >= 6); lineas(D.roads, C.vial2, rw(2), v, f => f.t >= 2 && z >= 6); lineas(D.roads, C.vial1b, rw(1) + 1.6, v, f => f.t === 1); lineas(D.roads, C.vial1, rw(1), v, f => f.t === 1); }
    /* nombres de calles principales */
    if (calles && z >= 15) { ctx.font = '500 11px Poppins, system-ui'; let n = 0; for (const f of calles.calles) { if (!f.n || f.t > 3 || !ve(f.b, v) || n > 40) continue; const m = Math.floor(f.a.length / 4) * 2; const [x, y] = aPant(f.a[m], f.a[m + 1]); if (x < 20 || y < 20 || x > W - 20 || y > H - 20) continue; etiqueta(f.n, x, y, 10.5, 500, '#6B6457'); n++; } }
    /* países y ciudades */
    if (z < 7) { const vistos = new Set(); for (const c of D.countries) { if (vistos.has(c.n) || !ve(c.b, v)) continue; const bw = (c.b[2] - c.b[0]) * escala(); if (bw < 60) continue; vistos.add(c.n); const [x, y] = aPant((c.b[0] + c.b[2]) / 2, (c.b[1] + c.b[3]) / 2); etiqueta(c.n.toUpperCase(), x, y, Math.min(16, 9 + bw / 60), 700, 'rgba(90,80,70,.75)'); } }
    const ocup = []; const maxR = z < 4 ? 1 : z < 5 ? 2 : z < 6 ? 4 : z < 7 ? 6 : z < 9 ? 8 : 11;
    for (const c of D.cities) { if (c.r > maxR) continue; const [x, y] = aPant(c.x, c.y); if (x < -40 || y < -20 || x > W + 40 || y > H + 20) continue; const tam = c.cap ? 13 : c.r <= 3 ? 12 : 11; const w = c.n.length * tam * .55; if (ocup.some(o => Math.abs(o[0] - x) < (o[2] + w) / 2 + 6 && Math.abs(o[1] - y) < 16)) continue; ocup.push([x, y, w]);
      ctx.beginPath(); ctx.arc(x, y, c.cap ? 4 : 3, 0, 7); ctx.fillStyle = c.cap ? '#E5484D' : '#5B6170'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); etiqueta(c.n, x, y - 13, tam, c.cap ? 700 : 600); }
    /* radio de búsqueda */
    if (yo && radioKm) { const [x, y] = aPant(MX(yo[1]), MY(yo[0])); const rpx = radioKm / (40075 * Math.cos(yo[0] * Math.PI / 180)) * 256 * escala(); ctx.beginPath(); ctx.arc(x, y, rpx, 0, 7); ctx.fillStyle = 'rgba(255,122,89,.07)'; ctx.fill(); ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,122,89,.7)'; ctx.stroke(); ctx.setLineDash([]); }
    pines();
  }
  /* pines (HTML encima del lienzo), agrupados cuando se tocan */
  const pinsDatos = negocios.map((x, i) => ({ ...x, i, wx: MX(S.geoDe(x.t)[1]), wy: MY(S.geoDe(x.t)[0]) }));
  let selT = null;
  function pines() {
    const gr = []; for (const p of pinsDatos) { const [x, y] = aPant(p.wx, p.wy); if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue; const g = gr.find(g => Math.hypot(g.x - x, g.y - y) < 44); if (g) g.items.push(p); else gr.push({ x, y, items: [p] }); }
    let h = yo ? (() => { const [x, y] = aPant(MX(yo[1]), MY(yo[0])); return `<div class="mr-yo" style="position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%)"><i></i></div>`; })() : '';
    h += gr.map((g, n) => { if (g.items.length > 1 && !g.items.some(p => p.t === selT)) return `<button class="mg-grp" data-gx="${g.x}" data-gy="${g.y}" style="left:${g.x}px;top:${g.y}px">${g.items.length}</button>`;
      const p = g.items.find(p => p.t === selT) || g.items[0]; const t = p.t; const r = S.reviews(t.id); const rt = r.length ? r.reduce((a, x) => a + x.estrellas, 0) / r.length : 0;
      return `<button class="mr-pin mg-pin ${p.dest ? 'dest' : ''} ${t === selT ? 'sel' : ''}" data-pi="${p.i}" style="left:${g.x}px;top:${g.y}px;--c:${t.color};--c2:${t.color2}"><span class="mr-cab">${t.logo ? `<i style="background-image:url(${t.logo})"></i>` : `<b>${esc(ini(t.nombre))}</b>`}</span>${cam.z >= 12 || t === selT ? `<span class="mr-et"><span class="mr-n">${esc(t.nombre)}</span>${rt ? `<span class="mr-s">★ ${rt.toFixed(1)}</span>` : ''}</span>` : ''}${p.dest ? '<span class="mr-d">Destacado</span>' : ''}<span class="mr-punta"></span></button>`; }).join('');
    capa.innerHTML = h;
  }
  let raf = 0; const pedir = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; dibujar(); }); };
  /* animación de cámara */
  let anim = null;
  function volarA(x, y, z, ms = 1100) { const a = { ...cam }, t0 = performance.now(); cancelAnimationFrame(anim); const zMid = Math.min(a.z, z) - (Math.hypot(x - a.x, y - a.y) * escala() > W ? 1.2 : 0);
    const paso = now => { const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; cam.x = a.x + (x - a.x) * e; cam.y = a.y + (y - a.y) * e; cam.z = k < .5 ? a.z + (zMid - a.z) * (e * 2) : zMid + (z - zMid) * ((e - .5) * 2); dibujar(); if (k < 1) anim = requestAnimationFrame(paso); }; anim = requestAnimationFrame(paso); }
  function encuadrar(pts, pad = 70, zmax = 15) { if (!pts.length) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const z = Math.min(zmax, Math.log2(Math.min((W - pad * 2) / Math.max(1e-6, x1 - x0), (H - pad * 2 - 160) / Math.max(1e-6, y1 - y0)))); volarA((x0 + x1) / 2, (y0 + y1) / 2 + 40 / Math.pow(2, z), z, 1400); }
  /* entrada: de lejos (América) hacia la zona */
  const zFin = cam.z; if (!estatico) cam.z = Math.max(3, zFin - 6); dibujar();
  if (vista === 'pais') encuadrar(pinsDatos.map(p => [p.wx, p.wy]).concat([[MX(-83), MY(9.6)], [MX(-77.2), MY(7.2)]]), 30, 9);
  else if (!estatico) { if (pinsDatos.length > 1 && !yo) encuadrar(pinsDatos.map(p => [p.wx, p.wy])); else volarA(cam.x, cam.y, zFin, 1600); }
  /* gestos: arrastrar, pellizcar, rueda, doble toque */
  if (!estatico) {
    const ptrs = new Map(); let last = null, vel = [0, 0], tMov = 0, pinch = null, movido = 0;
    cv.style.touchAction = 'none';
    const onDown = e => { cancelAnimationFrame(anim); cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); movido = 0; if (ptrs.size === 1) last = [e.clientX, e.clientY]; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z }; } };
    const onMove = e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); const k = escala();
      if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); cam.z = Math.max(2.5, Math.min(18, pinch.z + Math.log2(d / pinch.d))); movido += 10; pedir(); return; }
      if (last) { const dx = e.clientX - last[0], dy = e.clientY - last[1]; movido += Math.abs(dx) + Math.abs(dy); cam.x -= dx / k; cam.y -= dy / k; vel = [dx, dy]; tMov = performance.now(); last = [e.clientX, e.clientY]; pedir(); } };
    const onUp = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (ptrs.size === 1) last = [...ptrs.values()][0]; if (ptrs.size === 0) { last = null; if (performance.now() - tMov < 60 && Math.hypot(...vel) > 2) { let [vx, vy] = vel; const ine = () => { vx *= .92; vy *= .92; const k = escala(); cam.x -= vx / k; cam.y -= vy / k; dibujar(); if (Math.hypot(vx, vy) > .3) anim = requestAnimationFrame(ine); }; anim = requestAnimationFrame(ine); } } };
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); const mx = e.clientX - r.left - W / 2, my = e.clientY - r.top - H / 2; const k0 = escala(); const wx = cam.x + mx / k0, wy = cam.y + my / k0; cam.z = Math.max(2.5, Math.min(18, cam.z - e.deltaY * .0025)); const k1 = escala(); cam.x = wx - mx / k1; cam.y = wy - my / k1; pedir(); }, { passive: false });
    cv.addEventListener('dblclick', e => { const r = cv.getBoundingClientRect(); const k = escala(); volarA(cam.x + (e.clientX - r.left - W / 2) / k, cam.y + (e.clientY - r.top - H / 2) / k, Math.min(18, cam.z + 1.5), 500); });
    cont.querySelector('.mg-ctrl').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; if (b.dataset.z === 'yo') { if (yo) volarA(MX(yo[1]), MY(yo[0]), 14.5); return; } volarA(cam.x, cam.y, Math.max(2.5, Math.min(18, cam.z + +b.dataset.z)), 350); };
  }
  capa.onclick = e => { const p = e.target.closest('[data-pi]'); const g = e.target.closest('.mg-grp');
    if (g) { const k = escala(); volarA(cam.x + (+g.dataset.gx - W / 2) / k, cam.y + (+g.dataset.gy - H / 2) / k, Math.min(17, cam.z + 2), 700); return; }
    if (p) { const x = pinsDatos[+p.dataset.pi]; selT = x.t; volarA(x.wx, x.wy + 70 / Math.pow(2, Math.max(cam.z, 15)), Math.max(cam.z, 15), 1000); onElegir && onElegir(x.t, x.d); } };
  const ro = new ResizeObserver(() => { tam(); pedir(); }); ro.observe(cont);
  return {
    volar: t => { const x = pinsDatos.find(p => p.t === t); if (!x) return; selT = t; volarA(x.wx, x.wy + 70 / Math.pow(2, Math.max(cam.z, 15)), Math.max(cam.z, 15), 1000); },
    quitar: () => { cancelAnimationFrame(anim); cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
