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
/* teselas de calles (OpenStreetMap convertido por nosotros): solo se baja lo que se está viendo */
const PAISES = {}; 
function pais(cod) {
  if (PAISES[cod]) return PAISES[cod];
  const P = PAISES[cod] = { idx: null, base: null, t: new Map(), e: new Map(), pend: new Set() };
  fetch(`data/${cod}/index.json`).then(r => r.ok ? r.json() : null).then(x => { if (x) { P.idx = x; P.set = new Map(x.t.map(([a, b, e]) => [a + '_' + b, e])); P.cb && P.cb(); } }).catch(() => {});
  fetch(`data/${cod}/base.json`).then(r => r.ok ? r.json() : null).then(x => { if (x) { P.base = x.map(([t, c]) => ({ t, ...proj(c) })); P.cb && P.cb(); } }).catch(() => {});
  return P;
}
function dec(arr, ox, oy) { const o = new Array(arr.length); let x = 0, y = 0; for (let i = 0; i < arr.length; i += 2) { x += arr[i]; y += arr[i + 1]; o[i] = ox + x / 1e5; o[i + 1] = oy + y / 1e5; } return proj(o); }
function pedirTesela(P, k, edif) {
  const M = edif ? P.e : P.t; if (M.has(k) || P.pend.has(k + edif)) return; P.pend.add(k + edif);
  const [tx, ty] = k.split('_').map(Number); const ts = P.idx.ts, ox = tx * ts - 180, oy = ty * ts - 90;
  fetch(`data/pa/${k}${edif ? 'e' : ''}.json`).then(r => r.json()).then(d => {
    if (edif) M.set(k, d.map(a => dec(a, ox, oy)));
    else M.set(k, { calles: d.c.map(([m, a]) => ({ t: m[0], n: m[1] || '', ...dec(a, ox, oy) })), verde: d.v.map(a => dec(a, ox, oy)), agua: d.a.map(a => dec(a, ox, oy)), lug: (d.l || []).map(([r, n, lo, la]) => ({ r, n, x: MX(lo), y: MY(la) })) });
    P.pend.delete(k + edif); P.cb && P.cb();
  }).catch(() => P.pend.delete(k + edif));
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

/* ===== temas: día (tipo Waze) y noche (neón futurista) ===== */
const TEMAS = {
  dia: { mar: '#9DD3F2', mar2: '#C7E8FA', costa: '#7FC0E8', tierra: '#F3F1EC', borde: '#C9BEB0', prov: 'rgba(150,130,110,.28)', urbano: '#EEEAE2', parque: '#CFE9C1', rio: '#8FCBEE', v1: '#FFA733', v1b: '#E08A12', v2: '#FFD36B', v2b: '#E6B649', v3: '#FFFFFF', v3b: '#DCD6CB', txt: '#2B2F38', halo: 'rgba(255,255,255,.95)', barrio: 'rgba(80,72,64,.55)', edif: '#F1ECE3', cielo: ['#B9DFF6', '#EAF5FC'], niebla: 'rgba(236,246,252,', glow: 0, trafico: ['#FF7A59', '#3BA4FF'] },
  noche: { mar: '#050A1A', mar2: '#0A1638', costa: '#1E4FA8', tierra: '#0C1326', borde: '#2E3F78', prov: 'rgba(120,140,220,.18)', urbano: '#111B36', parque: '#0C2A2A', rio: '#1B4C9A', v1: '#FF7A59', v1b: 'rgba(255,122,89,.25)', v2: '#4FD8FF', v2b: 'rgba(79,216,255,.18)', v3: '#2A3A6A', v3b: 'rgba(0,0,0,0)', txt: '#E8ECFF', halo: 'rgba(5,10,26,.9)', barrio: 'rgba(160,180,255,.55)', edif: '#16224A', cielo: ['#03060F', '#121A3E'], niebla: 'rgba(6,10,26,', glow: 1, trafico: ['#FFD08A', '#7CE7FF'] },
};
const temaAuto = () => { const h = new Date().getHours(); return h >= 18 || h < 6 ? 'noche' : 'dia'; };

export async function mapaGlow(cont, { negocios = [], centro = [8.98, -79.52], zoom = 12, yo = null, radioKm = 0, onElegir = null, estatico = false, vista = null } = {}) {
  cont.innerHTML = `<div class="mg-cargando"><span class="mg-spin"></span>Dibujando el mapa…</div>`; cont.classList.add('mg');
  let D; try { D = await cargar(); } catch (e) { cont.innerHTML = '<div class="mg-cargando">No se pudo cargar el mapa</div>'; return null; }
  let tema = (() => { try { return localStorage.getItem('glow.mapaTema') || temaAuto(); } catch (e) { return temaAuto(); } })();
  cont.innerHTML = `<canvas class="mg-c"></canvas><canvas class="mg-fx"></canvas><div class="mg-pins"></div>
    ${estatico ? '' : `<div class="mg-ctrl"><button data-z="1" aria-label="Acercar">+</button><button data-z="-1" aria-label="Alejar">−</button><button data-z="3d" class="mg-3d">3D</button><button data-z="tema" aria-label="Día o noche">${tema === 'noche' ? '☀' : '☾'}</button><button data-z="yo" aria-label="Mi ubicación">◎</button></div><div class="mg-brujula"><i></i></div>`}
    <div class="mg-attr">Mapa Glow · Natural Earth · OpenStreetMap</div>`;
  cont.dataset.tema = tema;
  const cv = cont.querySelector('.mg-c'), fx = cont.querySelector('.mg-fx'), ctx = cv.getContext('2d'), fctx = fx.getContext('2d'), capa = cont.querySelector('.mg-pins');
  let W = 0, H = 0; const dpr = Math.min(2, devicePixelRatio || 1);
  const cam = { x: MX(centro[1]), y: MY(centro[0]), z: zoom, tilt: estatico ? 38 : 0 };
  const tam = () => { const r = cont.getBoundingClientRect(); W = r.width; H = r.height; for (const c of [cv, fx]) { c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; } };
  tam();
  const T = () => TEMAS[tema];
  const escala = () => Math.pow(2, cam.z);
  /* proyección en perspectiva: el mapa se inclina como en 3D (horizonte arriba) */
  let K, A, SA, CA, F, CY, MIN;
  const prepCam = () => { K = escala(); A = cam.tilt * Math.PI / 180; SA = Math.sin(A); CA = Math.cos(A); F = H * 1.15; CY = H * (.5 + cam.tilt / 260); MIN = F * .2; };
  const pr = (wx, wy) => { const fx0 = (wx - cam.x) * K, fy0 = (wy - cam.y) * K; const den = Math.max(MIN, F + fy0 * SA); const f = F / den; return [W / 2 + fx0 * f, CY + fy0 * CA * f, f]; };
  const vistaW = () => { const k = escala(); const up = 1 + cam.tilt / 12; return [cam.x - W / 1.2 / k * (1 + cam.tilt / 30), cam.y - H * up / k, cam.x + W / 1.2 / k * (1 + cam.tilt / 30), cam.y + H / 1.6 / k]; };
  const ve = (b, v) => !(b[2] < v[0] || b[0] > v[2] || b[3] < v[1] || b[1] > v[3]);
  const PA = pais('pa'); PA.cb = () => redibujar();
  /* junta las teselas visibles (y pide las que faltan) */
  function callesVisibles() {
    if (!PA.idx || cam.z < 12) return null; const ts = PA.idx.ts; const v = vistaW(); const lon0 = LON(v[0]), lon1 = LON(v[2]), lat0 = LAT(v[3]), lat1 = LAT(v[1]);
    const x0 = Math.floor((lon0 + 180) / ts), x1 = Math.floor((lon1 + 180) / ts), y0 = Math.floor((lat0 + 90) / ts), y1 = Math.floor((lat1 + 90) / ts);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 30) return null;
    const out = { calles: [], verde: [], agua: [], edif: [], lug: [] };
    for (let x = x0 - 1; x <= x1; x++) for (let y = y0 - 1; y <= y1; y++) { const k = x + '_' + y; if (!PA.set.has(k)) continue; const d = PA.t.get(k); if (d) { out.calles.push(...d.calles); out.verde.push(...d.verde); out.agua.push(...d.agua); out.lug.push(...d.lug); } else pedirTesela(PA, k, 0);
      if (cam.z >= 15.5 && PA.set.get(k)) { const e = PA.e.get(k); if (e) out.edif.push(...e); else pedirTesela(PA, k, 1); } }
    return out;
  }
  let calles = null;

  function camino(a, cerrar, out) { const n = a.length; const paso = cam.z < 6 ? 6 : cam.z < 9 ? 4 : 2; let p = pr(a[0], a[1]); ctx.moveTo(p[0], p[1]); if (out) out.push(p[0], p[1]); for (let i = paso; i < n; i += paso) { p = pr(a[i], a[i + 1]); ctx.lineTo(p[0], p[1]); if (out) out.push(p[0], p[1]); } if (!cerrar && (n - 2) % paso) { p = pr(a[n - 2], a[n - 1]); ctx.lineTo(p[0], p[1]); if (out) out.push(p[0], p[1]); } if (cerrar) ctx.closePath(); }
  function rellenar(lista, color, v, alpha = 1) { ctx.beginPath(); for (const f of lista) if (ve(f.b, v)) camino(f.a, true); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill('evenodd'); ctx.globalAlpha = 1; }
  function lineas(lista, color, ancho, v, filtro = null, dash = null, guardar = null) { ctx.beginPath(); for (const f of lista) { if (filtro && !filtro(f)) continue; if (!ve(f.b, v)) continue; const o = guardar ? [] : null; camino(f.a, false, o); if (o && o.length >= 4) guardar.push(o); } ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); }
  function etiqueta(t, x, y, tam, peso = 600, color = T().txt) { ctx.font = `${peso} ${tam}px Poppins, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3.5; ctx.strokeStyle = T().halo; ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y); }

  let vias = [];   /* tramos de vías en pantalla, para el tráfico animado */
  function dibujar() {
    prepCam(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const z = cam.z, v = vistaW(), c = T(); vias = []; calles = callesVisibles();
    /* cielo cuando el mapa está inclinado */
    const g0 = ctx.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, c.mar2); g0.addColorStop(1, c.mar); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
    if (c.glow) { ctx.shadowColor = '#2F6BFF'; ctx.shadowBlur = 18; } rellenar(D.countries, c.tierra, v); ctx.shadowBlur = 0; lineas(D.countries, c.costa, z < 6 ? 1 : 2, v);
    if (z >= 5) rellenar(D.parks, c.parque, v, .9);
    if (z >= 5) rellenar(D.urban, c.urbano, v);
    if (calles) { rellenar(calles.verde, c.parque, v); rellenar(calles.agua, c.mar, v); }
    rellenar(D.lakes, c.mar, v);
    lineas(D.rivers, c.rio, Math.max(.6, (z - 3) * .45), v, f => f.r <= z + 2);
    if (z >= 5) lineas(D.states, c.prov, 1, v, null, [3, 4]);
    if (c.glow) { ctx.shadowColor = '#5B7CFF'; ctx.shadowBlur = 8; } lineas(D.countries, c.borde, z < 5 ? .8 : 1.4, v); ctx.shadowBlur = 0;
    const neon = (fn, col) => { if (c.glow) { ctx.shadowColor = col || c.v1; ctx.shadowBlur = 12; } fn(); ctx.shadowBlur = 0; };
    if (calles && z >= 12) {
      const w = base => Math.max(.6, Math.min(base * 1.7, base * Math.pow(1.55, z - 14)));
      const res = f => f.t >= 3 && (z >= 13.5 || f.t <= 3);
      lineas(calles.calles, c.v3b, w(4.4), v, res); lineas(calles.calles, c.v2b, w(5.6), v, f => f.t === 2); lineas(calles.calles, c.v1b, w(6.4), v, f => f.t === 1);
      lineas(calles.calles, c.v3, w(3.2), v, res); neon(() => lineas(calles.calles, c.v2, w(4.3), v, f => f.t === 2, null, vias), c.v2); neon(() => lineas(calles.calles, c.v1, w(5), v, f => f.t === 1, null, vias));
    }
    const rw = t => Math.max(.8, (t === 1 ? 2.8 : 1.9) * Math.min(3.2, Math.pow(1.35, z - 7)));
    if (PA.base && z >= 8.5 && !calles) { lineas(PA.base, c.v2b, rw(2) + 1.6, v, f => f.t === 2); neon(() => lineas(PA.base, c.v2, rw(2), v, f => f.t === 2, null, vias)); lineas(PA.base, c.v1b, rw(1) + 1.8, v, f => f.t === 1); neon(() => lineas(PA.base, c.v1, rw(1), v, f => f.t === 1, null, vias)); }
    if (z >= 4 && !(PA.base && z >= 8.5)) { lineas(D.roads, c.v2b, rw(2) + 1.6, v, f => f.t >= 2 && z >= 6); neon(() => lineas(D.roads, c.v2, rw(2), v, f => f.t >= 2 && z >= 6, null, vias)); lineas(D.roads, c.v1b, rw(1) + 1.8, v, f => f.t === 1); neon(() => lineas(D.roads, c.v1, rw(1), v, f => f.t === 1, null, vias)); }
    /* edificios en 3D (cuando hay calles detalladas) */
    if (calles && z >= 15.3 && calles.edif.length) { const alto = Math.min(26, (z - 15) * 9) * Math.max(.25, SA); const lista = [];
      for (const e of calles.edif) { if (!ve(e.b, v)) continue; const a = e.a, pts = []; for (let i = 0; i < a.length; i += 2) pts.push(pr(a[i], a[i + 1])); const h0 = alto * (.6 + ((e.a.length * 7) % 10) / 12); lista.push([pts, pts.reduce((m, p) => Math.max(m, p[1]), 0), h0]); }
      lista.sort((a, b) => a[1] - b[1]); const noche = tema === 'noche';
      for (const [pts, , h0] of lista) { const n = pts.length; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = noche ? 'rgba(0,0,0,.5)' : 'rgba(90,80,65,.18)'; ctx.fill();
        for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; const nx = q[1] - p[1]; if (nx <= 0 && SA > .2) continue; const luz = Math.max(0, Math.min(1, (q[0] - p[0]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1) * .5 + .5));
          ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] - h0 * p[2]); ctx.lineTo(p[0], p[1] - h0 * p[2]); ctx.closePath();
          ctx.fillStyle = noche ? `rgb(${22 + luz * 20},${32 + luz * 26},${70 + luz * 40})` : `rgb(${214 + luz * 26},${206 + luz * 26},${192 + luz * 26})`; ctx.fill(); }
        ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - h0 * p[2]) : ctx.moveTo(p[0], p[1] - h0 * p[2])); ctx.closePath(); ctx.fillStyle = noche ? '#1E2D5E' : '#FBF8F3'; ctx.fill(); ctx.strokeStyle = noche ? 'rgba(124,231,255,.35)' : 'rgba(170,155,135,.6)'; ctx.lineWidth = .6; ctx.stroke(); } }
    if (calles && z >= 14.5) { const rot = new Set(), cajas = []; ctx.save(); ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      const largas = calles.calles.filter(f => f.n && (f.t <= 3 || z >= 16) && ve(f.b, v)).sort((a, b) => a.t - b.t);
      for (const f of largas) { if (rot.has(f.n) || cajas.length > 45) continue; const a = f.a; let best = null, bl = 0;
        for (let i = 2; i < a.length; i += 2) { const p0 = pr(a[i - 2], a[i - 1]), p1 = pr(a[i], a[i + 1]); const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (l > bl && p0[2] > .75) { bl = l; best = [p0, p1]; } }
        if (!best) continue; const tm = f.t <= 2 ? 11.5 : 10.5; ctx.font = `600 ${tm}px Poppins, system-ui`; const tw = ctx.measureText(f.n).width; if (bl < tw + 16) continue;
        const [p0, p1] = best; const cx = (p0[0] + p1[0]) / 2, cy = (p0[1] + p1[1]) / 2; if (cx < 30 || cx > W - 70 || cy < H * .22 || cy > H - 40) continue;
        let ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
        const bw = Math.abs(Math.cos(ang)) * tw + 12, bh = Math.abs(Math.sin(ang)) * tw + 14; if (cajas.some(b => Math.abs(b[0] - cx) < (b[2] + bw) / 2 && Math.abs(b[1] - cy) < (b[3] + bh) / 2)) continue; cajas.push([cx, cy, bw, bh]); rot.add(f.n);
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.lineWidth = 3.2; ctx.strokeStyle = c.halo; ctx.strokeText(f.n, 0, 0); ctx.fillStyle = tema === 'noche' ? '#9FB0E8' : (f.t <= 2 ? '#7A5200' : '#6E675C'); ctx.fillText(f.n, 0, 0); ctx.restore(); }
      ctx.restore(); }
    if (z < 7) { const vistos = new Set(); for (const p of D.countries) { if (vistos.has(p.n) || !ve(p.b, v)) continue; const bw = (p.b[2] - p.b[0]) * escala(); if (bw < 60) continue; vistos.add(p.n); const [x, y, f] = pr((p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2); etiqueta(p.n.toUpperCase(), x, y, Math.min(16, 9 + bw / 60) * Math.min(1, f), 700, tema === 'noche' ? 'rgba(160,175,240,.6)' : 'rgba(90,80,70,.7)'); } }
    const ocup = [];
    if (calles && calles.lug.length) { const lim = z < 13 ? 3 : z < 14.5 ? 4 : 5; for (const p of calles.lug.sort((a, b) => a.r - b.r)) { if (p.r > lim || p.r <= 1) continue; const [x, y, f] = pr(p.x, p.y); if (x < 30 || y < H * .18 || x > W - 30 || y > H - 30 || f < .6) continue; const tm = (p.r <= 3 ? 12.5 : 11) * Math.min(1.1, f); const t0 = p.n.toUpperCase(); const w = t0.length * tm * .68; if (x - w / 2 < 10 || x + w / 2 > W - 64) continue; if (ocup.some(o => Math.abs(o[0] - x) < (o[2] + w) / 2 + 8 && Math.abs(o[1] - y) < 18)) continue; ocup.push([x, y, w]);
      ctx.save(); ctx.font = `600 ${tm}px Poppins, system-ui`; ctx.letterSpacing = '2px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = c.halo; ctx.strokeText(t0, x, y); ctx.fillStyle = c.barrio; ctx.fillText(t0, x, y); ctx.restore(); } }
    const maxR = z < 4 ? 1 : z < 5 ? 2 : z < 6 ? 4 : z < 7 ? 6 : z < 9 ? 8 : 11;
    for (const p of D.cities) { if (p.r > maxR) continue; const [x, y, f] = pr(p.x, p.y); if (x < -40 || y < -20 || x > W + 40 || y > H + 20 || f < .45) continue; const tm = (p.cap ? 13 : p.r <= 3 ? 12 : 11) * Math.min(1.1, Math.max(.7, f)); const w = p.n.length * tm * .55; if (ocup.some(o => Math.abs(o[0] - x) < (o[2] + w) / 2 + 6 && Math.abs(o[1] - y) < 16)) continue; ocup.push([x, y, w]);
      ctx.beginPath(); ctx.arc(x, y, p.cap ? 4 : 3, 0, 7); ctx.fillStyle = p.cap ? '#E5484D' : (tema === 'noche' ? '#7CE7FF' : '#5B6170'); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = tema === 'noche' ? '#060A17' : '#fff'; ctx.stroke(); etiqueta(p.n, x, y - 13, tm, p.cap ? 700 : 600); }
    if (yo && radioKm) { const wy = MY(yo[0]), wx = MX(yo[1]); const rw0 = radioKm / (40075 * Math.cos(yo[0] * Math.PI / 180)) * 256; ctx.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; const p = pr(wx + Math.cos(a) * rw0, wy + Math.sin(a) * rw0); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.fillStyle = 'rgba(255,122,89,.07)'; ctx.fill(); ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,122,89,.75)'; ctx.stroke(); ctx.setLineDash([]); }
    /* niebla en el horizonte */
    if (cam.tilt > 5) { const hy = Math.max(0, CY - F * CA / Math.max(.05, SA) * .9); const k = cam.tilt / 60; const g = ctx.createLinearGradient(0, 0, 0, H * .42); g.addColorStop(0, c.niebla + (.95 * k).toFixed(2) + ')'); g.addColorStop(.45, c.niebla + (.35 * k).toFixed(2) + ')'); g.addColorStop(1, c.niebla + '0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * .42); }
    pines(); armarTrafico();
    const br = cont.querySelector('.mg-brujula i'); if (br) br.style.transform = `rotateX(${cam.tilt}deg)`;
    const b3 = cont.querySelector('.mg-3d'); if (b3) b3.classList.toggle('on', cam.tilt > 10);
  }

  /* ===== tráfico animado: puntos de luz que recorren las vías ===== */
  let parts = [];
  function armarTrafico() {
    const tr = vias.map(p => { const L = [0]; for (let i = 2; i < p.length; i += 2) L.push(L[L.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return { p, L, tot: L[L.length - 1] }; }).filter(x => x.tot > 25);
    const tot = tr.reduce((a, x) => a + x.tot, 0); const n = Math.min(estatico ? 30 : 90, Math.floor(tot / 45)); parts = [];
    for (let i = 0; i < n; i++) { let r = Math.random() * tot, k = 0; while (k < tr.length - 1 && r > tr[k].tot) { r -= tr[k].tot; k++; } if (tr[k]) parts.push({ t: tr[k], s: r, v: (.35 + Math.random() * .6) * (Math.random() < .5 ? 1 : -1), c: Math.random() < .7 ? 0 : 1 }); }
  }
  const punto = (t, s) => { const L = t.L; let i = 1; while (i < L.length - 1 && L[i] < s) i++; const k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); const p = t.p; return [p[2 * i - 2] + (p[2 * i] - p[2 * i - 2]) * k, p[2 * i - 1] + (p[2 * i + 1] - p[2 * i - 1]) * k]; };
  let t0 = performance.now(), fxRaf = 0, vivo = true;
  function efectos(now) {
    if (!vivo) return; fxRaf = requestAnimationFrame(efectos); const dt = Math.min(50, now - t0); t0 = now; const c = T();
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.clearRect(0, 0, W, H);
    fctx.globalCompositeOperation = 'lighter';
    for (const q of parts) { q.s += q.v * dt * .06; if (q.s < 0) q.s += q.t.tot; if (q.s > q.t.tot) q.s -= q.t.tot; const [x, y] = punto(q.t, q.s); const [x2, y2] = punto(q.t, Math.max(0, Math.min(q.t.tot, q.s - q.v * 22)));
      const col = c.trafico[q.c]; fctx.strokeStyle = col; fctx.globalAlpha = tema === 'noche' ? .9 : .75; fctx.lineWidth = 2.6; fctx.lineCap = 'round'; fctx.beginPath(); fctx.moveTo(x2, y2); fctx.lineTo(x, y); fctx.stroke(); fctx.globalAlpha = 1; fctx.fillStyle = '#fff'; fctx.beginPath(); fctx.arc(x, y, 1.4, 0, 7); fctx.fill(); }
    fctx.globalCompositeOperation = 'source-over';
    /* onda de radar desde tu ubicación */
    if (yo) { prepCam(); const [x, y] = pr(MX(yo[1]), MY(yo[0])); const ph = (now % 2600) / 2600; for (const off of [0, .5]) { const k = (ph + off) % 1; fctx.beginPath(); fctx.ellipse(x, y, 10 + k * 90, (10 + k * 90) * (CA * .9 + .1), 0, 0, 7); fctx.strokeStyle = `rgba(47,128,237,${(1 - k) * .6})`; fctx.lineWidth = 2; fctx.stroke(); } }
    /* rayo de luz sobre el negocio elegido */
    if (selT) { const p = pinsDatos.find(q => q.t === selT); if (p) { prepCam(); const [x, y] = pr(p.wx, p.wy); const g = fctx.createLinearGradient(0, y - 140, 0, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, p.t.color + 'AA'); fctx.fillStyle = g; const w = 10 + Math.sin(now / 300) * 3; fctx.beginPath(); fctx.moveTo(x - w, y); fctx.lineTo(x - 2, y - 140); fctx.lineTo(x + 2, y - 140); fctx.lineTo(x + w, y); fctx.fill(); } }
  }

  /* ===== pines (HTML) que se agrupan y se achican a lo lejos ===== */
  const pinsDatos = negocios.map((x, i) => ({ ...x, i, wx: MX(S.geoDe(x.t)[1]), wy: MY(S.geoDe(x.t)[0]) }));
  let selT = null;
  function pines() {
    const gr = []; for (const p of pinsDatos) { const [x, y, f] = pr(p.wx, p.wy); if (x < -60 || y < -60 || x > W + 60 || y > H + 60 || f < .4) continue; const g = gr.find(g => Math.hypot(g.x - x, g.y - y) < 44 * Math.min(1, f)); if (g) g.items.push(p); else gr.push({ x, y, f, items: [p] }); }
    let h = ''; if (yo) { const [x, y] = pr(MX(yo[1]), MY(yo[0])); h += `<div class="mr-yo" style="position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%)"><i></i></div>`; }
    gr.sort((a, b) => a.y - b.y);
    h += gr.map(g => { const sc = Math.max(.55, Math.min(1.15, g.f)).toFixed(2);
      if (g.items.length > 1 && !g.items.some(p => p.t === selT)) return `<button class="mg-grp" data-gx="${g.x}" data-gy="${g.y}" style="left:${g.x}px;top:${g.y}px;--s:${sc}"><span>${g.items.length}</span></button>`;
      const p = g.items.find(p => p.t === selT) || g.items[0]; const t = p.t; const r = S.reviews(t.id); const rt = r.length ? r.reduce((a, x) => a + x.estrellas, 0) / r.length : 0;
      return `<button class="mr-pin mg-pin ${p.dest ? 'dest' : ''} ${t === selT ? 'sel' : ''}" data-pi="${p.i}" style="left:${g.x}px;top:${g.y}px;--c:${t.color};--c2:${t.color2};--s:${sc}"><i class="mg-sombra"></i><span class="mr-cab">${t.logo ? `<i style="background-image:url(${t.logo})"></i>` : `<b>${esc(ini(t.nombre))}</b>`}</span>${cam.z >= 12 || t === selT ? `<span class="mr-et"><span class="mr-n">${esc(t.nombre)}</span>${rt ? `<span class="mr-s">★ ${rt.toFixed(1)}</span>` : ''}</span>` : ''}${p.dest ? '<span class="mr-d">Destacado</span>' : ''}<span class="mr-punta"></span></button>`; }).join('');
    capa.innerHTML = h;
  }
  let raf = 0; const redibujar = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; dibujar(); }); };

  /* ===== cámara animada ===== */
  let anim = null;
  function volarA(x, y, z, ms = 1100, tilt = cam.tilt) { const a = { ...cam }, ini0 = performance.now(); cancelAnimationFrame(anim); const lejos = Math.hypot(x - a.x, y - a.y) * escala() > W; const zMid = Math.min(a.z, z) - (lejos ? 1.4 : 0);
    const paso = now => { const k = Math.min(1, (now - ini0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; cam.x = a.x + (x - a.x) * e; cam.y = a.y + (y - a.y) * e; cam.z = k < .5 ? a.z + (zMid - a.z) * (e * 2) : zMid + (z - zMid) * ((e - .5) * 2); cam.tilt = a.tilt + (tilt - a.tilt) * e; dibujar(); if (k < 1) anim = requestAnimationFrame(paso); }; anim = requestAnimationFrame(paso); }
  function encuadrar(pts, pad = 70, zmax = 15, tilt = 50) { if (!pts.length) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const z = Math.min(zmax, Math.log2(Math.min((W - pad * 2) / Math.max(1e-6, x1 - x0), (H - pad * 2 - 160) / Math.max(1e-6, y1 - y0)))); volarA((x0 + x1) / 2, (y0 + y1) / 2 + 60 / Math.pow(2, z), z, 1800, tilt); }
  /* entrada: de América hasta tu zona, inclinándose a 3D */
  const zFin = cam.z; if (!estatico) { cam.z = Math.max(3, zFin - 7); cam.tilt = 0; } dibujar(); efectos(performance.now());
  if (vista === 'pais') encuadrar(pinsDatos.map(p => [p.wx, p.wy]).concat([[MX(-83), MY(9.6)], [MX(-77.2), MY(7.2)]]), 24, 9, 35);
  else if (!estatico) { if (pinsDatos.length > 1 && !yo) encuadrar(pinsDatos.map(p => [p.wx, p.wy])); else volarA(cam.x, cam.y, zFin, 2400, 45); }

  /* ===== gestos: arrastrar, pellizcar, inclinar con dos dedos, rueda, doble toque ===== */
  if (!estatico) {
    const ptrs = new Map(); let last = null, vel = [0, 0], tMov = 0, pinch = null;
    fx.style.pointerEvents = 'none'; cv.style.touchAction = 'none';
    const pan = (dx, dy) => { prepCam(); const k = escala(); cam.x -= dx / k; cam.y -= dy / (k * Math.max(.35, CA)); };
    cv.addEventListener('pointerdown', e => { cancelAnimationFrame(anim); cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) last = [e.clientX, e.clientY, e.button === 2 || e.ctrlKey]; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z, my: (a[1] + b[1]) / 2, tilt: cam.tilt }; } });
    cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const my = (a[1] + b[1]) / 2; const r0 = cv.getBoundingClientRect(); zoomEn((a[0] + b[0]) / 2 - r0.left, my - r0.top, pinch.z + Math.log2(d / pinch.d)); if (Math.abs(d - pinch.d) < 30) cam.tilt = Math.max(0, Math.min(58, pinch.tilt + (pinch.my - my) * .35)); redibujar(); return; }
      if (last) { const dx = e.clientX - last[0], dy = e.clientY - last[1]; if (last[2]) { cam.tilt = Math.max(0, Math.min(58, cam.tilt - dy * .3)); } else { pan(dx, dy); vel = [dx, dy]; tMov = performance.now(); } last = [e.clientX, e.clientY, last[2]]; redibujar(); } });
    const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (ptrs.size === 1) last = [...[...ptrs.values()][0], false]; if (ptrs.size === 0) { const giro = last?.[2]; last = null; if (!giro && performance.now() - tMov < 60 && Math.hypot(...vel) > 2) { let [vx, vy] = vel; const ine = () => { vx *= .93; vy *= .93; pan(vx, vy); dibujar(); if (Math.hypot(vx, vy) > .3) anim = requestAnimationFrame(ine); }; anim = requestAnimationFrame(ine); } } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
    /* zoom hacia donde apuntas, suave */
    const zoomEn = (sx, sy, nz) => { prepCam(); const k0 = escala(); const wx = cam.x + (sx - W / 2) / k0, wy = cam.y + (sy - CY) / (k0 * Math.max(.35, CA)); cam.z = Math.max(2.5, Math.min(18.5, nz)); prepCam(); const k1 = escala(); cam.x = wx - (sx - W / 2) / k1; cam.y = wy - (sy - CY) / (k1 * Math.max(.35, CA)); };
    let zObj = null, zAnim = 0, zPt = [0, 0];
    cv.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(anim); const r = cv.getBoundingClientRect(); zPt = [e.clientX - r.left, e.clientY - r.top]; zObj = Math.max(2.5, Math.min(18.5, (zObj ?? cam.z) - e.deltaY * .004));
      if (!zAnim) { const paso = () => { const d = zObj - cam.z; if (Math.abs(d) < .005) { zAnim = 0; zObj = null; return; } zoomEn(zPt[0], zPt[1], cam.z + d * .22); dibujar(); zAnim = requestAnimationFrame(paso); }; zAnim = requestAnimationFrame(paso); } }, { passive: false });
    cv.addEventListener('dblclick', e => { const r = cv.getBoundingClientRect(); prepCam(); const k = escala(); volarA(cam.x + (e.clientX - r.left - W / 2) / k, cam.y + (e.clientY - r.top - CY) / (k * Math.max(.35, CA)), Math.min(18.5, cam.z + 1.3), 600); });
    cont.querySelector('.mg-ctrl').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; const k = b.dataset.z;
      if (k === 'yo') { if (yo) volarA(MX(yo[1]), MY(yo[0]), 14.5, 1400, 52); return; }
      if (k === '3d') { volarA(cam.x, cam.y, cam.z, 700, cam.tilt > 10 ? 0 : 45); return; }
      if (k === 'tema') { tema = tema === 'noche' ? 'dia' : 'noche'; cont.dataset.tema = tema; try { localStorage.setItem('glow.mapaTema', tema); } catch (er) {} b.textContent = tema === 'noche' ? '☀' : '☾'; dibujar(); return; }
      volarA(cam.x, cam.y, Math.max(2.5, Math.min(18, cam.z + +k)), 350); };
  }
  capa.onclick = e => { const p = e.target.closest('[data-pi]'); const g = e.target.closest('.mg-grp');
    if (g) { prepCam(); const k = escala(); volarA(cam.x + (+g.dataset.gx - W / 2) / k, cam.y + (+g.dataset.gy - CY) / (k * Math.max(.35, CA)), Math.min(17, cam.z + 2), 800); return; }
    if (p) { const x = pinsDatos[+p.dataset.pi]; selT = x.t; volarA(x.wx, x.wy, Math.max(cam.z, 15.2), 1100, 55); onElegir && onElegir(x.t, x.d); } };
  const ro = new ResizeObserver(() => { tam(); redibujar(); }); ro.observe(cont);
  const io = new IntersectionObserver(es => { const v0 = es[0].isIntersecting; if (v0 && !vivo) { vivo = true; t0 = performance.now(); efectos(t0); } else if (!v0) { vivo = false; cancelAnimationFrame(fxRaf); } }); io.observe(cont);
  return {
    volar: t => { const x = pinsDatos.find(p => p.t === t); if (!x) return; selT = t; volarA(x.wx, x.wy, Math.max(cam.z, 15.2), 1100, Math.max(cam.tilt, 45)); },
    quitar: () => { vivo = false; cancelAnimationFrame(anim); cancelAnimationFrame(raf); cancelAnimationFrame(fxRaf); ro.disconnect(); io.disconnect(); },
  };
}
