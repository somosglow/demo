/* Rutas de Glow: se calculan en el celular con las calles de OpenStreetMap (© colaboradores, ODbL). Tu ubicación no sale del teléfono.
   Corre en un Worker para no trabar el mapa; también se puede importar (pruebas). */
const RAD = Math.PI / 180, KY = 110570;
const VEL = [88, 50, 68, 40, 46, 34, 40, 30, 34, 26, 27, 22, 13, 13, 0, 0, 0, 13]; // km/h normales por tipo de calle, contando frenadas
const PIE = 4.7, TS = .1;
let DIR = new URL('../data/rutas/', import.meta.url).href, traer = async f => { const r = await fetch(DIR + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
export const conDatos = f => { traer = f; G = null; };
let G = null;
const metros = (a, b) => Math.hypot((b[0] - a[0]) * 111320 * Math.cos(a[1] * RAD), (b[1] - a[1]) * KY);
const rumbo = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(a[1] * RAD), b[1] - a[1]) / RAD + 360) % 360;
const giro = (a, b) => ((b - a + 540) % 360) - 180;

async function red() { if (G) return G; const [i, b, g] = await Promise.all([traer('indice.json'), traer('base.json'), traer('giros.json')]); G = { E: [], sal: new Map(), giros: g, hay: new Set(i.t), puestas: new Set(), sentidos: i.sentidos }; mete(b); return G; }
function mete({ n, e }) {
  for (const [id, a, b, c, fl, v, nm, dst, L, sm, gg] of e) {
    const g = []; let x = 0, y = 0; for (let i = 0; i < gg.length; i += 2) { x += gg[i]; y += gg[i + 1]; g.push([x / 1e5, y / 1e5]); }
    const o = { id, a, b, c, fl, v, nm: n[nm], dst: n[dst], L: Math.max(1, L), sm, g }; G.E[id] = o;
    (G.sal.get(a) || G.sal.set(a, []).get(a)).push(id * 2); (G.sal.get(b) || G.sal.set(b, []).get(b)).push(id * 2 + 1);
  }
}
async function cuadros(de, a) {
  const q = new Set(), T = (lo, la) => [Math.floor((lo + 180) / TS + 1e-9), Math.floor((la + 90) / TS + 1e-9)], pon = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) q.add(x + '_' + y); };
  const A = T(...de), B = T(...a); pon(A[0] - 1, A[1] - 1, A[0] + 1, A[1] + 1); pon(B[0] - 1, B[1] - 1, B[0] + 1, B[1] + 1);
  if (metros(de, a) < 30000) pon(Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1]));
  const f = [...q].filter(k => G.hay.has(k) && !G.puestas.has(k)); (await Promise.all(f.map(k => traer(k + '.json').then(d => [k, d])))).forEach(([k, d]) => { if (!G.puestas.has(k)) { G.puestas.add(k); mete(d); } });
}
/* un sentido = tramo*2 (como viene) o tramo*2+1 (al revés) */
const T = s => G.E[s >> 1], nodoFin = s => s & 1 ? T(s).a : T(s).b, linea = s => s & 1 ? [...T(s).g].reverse() : T(s).g;
const pasa = (s, m) => { const e = T(s); return m === 'pie' ? !!(e.fl & 2) : !!(e.fl & 1) && !(e.fl & (s & 1 ? 4 : 8)); };
const kmh = (e, m) => { if (m === 'pie') return e.c === 16 ? 2.6 : PIE; let v = VEL[e.c] || 12; if (e.v) v = Math.min(e.v * .92, Math.max(v, e.v * .8)); return e.fl & 64 ? Math.min(v, 22) : v; };
const costo = (s, m) => T(s).L / (kmh(T(s), m) / 3.6) + (T(s).sm ? (m === 'pie' ? 15 : 14) * T(s).sm : 0);
const sale = s => { const l = linea(s); let i = 1; while (i < l.length - 1 && metros(l[0], l[i]) < 12) i++; return rumbo(l[0], l[i]); };
const llega = s => { const l = linea(s), n = l.length - 1; let i = n - 1; while (i > 0 && metros(l[i], l[n]) < 12) i--; return rumbo(l[i], l[n]); };

/* la calle más cercana a un punto (y otras casi igual de cerca) */
function pega(p, m, ancho = 12, rad = 900) {
  const kx = 111320 * Math.cos(p[1] * RAD), r = [], gx = rad / kx, gy = rad / KY;
  for (const e of G.E) { if (!e || !(e.fl & (m === 'pie' ? 2 : 1))) continue; let bd = rad, bt = null, ac = 0; const g = e.g; if (Math.abs(g[0][0] - p[0]) > gx + e.L / kx || Math.abs(g[0][1] - p[1]) > gy + e.L / KY) continue;
    for (let i = 0; i < g.length - 1; i++) { const ax = (g[i][0] - p[0]) * kx, ay = (g[i][1] - p[1]) * KY, dx = (g[i + 1][0] - g[i][0]) * kx, dy = (g[i + 1][1] - g[i][1]) * KY, L = Math.hypot(dx, dy) || .01, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (L * L))), d = Math.hypot(ax + t * dx, ay + t * dy); if (d < bd) { bd = d; bt = { i, t, m: ac + t * L }; } ac += L; }
    if (bt) r.push({ e, d: bd, f: Math.min(1, bt.m / ac), i: bt.i, q: [g[bt.i][0] + (g[bt.i + 1][0] - g[bt.i][0]) * bt.t, g[bt.i][1] + (g[bt.i + 1][1] - g[bt.i][1]) * bt.t] }); }
  r.sort((a, b) => a.d - b.d); return r.filter(x => x.d <= r[0].d + ancho).slice(0, ancho > 12 ? 40 : 4);
}
function vetado(n, s0, s1) { const l = G.giros[n]; if (!l) return false; for (const [solo, f, ts] of l) if (f === s0 >> 1) { if (solo ? !ts.includes(s1 >> 1) : ts.includes(s1 >> 1)) return true; } return false; }

function buscar(de, a, m, rb, ancho = 12) {
  const A = pega(de, m, ancho), B = pega(a, m, ancho); if (!A.length || !B.length) return null;
  const N = G.E.length * 2, C = new Float32Array(N).fill(Infinity), P = new Int32Array(N).fill(-1), hecho = new Uint8Array(N), vm = (m === 'pie' ? PIE : 105) / 3.6, meta = new Map();
  const heu = s => { const l = T(s).g, q = s & 1 ? l[0] : l[l.length - 1]; return metros(q, a) / vm; };
  /* montículo */ const H = [], K = []; const pon = (s, k) => { let i = H.length; H.push(s); K.push(k); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = s; K[i] = k; };
  const saca = () => { const r = H[0], s = H.pop(), k = K.pop(), n = H.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; H[i] = H[c]; K[i] = K[c]; i = c; } H[i] = s; K[i] = k; } return r; };
  const lejos = (x, k) => (x.d - k) / (m === 'pie' ? 1.2 : 3); let mejor = Infinity, fin = null;
  for (const b of B) for (const s of [b.e.id * 2, b.e.id * 2 + 1]) if (pasa(s, m)) meta.set(s, { b, f: s & 1 ? 1 - b.f : b.f });
  const ini = new Map();
  for (const x of A) for (const s of [x.e.id * 2, x.e.id * 2 + 1]) { if (!pasa(s, m)) continue; const f = s & 1 ? 1 - x.f : x.f, cs = costo(s, m); let ex = lejos(x, A[0].d); if (rb != null && m !== 'pie') { const l = linea(s), i = s & 1 ? l.length - 2 - x.i : x.i; if (Math.abs(giro(rumbo(l[i], l[i + 1]), rb)) > 100) ex += 90; }
    ini.set(s, x); const t = meta.get(s); if (t && t.f >= f) { const k = ex + (t.f - f) * cs + lejos(t.b, B[0].d); if (k < mejor) { mejor = k; fin = { s, directo: x }; } }
    const k = ex + (1 - f) * cs; if (k < C[s]) { C[s] = k; pon(s, k + heu(s)); } }
  while (H.length) {
    if (K[0] >= mejor) break; const s = saca(); if (hecho[s]) continue; hecho[s] = 1; const n = nodoFin(s), sal = G.sal.get(n), rl = llega(s);
    for (const t of sal) { if (hecho[t] || !pasa(t, m)) continue; const u = (t >> 1) === (s >> 1); if (u && sal.length > 1 && m !== 'pie' && !(sal.every(z => z === t || !pasa(z, m)))) continue; if (m !== 'pie' && vetado(n, s, t)) continue;
      let k = C[s]; if (m !== 'pie' && sal.length > 2) { const d = giro(rl, sale(t)); k += u ? 60 : Math.abs(d) > 160 ? 40 : d < -40 ? 9 : d > 40 ? 4 : 0; }
      const q = meta.get(t); if (q) { const z = k + q.f * costo(t, m) + lejos(q.b, B[0].d); if (z < mejor) { mejor = z; fin = { s: t, de: s }; } }
      k += costo(t, m); if (k < C[t]) { C[t] = k; P[t] = s; pon(t, k + heu(t)); } }
  }
  if (!fin) return null; const S = [fin.s]; if (!fin.directo) { let s = fin.de; while (s >= 0) { S.push(s); s = P[s]; } S.reverse(); }
  return { S, x0: fin.directo || ini.get(S[0]), x1: meta.get(fin.s).b };
}

const LADO = d => d < 0 ? 'izquierda' : 'derecha';
/* Indicaciones: solo habla donde hay que decidir algo */
function pasos(S, corte, m) {
  const r = [], nom = i => { for (let k = i; k < Math.min(S.length, i + 6); k++) { const e = T(S[k]); if (e.nm && !(e.fl & 16)) return e.nm; if (e.dst && k - i < 2) return e.dst.split(';')[0]; } return ''; };
  for (let i = 0; i < S.length - 1; i++) {
    const s = S[i], t = S[i + 1], e = T(s), f = T(t), n = nodoFin(s), d = giro(llega(s), sale(t)), ad = Math.abs(d);
    const otras = (G.sal.get(n) || []).filter(z => z !== t && (z >> 1) !== (s >> 1) && pasa(z, m));
    if (f.fl & 16 && m !== 'pie') { if (!(e.fl & 16)) { let k = i + 1, sal = 0; while (k < S.length - 1 && T(S[k]).fl & 16) { const nn = nodoFin(S[k]); if ((G.sal.get(nn) || []).some(z => !(T(z).fl & 16) && pasa(z, m))) sal++; k++; } r.push({ d: corte[i], tipo: 'rotonda', n: Math.max(1, sal), nombre: nom(k) }); } continue; }
    if (e.fl & 16 && m !== 'pie') continue;
    if (!otras.length && ad < 60) continue; const link = c => c % 2 === 1 && c < 10;
    if (ad > 165) { r.push({ d: corte[i], tipo: 'vuelta', lado: 'izquierda', nombre: nom(i + 1) }); continue; }
    if (ad < 32) { const cerca = otras.map(z => giro(llega(s), sale(z))).filter(x => Math.abs(x) < 42); if (m !== 'pie' && cerca.length && (e.c < 8 || link(f.c))) { const o = cerca.sort((a, b) => Math.abs(a) - Math.abs(b))[0]; if (link(f.c) && !link(e.c)) r.push({ d: corte[i], tipo: 'salida', lado: d >= o ? 'derecha' : 'izquierda', nombre: nom(i + 1) }); else if (f.nm !== e.nm || link(e.c)) r.push({ d: corte[i], tipo: 'mantente', lado: d >= o ? 'derecha' : 'izquierda', nombre: nom(i + 1) }); } continue; }
    if (ad < 48 && f.nm && f.nm === e.nm) continue; if (!otras.length) continue;
    r.push({ d: corte[i], tipo: ad < 48 ? 'leve' : ad > 135 ? 'cerrado' : 'gira', lado: LADO(d), nombre: nom(i + 1), de: e.nm });
  }
  /* dos giros pegados en el mismo cruce (avenida de dos calzadas) se dicen una sola vez */
  for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1]; if (b.d - a.d < 28 && a.lado === b.lado && ['gira', 'leve', 'cerrado'].includes(a.tipo) && ['gira', 'leve', 'cerrado'].includes(b.tipo)) { if (a.tipo === 'leve' || b.tipo === 'leve') r.splice(i, 2, { ...b, d: a.d, tipo: 'gira' }); else if (a.de && a.de === b.nombre) r.splice(i, 2, { ...b, d: a.d, tipo: 'vuelta' }); } }
  return r;
}

/** de y a: [lng, lat]. modo: 'carro' | 'pie'. Devuelve la línea, los metros y segundos acumulados en cada punto, y las indicaciones. */
export const porque = async (de, a, m = 'carro') => { await red(); await cuadros(de, a); return [pega(de, m), pega(a, m)].map(l => l.map(x => [Math.round(x.d), x.e.c, x.e.nm, x.e.fl].join(':'))); };
export async function ruta(de, a, modo = 'carro', rb = null) {
  await red(); await cuadros(de, a); const b = buscar(de, a, modo, rb) || buscar(de, a, modo, rb, 350); /* si la calle más cercana no tiene salida, prueba las de alrededor */ if (!b) return null; const { S, x0, x1 } = b, g = [], dm = [], ts = [], corte = []; let d = 0, t = 0;
  S.forEach((s, i) => {
    let l = linea(s); const rev = s & 1, n = l.length, j0 = i === 0 ? (rev ? n - 1 - x0.i : x0.i + 1) : 0, j1 = i === S.length - 1 ? (rev ? n - 2 - x1.i : x1.i) : n - 1; l = l.slice(j0, j1 + 1); if (i === 0) l.unshift(x0.q); if (i === S.length - 1) l.push(x1.q);
    const v = kmh(T(s), modo) / 3.6; for (const p of l) { if (g.length) { const q = metros(g[g.length - 1], p); if (q < .3) continue; d += q; t += q / v; } g.push(p); dm.push(d); ts.push(t); } if (i < S.length - 1 && T(s).sm) t += 14 * T(s).sm; corte.push(d);
  });
  if (g.length < 2) { g.push([a[0], a[1]]); dm.push(d + metros(g[0], a)); ts.push(t + 5); d = dm[dm.length - 1]; }
  const ps = pasos(S, corte, modo), f = metros(x1.q, a); if (modo !== 'pie') t += ps.length * 5; const T0 = ts[ts.length - 1] || 1; for (let i = 0; i < ts.length; i++) ts[i] *= t / T0; // reparte semáforos y giros
  let lado = ''; if (f > 6 && g.length > 1) lado = LADO(giro(rumbo(g[g.length - 2], g[g.length - 1]), rumbo(x1.q, a))); ps.push({ d, tipo: 'llegada', lado, nombre: '' });
  return { modo, g, dm, ts, pasos: ps, m: d, s: t, acceso: Math.round(x0.d), final: Math.round(f), sentidos: G.sentidos, calle: T(S[0]).nm };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async e => { const { id, de, a, modo, rb } = e.data; try { self.postMessage({ id, r: await ruta(de, a, modo, rb) }); } catch (x) { self.postMessage({ id, error: x.message }); } };
