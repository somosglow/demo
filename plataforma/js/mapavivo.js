import * as S from './store.js';
import { esc, ini } from './ui.js';
import { mapaGlow } from './mapaglow.js';

/* ================================================================
   Mapa Vivo: calles, parques, mar y edificios reales de OpenStreetMap (OpenFreeMap, gratis y sin llave) con el diseño de Glow.
   Los edificios usan su altura real y la luz viene de donde está el sol a esa hora en ese lugar: amanecer, día, atardecer y noche.
   Al elegir un negocio con dirección exacta, su edificio se pinta con el color de la marca.
   Si el equipo no puede con 3D o no hay internet de mapas, sale el mapa dibujado por nosotros (mapaglow.js).
   ================================================================ */
let cargando = null;
const cargarLib = () => window.maplibregl ? Promise.resolve(window.maplibregl) : cargando ||= new Promise((ok, mal) => {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/maplibre/maplibre-gl.css'; document.head.append(css);
  const s = document.createElement('script'); s.src = 'vendor/maplibre/maplibre-gl.js'; s.onload = () => ok(window.maplibregl); s.onerror = () => { cargando = null; mal(new Error('mapa')); }; document.head.append(s); });
function puede() {
  try { const g = document.createElement('canvas').getContext('webgl'); if (!g) return false; if (/[?&]3d=1/.test(location.href)) return true;
    const x = g.getExtension('WEBGL_debug_renderer_info'), r = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return !/swiftshader|llvmpipe|software|basic render/i.test(r); } catch (e) { return false; }
}

/* ---------- el sol: altura y rumbo en grados para una fecha y un lugar ---------- */
export function sol(lat, lon, f = new Date()) {
  const r = Math.PI / 180, d = f / 864e5 - 10957.5, M = (357.5291 + .98560028 * d) * r, L = M + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + 102.9372 + 180) * r, e = 23.4397 * r;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L)), H = (280.16 + 360.9856235 * d + lon) * r - ra, p = lat * r;
  return { altura: Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)) / r, rumbo: (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(p) - Math.tan(dec) * Math.cos(p)) / r + 540) % 360 };
}
export const momentoDe = (s) => s.altura > 14 ? 'dia' : s.altura > -5 ? (s.rumbo < 180 ? 'amanecer' : 'atardecer') : 'noche';
const NOMBRE = { amanecer: 'Amanecer', dia: 'De día', atardecer: 'Atardecer', noche: 'De noche' };

/* t tierra · b barrio · p parque · a agua · c calle · m avenida · x autopista · o contorno · e edificios bajo→alto · n nombres · h halo · l luz · i fuerza */
const COLOR = {
  amanecer: { t: '#F6EEE8', b: '#F1E6DF', p: '#CFE0BE', a: '#9CC6DC', c: '#FFFFFF', m: '#FFF6EC', x: '#FFC58F', o: '#E2D2C6', e: ['#F3E7DE', '#EBD5C8', '#DDBFB2'], n: '#4B3F3A', h: '#FFFAF6', na: '#3F7189', l: '#FFD9B8', i: .45, cielo: ['#8FB9DC', '#FFD3B0', '#FFE9D8'] },
  dia: { t: '#EFE9DC', b: '#EAE3D4', p: '#B5DB9C', a: '#6FC0E8', c: '#FFFFFF', m: '#FFE7A8', x: '#FFB85C', o: '#CFC5B2', e: ['#FBF8F2', '#F3E7D6', '#E3CDB4'], n: '#33363D', h: '#FFFFFF', na: '#2E6F92', l: '#FFFFFF', i: .35, cielo: ['#6FB4E6', '#CFE8F7', '#F2F7FA'] },
  atardecer: { t: '#EADCD6', b: '#E3D2CC', p: '#B7C6A0', a: '#7A9DBE', c: '#FBF1EA', m: '#FFE9D6', x: '#FFA56B', o: '#CDB8AE', e: ['#EBD6CB', '#DDB9A8', '#C7988A'], n: '#43333A', h: '#FBEFE8', na: '#2F4F72', l: '#FF9E5E', i: .6, cielo: ['#4F6FA8', '#FF9A6B', '#FFD0A8'] },
  noche: { t: '#1B2233', b: '#1F273A', p: '#1D3B35', a: '#0E2747', c: '#3E4A68', m: '#8C7552', x: '#F0A04E', o: '#121826', e: ['#33405F', '#52607F', '#A08B78'], n: '#D9DEEC', h: '#0F1420', na: '#7FA6D6', l: '#DDE4FF', i: .3, cielo: ['#070B16', '#1A2440', '#232D49'] },
};
const anc = (...p) => ['interpolate', ['exponential', 1.5], ['zoom'], ...p];
const via = (...k) => ['all', ['match', ['get', 'class'], k, true, false], ['!=', ['get', 'brunnel'], 'tunnel']];
const nom = ['coalesce', ['get', 'name:es'], ['get', 'name:latin'], ['get', 'name']];
const ALTO = ['coalesce', ['get', 'render_height'], 5];
function estilo(c) {
  const f = 'openmaptiles', L = (id, type, capa, extra) => ({ id, type, source: f, 'source-layer': capa, ...extra });
  const ln = { 'line-cap': 'round', 'line-join': 'round' }, tx = (tam, peso = 'Regular') => ({ 'text-field': nom, 'text-font': [`Noto Sans ${peso}`], 'text-size': tam });
  const calle = (id, k, w, col, min) => [L(id + '-o', 'line', 'transportation', { minzoom: min, filter: via(...k), layout: ln, paint: { 'line-color': c.o, 'line-width': anc(...w.map((x, i) => i % 2 ? x + (x > 3 ? 2.4 : 1) : x)) } }), L(id, 'line', 'transportation', { minzoom: min, filter: via(...k), layout: ln, paint: { 'line-color': col, 'line-width': anc(...w) } })];
  const min = calle('menor', ['minor', 'service'], [12.5, .4, 14, 2, 16, 6, 18, 16], c.c, 12.5), med = calle('media', ['tertiary', 'secondary'], [9, .5, 12, 1.6, 14, 4, 16, 10, 18, 24], c.c, 9), may = calle('avenida', ['primary', 'trunk'], [7, .7, 11, 2, 14, 5.5, 16, 13, 18, 30], c.m, 7), aut = calle('autopista', ['motorway'], [5, .8, 10, 2.4, 14, 6.5, 16, 14, 18, 32], c.x, 5);
  return { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { [f]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, marca: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, radio: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
    layers: [
      { id: 'fondo', type: 'background', paint: { 'background-color': c.t } },
      L('barrio', 'fill', 'landuse', { filter: ['match', ['get', 'class'], ['residential', 'commercial', 'industrial', 'retail'], true, false], paint: { 'fill-color': c.b } }),
      L('bosque', 'fill', 'landcover', { filter: ['match', ['get', 'class'], ['wood', 'grass'], true, false], paint: { 'fill-color': c.p, 'fill-opacity': .75, 'fill-antialias': false } }),
      L('parque', 'fill', 'park', { paint: { 'fill-color': c.p, 'fill-opacity': .6 } }),
      L('agua', 'fill', 'water', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': c.a } }),
      L('rio', 'line', 'waterway', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'line-color': c.a, 'line-width': anc(10, .6, 14, 2, 18, 8) } }),
      L('pista', 'line', 'aeroway', { minzoom: 11, paint: { 'line-color': c.o, 'line-width': anc(11, 1, 14, 8, 17, 40) } }),
      L('sendero', 'line', 'transportation', { minzoom: 15, filter: via('path', 'pedestrian'), layout: ln, paint: { 'line-color': c.m, 'line-width': anc(15, 1, 18, 5), 'line-dasharray': [1, 1.6] } }),
      min[0], med[0], may[0], aut[0], min[1], med[1], may[1], aut[1],
      L('tren', 'line', 'transportation', { minzoom: 12, filter: ['match', ['get', 'class'], ['rail', 'transit'], true, false], paint: { 'line-color': c.na, 'line-opacity': .55, 'line-width': anc(12, 1, 16, 3), 'line-dasharray': [3, 1.5] } }),
      { id: 'radio-r', type: 'fill', source: 'radio', paint: { 'fill-color': '#FF7A59', 'fill-opacity': .05 } },
      { id: 'radio-l', type: 'line', source: 'radio', paint: { 'line-color': '#FF7A59', 'line-width': 1.6, 'line-dasharray': [2, 2], 'line-opacity': .8 } },
      L('frontera', 'line', 'boundary', { filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': c.n, 'line-opacity': .25, 'line-width': 1, 'line-dasharray': [3, 2] } }),
      L('n-calle', 'symbol', 'transportation_name', { minzoom: 13.5, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false], layout: { ...tx(['interpolate', ['linear'], ['zoom'], 13.5, 10.5, 17, 14]), 'symbol-placement': 'line', 'symbol-spacing': 320 }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 1.4, 'text-opacity': .85 } }),
      L('n-calle2', 'symbol', 'transportation_name', { minzoom: 15.6, filter: ['==', ['get', 'class'], 'minor'], layout: { ...tx(11.5), 'symbol-placement': 'line', 'symbol-spacing': 280 }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 1.3, 'text-opacity': .75 } }),
      L('edificios', 'fill-extrusion', 'building', { minzoom: 13, filter: ['!', ['has', 'hide_3d']], paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ALTO, 0, c.e[0], 45, c.e[1], 180, c.e[2]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.4, ALTO], 'fill-extrusion-opacity': .94, 'fill-extrusion-vertical-gradient': true } }),
      { id: 'marca', type: 'fill-extrusion', source: 'marca', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['+', ['get', 'alto'], .6], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': .95 } },
      L('n-agua', 'symbol', 'water_name', { layout: { ...tx(12.5, 'Italic'), 'text-max-width': 6, 'text-letter-spacing': .12 }, paint: { 'text-color': c.na, 'text-halo-color': c.a, 'text-halo-width': 1 } }),
      L('n-lugar', 'symbol', 'poi', { minzoom: 15.4, filter: ['all', ['<=', ['get', 'rank'], 12], ['match', ['get', 'class'], ['park', 'hospital', 'college', 'school', 'stadium', 'railway', 'museum', 'attraction', 'town_hall'], true, false]], layout: { ...tx(11), 'text-max-width': 8 }, paint: { 'text-color': c.na, 'text-halo-color': c.h, 'text-halo-width': 1.3, 'text-opacity': .85 } }),
      L('n-barrio', 'symbol', 'place', { minzoom: 11, maxzoom: 16.5, filter: ['match', ['get', 'class'], ['suburb', 'neighbourhood', 'quarter', 'village'], true, false], layout: { ...tx(['interpolate', ['linear'], ['zoom'], 11, 10.5, 15, 14.5], 'Bold'), 'text-max-width': 7 }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 1.8, 'text-opacity': .8 } }),
      L('n-ciudad', 'symbol', 'place', { maxzoom: 13.5, filter: ['match', ['get', 'class'], ['city', 'town'], true, false], layout: { ...tx(['interpolate', ['linear'], ['zoom'], 5, 11, 12, 19], 'Bold'), 'text-max-width': 8, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 2 } }),
    ] };
}

export async function mapaVivo(cont, o = {}) {
  const respaldo = () => { cont.classList.remove('mv'); return mapaGlow(cont, o); };
  if (!puede() || navigator.onLine === false) return respaldo();
  cont.innerHTML = '<div class="mg-cargando"><span><span class="mg-spin"></span>Abriendo el mapa…</span></div>'; cont.classList.add('mg', 'mv');
  /* la vista previa espera a estar en pantalla para no gastar datos ni batería */
  let vivo = true, impl = null; const mango = { volar: t => impl?.volar(t), quitar: () => { vivo = false; impl?.quitar(); } };
  const montar = async () => { let r = null; try { r = await armar(cont, o, cargarLib); } catch (e) { console.warn('mapa', e.message); r = vivo ? await respaldo() : null; } impl = r; if (!vivo) impl?.quitar(); };
  if (o.estatico && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); if (vivo) montar(); } }, { rootMargin: '250px' }); io.observe(cont); } else await montar();
  return mango;
}

async function armar(cont, { negocios = [], centro = [8.983, -79.52], zoom = 12.5, yo = null, radioKm = 0, onElegir = null, estatico = false, vista = null }, lib) {
  const M = await lib(), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ps = negocios.map((x, i) => { const g = S.geoDe(x.t), rs = S.reviews(x.t.id); return { ...x, i, ll: [g[1], g[0]], r: rs.length ? rs.reduce((a, y) => a + y.estrellas, 0) / rs.length : 0 }; });
  let elegido = null; try { elegido = localStorage.getItem('glow.mapaLuz'); } catch (e) {} if (estatico || !COLOR[elegido]) elegido = null;
  const astro = sol(centro[0], centro[1]); let mom = elegido || momentoDe(astro);
  cont.innerHTML = `<div class="mv-c"></div><div class="mg-cargando mv-vela"><span><span class="mg-spin"></span>Abriendo el mapa…</span></div>${estatico ? '' : `<div class="mg-ctrl"><button data-z="1" aria-label="Acercar">+</button><button data-z="-1" aria-label="Alejar">−</button><button data-z="3d" class="mg-3d on" aria-label="Ver en 3D o desde arriba">3D</button><button data-z="yo" aria-label="Mi ubicación">◎</button></div>
    <button class="mg-brujula" aria-label="Poner el norte arriba"><i></i></button><div class="mv-luz"><button data-z="luz" aria-label="Cambiar la hora del mapa"><i></i><span></span></button>${ps.length > 1 ? '<button data-z="tour">▶ Recorrido</button>' : ''}</div>`}<div class="mg-attr">OpenFreeMap © OpenMapTiles · Datos de OpenStreetMap</div>`;
  const denso = ps.length ? ps.reduce((a, p) => { const n = ps.filter(q => Math.hypot(q.ll[0] - p.ll[0], q.ll[1] - p.ll[1]) < .012).length; return n > a.n ? { p, n } : a; }, { p: ps[0], n: 0 }).p : null;
  const ini0 = estatico && denso ? denso.ll : [centro[1], centro[0]];
  const map = new M.Map({ container: cont.querySelector('.mv-c'), style: estilo(COLOR[mom]), center: ini0, zoom: estatico ? 14 : Math.max(5, zoom - 1.6), pitch: estatico ? 58 : 20, bearing: estatico ? -30 : 0, maxPitch: 72, minZoom: 5, maxZoom: 19, attributionControl: false, interactive: !estatico, fadeDuration: 200, pixelRatio: Math.min(devicePixelRatio || 1, 2) });
  try { await new Promise((ok, mal) => { const to = setTimeout(() => mal(new Error('tarda mucho')), 12000); map.once('load', () => { clearTimeout(to); ok(); }); let n = 0; map.on('error', e => { if (!map.loaded() && (/planet/.test(e.error?.url || '') || ++n > 5)) { clearTimeout(to); mal(new Error('sin mapa')); } }); }); } catch (e) { try { map.remove(); } catch (x) {} throw e; }

  function luz() {
    const c = COLOR[mom], s = elegido ? { dia: { altura: 55, rumbo: 200 }, amanecer: { altura: 12, rumbo: 95 }, atardecer: { altura: 9, rumbo: 262 }, noche: { altura: 40, rumbo: 140 } }[mom] : astro.altura > 0 ? astro : { altura: 40, rumbo: 140 };
    map.setLight({ anchor: 'map', color: c.l, intensity: c.i, position: [1.3, s.rumbo, Math.max(20, 90 - s.altura)] });
    try { map.setSky({ 'sky-color': c.cielo[0], 'horizon-color': c.cielo[1], 'fog-color': c.cielo[2], 'sky-horizon-blend': .7, 'horizon-fog-blend': .6, 'fog-ground-blend': .75 }); } catch (e) {}
    cont.dataset.tema = mom === 'noche' ? 'noche' : 'dia'; cont.dataset.mom = mom; const b = cont.querySelector('[data-z=luz] span'); if (b) b.textContent = NOMBRE[mom] + (elegido ? '' : ' · ahora');
  }
  function radio() { if (!yo || !radioKm) return; const k = Math.cos(yo[0] * Math.PI / 180), pts = Array.from({ length: 73 }, (_, i) => { const a = i / 72 * Math.PI * 2; return [yo[1] + radioKm / (111.32 * k) * Math.cos(a), yo[0] + radioKm / 110.57 * Math.sin(a)]; }); map.getSource('radio')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } }); }
  /* el edificio del negocio elegido se pinta con su color (solo si la dirección es exacta) */
  let sel = null;
  function pintarEdificio() {
    const src = map.getSource('marca'); if (!src) return; const p = ps.find(x => x.t === sel); let fs = [];
    if (p && !p.t.geoAprox && map.getZoom() > 14.2) { const dentro = (r, [x, y]) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
      for (const f of map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' })) { const g = f.geometry, pol = (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []).filter(c => dentro(c[0], p.ll)); if (pol.length) { fs = [{ type: 'Feature', properties: { color: p.t.color, alto: f.properties.render_height || 5 }, geometry: { type: 'MultiPolygon', coordinates: pol } }]; break; } } }
    src.setData({ type: 'FeatureCollection', features: fs });
  }
  luz(); radio();

  /* ---------- pines: se agrupan según el zoom ---------- */
  let marcas = [], zAnt = -9;
  const htmlPin = p => `<span class="mr-cab">${p.t.logo ? `<i style="background-image:url(${p.t.logo})"></i>` : `<b>${esc(ini(p.t.nombre))}</b>`}</span>${estatico ? '' : `<span class="mr-et"><span class="mr-n">${esc(p.t.nombre)}</span>${p.r ? `<span class="mr-s">★ ${p.r.toFixed(1)}</span>` : ''}</span>${p.dest ? '<span class="mr-d">Destacado</span>' : ''}`}<span class="mr-punta"></span>`;
  function pines(fuerza) {
    if (!fuerza && Math.abs(map.getZoom() - zAnt) < .3) return; zAnt = map.getZoom(); marcas.forEach(m => m.remove()); marcas = [];
    const k = 512 * 2 ** zAnt / 360, gr = []; for (const p of ps) { const g = p.t === sel ? null : gr.find(g => !g.solo && Math.hypot(g.ll[0] - p.ll[0], g.ll[1] - p.ll[1]) * k < 72); if (g) g.items.push(p); else gr.push({ ll: p.ll, items: [p], solo: p.t === sel }); }
    for (const g of gr) { const el = document.createElement('button'), uno = g.items.length === 1, p = g.items[0]; el.className = 'mv-m';
      if (uno) { el.innerHTML = `<span class="mr-pin mg-pin ${p.dest ? 'dest' : ''} ${p.t === sel ? 'sel' : ''}" style="--c:${esc(p.t.color)};--c2:${esc(p.t.color2)}">${htmlPin(p)}</span>`; el.setAttribute('aria-label', p.t.nombre); }
      else { const col = g.items.slice(0, 3); el.innerHTML = `<span class="mv-g">${col.map(q => `<i style="--c:${esc(q.t.color)};--c2:${esc(q.t.color2)}">${q.t.logo ? `<img src="${esc(q.t.logo)}" alt="">` : esc(ini(q.t.nombre))}</i>`).join('')}<b>${g.items.length}</b></span>`; el.setAttribute('aria-label', g.items.length + ' negocios juntos'); }
      el.onclick = e => { e.stopPropagation(); parar(); if (uno) { volar(p.t); onElegir && onElegir(p.t, p.d); } else { const b = new M.LngLatBounds(); g.items.forEach(q => b.extend(q.ll)); const z = map.getZoom(); map.fitBounds(b, { padding: relleno(), maxZoom: Math.max(16.5, z + 1.5), pitch: map.getPitch(), bearing: map.getBearing(), duration: 900 }); } };
      marcas.push(new M.Marker({ element: el, anchor: uno ? 'bottom' : 'center' }).setLngLat(g.ll).addTo(map)); }
    cont.classList.toggle('lejos', zAnt < 12.2);
  }
  const relleno = () => { const h = cont.clientHeight; return h > 560 ? { top: 150, bottom: 270, left: 50, right: 70 } : { top: 50, bottom: 60, left: 40, right: 40 }; };
  if (yo) { const el = document.createElement('div'); el.className = 'mr-yo'; el.innerHTML = '<i></i>'; new M.Marker({ element: el }).setLngLat([yo[1], yo[0]]).addTo(map); }
  pines(true); map.on('zoom', () => pines()); map.on('idle', pintarEdificio);
  const br = cont.querySelector('.mg-brujula'); map.on('rotate', () => { if (br) br.firstChild.style.transform = `rotate(${-map.getBearing()}deg)`; }); if (br) br.onclick = () => map.easeTo({ bearing: 0, duration: 600 });

  function volar(t, extra = {}) { const p = ps.find(x => x.t === t); if (!p) return; const cambia = sel !== t; sel = t; if (cambia) pines(true); const m = { center: p.ll, zoom: Math.max(map.getZoom(), 16.2), pitch: 60, bearing: map.getBearing() + (cambia ? 22 : 0), offset: cont.clientHeight > 560 ? [0, -60] : [0, 0], duration: 1700, essential: true, ...extra }; quieto ? map.jumpTo(m) : map.flyTo(m); }
  /* recorrido: la cámara visita los negocios uno por uno; se detiene al tocar */
  let tour = 0; const bt = cont.querySelector('[data-z=tour]');
  const parar = () => { if (!tour) return; clearTimeout(tour); tour = 0; if (bt) { bt.textContent = '▶ Recorrido'; bt.classList.remove('on'); } };
  const seguir = i => { if (i >= Math.min(ps.length, 12)) return parar(); const p = ps[i]; volar(p.t, { zoom: 16.6, duration: 2600, bearing: map.getBearing() + 35 }); onElegir && onElegir(p.t, p.d); tour = setTimeout(() => seguir(i + 1), 4600); };

  /* ---------- entrada de cámara ---------- */
  const vela = cont.querySelector('.mv-vela'); vela.classList.add('fuera'); setTimeout(() => vela.remove(), 700);
  if (estatico) { if (!quieto) map.easeTo({ zoom: 15.4, pitch: 64, bearing: 25, padding: { left: cont.clientWidth > 800 ? cont.clientWidth * .28 : 0, right: 0, top: 0, bottom: 70 }, duration: 26000, easing: t => 1 - (1 - t) ** 2 }); else map.jumpTo({ zoom: 15.2, pitch: 60 }); }
  else if (vista === 'pais') map.fitBounds([[-83, 7.2], [-77.2, 9.6]], { padding: relleno(), pitch: 25, duration: quieto ? 0 : 1800 });
  else if (ps.length > 1) { const b = new M.LngLatBounds(); ps.forEach(p => b.extend(p.ll)); if (yo) b.extend([yo[1], yo[0]]); map.fitBounds(b, { padding: relleno(), maxZoom: 15.5, pitch: 52, bearing: -16, duration: quieto ? 0 : 2400 }); }
  else map.easeTo({ zoom: Math.max(zoom, 14.5), pitch: 55, bearing: -16, duration: quieto ? 0 : 2200 });

  function cambiarLuz() { const lista = ['dia', 'atardecer', 'noche', 'amanecer'], k = lista[(lista.indexOf(mom) + 1) % 4]; const real = momentoDe(astro); elegido = k === real ? null : k; mom = k; try { elegido ? localStorage.setItem('glow.mapaLuz', k) : localStorage.removeItem('glow.mapaLuz'); } catch (e) {}
    map.setStyle(estilo(COLOR[mom]), { diff: true }); const l = () => { luz(); radio(); pintarEdificio(); }; map.isStyleLoaded() ? l() : map.once('styledata', l); }
  if (!estatico) { cont.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; const k = b.dataset.z; if (k === 'tour') return tour ? parar() : (b.textContent = '■ Detener', b.classList.add('on'), seguir(0)); parar();
    if (k === 'luz') return cambiarLuz(); if (k === '3d') { const p = map.getPitch() > 10; b.classList.toggle('on', !p); return map.easeTo({ pitch: p ? 0 : 58, duration: 700 }); }
    if (k === 'yo') return yo ? map.flyTo({ center: [yo[1], yo[0]], zoom: 15.5, pitch: 55, duration: 1400 }) : map.flyTo({ center: [centro[1], centro[0]], zoom: 14, pitch: 55, duration: 1400 });
    map.easeTo({ zoom: map.getZoom() + +k, duration: 300 }); }); map.on('dragstart', parar); map.on('wheel', parar); }
  const ro = new ResizeObserver(() => map.resize()); ro.observe(cont);
  return { map, volar: t => volar(t), quitar: () => { parar(); ro.disconnect(); marcas.forEach(m => m.remove()); try { map.remove(); } catch (e) {} } };
}
