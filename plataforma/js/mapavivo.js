import * as S from './store.js';
import { esc, ini } from './ui.js';
import { mapaGlow } from './mapaglow.js';
import { nota } from './mercado.js';

/* ================================================================
   Mapa Vivo: calles, parques, mar y edificios reales de OpenStreetMap (OpenFreeMap, gratis y sin llave) con el diseño de Glow.
   Tres vistas: Mapa (calles a todo color, como un mapa oficial), Satélite (foto real con nombres) y 3D (edificios con su altura real y luz de día, atardecer, noche o amanecer).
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

/* t tierra · b barrio · k comercio · s salud · q escuela · y playa · p parque · w bosque · a agua · c calle · m avenida · x autopista · o contorno (mo avenida, xo autopista) · f edificio plano · e edificios 3D bajo→alto · n nombres · h halo · l luz · i fuerza */
const BASE = { t: '#F3F2ED', b: '#ECEBE6', k: '#FBF2DA', s: '#FBE3E1', q: '#F4EBD6', y: '#F8EBC2', p: '#BCE4B0', w: '#CBE7BF', a: '#8FD0F0', c: '#FFFFFF', m: '#FFE38F', x: '#FBB450', o: '#D3D6DB', mo: '#E3B54A', xo: '#D68A22', f: '#E2E0DB', e: ['#F6F5F2', '#E7E6E3', '#D3D6DA'], n: '#3A3F47', h: '#FFFFFF', na: '#2C76A3', l: '#FFFFFF', i: .22, cielo: ['#7FBEEA', '#D3EAF8', '#F2F7FA'] };
const COLOR = {
  dia: BASE,
  amanecer: { ...BASE, t: '#F5F0EA', b: '#EEE8E1', a: '#9ACBE4', p: '#C4E0B2', e: ['#FBF4EC', '#EFE6DD', '#DAD6D6'], l: '#FFE3C4', i: .32, cielo: ['#8FB9DC', '#FFD3B0', '#FFE9D8'] },
  atardecer: { ...BASE, t: '#EFE7E2', b: '#E8DFDA', a: '#7FB1D3', p: '#B9D3A5', e: ['#F6E9E0', '#E9D9D1', '#CFC6CA'], h: '#FFF7F2', l: '#FFB98A', i: .42, cielo: ['#4F6FA8', '#FF9A6B', '#FFD0A8'] },
  noche: { t: '#1B2233', b: '#1F273A', k: '#252C40', s: '#33283A', q: '#262D40', y: '#33343F', p: '#1D3B35', w: '#1B332F', a: '#0E2747', c: '#3E4A68', m: '#8C7552', x: '#F0A04E', o: '#121826', mo: '#121826', xo: '#5B3A18', f: '#28324C', e: ['#33405F', '#52607F', '#A08B78'], n: '#D9DEEC', h: '#0F1420', na: '#7FA6D6', l: '#DDE4FF', i: .3, cielo: ['#070B16', '#1A2440', '#232D49'] },
};
/* satélite: foto real con calles y nombres encima. Sentinel-2 2016 de EOX, licencia CC BY 4.0 (se puede usar en un negocio con su crédito). Detalle de 10 m: sirve para ver zonas, no techos. */
const SAT = { ...BASE, n: '#FFFFFF', h: 'rgba(10,16,24,.85)', na: '#D6EEFF' };
const CREDITO = { calles: 'OpenFreeMap © OpenMapTiles · Datos de OpenStreetMap', satelite: 'Sentinel-2 cloudless · s2maps.eu, EOX IT Services GmbH (datos Copernicus Sentinel 2016 y 2017 modificados) · Datos de OpenStreetMap' };
/* lugares conocidos, con el color que la gente ya reconoce en un mapa */
const LUGAR = ['match', ['get', 'class'], ['hospital', 'pharmacy', 'doctors'], '#E0483E', ['restaurant', 'cafe', 'fast_food', 'bar', 'bakery', 'ice_cream'], '#F08A24', ['park', 'stadium', 'golf', 'garden', 'playground'], '#2F9E55', ['railway', 'bus', 'airport', 'ferry_terminal', 'harbor'], '#2F6FDE', ['school', 'college', 'library'], '#9A6B3F', ['lodging'], '#D6568C', ['museum', 'attraction', 'theatre', 'cinema', 'art_gallery', 'monument'], '#8A5BD6', '#5E7FA8'];
const LUGARES = ['hospital', 'pharmacy', 'restaurant', 'cafe', 'fast_food', 'bakery', 'park', 'stadium', 'railway', 'bus', 'airport', 'school', 'college', 'library', 'lodging', 'museum', 'attraction', 'theatre', 'cinema', 'shop', 'grocery', 'bank', 'fuel', 'town_hall', 'police', 'place_of_worship'];
const anc = (...p) => ['interpolate', ['exponential', 1.5], ['zoom'], ...p];
const via = (...k) => ['all', ['match', ['get', 'class'], k, true, false], ['!=', ['get', 'brunnel'], 'tunnel']];
const nom = ['coalesce', ['get', 'name:es'], ['get', 'name:latin'], ['get', 'name']];
const ALTO = ['coalesce', ['get', 'render_height'], 5];
function estilo(luzC, modo = 'mapa') {
  const sat = modo === 'satelite', tres = modo === '3d', c = sat ? SAT : tres ? luzC : BASE, ver = v => ({ visibility: v ? 'visible' : 'none' });
  const f = 'openmaptiles', L = (id, type, capa, extra) => ({ id, type, source: f, 'source-layer': capa, ...extra });
  const ln = { 'line-cap': 'round', 'line-join': 'round' }, tx = (tam, peso = 'Regular') => ({ 'text-field': nom, 'text-font': [`Noto Sans ${peso}`], 'text-size': tam });
  const calle = (id, k, w, col, min, bor = c.o) => [L(id + '-o', 'line', 'transportation', { minzoom: min, filter: via(...k), layout: ln, paint: { 'line-color': bor, 'line-opacity': sat ? 0 : 1, 'line-width': anc(...w.map((x, i) => i % 2 ? x + (x > 3 ? 2 : 1) : x)) } }), L(id, 'line', 'transportation', { minzoom: min, filter: via(...k), layout: ln, paint: { 'line-color': col, 'line-opacity': sat ? .5 : 1, 'line-width': anc(...w.map((x, i) => i % 2 && sat ? x * .6 : x)) } })];
  const min = calle('menor', ['minor', 'service'], [12.5, .4, 14, 2, 16, 6, 18, 16], c.c, 12.5), med = calle('media', ['tertiary', 'secondary'], [9, .5, 12, 1.6, 14, 4, 16, 10, 18, 24], c.c, 9), may = calle('avenida', ['primary', 'trunk'], [7, .7, 11, 2, 14, 5.5, 16, 13, 18, 30], c.m, 7, c.mo), aut = calle('autopista', ['motorway'], [5, .8, 10, 2.4, 14, 6.5, 16, 14, 18, 32], c.x, 5, c.xo);
  return { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { [f]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, marca: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, radio: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, guia: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, sat: { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14 } },
    layers: [
      { id: 'fondo', type: 'background', paint: { 'background-color': c.t } },
      { id: 'sat', type: 'raster', source: 'sat', layout: ver(sat), paint: { 'raster-saturation': .12, 'raster-contrast': .08, 'raster-brightness-min': .06 } },
      ...[['barrio', 'landuse', ['residential', 'suburb', 'neighbourhood'], c.b], ['comercio', 'landuse', ['commercial', 'retail'], c.k], ['industria', 'landuse', ['industrial', 'railway', 'military'], c.o], ['escuela', 'landuse', ['school', 'university', 'college', 'kindergarten', 'library'], c.q], ['salud', 'landuse', ['hospital'], c.s], ['cancha', 'landuse', ['stadium', 'pitch', 'track', 'playground', 'theme_park', 'zoo'], c.p], ['cementerio', 'landuse', ['cemetery'], c.w], ['bosque', 'landcover', ['wood', 'wetland', 'farmland'], c.w], ['grama', 'landcover', ['grass'], c.p], ['playa', 'landcover', ['sand'], c.y]].map(([id, capa, k, col]) => L(id, 'fill', capa, { filter: ['match', ['get', 'class'], k, true, false], layout: ver(!sat), paint: { 'fill-color': col, 'fill-antialias': false, ...(id === 'industria' ? { 'fill-opacity': .45 } : {}) } })),
      L('parque', 'fill', 'park', { layout: ver(!sat), paint: { 'fill-color': c.p, 'fill-opacity': .7 } }),
      L('agua', 'fill', 'water', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], layout: ver(!sat), paint: { 'fill-color': c.a } }),
      L('rio', 'line', 'waterway', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], layout: ver(!sat), paint: { 'line-color': c.a, 'line-width': anc(10, .6, 14, 2, 18, 8) } }),
      L('plano', 'fill', 'building', { minzoom: 14, layout: ver(!sat && !tres), paint: { 'fill-color': c.f, 'fill-outline-color': '#CFCCC5', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, .9] } }),
      L('pista', 'line', 'aeroway', { minzoom: 11, layout: ver(!sat), paint: { 'line-color': c.o, 'line-width': anc(11, 1, 14, 8, 17, 40) } }),
      L('sendero', 'line', 'transportation', { minzoom: 15, filter: via('path', 'pedestrian'), layout: ln, paint: { 'line-color': c.m, 'line-width': anc(15, 1, 18, 5), 'line-dasharray': [1, 1.6] } }),
      min[0], med[0], may[0], aut[0], min[1], med[1], may[1], aut[1],
      L('tren', 'line', 'transportation', { minzoom: 12, filter: ['match', ['get', 'class'], ['rail', 'transit'], true, false], paint: { 'line-color': c.na, 'line-opacity': .55, 'line-width': anc(12, 1, 16, 3), 'line-dasharray': [3, 1.5] } }),
      { id: 'radio-r', type: 'fill', source: 'radio', paint: { 'fill-color': '#FF7A59', 'fill-opacity': 0 } },
      { id: 'radio-l', type: 'line', source: 'radio', paint: { 'line-color': '#FF7A59', 'line-width': 1.6, 'line-dasharray': [2, 2], 'line-opacity': .8 } },
      { id: 'guia-b', type: 'line', source: 'guia', layout: ln, paint: { 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': .9 } },
      { id: 'guia-l', type: 'line', source: 'guia', layout: ln, paint: { 'line-color': '#FF7A59', 'line-width': 5, 'line-dasharray': [.2, 1.8] } },
      L('frontera', 'line', 'boundary', { filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': c.n, 'line-opacity': .25, 'line-width': 1, 'line-dasharray': [3, 2] } }),
      L('n-calle', 'symbol', 'transportation_name', { minzoom: 13.5, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false], layout: { ...tx(['interpolate', ['linear'], ['zoom'], 13.5, 10.5, 17, 14]), 'symbol-placement': 'line', 'symbol-spacing': 320 }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 1.4, 'text-opacity': .85 } }),
      L('n-calle2', 'symbol', 'transportation_name', { minzoom: 15.6, filter: ['==', ['get', 'class'], 'minor'], layout: { ...tx(11.5), 'symbol-placement': 'line', 'symbol-spacing': 280 }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 1.3, 'text-opacity': .75 } }),
      L('edificios', 'fill-extrusion', 'building', { minzoom: 13, layout: ver(tres), filter: ['!', ['has', 'hide_3d']], paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ALTO, 0, c.e[0], 45, c.e[1], 180, c.e[2]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.4, ALTO], 'fill-extrusion-opacity': .94, 'fill-extrusion-vertical-gradient': true } }),
      { id: 'marca', type: 'fill-extrusion', source: 'marca', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': tres ? ['+', ['get', 'alto'], .6] : 0, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': .95 } },
      L('n-agua', 'symbol', 'water_name', { layout: { ...tx(12.5, 'Italic'), 'text-max-width': 6, 'text-letter-spacing': .12 }, paint: { 'text-color': c.na, 'text-halo-color': c.a, 'text-halo-width': 1 } }),
      ...[[13.6, 3], [15, 8], [16.2, 25]].flatMap(([z, rk], i, l) => { const filter = ['all', ['<=', ['get', 'rank'], rk], ...(i ? [['>', ['get', 'rank'], l[i - 1][1]]] : []), ['match', ['get', 'class'], LUGARES, true, false], ['!=', ['get', 'subclass'], 'hairdresser'], ['!=', ['get', 'subclass'], 'beauty']]; return [
        L('p-lugar' + i, 'circle', 'poi', { minzoom: z, filter, paint: { 'circle-color': LUGAR, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13.6, 3.2, 17, 5.5], 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 1.4 } }),
        L('n-lugar' + i, 'symbol', 'poi', { minzoom: z + .4, filter, layout: { ...tx(['interpolate', ['linear'], ['zoom'], 14, 10.5, 18, 12.5]), 'text-max-width': 8, 'text-anchor': 'top', 'text-offset': [0, .7], 'text-optional': true, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': sat || (tres && luzC === COLOR.noche) ? c.n : LUGAR, 'text-halo-color': c.h, 'text-halo-width': 1.4 } })]; }),
      L('n-ruta', 'symbol', 'transportation_name', { minzoom: 8, filter: ['all', ['has', 'ref'], ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false]], layout: { ...tx(10.5, 'Bold'), 'text-field': ['get', 'ref'], 'symbol-placement': 'point', 'symbol-spacing': 500 }, paint: { 'text-color': '#7A4A00', 'text-halo-color': '#FFF3D6', 'text-halo-width': 2.4 } }),
      L('n-barrio', 'symbol', 'place', { minzoom: 11, maxzoom: 16.5, filter: ['match', ['get', 'class'], ['suburb', 'neighbourhood', 'quarter', 'village'], true, false], layout: { ...tx(['interpolate', ['linear'], ['zoom'], 11, 10.5, 15, 14.5], 'Bold'), 'text-max-width': 7 }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 1.8, 'text-opacity': .8 } }),
      L('n-ciudad', 'symbol', 'place', { maxzoom: 13.5, filter: ['match', ['get', 'class'], ['city', 'town'], true, false], layout: { ...tx(['interpolate', ['linear'], ['zoom'], 5, 11, 12, 19], 'Bold'), 'text-max-width': 8, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': c.n, 'text-halo-color': c.h, 'text-halo-width': 2 } }),
    ] };
}

export async function mapaVivo(cont, o = {}) {
  const respaldo = () => { cont.classList.remove('mv'); return mapaGlow(cont, o); };
  if (!puede() || navigator.onLine === false) return respaldo();
  cont.innerHTML = '<div class="mg-cargando"><span><span class="mg-spin"></span>Abriendo el mapa…</span></div>'; cont.classList.add('mg', 'mv');
  /* la vista previa espera a estar en pantalla para no gastar datos ni batería */
  let vivo = true, impl = null; const mango = { volar: t => impl?.volar(t), filtrar: ts => impl?.filtrar?.(ts), guiar: t => impl?.guiar ? impl.guiar(t) : false, quitar: () => { vivo = false; impl?.quitar(); } };
  const montar = async () => { let r = null; try { r = await armar(cont, o, cargarLib); } catch (e) { console.warn('mapa', e.message); r = vivo ? await respaldo() : null; } impl = r; if (!vivo) impl?.quitar(); };
  if (o.estatico && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); if (vivo) montar(); } }, { rootMargin: '250px' }); io.observe(cont); } else await montar();
  return mango;
}

async function armar(cont, { negocios = [], centro = [8.983, -79.52], zoom = 12.5, yo = null, radioKm = 0, onElegir = null, onGuia = null, estatico = false, vista = null }, lib) {
  const M = await lib(), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let ps = negocios.map((x, i) => { const g = S.geoDe(x.t), r = nota(x.t)[0]; return { ...x, i, ll: [g[1], g[0]], r }; });
  /* abre como un mapa de calles normal, a todo color; satélite y 3D están a un toque y se recuerdan */
  let modo = 'mapa'; try { modo = localStorage.getItem('glow.mapaModo') || 'mapa'; } catch (e) {} if (estatico || !['mapa', 'satelite', '3d'].includes(modo)) modo = 'mapa';
  let elegido = null; try { elegido = localStorage.getItem('glow.mapaLuz'); } catch (e) {} if (estatico || !COLOR[elegido]) elegido = null;
  const astro = sol(centro[0], centro[1]); let mom = elegido || 'dia'; const inc = v => modo === '3d' ? v : 0;
  cont.innerHTML = `<div class="mv-c"></div><div class="mg-cargando mv-vela"><span><span class="mg-spin"></span>Abriendo el mapa…</span></div>${estatico ? '' : `<div class="mg-ctrl"><button data-z="1" aria-label="Acercar">+</button><button data-z="-1" aria-label="Alejar">−</button><button data-z="yo" aria-label="Mi ubicación">◎</button></div>
    <button class="mg-brujula" aria-label="Poner el norte arriba"><i></i></button><div class="mv-modos" role="group" aria-label="Tipo de mapa">${[['mapa', 'Mapa'], ['satelite', 'Satélite'], ['3d', '3D']].map(([k, n]) => `<button data-modo="${k}" aria-pressed="${k === modo}">${n}</button>`).join('')}</div><div class="mv-luz"><button data-z="luz" aria-label="Cambiar la hora del mapa"><i></i><span></span></button>${ps.length > 1 ? '<button data-z="tour">▶ Recorrido</button>' : ''}</div>`}<div class="mg-attr">${modo === 'satelite' ? CREDITO.satelite : CREDITO.calles}</div>`; cont.dataset.modo = modo;
  const denso = ps.length ? ps.reduce((a, p) => { const n = ps.filter(q => Math.hypot(q.ll[0] - p.ll[0], q.ll[1] - p.ll[1]) < .012).length; return n > a.n ? { p, n } : a; }, { p: ps[0], n: 0 }).p : null;
  const ini0 = estatico && denso ? denso.ll : [centro[1], centro[0]];
  const map = new M.Map({ container: cont.querySelector('.mv-c'), style: estilo(COLOR[mom], modo), center: ini0, zoom: estatico ? 13.2 : Math.max(5, zoom - 1.2), pitch: inc(20), bearing: 0, maxPitch: 72, minZoom: 5, maxZoom: 19, attributionControl: false, interactive: !estatico, fadeDuration: 200, pixelRatio: Math.min(devicePixelRatio || 1, 2) });
  try { await new Promise((ok, mal) => { const to = setTimeout(() => mal(new Error('tarda mucho')), 12000); map.once('load', () => { clearTimeout(to); ok(); }); let n = 0; map.on('error', e => { if (!map.loaded() && (/planet/.test(e.error?.url || '') || ++n > 5)) { clearTimeout(to); mal(new Error('sin mapa')); } }); }); } catch (e) { try { map.remove(); } catch (x) {} throw e; }

  function luz() {
    const c = COLOR[mom], s = elegido ? { dia: { altura: 55, rumbo: 200 }, amanecer: { altura: 12, rumbo: 95 }, atardecer: { altura: 9, rumbo: 262 }, noche: { altura: 40, rumbo: 140 } }[mom] : astro.altura > 0 ? astro : { altura: 40, rumbo: 140 };
    map.setLight({ anchor: 'map', color: c.l, intensity: c.i, position: [1.3, s.rumbo, Math.max(20, 90 - s.altura)] });
    try { map.setSky({ 'sky-color': c.cielo[0], 'horizon-color': c.cielo[1], 'fog-color': c.cielo[2], 'sky-horizon-blend': .7, 'horizon-fog-blend': .6, 'fog-ground-blend': .75 }); } catch (e) {}
    cont.dataset.tema = modo === '3d' && mom === 'noche' ? 'noche' : 'dia'; cont.dataset.mom = mom; const b = cont.querySelector('[data-z=luz] span'); if (b) b.textContent = NOMBRE[mom];
  }
  function radio() { if (!yo || !radioKm) return; const k = Math.cos(yo[0] * Math.PI / 180), pts = Array.from({ length: 73 }, (_, i) => { const a = i / 72 * Math.PI * 2; return [yo[1] + radioKm / (111.32 * k) * Math.cos(a), yo[0] + radioKm / 110.57 * Math.sin(a)]; }); map.getSource('radio')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } }); }
  /* el edificio del negocio elegido se pinta con su color (solo si la dirección es exacta) */
  let sel = null; const psT = ps;
  function pintarEdificio() {
    const src = map.getSource('marca'); if (!src) return; const p = ps.find(x => x.t === sel); let fs = [];
    if (p && !p.t.geoAprox && map.getZoom() > 14.2) { const dentro = (r, [x, y]) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
      for (const f of map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' })) { const g = f.geometry, pol = (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []).filter(c => dentro(c[0], p.ll)); if (pol.length) { fs = [{ type: 'Feature', properties: { color: p.t.color, alto: f.properties.render_height || 5 }, geometry: { type: 'MultiPolygon', coordinates: pol } }]; break; } } }
    src.setData({ type: 'FeatureCollection', features: fs });
  }
  luz(); radio();

  /* ---------- pines: se agrupan según el zoom ---------- */
  let marcas = [], zAnt = -9;
  const htmlPin = p => `<span class="mr-cab">${p.t.logo ? `<i style="background-image:url(${p.t.logo})"></i>` : `<b>${esc(ini(p.t.nombre))}</b>`}</span>${p.ab && !estatico ? '<em class="mv-ab"></em>' : ''}${estatico ? '' : `<span class="mr-et"><span class="mr-n">${esc(p.t.nombre)}</span>${p.r ? `<span class="mr-s">★ ${p.r.toFixed(1)}</span>` : ''}</span>${p.dest ? '<span class="mr-d">Destacado</span>' : ''}`}<span class="mr-punta"></span>`;
  function pines(fuerza) {
    if (!fuerza && Math.abs(map.getZoom() - zAnt) < .3) return; zAnt = map.getZoom(); marcas.forEach(m => m.remove()); marcas = [];
    const k = 512 * 2 ** zAnt / 360, gr = []; for (const p of ps) { const g = p.t === sel ? null : gr.find(g => !g.solo && Math.hypot(g.ll[0] - p.ll[0], g.ll[1] - p.ll[1]) * k < 72); if (g) g.items.push(p); else gr.push({ ll: p.ll, items: [p], solo: p.t === sel }); }
    for (const g of gr) { const el = document.createElement('button'), uno = g.items.length === 1, p = g.items[0]; el.className = 'mv-m';
      if (uno) { el.innerHTML = `<span class="mr-pin mg-pin ${p.dest ? 'dest' : ''} ${p.t === sel ? 'sel' : ''}" style="--c:${esc(p.t.color)};--c2:${esc(p.t.color2)}">${htmlPin(p)}</span>`; el.setAttribute('aria-label', p.t.nombre + (p.ab ? ', abierto ahora' : '')); }
      else { const col = g.items.slice(0, 3); el.innerHTML = `<span class="mv-g">${col.map(q => `<i style="--c:${esc(q.t.color)};--c2:${esc(q.t.color2)}">${q.t.logo ? `<img src="${esc(q.t.logo)}" alt="">` : esc(ini(q.t.nombre))}</i>`).join('')}<b>${g.items.length}</b></span>`; el.setAttribute('aria-label', g.items.length + ' negocios juntos'); }
      el.onclick = e => { e.stopPropagation(); parar(); if (uno) { volar(p.t); onElegir && onElegir(p.t, p.d); } else { const b = new M.LngLatBounds(); g.items.forEach(q => b.extend(q.ll)); const z = map.getZoom(); map.fitBounds(b, { padding: relleno(), maxZoom: Math.max(16.5, z + 1.5), pitch: map.getPitch(), bearing: map.getBearing(), duration: 900 }); } };
      marcas.push(new M.Marker({ element: el, anchor: uno ? 'bottom' : 'center' }).setLngLat(g.ll).addTo(map)); }
    cont.classList.toggle('lejos', zAnt < 12.2);
  }
  const relleno = () => { const h = cont.clientHeight; return h > 560 ? { top: 150, bottom: 270, left: 50, right: 70 } : { top: 50, bottom: 60, left: 40, right: 40 }; };
  if (yo) { const el = document.createElement('div'); el.className = 'mr-yo'; el.innerHTML = '<i></i>'; new M.Marker({ element: el }).setLngLat([yo[1], yo[0]]).addTo(map); }
  pines(true); map.on('zoom', () => pines()); map.on('idle', pintarEdificio);
  const br = cont.querySelector('.mg-brujula'); map.on('rotate', () => { if (br) br.firstChild.style.transform = `rotate(${-map.getBearing()}deg)`; }); if (br) br.onclick = () => map.easeTo({ bearing: 0, duration: 600 });

  function volar(t, extra = {}) { const p = ps.find(x => x.t === t); if (!p) return; const cambia = sel !== t; sel = t; if (cambia) pines(true); const m = { center: p.ll, zoom: Math.max(map.getZoom(), 16.2), pitch: modo === 'mapa' ? 34 : inc(60), bearing: modo === '3d' ? map.getBearing() + (cambia ? 22 : 0) : 0, offset: cont.clientHeight > 560 ? [0, -60] : [0, 0], duration: 1700, essential: true, ...extra }; quieto ? map.jumpTo(m) : map.flyTo(m); }
  /* buscador y filtros: solo quedan los negocios que cumplen y la cámara los encuadra */
  function filtrar(ts) {
    if (g) return; parar(); ps = psT.filter(p => ts.includes(p.t)); if (!ts.includes(sel)) sel = null; pines(true); if (!ps.length) return;
    if (ps.length === 1) return volar(ps[0].t); const b = new M.LngLatBounds(); ps.forEach(p => b.extend(p.ll)); map.fitBounds(b, { padding: relleno(), maxZoom: 15.5, pitch: map.getPitch(), bearing: map.getBearing(), duration: quieto ? 0 : 900 });
  }
  /* recorrido: la cámara visita los negocios uno por uno; se detiene al tocar */
  let tour = 0; const bt = cont.querySelector('[data-z=tour]');
  const parar = () => { if (!tour) return; clearTimeout(tour); tour = 0; if (bt) { bt.textContent = '▶ Recorrido'; bt.classList.remove('on'); } };
  const seguir = i => { if (i >= Math.min(ps.length, 12)) return parar(); const p = ps[i]; volar(p.t, { zoom: 16.6, duration: 2600, ...(modo === '3d' ? { bearing: map.getBearing() + 35 } : {}) }); onElegir && onElegir(p.t, p.d); tour = setTimeout(() => seguir(i + 1), 4600); };

  /* ---------- llévame: la cámara va contigo ----------
     Tu ubicación se queda en el celular: no se guarda ni se envía. La línea punteada es en línea recta; para indicaciones por calle y con voz está el botón de Waze. */
  let g = null; const RAD = Math.PI / 180;
  const metros = (a, b) => Math.hypot((b[0] - a[0]) * 111320 * Math.cos(a[1] * RAD), (b[1] - a[1]) * 110570), rumboA = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(a[1] * RAD), b[1] - a[1]) / RAD + 360) % 360, giro = (a, b) => ((b - a + 540) % 360) - 180;
  const largo = m => m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(m < 9950 ? 1 : 0) + ' km';
  function lineaGuia() { map.getSource('guia')?.setData(g?.v ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [g.v.ll, g.d] } } : { type: 'FeatureCollection', features: [] }); }
  /* voz del celular: dice la distancia que falta. Se puede callar y lo recuerda */
  let voz = true; try { voz = localStorage.getItem('glow.mapaVoz') !== '0'; } catch (e) {}
  const di = x => { if (!voz || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(x), vs = speechSynthesis.getVoices(); u.lang = 'es-US'; u.voice = vs.find(v => /es[-_](US|MX|419)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null; u.rate = 1.02; speechSynthesis.speak(u); } catch (e) {} };
  const VZ = [[2000, 'dos kilómetros'], [1000, 'un kilómetro'], [500, 'quinientos metros'], [200, 'doscientos metros']];
  const bocina = si => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor"/>${si ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5m0-5-5 5"/>'}</svg>`;
  /* brújula del celular: parado o a pie, la flecha mira hacia donde apuntas */
  const brujula = e => { if (!g?.p || g.p.vel > 4) return; const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null) return; const r = (h + (screen.orientation?.angle || 0)) % 360; if (Math.abs(giro(g.p.r, r)) > 6) { g.p.r = r; } };
  const oirBrujula = () => ['deviceorientationabsolute', 'deviceorientation'].forEach(k => addEventListener(k, brujula));
  function guiar(t) {
    const p = ps.find(x => x.t === t); if (!p || !navigator.geolocation) return false; parar(); terminar();
    const el = document.createElement('div'); el.className = 'mv-flecha'; el.innerHTML = '<svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true"><path d="M24 4 41 42 24 33 7 42Z" fill="#FF7A59" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>';
    const ui = document.createElement('div'); ui.className = 'mv-guia'; ui.innerHTML = `<div class="mv-gt"><span class="mv-gd" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 3 19 20 12 16 5 20Z" fill="currentColor"/></svg></span><div class="g"><b data-gm>Buscando tu ubicación…</b><small>${esc(p.t.nombre)}</small></div><button data-gz aria-label="Voz" aria-pressed="${voz}">${bocina(voz)}</button><button data-gx aria-label="Terminar">✕</button></div>
      <div class="mv-gb"><span class="mv-gv" hidden><b>0</b>km/h</span><span class="mv-gc" hidden></span><button data-gr hidden>Volver a mí</button><a data-ga href="#/s/${esc(p.t.slug)}" hidden>Ya llegué</a>${p.avisar ? `<a target="_blank" rel="noopener" href="${esc(p.avisar)}">Avisar que voy</a>` : ''}<a target="_blank" rel="noopener" href="https://waze.com/ul?ll=${p.ll[1]},${p.ll[0]}&navigate=yes">Ruta en Waze</a></div>`;
    cont.append(ui); cont.classList.add('guiando'); onGuia && onGuia(true); sel = p.t; pines(true);
    g = { t, d: p.ll, ui, m: new M.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }), p: null, v: null, z: 17, ult: 0, sin: 0, llego: false };
    ui.onclick = e => { e.stopPropagation(); if (e.target.closest('[data-gx]')) terminar(true); if (e.target.closest('[data-gr]')) { g.sin = 0; ui.querySelector('[data-gr]').hidden = true; } const z = e.target.closest('[data-gz]'); if (z) { voz = !voz; try { localStorage.setItem('glow.mapaVoz', voz ? '1' : '0'); } catch (x) {} z.innerHTML = bocina(voz); z.setAttribute('aria-pressed', voz); voz ? di('Voz activada') : window.speechSynthesis?.cancel(); } if (e.target.closest('[data-ga]')) terminar(); };
    di('Vamos a ' + p.t.nombre); const DO = window.DeviceOrientationEvent; if (DO?.requestPermission) DO.requestPermission().then(r => r === 'granted' && g && oirBrujula()).catch(() => {}); else if (DO) oirBrujula();
    g.w = navigator.geolocation.watchPosition(x => g && fijo(x.coords), e => { if (!g || g.p) return; ui.querySelector('[data-gm]').textContent = e.code === 1 ? 'Activa tu ubicación para guiarte' : 'No encuentro tu ubicación'; }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    navigator.wakeLock?.request('screen').then(l => { if (g) g.luz = l; else l.release(); }).catch(() => {}); return true;
  }
  function fijo(c) {
    const ll = [c.longitude, c.latitude], vel = c.speed > 0 ? c.speed * 3.6 : 0, mueve = g.p ? metros(g.p.ll, ll) : 0; let r = g.p ? g.p.r : rumboA(ll, g.d); // al empezar, mira hacia el negocio
    if (c.heading != null && !isNaN(c.heading) && vel > 3) r = c.heading; else if (mueve > 8) r = rumboA(g.p.ll, ll); else if (g.p && mueve < 3 && vel < 2 ) ll.splice(0, 2, ...g.p.ll); // quieto: el GPS tiembla, la flecha no
    const primera = !g.p; g.p = { ll, r, vel }; g.z = vel > 70 ? 15.4 : vel > 40 ? 16.1 : vel > 15 ? 16.7 : 17.3; // más rápido, más lejos se ve
    if (primera) { g.v = { ll: [...ll], r }; g.m.setLngLat(ll).setRotation(r).addTo(map); g.sin = performance.now() + (quieto ? 0 : 1900); map.flyTo({ center: ll, zoom: g.z, pitch: 60, bearing: r, offset: [0, cont.clientHeight * .16], duration: quieto ? 0 : 1800, essential: true }); g.raf = requestAnimationFrame(cuadro); lineaGuia(); }
    const dist = metros(ll, g.d), q = k => g.ui.querySelector(k); q('[data-gm]').textContent = dist < 60 ? 'Llegaste' : largo(dist) + ' en línea recta'; q('.mv-gv').hidden = vel < 4; q('.mv-gv b').textContent = Math.round(vel); if (dist < 60 && !g.llego) { g.llego = true; g.ui.classList.add('llego'); q('[data-ga]').hidden = false; di('Llegaste a ' + g.t.nombre); navigator.vibrate?.(60); } if (dist > 120) { g.llego = false; g.ui.classList.remove('llego'); q('[data-ga]').hidden = true; }
    if (!g.llego) { const v = VZ.filter(x => dist <= x[0]).pop(); if (v && g.dicho == null) g.dicho = v[0]; else if (v && v[0] < (g.dicho ?? 1e9)) { g.dicho = v[0]; di('Estás a ' + v[1]); } else if (!v && g.dicho == null) g.dicho = 1e9; }
    try { const o = map.project(ll), f = map.queryRenderedFeatures([[o.x - 90, o.y - 90], [o.x + 90, o.y + 90]], { layers: ['n-calle', 'n-calle2'] })[0], n = f && (f.properties['name:es'] || f.properties.name); q('.mv-gc').hidden = !n; if (n) q('.mv-gc').textContent = n; } catch (e) {}
  }
  function cuadro(ts) {
    if (!g) return; g.raf = requestAnimationFrame(cuadro); const dt = Math.min(.1, (ts - (g.ult || ts)) / 1000); g.ult = ts; if (document.hidden || !g.p) return;
    const k = quieto ? 1 : 1 - Math.exp(-dt * 2.6), v = g.v, dr = giro(v.r, g.p.r), lejos = metros(v.ll, g.p.ll); const libre = performance.now() > g.sin, dz = g.z - map.getZoom();
    if (lejos > 400) v.ll = [...g.p.ll]; else if (lejos > .15) v.ll = [v.ll[0] + (g.p.ll[0] - v.ll[0]) * k, v.ll[1] + (g.p.ll[1] - v.ll[1]) * k]; v.r = (v.r + dr * k + 360) % 360;
    if (lejos > .15 || Math.abs(dr) > .2) { g.m.setLngLat(v.ll).setRotation(v.r); if (ts - (g.ln || 0) > 250) { g.ln = ts; lineaGuia(); } }
    const b = giro(map.getBearing(), rumboA(v.ll, g.d)); g.ui.querySelector('.mv-gd').style.transform = `rotate(${b.toFixed(0)}deg)`;
    const br = g.ui.querySelector('[data-gr]'); if (!libre) return; if (!br.hidden) br.hidden = true;
    if (lejos > .15 || Math.abs(giro(map.getBearing(), v.r)) > .3 || Math.abs(dz) > .02 || Math.abs(map.getPitch() - 60) > .5 || g.vuelve) { g.vuelve = false; const kz = quieto ? 1 : 1 - Math.exp(-dt * 1.4), z = map.getZoom() + dz * kz, pi = map.getPitch() + (60 - map.getPitch()) * kz, be = map.getBearing() + giro(map.getBearing(), v.r) * k; map.easeTo({ center: v.ll, zoom: z, pitch: pi, bearing: be, offset: [0, cont.clientHeight * .16], duration: 0, animate: false }); }
  }
  /* si mueves el mapa con el dedo, espera 8 segundos y vuelve a ti */
  const suelta = e => { if (!g?.p || !e.originalEvent) return; g.sin = performance.now() + 8000; g.vuelve = true; g.ui.querySelector('[data-gr]').hidden = false; };
  if (!estatico) ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart'].forEach(k => map.on(k, suelta));
  function terminar(vuelve) { if (!g) return; const t = g.t; navigator.geolocation.clearWatch(g.w); window.speechSynthesis?.cancel(); ['deviceorientationabsolute', 'deviceorientation'].forEach(k => removeEventListener(k, brujula)); cancelAnimationFrame(g.raf); g.luz?.release?.().catch?.(() => {}); g.m.remove(); g.ui.remove(); g = null; cont.classList.remove('guiando'); lineaGuia(); onGuia && onGuia(false); if (vuelve) volar(t); }
  /* al acercarte el mapa se inclina y al alejarte se endereza, sin que tengas que tocar nada */
  const inclina = () => { if (estatico || g || tour || quieto || modo === 'satelite' || map.isMoving()) return; const z = map.getZoom(), p = modo === '3d' ? 58 : Math.max(0, Math.min(42, (z - 14.8) * 24)); if (Math.abs(map.getPitch() - p) > 4 && !inclina.manual) map.easeTo({ pitch: p, duration: 500 }); };
  if (!estatico) { map.on('pitchstart', e => { if (e.originalEvent) inclina.manual = true; }); map.on('zoomend', e => { if (e.originalEvent) setTimeout(inclina, 60); }); }

  /* ---------- entrada de cámara ---------- */
  const vela = cont.querySelector('.mv-vela'); vela.classList.add('fuera'); setTimeout(() => vela.remove(), 700);
  if (estatico) { if (!quieto) map.easeTo({ zoom: ps.length > 1 ? 14 : 14.8, duration: 9000, easing: t => 1 - (1 - t) ** 3 }); else map.jumpTo({ zoom: 14 }); }
  else if (vista === 'pais') map.fitBounds([[-83, 7.2], [-77.2, 9.6]], { padding: relleno(), pitch: 0, duration: quieto ? 0 : 1800 });
  else if (ps.length > 1) { const b = new M.LngLatBounds(); ps.forEach(p => b.extend(p.ll)); if (yo) b.extend([yo[1], yo[0]]); map.fitBounds(b, { padding: relleno(), maxZoom: 15.5, pitch: inc(52), bearing: inc(-16), duration: quieto ? 0 : 2400 }); }
  else map.easeTo({ zoom: Math.max(zoom, 14.5), pitch: inc(55), bearing: inc(-16), duration: quieto ? 0 : 2200 });

  function cambiarLuz() { const lista = ['dia', 'atardecer', 'noche', 'amanecer'], k = lista[(lista.indexOf(mom) + 1) % 4]; elegido = k === 'dia' ? null : k; mom = k; try { elegido ? localStorage.setItem('glow.mapaLuz', k) : localStorage.removeItem('glow.mapaLuz'); } catch (e) {}
    repintar(); }
  function repintar() { map.setStyle(estilo(COLOR[mom], modo), { diff: true }); const l = () => { luz(); radio(); pintarEdificio(); lineaGuia(); }; map.isStyleLoaded() ? l() : map.once('styledata', l); }
  function cambiarModo(k) { if (k === modo) return; modo = k; inclina.manual = false; cont.dataset.modo = k; try { localStorage.setItem('glow.mapaModo', k); } catch (e) {} cont.querySelectorAll('[data-modo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modo === k)); cont.querySelector('.mg-attr').textContent = k === 'satelite' ? CREDITO.satelite : CREDITO.calles; repintar();
    if (g) return; map.easeTo({ pitch: inc(58), bearing: inc(-16), ...(k === '3d' && map.getZoom() < 14.6 ? { zoom: 15 } : {}), duration: quieto ? 0 : 900 }); }
  if (!estatico) { cont.addEventListener('click', e => { const md = e.target.closest('[data-modo]'); if (md && md !== cont) return cambiarModo(md.dataset.modo); const b = e.target.closest('[data-z]'); if (!b) return; const k = b.dataset.z; if (k === 'tour') return tour ? parar() : (b.textContent = '■ Detener', b.classList.add('on'), seguir(0)); parar();
    if (k === 'luz') return cambiarLuz();
    if (k === 'yo') return yo ? map.flyTo({ center: [yo[1], yo[0]], zoom: 15.5, pitch: inc(55), duration: 1400 }) : map.flyTo({ center: [centro[1], centro[0]], zoom: 14, pitch: inc(55), duration: 1400 });
    if (g) { g.sin = performance.now() + 8000; g.vuelve = true; } const z2 = Math.max(5, Math.min(19, Math.round((map.getZoom() + +k) * 2) / 2)); map.easeTo({ zoom: z2, ...(modo === 'satelite' || g || inclina.manual ? {} : { pitch: modo === '3d' ? 58 : Math.max(0, Math.min(42, (z2 - 14.8) * 24)) }), duration: quieto ? 0 : 420, easing: t => 1 - (1 - t) ** 3 }); }); map.on('dragstart', parar); map.on('wheel', parar); }
  const ro = new ResizeObserver(() => map.resize()); ro.observe(cont);
  return { map, volar: t => { if (!g) volar(t); }, guiar, filtrar, quitar: () => { parar(); terminar(); ro.disconnect(); marcas.forEach(m => m.remove()); try { map.remove(); } catch (e) {} } };
}
