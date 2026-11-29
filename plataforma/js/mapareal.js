import { AMERICA } from './america.js';
import * as S from './store.js';
import { esc, ini, h12 } from './ui.js';

/* Mapa real en 3D (MapLibre + calles de OpenStreetMap vía OpenFreeMap, sin llave).
   Pines con el logo y las estrellas de cada negocio; los destacados brillan. Si no hay internet o WebGL, avisa con onFallo. */
let cargando = null;
function cargarLib() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (cargando) return cargando;
  cargando = new Promise((ok, mal) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/maplibre/maplibre-gl.css'; document.head.append(css);
    const s = document.createElement('script'); s.src = 'vendor/maplibre/maplibre-gl.js'; s.onload = () => ok(window.maplibregl); s.onerror = mal; document.head.append(s);
  });
  return cargando;
}
const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';

const webgl = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };
let cargandoL = null;
function cargarLeaflet() {
  if (window.L?.map) return Promise.resolve(window.L);
  if (cargandoL) return cargandoL;
  cargandoL = new Promise((ok, mal) => { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet/leaflet.css'; document.head.append(css);
    const s = document.createElement('script'); s.src = 'vendor/leaflet/leaflet.js'; s.onload = () => ok(window.L); s.onerror = mal; document.head.append(s); });
  return cargandoL;
}
/* Mapa de calles plano (Leaflet + calles de CARTO/OpenStreetMap). Funciona en cualquier celular, en toda América. */
export async function mapaPlano(cont, { negocios = [], centro = [8.983, -79.52], zoom = 12.5, yo = null, radioKm = 0, onElegir = null, onFallo = null, estatico = false } = {}) {
  let L; try { L = await cargarLeaflet(); } catch (e) { onFallo && onFallo(); return null; }
  cont.innerHTML = ''; cont.classList.add('mr', 'mr-plano');
  const map = L.map(cont, { zoomControl: false, attributionControl: !estatico, center: centro, zoom: Math.round(zoom), zoomSnap: .5, dragging: !estatico, scrollWheelZoom: !estatico, doubleClickZoom: !estatico, touchZoom: !estatico, keyboard: !estatico, tap: !estatico });
  if (!estatico) L.control.zoom({ position: 'topright' }).addTo(map);
  let ok = false; const capa = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 20, attribution: '© OpenStreetMap · © CARTO' });
  capa.on('tileload', () => { ok = true; }); capa.addTo(map);
  const to = setTimeout(() => { if (!ok) { try { map.remove(); } catch (e) {} cont.classList.remove('mr', 'mr-plano'); onFallo && onFallo(); } }, 12000);
  if (yo && radioKm) L.circle(yo, { radius: radioKm * 1000, color: '#FF7A59', weight: 1.5, dashArray: '6 6', fillColor: '#FF7A59', fillOpacity: .06 }).addTo(map);
  if (yo) L.marker(yo, { icon: L.divIcon({ className: '', html: '<div class="mr-yo"><i></i></div>', iconSize: [22, 22] }) }).addTo(map);
  const b = []; negocios.forEach(({ t, d, dest }, i) => { const g = S.geoDe(t); const [r] = rating(t); b.push(g);
    const html = `<div class="mr-pin${dest ? ' dest' : ''}" style="--c:${t.color};--c2:${t.color2};animation-delay:${.2 + i * .08}s"><span class="mr-cab">${t.logo ? `<i style="background-image:url(${t.logo})"></i>` : `<b>${esc(ini(t.nombre))}</b>`}</span><span class="mr-et"><span class="mr-n">${esc(t.nombre)}</span>${r ? `<span class="mr-s">★ ${r.toFixed(1)}</span>` : ''}</span>${dest ? '<span class="mr-d">Destacado</span>' : ''}<span class="mr-punta"></span></div>`;
    L.marker(g, { icon: L.divIcon({ className: 'mr-li', html, iconSize: [54, 62], iconAnchor: [27, 60] }) }).addTo(map).on('click', () => { map.flyTo(g, Math.max(map.getZoom(), 16), { duration: 1.1 }); onElegir && onElegir(t, d); }); });
  if (b.length > 1) map.fitBounds(b.concat(yo ? [yo] : []), { padding: [80, 60], maxZoom: 15 });
  const lejos = () => cont.classList.toggle('lejos', map.getZoom() < 11.5); map.on('zoomend', lejos); lejos();
  setTimeout(() => map.invalidateSize(), 300);
  return { map, volar: t => { const g = S.geoDe(t); map.flyTo(g, 16, { duration: 1.2 }); }, quitar: () => { clearTimeout(to); try { map.remove(); } catch (e) {} } };
}

export function rating(t) { const r = S.reviews(t.id); return r.length ? [r.reduce((a, x) => a + x.estrellas, 0) / r.length, r.length] : [0, 0]; }

export async function mapaReal(cont, { negocios = [], centro = [8.983, -79.52], zoom = 12.5, yo = null, radioKm = 0, onElegir = null, onFallo = null } = {}) {
  const opts = { negocios, centro, zoom, yo, radioKm, onElegir, onFallo };
  const plan_b = () => mapaPlano(cont, opts);   /* si el 3D no puede, mapa de calles normal (Leaflet) */
  let lib; try { lib = await cargarLib(); } catch (e) { return plan_b(); }
  if (!webgl()) return plan_b();
  cont.innerHTML = ''; cont.classList.add('mr');
  const map = new lib.Map({ container: cont, style: ESTILO, center: [centro[1], centro[0]], zoom: zoom - 1.5, pitch: 0, bearing: 0, attributionControl: { compact: true }, cooperativeGestures: matchMedia('(pointer:coarse)').matches });
  const h = { impl: null }; let listo = false, cayo = false; const caer = () => { if (cayo || listo) return; cayo = true; clearTimeout(to); try { map.remove(); } catch (e) {} cont.classList.remove('mr'); h.impl = null; plan_b().then(x => { h.impl = x; }); };
  const to = setTimeout(caer, 15000);
  /* solo si falla el estilo completo (no por un cuadrito de mapa que no bajó) */
  map.on('error', e => { if (!listo && !map.isStyleLoaded() && !e.sourceId && !e.tile) caer(); });
  map.addControl(new lib.NavigationControl({ visualizePitch: true, showCompass: true }), 'top-right');
  const lejos = () => cont.classList.toggle('lejos', map.getZoom() < 11.5); map.on('zoomend', lejos);
  map.on('load', () => {
    listo = true; clearTimeout(to);
    /* colores tipo Waze: agua azul viva, parques verdes, avenidas amarillas, calles blancas */
    try { (map.getStyle().layers || []).forEach(l => { const id = l.id; const set = (k, v) => { try { map.setPaintProperty(id, k, v); } catch (e) {} };
      if (l.type === 'background') set('background-color', '#EEF1F5');
      if (l.type === 'fill' && /water/.test(id)) set('fill-color', '#8FD1F7');
      if (l.type === 'fill' && /park|wood|grass|forest|landcover|landuse_(park|cemetery|grass)/.test(id)) { set('fill-color', '#BFE8B0'); set('fill-opacity', .9); }
      if (l.type === 'fill' && /residential|landuse/.test(id) && !/park|grass/.test(id)) set('fill-color', '#F3EEE6');
      if (l.type === 'line' && /water|river|stream/.test(id)) set('line-color', '#8FD1F7');
      if (l.type === 'line' && /(motorway|trunk)/.test(id) && !/casing|link|tunnel/.test(id)) set('line-color', '#FFB300');
      if (l.type === 'line' && /primary/.test(id) && !/casing|tunnel/.test(id)) set('line-color', '#FFD54F');
      if (l.type === 'line' && /secondary|tertiary/.test(id) && !/casing|tunnel/.test(id)) set('line-color', '#FFF3C4');
      if (l.type === 'line' && /casing/.test(id)) set('line-color', '#D6CFC2');
      if (l.type === 'fill' && /building/.test(id)) set('fill-color', '#E3DDD3');
    }); } catch (e) {}
    /* edificios en 3D con un tono suave */
    try { (map.getStyle().layers || []).forEach(l => { if (l.type === 'fill-extrusion') { map.setPaintProperty(l.id, 'fill-extrusion-color', ['interpolate', ['linear'], ['get', 'render_height'], 0, '#ECE9E3', 60, '#DCD6CC', 200, '#C9C1B4']); map.setPaintProperty(l.id, 'fill-extrusion-opacity', .85); } }); } catch (e) {}
    if (yo && radioKm) {
      const pts = Array.from({ length: 65 }, (_, i) => { const a = i / 64 * Math.PI * 2; return [yo[1] + radioKm / (111.32 * Math.cos(yo[0] * Math.PI / 180)) * Math.cos(a), yo[0] + radioKm / 110.57 * Math.sin(a)]; });
      map.addSource('radio', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } } });
      map.addLayer({ id: 'radio-f', type: 'fill', source: 'radio', paint: { 'fill-color': '#FF7A59', 'fill-opacity': .07 } });
      map.addLayer({ id: 'radio-l', type: 'line', source: 'radio', paint: { 'line-color': '#FF7A59', 'line-width': 1.5, 'line-dasharray': [2, 2], 'line-opacity': .7 } });
    }
    /* entrada de cámara: se inclina y gira hasta la vista 3D */
    map.easeTo({ zoom, pitch: 55, bearing: -18, duration: 2200, easing: t => 1 - Math.pow(1 - t, 3) });
  });
  const bounds = new lib.LngLatBounds();
  if (yo) { const el = document.createElement('div'); el.className = 'mr-yo'; el.innerHTML = '<i></i>'; new lib.Marker({ element: el }).setLngLat([yo[1], yo[0]]).addTo(map); bounds.extend([yo[1], yo[0]]); }
  const marcadores = negocios.map(({ t, d, dest }, i) => {
    const g = S.geoDe(t); const [r] = rating(t); bounds.extend([g[1], g[0]]);
    const el = document.createElement('button'); el.className = 'mr-pin' + (dest ? ' dest' : ''); el.style.setProperty('--c', t.color); el.style.setProperty('--c2', t.color2); el.style.animationDelay = (.6 + i * .12) + 's';
    el.innerHTML = `<span class="mr-cab">${t.logo ? `<i style="background-image:url(${t.logo})"></i>` : `<b>${esc(ini(t.nombre))}</b>`}</span><span class="mr-et"><span class="mr-n">${esc(t.nombre)}</span>${r ? `<span class="mr-s">★ ${r.toFixed(1)}</span>` : ''}</span>${dest ? '<span class="mr-d">Destacado</span>' : ''}<span class="mr-punta"></span>`;
    el.onclick = ev => { ev.stopPropagation(); map.flyTo({ center: [g[1], g[0]], zoom: Math.max(map.getZoom(), 15.5), pitch: 60, bearing: map.getBearing() - 25, duration: 1400 }); onElegir && onElegir(t, d); };
    return new lib.Marker({ element: el, anchor: 'bottom' }).setLngLat([g[1], g[0]]).addTo(map);
  });
  if (!bounds.isEmpty() && negocios.length > 1) map.once('load', () => map.fitBounds(bounds, { padding: { top: 90, bottom: 60, left: 50, right: 50 }, maxZoom: 15, pitch: 55, bearing: -18, duration: 2200 }));
  const propio = { map, volar: (t) => { const g = S.geoDe(t); map.flyTo({ center: [g[1], g[0]], zoom: 16, pitch: 62, bearing: map.getBearing() - 30, duration: 1600 }); }, quitar: () => { clearTimeout(to); marcadores.forEach(m => m.remove()); try { map.remove(); } catch (e) {} } };
  h.impl = propio; return { volar: t => h.impl?.volar(t), quitar: () => { clearTimeout(to); h.impl?.quitar(); } };
}

/* Radar Glow: vista futurista sin internet de mapas. Anillos por distancia, barrido que gira y cada negocio en su dirección real. */
export function radar(cont, { negocios = [], yo, radioKm = 10, onElegir = null, mini = false } = {}) {
  const R = radioKm; const anillos = [R / 4, R / 2, R * 3 / 4, R].map(x => Math.round(x * 10) / 10);
  const pos = ({ t }) => { const g = S.geoDe(t); const dy = (g[0] - yo[0]) * 110.57, dx = (g[1] - yo[1]) * 111.32 * Math.cos(yo[0] * Math.PI / 180); const k = Math.min(1, Math.hypot(dx, dy) / R) * 46 / Math.max(Math.hypot(dx, dy) / R, .0001) * Math.min(1, Math.hypot(dx, dy) / R); return [50 + dx / R * 46, 50 - dy / R * 46]; };
  cont.classList.add('rd'); if (mini) cont.classList.add('rd-mini');
  cont.innerHTML = `<div class="rd-in"><div class="rd-grid"></div>${anillos.map((a, i) => `<i class="rd-ring" style="--k:${(i + 1) / 4}"><span>${a < 1 ? Math.round(a * 1000) + ' m' : a + ' km'}</span></i>`).join('')}<div class="rd-sweep"></div><div class="rd-yo"><i></i></div>
    ${negocios.map((x, i) => { const [l, tp] = pos(x); const [r] = rating(x.t); return `<button class="rd-pin ${x.dest ? 'dest' : ''}" data-ri="${i}" style="left:${Math.max(4, Math.min(96, l))}%;top:${Math.max(6, Math.min(94, tp))}%;--c:${x.t.color};--c2:${x.t.color2};animation-delay:${.3 + i * .08}s"><span class="rd-dot">${x.t.logo ? `<i style="background-image:url(${x.t.logo})"></i>` : esc(ini(x.t.nombre))}</span>${mini ? '' : `<span class="rd-et"><b>${esc(x.t.nombre)}</b>${r ? ` ★ ${r.toFixed(1)}` : ''}</span>`}</button>`; }).join('')}</div>`;
  if (onElegir) cont.querySelectorAll('[data-ri]').forEach(b => b.onclick = e => { e.stopPropagation(); cont.querySelectorAll('.rd-pin').forEach(p => p.classList.toggle('sel', p === b)); const x = negocios[+b.dataset.ri]; onElegir(x.t, x.d); });
  return { volar: t => { const i = negocios.findIndex(x => x.t === t); cont.querySelectorAll('.rd-pin').forEach(p => p.classList.toggle('sel', +p.dataset.ri === i)); }, quitar: () => {} };
}

/* Vista país (sin internet de mapas): silueta de Panamá oscura con brillo, pines que se agrupan cuando están juntos */
export function paisSvg(cont, { negocios = [], onElegir = null, caja = [-83.2, -77.0, 7.0, 9.8] } = {}) {
  const W = cont.clientWidth || 390, H = cont.clientHeight || 700; const top = 130, bot = 230; const h = Math.max(200, H - top - bot);
  const [x0, x1, y0, y1] = caja; const kx = W / (x1 - x0), ky = h / (y1 - y0); const k = Math.min(kx, ky * 1.0); const ox = (W - (x1 - x0) * k) / 2, oy = top + (h - (y1 - y0) * k) / 2;
  const P = ([lon, lat]) => [ox + (lon - x0) * k, oy + (y1 - lat) * k];
  const tierra = AMERICA.map(([n, rings]) => rings.map(r => { const q = r.map(P); if (q.every(([x, y]) => x < -80 || x > W + 80 || y < -80 || y > H + 80)) return ''; return `<path class="${n === 'Panama' ? 'pa' : ''}" d="M${q.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join('L')}Z"/>`; }).join('')).join('');
  /* agrupar pines cercanos en pantalla */
  const pts = negocios.map((x, i) => { const g = S.geoDe(x.t); const [px, py] = P([g[1], g[0]]); return { ...x, i, px, py }; });
  const grupos = []; pts.forEach(p => { const g = grupos.find(g => Math.hypot(g.px - p.px, g.py - p.py) < 30); if (g) g.items.push(p); else grupos.push({ px: p.px, py: p.py, items: [p] }); });
  const zona = g => { const z = (g.items[0].t.zona || '').split(',')[0]; return z; };
  cont.classList.add('ps'); cont.innerHTML = `<svg class="ps-svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%"><defs><filter id="psG"><feGaussianBlur stdDeviation="6"/></filter></defs><g class="ps-glow" filter="url(#psG)">${tierra}</g><g class="ps-land">${tierra}</g></svg>
    ${grupos.map((g, n) => { const t = g.items[0].t; const multi = g.items.length > 1; return `<button class="ps-pin ${multi ? 'multi' : ''} ${g.items.some(x => x.dest) ? 'dest' : ''}" data-g="${n}" style="left:${g.px}px;top:${g.py}px;--c:${t.color};--c2:${t.color2};animation-delay:${.2 + n * .1}s">${multi ? `<b>${g.items.length}</b>` : `<span class="rd-dot">${esc(ini(t.nombre))}</span>`}<span class="ps-et">${multi ? `${g.items.length} negocios · ${esc(zona(g))}` : esc(t.nombre)}</span></button>`; }).join('')}`;
  const sel = n => { cont.querySelectorAll('.ps-pin').forEach(b => b.classList.toggle('sel', +b.dataset.g === n)); };
  cont.querySelectorAll('[data-g]').forEach(b => b.onclick = e => { e.stopPropagation(); const g = grupos[+b.dataset.g]; sel(+b.dataset.g); onElegir && onElegir(g.items[0].t, g.items[0].d); });
  return { volar: t => { const n = grupos.findIndex(g => g.items.some(x => x.t === t)); sel(n); }, quitar: () => {} };
}
