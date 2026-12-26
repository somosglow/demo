/* Glow Plataforma — capa de datos multi-negocio.
   Modo demo: todo vive en este navegador (localStorage) y se sincroniza en vivo entre pestañas.
   La forma de los datos es la misma que tendrá la base real (Firestore): cada documento lleva tid (id del negocio). */
import { OFICIOS, FICHAS, oficio, voz, modoDe, conCitas, conSellos, daSellos } from './oficios.js';
export { oficio, voz, modoDe, conCitas, conSellos, daSellos };
import { confPais, formatear, PAISES } from './paises.js';
import VIT from './vitrina.js';
import { flujo, rellenar, valoresWA } from './flujos.js';
const KEY = 'glow.plataforma.v5';
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('glow-plataforma') : null;
const subs = new Set();

export const uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const fromMin = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const parse = s => { const [d, t = '00:00'] = s.split('T'); const [y, mo, da] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number); return new Date(y, mo - 1, da, h, mi); };
export const iso = d => `${ymd(d)}T${hm(d)}`;
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
/* Multipaís: la moneda y el impuesto son los del negocio que se está viendo (usarPais lo fija al abrir su app o su panel). */
let PAIS = confPais(null);
export let ITBMS = PAIS.tasa; // tasa de impuesto del negocio actual (el nombre se queda por compatibilidad)
export let IMP = PAIS.impuesto;
export function usarPais(t) { PAIS = confPais(t); ITBMS = PAIS.tasa; IMP = PAIS.impuesto; }
export const pais = () => PAIS;
export const impTxt = () => PAIS.tasa ? `${PAIS.impuesto} ${+(PAIS.tasa * 100).toFixed(2)}%` : PAIS.impuesto;
export const money = n => +n < 0 ? "-" + formatear(-n, PAIS) : formatear(n, PAIS); // devoluciones: -$3, no $-3

let db = null;
export const _nube = { hook: null, silencio: false };
const COLS = ['tenants', 'services', 'staff', 'clients', 'bookings', 'sales', 'waitlist', 'reviews', 'offers', 'coupons', 'giftcards', 'products', 'packages', 'cpackages', 'expenses', 'queue', 'outbox', 'promos', 'vouchers', 'aliados', 'pagos', 'comisiones', 'chats', 'prospectos', 'disenos', 'visitas'];
function load() {
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 4) { COLS.forEach(k => x[k] = x[k] || []); if (!x.aliadosV1) { x.aliadosV1 = 1; try { seedGlow(x); } catch (e) { console.warn(e); } } if (x.unasV1 === 1 || x.unasV1 === 2) { x.disenos = x.disenos.filter(d => !d.ejemplo); x.unasV1 = 0; } if (!x.unasV1) { x.unasV1 = 3; try { seedUnas(x); } catch (e) { console.warn(e); } } if (!x.refV1) { x.refV1 = 1; try { seedReferidos(x); } catch (e) { console.warn(e); } } if (!x.extraV2) { x.extraV1 = x.extraV2 = 1; try { seedExtra(x); } catch (e) { console.warn(e); } } x.tenants.forEach(t => { if (t.plan === 'Esencial') t.plan = 'Básico'; if (t.plan === 'Negocio') t.plan = 'Business'; t.estilo = t.estilo || estiloDe(t.tipo); if (t.demo && !x.vouchers.some(v => v.tid === t.id && v.tipo === 'premio')) seedPremios(x, t); if (t.demo && !x.promos.some(p => p.tid === t.id)) { seedPromos(x, t); if (t.slug === 'barberia-ejemplo') t.destacado = { hasta: ymd(addDays(new Date(), 6)), plan: 'Semana' }; } }); return x; } } catch (e) {}
  const s = seed(); COLS.forEach(k => s[k] = s[k] || []); s.aliadosV1 = 1; s.unasV1 = 3; try { seedGlow(s); } catch (e) {} try { seedUnas(s); } catch (e) {} try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} return s;
}
let lote = 0, pendiente = false;
/** Agrupa muchos cambios en un solo guardado (para el motor de automatizaciones). */
export function enLote(fn) { lote++; try { return fn(); } finally { lote--; if (!lote && pendiente) { pendiente = false; save(); } } }
/* Velocidad: guardar en el celular pesa (es toda la base), así que se hace en un rato libre y una sola vez aunque haya muchos cambios seguidos.
   Al salir de la página se guarda de inmediato para no perder nada. */
let sucio = false, avisarPestanas = false, tGuardar = null;
function guardarYa() { clearTimeout(tGuardar); tGuardar = null; if (!sucio) return; sucio = false; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} if (bc && avisarPestanas) bc.postMessage('cambio'); avisarPestanas = false; }
function guardarLuego(origen) { sucio = true; if (origen === 'local') avisarPestanas = true; if (tGuardar) return; tGuardar = setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(guardarYa, { timeout: 1500 }) : guardarYa()), 350); }
addEventListener('pagehide', guardarYa); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardarYa(); });
const avisar = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
let tAviso = null; // los datos llegan de la nube por partes: se junta todo y se pinta una sola vez
let ver = 0; export const version = () => ver;
function save(origen = 'local') {
  ver++; if (lote) { pendiente = true; return; }
  guardarLuego(origen);
  if (origen === 'nube') { if (!tAviso) tAviso = setTimeout(() => { tAviso = null; avisar(); }, 60); } else avisar();
}
if (bc) bc.onmessage = () => { if (sucio) guardarYa(); db = load(); ver++; subs.forEach(f => f()); };
window.addEventListener('storage', e => { if (e.key === KEY && !bc) { db = load(); ver++; subs.forEach(f => f()); } });
export const onChange = f => { subs.add(f); return () => subs.delete(f); };
export const reset = () => { localStorage.removeItem(KEY); db = load(); save(); };

/* ---------- lectura ---------- */
export const tenants = () => db.tenants;
/* Un negocio real siempre gana sobre un ejemplo que tenga el mismo enlace. */
export const tenant = slugOrId => { const t = db.tenants.find(x => x.slug === slugOrId || x.id === slugOrId); return t?.demo && t.slug === slugOrId ? db.tenants.find(x => x.slug === slugOrId && !x.demo) || t : t; };
/* Índices en memoria: cada lista y cada "buscar por id" se calcula una vez y se reutiliza hasta que algo cambia. */
const memo = new Map();
const cache = (k, col, f) => { const a = db[col], m = memo.get(k); if (m && m.v === ver && m.a === a && m.n === a.length) return m.r; const r = f(a); memo.set(k, { v: ver, a, n: a.length, r }); return r; };
const lista = (col, tid) => cache(col + '|' + tid, col, a => a.filter(x => x.tid === tid));
const of = (col, tid) => lista(col, tid).slice();
const porId = (col, id) => { const m = cache('id|' + col, col, a => new Map(a.map((x, i) => [x.id, i]))); const x = db[col][m.get(id)]; return x && x.id === id ? x : undefined; };
/** Citas activas (no canceladas) de un día, ya agrupadas. */
const delDia = (tid, d) => cache('dia|' + tid, 'bookings', () => { const m = new Map(); lista('bookings', tid).forEach(b => { if (b.estado === 'cancelada' || !b.inicio) return; const k = b.inicio.slice(0, 10); m.has(k) ? m.get(k).push(b) : m.set(k, [b]); }); return m; }).get(d) || [];
/* En el orden en que el dueño los puso (la nube los devuelve revueltos). */
export const services = tid => cache('sv|' + tid, 'services', () => { const l = lista('services', tid).filter(s => !s.borrado && !s.de); return l.some(s => s.orden != null) ? l.sort((a, b) => (a.orden ?? 9999) - (b.orden ?? 9999)) : l; }).slice();
export const service = id => porId('services', id);
/* Un servicio con varios precios (cabello corto, medio, largo…): el principal lleva `opciones: true` y cada precio es un servicio propio con `de: id del principal`.
   Así la agenda, la caja, los recordatorios y el asistente los tratan como cualquier servicio. */
export const opcionesDe = sid => { const s = service(sid); return s?.opciones ? lista('services', s.tid).filter(o => o.de === sid && !o.borrado).sort((a, b) => (a.precio || 0) - (b.precio || 0)) : []; };
/** Lo que de verdad se agenda: servicios normales y, en los de varios precios, cada precio. */
export const agendables = tid => services(tid).flatMap(s => { const o = opcionesDe(s.id); return o.length ? o : [s]; });
const enLista = (l, sid) => l.includes(sid) || (!!service(sid)?.de && l.includes(service(sid).de));
export const staff = tid => of('staff', tid).filter(s => !s.borrado);
export const member = id => porId('staff', id);
export const clients = tid => of('clients', tid).filter(c => !c.unidoA);
/** Si era una ficha repetida que se unió con otra, devuelve la que quedó. */
export const client = id => { const c = porId('clients', id); return c?.unidoA ? porId('clients', c.unidoA) || c : c; };
export const bookings = tid => of('bookings', tid);
export const booking = id => porId('bookings', id);
export const sales = tid => of('sales', tid);
export const waitlist = tid => of('waitlist', tid);
export const reviews = tid => of('reviews', tid);
export const offers = tid => of('offers', tid).filter(x => !x.borrado);
export const coupons = tid => of('coupons', tid).filter(x => !x.borrado);
export const giftcards = tid => of('giftcards', tid);
export const products = tid => of('products', tid).filter(x => !x.borrado);
export const product = id => db.products.find(x => x.id === id);
export const packages = tid => of('packages', tid).filter(x => !x.borrado);
export const cpackages = tid => of('cpackages', tid);
export const expenses = tid => of('expenses', tid).filter(g => !g.caja);
/* ===== Caja del día: con cuánto abrió, cuánto contaron. Vive con los gastos (solo la ve el negocio) y no suma como gasto. ===== */
export const cajaDe = (tid, dia) => of('expenses', tid).find(g => g.caja && g.fecha === dia)?.caja || null;
/** Cuánto de una venta entró por un método. */
export const porMetodo = (v, k) => v.pagos ? +v.pagos[k] || 0 : v.metodo === k ? v.cobrado || 0 : 0;
export function efectivoDe(tid, dia) { return { entra: +sales(tid).filter(v => String(v.fecha).startsWith(dia)).reduce((a, v) => a + porMetodo(v, 'Efectivo'), 0).toFixed(2), sale: +expenses(tid).filter(g => g.fecha === dia && g.efectivo).reduce((a, g) => a + (+g.monto || 0), 0).toFixed(2) }; }
export function guardarCaja(tid, dia, datos) { const antes = cajaDe(tid, dia) || {}, cierra = datos.contado != null; return put('expenses', { id: 'cj_' + tid + '_' + dia, tid, fecha: dia, concepto: 'Caja del día', cat: 'Caja', monto: 0, caja: { ...antes, ...datos, ...(cierra ? { dif: +(datos.contado - datos.debe).toFixed(2), cerrada: iso(new Date()), cambios: antes.cerrada ? (antes.cambios || 0) + 1 : 0 } : {}) } }); }
export const queue = tid => of('queue', tid);
export const outbox = tid => of('outbox', tid);
export const promos = tid => of('promos', tid).filter(x => !x.borrado);
export const promo = id => db.promos.find(x => x.id === id);
export const vouchers = tid => of('vouchers', tid);
/* promo que se compra en la app: precio fijo, cupos limitados y fecha límite. Al comprarla, el cliente recibe un cupón con código y QR para canjear en el local */
export const promoDisponible = p => p && p.activa && !p.borrado && (!p.vence || p.vence >= ymd(new Date())) && (p.vendidos || 0) < p.cupos;
export function comprarPromo(pid, cliente, metodo = 'Tarjeta', { pendiente = false } = {}) {
  const p = promo(pid); if (!promoDisponible(p)) throw new Error('Esta promo ya no está disponible');
  const c = upsertClient(p.tid, cliente); let codigo; do { codigo = 'PROMO-' + Math.random().toString(36).slice(2, 7).toUpperCase(); } while (db.vouchers.some(v => v.codigo === codigo));
  const v = { id: uid('v'), tid: p.tid, pid, cid: c.id, codigo, precio: p.precio, metodo, estado: pendiente ? 'pendiente' : 'activo', creado: iso(new Date()), vence: p.validez ? ymd(addDays(new Date(), p.validez)) : '' };
  if (pendiente) { put('vouchers', v); return v; } // se paga en el local; el negocio lo activa al cobrar
  db.vouchers.push(v); put('promos', { id: p.id, vendidos: (p.vendidos || 0) + 1 });
  disparar(p.tid, 'cupon_promo', { c, v: { promo: p.titulo, cupon: codigo } });
  return v;
}
/** El negocio cobró un cupón de promo apartado desde la app: queda activo para usarse. */
export function activarVoucher(vid, metodo = 'Efectivo') { const v = db.vouchers.find(x => x.id === vid); if (!v || v.estado !== 'pendiente') return null; const p = promo(v.pid);
  put('vouchers', { id: vid, estado: 'activo', metodo, activado: iso(new Date()) }); if (p) put('promos', { id: p.id, vendidos: (p.vendidos || 0) + 1 });
  put('sales', { id: uid('v'), tid: v.tid, bid: null, cid: v.cid, fecha: iso(new Date()), sub: v.precio, servicios: v.precio, productos: [], itbms: 0, propina: 0, total: v.precio, cobrado: v.precio, metodo, concepto: 'Promo ' + v.codigo });
  return db.vouchers.find(x => x.id === vid); }
export function canjearVoucher(tid, codigo) {
  const v = vouchers(tid).find(x => x.codigo.toUpperCase() === String(codigo).trim().toUpperCase());
  if (!v) throw new Error('No existe ese cupón'); if (v.estado === 'pendiente') throw new Error('Ese cupón está apartado pero no pagado: cóbralo primero y actívalo'); if (v.estado === 'canjeado') throw new Error('Ese cupón ya se usó el ' + v.canjeado.slice(0, 10));
  if (v.vence && v.vence < ymd(new Date())) throw new Error('Ese cupón venció');
  const c = client(v.cid); if (v.tipo === 'premio' && c) put('clients', { id: c.id, premios: Math.max(0, (c.premios || 0) - 1), ...(c.ultPremio?.id === v.id ? { ultPremio: { ...c.ultPremio, estado: 'canjeado', canjeado: iso(new Date()) } } : {}) });
  return put('vouchers', { id: v.id, estado: 'canjeado', canjeado: iso(new Date()) });
}
/* anuncios: 2 cupos por semana para cada tipo de negocio (barbería, salón, spa, uñas, estética) */
export const CUPOS_DEST = 2;
/* Decisión de Wander (23 dic 2026): el primer año solo se cobra la mensualidad. El anuncio «Destacado» se enciende aquí cuando el marketplace ya traiga gente. */
export const ANUNCIOS = false;
export const destacadosDe = tipo => db.tenants.filter(x => x.tipo === tipo && destacado(x));
/* premio de fidelidad: se guarda como cupón PREMIO-… con QR, para canjearlo en recepción o caja */
export function crearPremio(t, c) {
  let codigo; do { codigo = 'PREMIO-' + Math.random().toString(36).slice(2, 6).toUpperCase(); } while (db.vouchers.some(v => v.codigo === codigo));
  const v = { id: uid('v'), tid: t.id, cid: c.id, tipo: 'premio', titulo: t.fidelidad?.premio || 'Servicio gratis', codigo, precio: 0, metodo: 'Fidelidad', estado: 'activo', creado: iso(new Date()), vence: ymd(addDays(new Date(), 90)) };
  put('vouchers', v); // con put llega a la nube (antes el premio quedaba solo en este equipo)
  put('clients', { id: c.id, ultPremio: { id: v.id, codigo, titulo: v.titulo, creado: v.creado, vence: v.vence, estado: 'activo' } }); // así lo ve el cliente en su celular
  disparar(t.id, 'premio', { c, v: { cupon: codigo, premio: v.titulo } }); disparar(t.id, 'premio_dueno', { c, v: { cupon: codigo, premio: v.titulo } });
  return v;
}
export const premiosDe = (tid, cid) => vouchers(tid).filter(v => v.tipo === 'premio' && v.cid === cid && v.estado === 'activo' && (!v.vence || v.vence >= ymd(new Date())));
export const premiosPendientes = tid => vouchers(tid).filter(v => v.tipo === 'premio' && v.estado === 'activo' && (!v.vence || v.vence >= ymd(new Date())));
export function seedPremios(dbx, t) {
  const hoy = ymd(new Date()); const cs = [...new Set(dbx.bookings.filter(x => x.tid === t.id && x.inicio.startsWith(hoy) && x.estado === 'confirmada').map(x => x.cid))].slice(0, 2);
  cs.forEach(cid => { const c = dbx.clients.find(z => z.id === cid); if (!c) return; dbx.vouchers.push({ id: uid('v'), tid: t.id, cid, tipo: 'premio', titulo: t.fidelidad?.premio || 'Servicio gratis', codigo: 'PREMIO-' + Math.random().toString(36).slice(2, 6).toUpperCase(), precio: 0, metodo: 'Fidelidad', estado: 'activo', creado: iso(addDays(new Date(), -3)), vence: ymd(addDays(new Date(), 87)) }); c.premios = (c.premios || 0) + 1; });
}
export const destacado = t => (ANUNCIOS || !!t?.demo) && !!(t?.destacado?.hasta && t.destacado.hasta >= ymd(new Date()));
export function seedPromos(dbx, t) {
  const sv = dbx.services.filter(s => s.tid === t.id && !s.borrado); if (sv.length < 3) return;
  const mk = (s, desc, pct, cupos, vend, dias) => dbx.promos.push({ id: uid('p'), tid: t.id, titulo: s.nombre, desc, servicios: [s.id], normal: s.precio, precio: Math.round(s.precio * (1 - pct)), cupos, vendidos: vend, vence: ymd(addDays(new Date(), dias)), validez: 60, activa: true, creado: iso(new Date()) });
  const top = [...sv].sort((a, b) => b.precio - a.precio);
  mk(top[0], 'Precio especial de lanzamiento. Compra hoy, úsalo cuando quieras en los próximos 60 días.', .3, 50, 38, 12);
  mk(top[Math.min(2, top.length - 1)], 'Ideal para regalar o para tu próxima visita.', .25, 30, 9, 20);
}
export const precio = (sid, staffId) => { const s = service(sid); if (!s) return 0; const p = staffId && s.precios && s.precios[staffId]; return p != null && p !== '' ? Number(p) : s.precio; };
export const extrasDe = tid => (tenant(tid)?.extras || []);
/* Oferta que aplica a un servicio. Con `fecha` (la de la cita) respeta los días de la semana de la oferta (o.dias: 0 = domingo … 6 = sábado)
   y que no haya vencido ese día. En el plan Personal no hay promociones: no se muestran ni se aplican (Max, 11 dic). */
export const ofertaActiva = (tid, sid, fecha = '') => {
  if (!tiene(tenant(tid), 'promos')) return null; const f = String(fecha || ymd(new Date())).slice(0, 10); const dow = fecha ? parse(f + 'T00:00').getDay() : null;
  return offers(tid).find(o => o.activa && (!o.vence || o.vence >= f) && (!o.servicios?.length || enLista(o.servicios, sid)) && (dow === null || !o.dias?.length || o.dias.includes(dow)));
};
export const DIAS_CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const diasOferta = o => o?.dias?.length && o.dias.length < 7 ? 'Solo ' + [...o.dias].sort().map(d => DIAS_CORTO[d]).join(', ') : '';
export const activas = tid => bookings(tid).filter(b => !['cancelada'].includes(b.estado));

/* ---------- escritura ---------- */
function put(col, obj) { const i = db[col].findIndex(x => x.id === obj.id); if (i >= 0) db[col][i] = { ...db[col][i], ...obj }; else db[col].push(obj); const r = i >= 0 ? db[col][i] : db[col][db[col].length - 1]; ver++; if (_nube.hook && !_nube.silencio) { try { _nube.hook(col, r, i < 0 ? null : Object.keys(obj)); } catch (e) { console.warn('nube', e); } if (col === 'clients' && i >= 0 && 'sellos' in obj && typeof dispatchEvent === 'function' && !tenant(r.tid)?.demo) dispatchEvent(new CustomEvent('glow:sellos', { detail: { tid: r.tid, cid: r.id } })); } save(); return r; }
/* ---------- puente con la nube (js/nube.js) ---------- */
export const _col = col => db[col];
export const COLECCIONES = COLS;
/** Quita de este equipo los datos de ejemplo que no deben mezclarse con la nube. */
export function _purgar(col, pred) { if (!db[col]) return; db[col] = db[col].filter(x => !pred(x)); save('nube'); }
/** Aplica documentos que llegan de la nube sin volver a subirlos. */
export function _remoto(col, docs, { reemplazarTid = null } = {}) {
  if (!db[col]) db[col] = [];
  _nube.silencio = true;
  try {
    if (reemplazarTid) { const ids = new Set(docs.map(d => d.id)); db[col] = db[col].filter(x => x.tid !== reemplazarTid || ids.has(x.id) || x._local); }
    const pos = new Map(db[col].map((x, i) => [x.id, i])); docs.forEach(d => { const i = pos.get(d.id); if (i != null) db[col][i] = { ...db[col][i], ...d }; else { pos.set(d.id, db[col].length); db[col].push(d); } });
  } finally { _nube.silencio = false; }
  save('nube');
}
export const saveTenant = t => put('tenants', t);
export const saveService = s => put('services', s);
export const saveStaff = s => put('staff', s);
export const saveClient = c => put('clients', c);
export const saveBooking = b => put('bookings', b);
/** Mueve una cita de hora, día o profesional. Reinicia recordatorios y confirmación, igual que el servidor: los de la hora vieja ya no sirven. */
export function moverCita(bid, inicio, staffId, { avisar = true } = {}) {
  const b = booking(bid); if (!b || !libre(b.tid, staffId, inicio, b.dur, b.id, b.items)) return null;
  put('bookings', { id: bid, inicio, staffId, auto: {}, avisos: {}, confirmo: '', cambios: [...(b.cambios || []), { de: b.inicio, a: inicio, via: 'negocio', fecha: iso(new Date()) }].slice(-10) });
  if (avisar) disparar(b.tid, 'cambio_hora', { b: booking(bid) }); return booking(bid);
}
/** Horas en que caben varios servicios, cada uno con su profesional. lineas: [{ s, m | '', para? }] (`para`: nombre del acompañante). modo: 'seguido' (uno tras otro) o 'junto' (a la misma hora, con personas distintas).
    Devuelve [{ hora, asign: [{ s, m, inicio, dur }] }]. */
export function combos(tid, lineas, fecha, modo = 'seguido', paso = 15) {
  const ls = lineas.map(l => ({ s: l.s, para: l.para || '', dur: service(l.s)?.dur || 30, pau: pausaDe([l.s]), pros: l.m ? [member(l.m)].filter(Boolean) : staff(tid).filter(m => puede(m, [l.s])) })); if (!ls.length || ls.some(l => !l.pros.length)) return [];
  const oc = {}, hr = {}; ls.forEach(l => l.pros.forEach(m => { oc[m.id] ||= ocupado(tid, m.id, fecha); hr[m.id] ||= horarioDe(tid, m.id, fecha); }));
  const cabe = (m, a, d, p0) => hr[m].some(([x, y]) => a >= x && a + d <= y) && !oc[m].some(([p, q]) => a < q && a + d + p0 > p), dia = ymd(fecha), ahora = new Date(), min = ymd(ahora) === dia ? ahora.getHours() * 60 + ahora.getMinutes() : 0; if (dia < ymd(ahora)) return [];
  const arma = (i, a, usados, previo) => { if (i === ls.length) return []; const l = ls[i], orden = modo === 'seguido' && previo ? [...l.pros].sort((x, y) => (y.id === previo) - (x.id === previo)) : l.pros; // si puede seguir la misma persona, mejor
    for (const m of orden) { if ((modo === 'junto' && usados.has(m.id)) || !cabe(m.id, a, l.dur, l.pau) || !recursosLibres(tid, [l.s], `${dia}T${fromMin(a)}`, l.dur)) continue; const r = arma(i + 1, modo === 'junto' ? a : a + l.dur + (ls[i + 1] && ls[i + 1].para !== l.para ? l.pau : 0), new Set([...usados, m.id]), m.id); if (r) return [{ s: l.s, m: m.id, inicio: fromMin(a), dur: l.dur, ...(l.para ? { para: l.para } : {}) }, ...r]; } return null; };
  const out = [], as = Object.values(hr).flat(), lo = Math.min(...as.map(x => x[0])), hi = Math.max(...as.map(x => x[1])); if (!as.length) return [];
  for (let a = Math.ceil(Math.max(lo, min) / paso) * paso; a < hi; a += paso) { const r = arma(0, a, new Set(), ''); if (r) out.push({ hora: fromMin(a), asign: r }); } return out;
}
/** Crea la cita con todos sus servicios. Los seguidos con la misma persona quedan en un solo bloque; el resto son citas unidas por `grupo` (una sola confirmación y un solo recordatorio al cliente). */
export function crearGrupo(tid, { asign, dia, cliente, origen = 'recepción', nota = '' }) {
  const bl = []; asign.forEach(a => { const u = bl.at(-1); if (u && u.m === a.m && u.para === (a.para || '') && u.fin === toMin(a.inicio)) { u.items.push(a.s); u.fin += a.dur; } else bl.push({ m: a.m, para: a.para || '', items: [a.s], inicio: a.inicio, fin: toMin(a.inicio) + a.dur }); });
  const g = bl.length > 1 ? uid('g') : '', hechas = []; try { bl.forEach((x, i) => hechas.push(crearCita(tid, { items: x.items, staffId: x.m, inicio: `${dia}T${x.inicio}`, cliente, origen, nota, para: x.para, ...(g ? { grupo: g, grupoN: i, grupoDe: bl.length } : {}) }))); }
  catch (e) { hechas.forEach(b => estado(b.id, 'cancelada', { nota: 'No se completó la cita' }, { silencio: true })); throw e; } return hechas;
}
/** Las otras citas del mismo grupo que siguen en pie. */
export const delGrupo = b => b?.grupo ? bookings(b.tid).filter(x => x.grupo === b.grupo && x.id !== b.id && x.estado !== 'cancelada').sort((a, c) => a.inicio.localeCompare(c.inicio)) : [];
export const addWait = w => put('waitlist', { id: uid('w'), creado: iso(new Date()), ...w });
export const guardar = (col, obj) => put(col, obj.id ? obj : { id: uid(col[0]), ...obj });
/* En un negocio real, el WhatsApp queda "pendiente" hasta que el servidor lo envía (servidor/asistente/envios.js); en la demo se marca enviado al instante. */
export const msg = (tid, o) => put('outbox', { id: uid('o'), tid, fecha: iso(new Date()), canal: 'WhatsApp', estado: (o.canal || 'WhatsApp') === 'WhatsApp' && tenant(tid) && !tenant(tid).demo ? 'pendiente' : 'enviado', ...o });
/* ---------- motor de automatizaciones ----------
   disparar(tid, flujo, contexto) arma el mensaje con la plantilla del negocio y lo deja en la cola (outbox).
   En la versión real un servidor lee la cola y lo envía por WhatsApp oficial / notificación. */
const DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fechaTxt = s => { const d = parse(s.length > 10 ? s : s + 'T00:00'); return `${DIAS_ES[d.getDay()]} ${d.getDate()} de ${MES_ES[d.getMonth()]}`; };
export const hora12 = h => { let [H, M] = h.split(':').map(Number); const ap = H >= 12 ? 'pm' : 'am'; H = H % 12 || 12; return `${H}:${pad(M)} ${ap}`; };
export const linkNegocio = t => (typeof location !== 'undefined' ? location.href.split('#')[0] : '') + '#/s/' + t.slug;
export function flujoActivo(t, k) {
  const f = flujo(k); if (!t || !f) return false; if (f.fijo) return true;
  const legacy = { rec24: 'h24', gracias: 'gracias' }[k]; if (legacy && (t.avisos || {})[legacy] === false) return false;
  return (t.auto || {})[k]?.on !== false;
}
export function textoFlujo(t, k) { return (t.auto || {})[k]?.texto || flujo(k)?.t || ''; }
export function varsFlujo(t, ctx = {}) {
  const b = ctx.b; const c = ctx.c || (b && client(b.cid)); const m = ctx.m || (b && member(b.staffId));
  const v = { negocio: t.nombre, link: linkNegocio(t), nombre: (c?.nombre || ctx.nombre || '').split(' ')[0], cliente: c?.nombre || ctx.nombre || '',
    profesional: (m?.nombre || '').split(' ')[0], meta: t.fidelidad?.meta || 12, premio: t.fidelidad?.premio || 'un servicio gratis' };
  if (b) Object.assign(v, { link_cita: linkSalon(t.slug) + '?cita=' + (b.codigo || '') + '&b=' + b.id, link_confirmar: linkSalon(t.slug) + '?confirmar=' + (b.codigo || '') + '&b=' + b.id, link_resena: v.link + '?resena=' + (b.codigo || ''), fecha: fechaTxt(b.inicio), hora: hora12(b.inicio.slice(11)), servicio: (b.items || []).map(i => service(i)?.nombre).filter(Boolean).join(' + '), codigo: b.codigo || '', origen: b.origen || '' });
  return Object.assign(v, ctx.v || {});
}
/* Mensajes de WhatsApp incluidos por plan (los manda el número de Glow o el del negocio en Pro).
   Recordatorios y confirmaciones nunca se cortan: pasado el límite se avisa y se cobran como extra.
   Las campañas automáticas (te toca, te extrañamos, cumpleaños, segunda reseña) son del plan Pro y se pausan al llegar al límite. */
export const CUPO = { Personal: { wa: 150, camp: 0 }, 'Básico': { wa: 300, camp: 0 }, Pro: { wa: 800, camp: 100 }, Business: { wa: 2000, camp: 400 } };
const CAMPANAS = ['tetoca', 'extranamos', 'cumple', 'resena_2'];
export function usoMensajes(tid, mes = ymd(new Date()).slice(0, 7)) {
  const t = tenant(tid); const plan = CUPO[t?.plan] ? t.plan : 'Pro'; const ex = t?.extras?.[mes] || {};
  const os = outbox(tid).filter(o => o.canal === 'WhatsApp' && String(o.fecha || '').startsWith(mes));
  const camp = os.filter(o => CAMPANAS.includes(o.flujo)).length;
  return { plan, mes, wa: { usado: os.length - camp, limite: CUPO[plan].wa + (ex.wa || 0) }, camp: { usado: camp, limite: CUPO[plan].camp + (ex.camp || 0) } };
}
function avisarCupo(tid, u, que) {
  const t = tenant(tid); const marca = (t.avisoCupo || {}); const k = u.mes + ':' + que; if (marca[k]) return;
  put('tenants', { id: tid, avisoCupo: { ...marca, [k]: iso(new Date()) } });
  const txt = { wa80: `Vas en ${u.wa.usado} de ${u.wa.limite} mensajes de WhatsApp de este mes. Los recordatorios siguen saliendo; si pasas el límite, cada 500 extra cuestan $9.`, wa100: `Llegaste a los ${u.wa.limite} mensajes de WhatsApp del mes. Los recordatorios siguen saliendo y el extra se suma a tu próxima mensualidad ($9 por cada 500).`, camp100: u.camp.limite ? `Usaste los ${u.camp.limite} mensajes de campaña del mes; las campañas automáticas se pausan hasta el próximo mes. Puedes sumar 100 más por $12.` : 'Las campañas automáticas (te toca, te extrañamos, cumpleaños) son de los planes Pro y Business. Si te pasas a Pro, solo pagas la diferencia del mes.' }[que];
  msg(tid, { tipo: 'Uso de mensajes', canal: 'Panel', estado: 'entregado', para: 'dueno', texto: txt });
}
/** Lo que Glow hizo por el negocio en un mes: la base del reporte de valor que recibe el dueño el día 1. */
export function valorMes(tid, mes = ymd(new Date()).slice(0, 7)) {
  const t = tenant(tid); if (!t) return null;
  const solas = bookings(tid).filter(b => b.creado?.startsWith(mes) && !['recepción', 'sin cita', 'panel'].includes(b.origen));
  const fuera = solas.filter(b => { const d = parse(b.creado); const h = b.creado.slice(11, 16); if (h === '00:00') return false; const rs = t.horario?.[d.getDay()] || []; return !rs.some(([a, z]) => h >= a && h < z); }).length;
  const os = outbox(tid).filter(o => String(o.fecha || '').startsWith(mes));
  const rec = os.filter(o => o.canal === 'WhatsApp' && !['equipo', 'dueno'].includes(o.para)).length;
  const conf = bookings(tid).filter(b => b.inicio?.startsWith(mes) && b.confirmo).length;
  const camp = os.filter(o => CAMPANAS.includes(o.flujo));
  const volvieron = new Set(camp.filter(o => o.cid && bookings(tid).some(b => b.cid === o.cid && b.creado > o.fecha && (parse(b.creado) - parse(o.fecha)) < 14 * 864e5)).map(o => o.cid)).size;
  const resenas = reviews(tid).filter(r => String(r.fecha || '').startsWith(mes)).length;
  const nuevos = clients(tid).filter(c => String(c.creado || '').startsWith(mes)).length;
  const ventas = sales(tid).filter(v => String(v.fecha || '').startsWith(mes)).reduce((a, v) => a + (v.cobrado || v.total || 0), 0);
  const ahorro = Math.round(solas.length * 4 + rec * 1); // minutos: ~4 por reserva atendida por chat, ~1 por recordatorio escrito a mano
  return { mes, solas: solas.length, fuera, rec, conf, volvieron, resenas, nuevos, ventas: +ventas.toFixed(2), horas: Math.round(ahorro / 60 * 10) / 10 };
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = mes => MESES[+mes.slice(5, 7) - 1];
export function textoValor(t, v) {
  return `📊 Tu ${nombreMes(v.mes)} con Glow en ${t.nombre}:\n• ${v.solas} citas reservadas solas${v.fuera ? ` (${v.fuera} fuera de horario)` : ''}\n• ${v.rec} recordatorios y avisos enviados${v.conf ? `, ${v.conf} citas confirmadas` : ''}\n${v.volvieron ? `• ${v.volvieron} clientes volvieron después de una campaña\n` : ''}• ${v.nuevos} clientes nuevos · ${v.resenas} reseñas nuevas\n• Unas ${v.horas} horas que tu equipo no pasó contestando mensajes\nGracias por crecer con nosotros 🧡`;
}
export function disparar(tid, k, ctx = {}) {
  const t = tenant(tid); const f = flujo(k); if (!flujoActivo(t, k)) return null;
  const b = ctx.b; const c = ctx.c || (b && client(b.cid)); const m = ctx.m || (b && member(b.staffId));
  const MARKETING = ['tetoca', 'extranamos', 'cumple', 'resena_2'];
  if (f.para === 'cliente' && MARKETING.includes(k) && c && (c.promos === false || c.baja)) return null; // sin permiso del cliente para promociones
  if ((f.canal || 'WhatsApp') === 'WhatsApp' && !t.demo) {
    const u = usoMensajes(tid);
    if (CAMPANAS.includes(k)) { if (u.camp.usado >= u.camp.limite) { avisarCupo(tid, u, 'camp100'); return null; } }
    else if (u.wa.usado + 1 >= u.wa.limite) avisarCupo(tid, u, 'wa100');
    else if (u.wa.usado + 1 >= u.wa.limite * 0.8) avisarCupo(tid, u, 'wa80');
  }
  const vs = varsFlujo(t, { ...ctx, c, m }), texto = rellenar(textoFlujo(t, k), vs), wa = valoresWA(k, vs);
  return msg(tid, { flujo: k, ...(wa ? { wv: wa } : {}), tipo: f.n, canal: f.canal || 'WhatsApp', para: f.para, grupo: f.g, cid: f.para === 'cliente' ? c?.id || null : (c?.id || null), bid: b?.id || null,
    staffId: f.para === 'equipo' ? m?.id || null : null, tel: f.para === 'equipo' ? m?.tel || '' : (ctx.tel || c?.tel || ''), texto });
}
/** Revisa lo que depende del tiempo (recordatorios, reseñas, cumpleaños, clientes que no vuelven...). En la versión real corre en el servidor cada pocos minutos. */
const ultimaRevision = {};
export function procesarAuto(tid, forzar = false) {
  const t0 = tenant(tid); if (!t0) return; const ahora = new Date();
  if (!forzar && ultimaRevision[tid] && ahora - ultimaRevision[tid] < 60000) return; ultimaRevision[tid] = ahora;
  enLote(() => revisar(tid, ahora));
}
function revisar(tid, ahora) {
  { const t = tenant(tid), hoy = ymd(ahora), pronto = ymd(addDays(ahora, 3)); // membresías: al dueño le llega un aviso 3 días antes y otro al vencer, para cobrar el mes
    if (t && !t.demo && clubOn(t)) clients(tid).filter(c => c.membresia && c.membresiaVence && c.membresiaVence <= pronto).forEach(c => { const k = c.membresiaVence + (c.membresiaVence < hoy ? 'v' : 'p'); if (c.membresiaAviso === k) return;
      put('clients', { id: c.id, membresiaAviso: k }); msg(tid, { cid: c.id, canal: 'Panel', estado: 'entregado', para: 'dueno', tipo: 'Membresía por cobrar', texto: `⭐ La membresía ${c.membresia} de ${c.nombre} ${c.membresiaVence < hoy ? 'venció' : 'vence'} el ${fechaTxt(c.membresiaVence)}. Cóbrale el mes y renuévala en su ficha.` }); }); }
  { const t = tenant(tid); const mesAnt = ymd(new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1)).slice(0, 7);
    if (t && !t.demo && t.estado === 'activo' && t.reporteValor !== mesAnt && bookings(tid).some(b => b.creado?.startsWith(mesAnt))) {
      const v = valorMes(tid, mesAnt); put('tenants', { id: tid, reporteValor: mesAnt });
      msg(tid, { tipo: 'Reporte del mes', canal: 'Panel', estado: 'entregado', para: 'dueno', texto: textoValor(t, v) });
      if (t.tel) msg(tid, { tipo: 'Reporte del mes', canal: 'WhatsApp', para: 'dueno', tel: t.tel, texto: textoValor(t, v) });
    } }
  { const t = tenant(tid); const el = t?.cobro?.enLinea; const seg = { ...(t?.seguimiento || {}) };
    if (t && !t.demo && el) { const dias = Math.floor((ahora - parse(el + 'T00:00')) / 864e5);
      const desde = bookings(tid).filter(b => b.creado >= el && !['recepción', 'sin cita', 'panel'].includes(b.origen));
      if (dias >= 3 && !seg.d3) { seg.d3 = iso(ahora); put('tenants', { id: tid, seguimiento: seg });
        msg('glow', { canal: 'Panel', estado: 'entregado', tipo: 'Revisión día 3', texto: desde.length ? `✓ ${t.nombre} lleva ${desde.length} reservas solas en 3 días.` : `⚠️ ${t.nombre} lleva 3 días en línea sin reservas por la app. Llamar al dueño y revisar que el link esté en su Instagram y WhatsApp.` }); }
      if (dias >= 7 && !seg.d7) { seg.d7 = iso(ahora); put('tenants', { id: tid, seguimiento: seg });
        const rec = outbox(tid).filter(o => o.canal === 'WhatsApp' && o.fecha >= el && !['equipo', 'dueno'].includes(o.para)).length; const res = reviews(tid).filter(r => (r.fecha || '') >= el).length;
        const tx = `🎉 Tu primera semana con Glow: ${desde.length} citas reservadas solas, ${rec} recordatorios enviados y ${res} reseñas nuevas. ¡Vamos por más!`;
        if (desde.length) { msg(tid, { canal: 'Panel', estado: 'entregado', para: 'dueno', tipo: 'Primera semana', texto: tx }); if (t.tel) msg(tid, { canal: 'WhatsApp', para: 'dueno', tipo: 'Primera semana', tel: t.tel, texto: tx }); } else msg('glow', { canal: 'Panel', estado: 'entregado', tipo: 'Revisión día 7', texto: `⚠️ ${t.nombre} cumple una semana en línea sin reservas por la app. Visitar o llamar hoy.` }); }
      if (dias >= 75 && !seg.d75) { seg.d75 = iso(ahora); put('tenants', { id: tid, seguimiento: seg });
        const tx = `Gracias por estos meses con Glow 🧡 ¿Conoces otro salón o barbería que necesite su app? Pásame su nombre o su WhatsApp por aquí y yo le escribo de tu parte.`;
        msg(tid, { canal: 'Panel', estado: 'entregado', para: 'dueno', tipo: 'Recomienda a Glow', texto: tx }); if (t.tel) msg(tid, { canal: 'WhatsApp', para: 'dueno', tipo: 'Recomienda a Glow', tel: t.tel, texto: tx }); }
    } }
  const t = tenant(tid);
  const a = t.avisos || {}; const hoy = ymd(ahora);
  const marca = (col, id, k, val = 1) => { const o = db[col].find(x => x.id === id); put(col, { id, auto: { ...(o?.auto || {}), [k]: val } }); };
  /* En los negocios reales los recordatorios y las campañas los hace el servidor (recordatorios.js y campanas.js), aunque el panel esté cerrado.
     Aquí solo corren en la demo: si los hicieran los dos, el cliente recibiría el mensaje repetido. */
  const enServidor = !!_nube.hook && !t.demo;
  if (!enServidor) bookings(tid).filter(b => b.estado === 'confirmada').forEach(b => {
    const c = client(b.cid); if (!c) return; const min = (parse(b.inicio) - ahora) / 60000; const au = b.auto || {}; const av = b.avisos || {};
    if (min > 0 && min <= 1440 && !au.rec24 && !av.h24 && b.creado < iso(addDays(ahora, -0.04))) { disparar(tid, 'rec24', { b }); marca('bookings', b.id, 'rec24'); }
    if (min > 0 && min <= (a.antes || 120) && !au.antes && !av.antes) { disparar(tid, 'rec_antes', { b }); marca('bookings', b.id, 'antes'); }
  });
  /* mensajes de marketing (reseñas y recuperar clientes) con tope diario para cuidar el número de WhatsApp */
  const tope = t.autoTope || 25; let usados = outbox(tid).filter(m => ['Recuperar clientes'].includes(m.grupo) || m.flujo === 'resena_2').filter(m => m.fecha.startsWith(hoy)).length;
  const revisadas = new Set(reviews(tid).map(r => r.bid));
  if (!enServidor) bookings(tid).filter(b => b.estado === 'completada' && !(b.auto || {}).resena2).forEach(b => {
    const dias = (ahora - parse(b.inicio)) / 864e5; if (dias < 2) return;
    if (dias <= 4 && !revisadas.has(b.id)) { if (usados >= tope) return; if (disparar(tid, 'resena_2', { b })) usados++; }
    marca('bookings', b.id, 'resena2');
  });
  if (!enServidor) vouchers(tid).filter(v => v.estado === 'activo' && v.vence && !(v.auto || {}).vence).forEach(v => {
    const dias = (parse(v.vence + 'T23:59') - ahora) / 864e5; const lim = v.tipo === 'premio' ? 7 : 3; if (dias > lim || dias < 0) return;
    const c = client(v.cid); const p = v.pid ? promo(v.pid) : null;
    disparar(tid, v.tipo === 'premio' ? 'premio_vence' : 'cupon_vence', { c, v: { cupon: v.codigo, vence: fechaTxt(v.vence), promo: p?.titulo || '', premio: v.titulo || t.fidelidad?.premio } }); marca('vouchers', v.id, 'vence');
  });
  /* recuperar clientes */
  const ult = {}; bookings(tid).forEach(b => { if (b.estado === 'completada' && (!ult[b.cid] || b.inicio > ult[b.cid])) ult[b.cid] = b.inicio; });
  const futuro = new Set(bookings(tid).filter(b => b.estado === 'confirmada' && b.inicio >= iso(ahora)).map(b => b.cid));
  const ciclo = a.tetoca || 21; const mmdd = hoy.slice(5);
  if (!enServidor) clients(tid).forEach(c => {
    if (usados >= tope) return; const au = c.auto || {};
    if ((c.cumple || '').slice(5) === mmdd && au.cumple !== hoy.slice(0, 4)) { if (disparar(tid, 'cumple', { c })) usados++; marca('clients', c.id, 'cumple', hoy.slice(0, 4)); return; }
    const u = ult[c.id]; if (!u || futuro.has(c.id)) return; const dias = (ahora - parse(u)) / 864e5;
    if (dias >= 45 && dias < 120 && au.extr !== u) { if (disparar(tid, 'extranamos', { c })) usados++; marca('clients', c.id, 'extr', u); return; }
    if (dias >= ciclo && dias < 45 && au.tetoca !== u) { if (disparar(tid, 'tetoca', { c })) usados++; marca('clients', c.id, 'tetoca', u); }
  });
  /* citas con abono obligatorio que no se pagaron en 30 minutos: se libera la hora */
  bookings(tid).filter(b => b.estado === 'pendiente' && b.pago?.pendiente && !(b.pago?.pagado > 0) && (ahora - parse(String(b.creado).slice(0, 16))) > 30 * 6e4)
    .forEach(b => estado(b.id, 'cancelada', { nota: 'Abono no pagado a tiempo' }, { silencio: true }));
  /* lunes desde las 9 am: informe semanal de Invita a un amigo */
  if (ahora.getDay() === 1 && ahora.getHours() >= 9 && t.referidos?.activo !== false && (t.auto || {}).informeRef !== hoy) {
    const r = referidosInfo(tid, 7);
    disparar(tid, 'informe_referidos', { v: { nuevos: r.nuevos.length, quienes: r.nuevos.slice(0, 5).map(x => `${x.c.nombre.split(' ')[0]} (por ${x.por.nombre.split(' ')[0]})`).join(', ') || 'nadie todavía', top: r.top[0] ? `${r.top[0].c.nombre} con ${r.top[0].n}` : '—' } });
    put('tenants', { id: tid, auto: { ...(t.auto || {}), informeRef: hoy } });
  }
  /* resumen nocturno para el dueño */
  if (ahora.getHours() >= 20 && (t.auto || {}).resumenDia !== hoy) {
    const bs = bookings(tid).filter(b => b.inicio.startsWith(hoy)); const ventas = sales(tid).filter(s => s.fecha.startsWith(hoy)).reduce((x, s) => x + s.total, 0);
    disparar(tid, 'resumen_dia', { v: { citas: bs.filter(b => b.estado === 'completada').length, ventas: money(ventas), noshow: bs.filter(b => b.estado === 'no-show').length, nuevos: clients(tid).filter(c => (c.creado || '').startsWith(hoy)).length } });
    put('tenants', { id: tid, auto: { ...(t.auto || {}), resumenDia: hoy } });
  }
}
export const procesarAvisos = tid => procesarAuto(tid);
/** El cliente confirma que va (desde el link del recordatorio o respondiendo al WhatsApp en la versión real). */
export function confirmarCita(bid) { const b = booking(bid); if (!b || b.confirmo) return; put('bookings', { id: bid, confirmo: iso(new Date()) }); msg(b.tid, { canal: 'Panel', estado: 'entregado', tipo: 'Confirmó', cid: b.cid, bid, texto: `✅ ${client(b.cid)?.nombre || 'Un cliente'} confirmó su cita de las ${hora12(b.inicio.slice(11))}.` }); }
/** Al liberarse un espacio: avisa a quienes se anotaron en lista de espera para ese día. */
function avisarEspera(tid, fecha) {
  waitlist(tid).filter(w => w.fecha === fecha && !w.avisado).slice(0, 3).forEach(w => {
    disparar(tid, 'espera_libre', { nombre: w.nombre, tel: w.tel, v: { fecha: fechaTxt(fecha) } }); put('waitlist', { id: w.id, avisado: iso(new Date()) });
  });
}
export const addReview = r => put('reviews', { id: uid('r'), fecha: iso(new Date()), ...r });

/* Cliente de confianza: 3+ visitas completadas y ningún "no vino" → no paga depósito.
   El negocio lo apaga con deposito.confianza = false. */
export const CONFIANZA_VISITAS = 3;
export function deConfianza(tid, tel) {
  const dig = String(tel || '').replace(/\D/g, '').slice(-8); if (dig.length < 7) return false;
  const c = clients(tid).find(x => String(x.tel || '').replace(/\D/g, '').slice(-8) === dig); if (!c) return false;
  const bs = bookings(tid).filter(b => b.cid === c.id);
  return !bs.some(b => b.estado === 'no-show') && bs.filter(b => b.estado === 'completada').length >= CONFIANZA_VISITAS;
}
/* Abono para separar la cita (el dinero va directo a la cuenta del negocio; Glow no lo toca).
   Personal: no tiene abono. Básico: monto fijo ($5 por defecto). Pro y Business: monto fijo o porcentaje,
   a todos o solo a clientes nuevos y a quien ya faltó. El negocio decide si es opcional u obligatorio.
   Si el cliente cancela con HORAS_CREDITO o más de anticipación, el abono queda como saldo a favor. */
export const HORAS_CREDITO = 4;
export const abonoAvanzado = t => ['Pro', 'Business'].includes(t?.plan);
/* En un negocio real sin Yappy ni tarjeta conectados no se "simula" el abono, porque la caja lo descontaría
   como si ya hubiera entrado. Se enciende cuando el negocio conecta su Yappy (pagos.yappy) o Tilopay (pagos.enLinea) (Max, 9 y 18 dic). */
export const depositoEnLinea = t => !!(t?.demo || t?.pagos?.enLinea || t?.pagos?.yappy); // Yappy directo del salón o tarjeta (Tilopay)
export function abonoConf(t) {
  const d = t?.deposito || {}; if (!t || t.plan === 'Personal' || !d.activo || !depositoEnLinea(t)) return null; const av = abonoAvanzado(t);
  return { modo: d.modo === 'obligatorio' ? 'obligatorio' : 'opcional', tipo: av && d.tipo === 'pct' ? 'pct' : 'fijo', monto: Math.max(1, +d.monto || 5), pct: Math.min(100, Math.max(5, +d.pct || 20)), a: av && d.a === 'nuevos' ? 'nuevos' : 'todos', confianza: d.confianza !== false, metodos: d.metodos || ['Yappy', 'Tarjeta'] };
}
/** Abono que le toca a esta reserva: { monto, obligatorio } o null si no aplica. */
export function abonoPara(t, total, tel) {
  const c = abonoConf(t); if (!c || !(total > 0)) return null;
  const dig = String(tel || '').replace(/\D/g, '').slice(-8); const cli = dig.length >= 7 ? clients(t.id).find(x => String(x.tel || '').replace(/\D/g, '').slice(-8) === dig) : null;
  const bs = cli ? bookings(t.id).filter(b => b.cid === cli.id) : []; const nuevo = !bs.some(b => b.estado === 'completada'), falto = bs.some(b => b.estado === 'no-show');
  if (c.a === 'nuevos' && !nuevo && !falto) return null;
  if (c.confianza && !falto && deConfianza(t.id, tel)) return null;
  const monto = c.tipo === 'pct' ? Math.ceil(total * c.pct / 100) : Math.min(c.monto, Math.ceil(total));
  return monto > 0 ? { monto, obligatorio: c.modo === 'obligatorio' } : null;
}
/* ===== Riesgo de que el cliente no llegue (solo para citas por venir y sin confirmar/pagar) =====
   Usa el historial real del cliente: faltas, cancelaciones, si es nuevo y con cuánta anticipación reservó. */
export function riesgo(b) {
  if (!b || !['confirmada', 'pendiente'].includes(b.estado) || b.confirmo || b.pago?.pagado || b.deposito?.pagado) return null;
  const hist = bookings(b.tid).filter(x => x.cid === b.cid && x.id !== b.id && x.inicio < b.inicio);
  const faltas = hist.filter(x => x.estado === 'no-show').length, cancel = hist.filter(x => x.estado === 'cancelada').length, vino = hist.filter(x => x.estado === 'completada').length;
  const dias = b.creado ? (Date.parse(b.inicio) - Date.parse(b.creado)) / 864e5 : 0;
  let p = Math.min(6, faltas * 3) + (cancel >= 2 ? 1 : 0) + (!vino ? 1 : 0) + (dias > 10 ? 1 : 0) - (vino >= 3 && !faltas ? 2 : 0);
  const motivo = faltas ? `faltó ${faltas} ${faltas === 1 ? 'vez' : 'veces'}` : cancel >= 2 ? `canceló ${cancel} veces` : !vino ? 'cliente nuevo' : 'reservó con mucha anticipación';
  return p >= 4 ? { nivel: 'alto', motivo, emoji: '🔴' } : p >= 2 ? { nivel: 'medio', motivo, emoji: '🟡' } : null;
}
/** Abono obligatorio (compatibilidad con el código anterior). */
export function depositoPara(t, total, tel) { const a = abonoPara(t, total, tel); return a?.obligatorio ? a.monto : 0; }
/** Saldo a favor del cliente: abonos de citas que canceló a tiempo y que todavía no se usaron. Se calcula, no se guarda. */
export function saldoFavor(tid, cid) {
  const bs = bookings(tid); const pasado = new Set(bs.map(x => x.reagendada).filter(Boolean)); // si se cambió de hora, el abono ya viajó a la cita nueva
  return +bs.filter(b => b.cid === cid && b.estado === 'cancelada' && (b.pago?.pagado || 0) > 0 && !b.pago?.usado && !pasado.has(b.id) && b.t_cancelada && (parse(b.inicio) - parse(b.t_cancelada.slice(0, 16))) >= HORAS_CREDITO * 36e5)
    .reduce((a, b) => a + b.pago.pagado, 0).toFixed(2);
}
/** ¿El cliente todavía puede cambiar o cancelar solo? Hasta `cancelHoras` antes de la cita (4 por defecto, 0 = siempre).
    Como Square ("cut-off window") y Reservio (límite para cancelar): dentro de la ventana lo atiende una persona del negocio. */
export const horasCambio = t => (t?.cancelHoras ?? 4);
export function puedeCambiar(b, ahora = new Date()) { const h = horasCambio(tenant(b.tid)); return !h || parse(b.inicio).getTime() - ahora.getTime() >= h * 3600e3; }
/* ---------- de dónde llegó el cliente ----------
   glow = portada, mapa o buscador de Glow · google = directorio de Glow en Google · qr = cartel del local. Se recuerda 7 días en su teléfono (manda la primera). */
export const VIAS = ['glow', 'google', 'qr'];
const leerVias = () => { try { return JSON.parse(localStorage.getItem('glow.via')) || {}; } catch (e) { return {}; } };
export function viaDe(slug) { const v = leerVias()[slug]; return v && Date.now() - v.f < 7 * 864e5 && VIAS.includes(v.v) ? v.v : ''; }
export function marcarVia(slug, via) { if (!slug || !VIAS.includes(via) || viaDe(slug)) return false; const o = leerVias(); o[slug] = { v: via, f: Date.now() }; for (const k of Object.keys(o)) if (Date.now() - o[k].f > 7 * 864e5) delete o[k]; try { localStorage.setItem('glow.via', JSON.stringify(o)); } catch (e) {} return true; }
/** Clientes, reservas y ventas que llegaron por cada vía en un mes. Es «nuevo» solo si su número no aparece antes en el negocio (ni importado). */
export function llegaron(tid, mes = ymd(new Date()).slice(0, 7)) {
  const dg = c => String(c?.tel || '').replace(/\D/g, '').slice(-8), primera = new Map();
  const ver = (k, f) => { if (k && f && (!primera.has(k) || f < primera.get(k))) primera.set(k, f); };
  clients(tid).forEach(c => ver(dg(c), c.etiquetas === 'importado' || c.origen === 'importado' ? '0' : c.creado)); bookings(tid).forEach(b => ver(dg(client(b.cid)), b.creado));
  const r = Object.fromEntries(VIAS.map(v => [v, { citas: 0, nuevos: 0, ventas: 0 }])), ya = new Set(), cob = new Map(sales(tid).filter(v => v.bid).map(v => [v.bid, v.sub || 0]));
  const cuenta = (via, cid, f) => { const k = dg(client(cid)); if (!k || ya.has(k)) return; const p = primera.get(k); if (p && p !== '0' && (parse(f) - parse(p)) < 6e5) { ya.add(k); r[via].nuevos++; } };
  bookings(tid).filter(b => VIAS.includes(b.via) && String(b.creado).startsWith(mes) && b.estado !== 'cancelada').sort((a, b) => a.creado.localeCompare(b.creado)).forEach(b => { r[b.via].citas++; r[b.via].ventas += cob.get(b.id) || 0; cuenta(b.via, b.cid, b.creado); });
  clients(tid).filter(c => VIAS.includes(c.via) && String(c.creado).startsWith(mes)).forEach(c => cuenta(c.via, c.id, c.creado)); return r;
}
/** Nombre de quien se sienta en la silla: el cliente, o la persona que trae. */
export const nombreCita = b => b?.para ? `${b.para} (viene con ${client(b.cid)?.nombre?.split(' ')[0] || 'cliente'})` : client(b?.cid)?.nombre || '';
const ocho = tel => String(tel || '').replace(/\D/g, '').slice(-8);
/* ===== Clientes que ya no pueden reservar solos (faltan mucho). Recepción sí los puede agendar. ===== */
export const AVISO_VETO = 'Para esta cita escríbele al negocio, por favor. Con gusto te la agendan.';
export const vetado = (tid, tel) => { const d = ocho(tel); return d.length >= 7 && of('clients', tid).some(c => c.vetado && ocho(c.tel) === d); };
/* ===== Fichas repetidas: mismo teléfono, o mismo nombre cuando a una le falta el teléfono ===== */
const sinTilde = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
export function repetidos(tid) {
  const cs = clients(tid), out = [], ya = new Set(), junta = g => { if (g.length > 1) { out.push(g); g.forEach(c => ya.add(c.id)); } };
  const por = (l, f) => { const m = new Map(); l.forEach(c => { const k = f(c); if (k) m.has(k) ? m.get(k).push(c) : m.set(k, [c]); }); return [...m.values()]; };
  por(cs, c => { const d = ocho(c.tel); return d.length >= 7 && d; }).forEach(junta);
  por(cs.filter(c => !ya.has(c.id)), c => { const n = sinTilde(c.nombre); return n.includes(' ') && n; }).forEach(g => { if (g.some(c => ocho(c.tel).length < 7)) junta(g); }); return out;
}
/** Une fichas en una sola: citas, ventas, sellos, notas y fotos pasan a la que queda. No borra nada: la repetida guarda a cuál se unió. */
export function unirClientes(tid, queda, otros) {
  const k = client(queda); if (!k) return 0; let n = 0; const id = k.id;
  for (const oid of otros) { const o = porId('clients', oid); if (!o || o.tid !== tid || oid === id || o.unidoA) continue; const a = porId('clients', id);
    for (const col of ['bookings', 'sales', 'cpackages', 'vouchers', 'giftcards', 'reviews', 'waitlist', 'queue']) (db[col] || []).filter(x => x.tid === tid && x.cid === oid).map(x => x.id).forEach(x => put(col, { id: x, cid: id }));
    of('clients', tid).filter(c => c.invitadoPor === oid).forEach(c => put('clients', { id: c.id, invitadoPor: id }));
    const junto = (x, y, s) => [...new Set([x, y].map(z => String(z || '').trim()).filter(Boolean))].join(s);
    put('clients', { id, tel: ocho(a.tel).length >= 7 ? a.tel : o.tel || a.tel || '', email: a.email || o.email || '', cumple: a.cumple || o.cumple || '', sellos: (a.sellos || 0) + (o.sellos || 0), notas: junto(a.notas, o.notas, ' · '), etiquetas: junto(a.etiquetas, o.etiquetas, ', '), fotos: [...(o.fotos || []), ...(a.fotos || [])].slice(-8), creado: [a.creado, o.creado].filter(Boolean).sort()[0] || '',
      ...(!a.membresia && o.membresia ? { membresia: o.membresia, socio: o.socio } : {}), ...(o.vetado ? { vetado: true } : {}), ...(!a.bienvenida && o.bienvenida ? { bienvenida: o.bienvenida } : {}) });
    put('clients', { id: oid, unidoA: id, unido: iso(new Date()) }); n++; } return n;
}
/* ===== Permisos: qué ve y hace cada quien. Sin configurar, todo queda como siempre (permitido). ===== */
export const PERMISOS = { equipo: [['tel', 'Ver el teléfono de los clientes'], ['cobrar', 'Cobrar'], ['bloquear', 'Bloquear su horario y pedir días libres'], ['dinero', 'Ver lo que gana y vende']], recepcion: [['ventas', 'Ver lo cobrado en el día'], ['cobrar', 'Cobrar'], ['bloquear', 'Bloquear horarios del equipo'], ['mover', 'Cambiar el día o la hora de una cita'], ['cancelar', 'Cancelar citas y marcar que no vino']] };
export const permite = (x, k) => x?.permisos?.[k] !== false;
export function upsertClient(tid, { nombre, tel, email, promos, consentimiento }) {
  const dig = String(tel || '').replace(/\D/g, '').slice(-8);
  let c = clients(tid).find(x => String(x.tel).replace(/\D/g, '').slice(-8) === dig && dig);
  const perm = promos === undefined ? {} : { promos: !!promos, consentimiento: consentimiento || iso(new Date()) };
  if (c) return put('clients', { id: c.id, nombre: nombre || c.nombre, email: email || c.email, ...perm });
  return put('clients', { id: uid('c'), tid, nombre, tel, email: email || '', creado: iso(new Date()), sellos: 0, notas: '', cumple: '', ...perm });
}

/* ===== Uñas: catálogo de diseños del salón y foto de referencia al reservar (planes Básico, Pro y Business) ===== */
export const disenos = tid => of('disenos', tid).filter(d => !d.borrado).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
export const diseno = id => db.disenos.find(d => d.id === id);
export const saveDiseno = d => put('disenos', d);
export const FORMAS = ['Cuadrada', 'Redonda', 'Almendra', 'Bailarina', 'Stiletto'];
export const LARGOS = ['Corto', 'Medio', 'Largo', 'Extra largo'];
const RE_UNAS = /u[ñn]as?\b|manicur|pedicur|acr[ií]lic|poligel|\bgel\b|nail|esmalt|semipermanente/i;
export const esUnas = sv => !!sv && RE_UNAS.test(`${sv.cat || ''} ${sv.nombre || ''}`);
/** El negocio usa diseños de uñas: viene activo en uñas, salones, spas y estética; el dueño lo apaga o lo prende. No está en el plan Personal. */
export const unasActivo = t => !!t && t.plan !== 'Personal' && (t.unas?.activo ?? ['unas', 'salon', 'spa', 'estetica'].includes(t.tipo));
export const pideDiseno = (t, items) => unasActivo(t) && (items || []).some(i => t.tipo === 'unas' || esUnas(service(i)));
/** Solo se guarda lo que sirve: la foto (JPEG pequeño), la forma, el largo y una nota corta. */
function limpiaRef(r) {
  if (!r) return null; const o = {};
  if (typeof r.foto === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(r.foto) && r.foto.length <= 300000) o.foto = r.foto;
  if (FORMAS.includes(r.forma)) o.forma = r.forma; if (LARGOS.includes(r.largo)) o.largo = r.largo;
  if (typeof r.nota === 'string' && r.nota.trim()) o.nota = r.nota.trim().slice(0, 200);
  return Object.keys(o).length ? o : null;
}
/* Dibujo de ejemplo para el catálogo demo (no es foto de un trabajo real): cinco uñas con el color y el detalle del diseño. */
export function unaSvg({ c1 = '#F7B7C8', c2 = '#E25A86', deco = 'liso', forma = 'Almendra' } = {}) {
  const r = { Cuadrada: 4, Redonda: 14, Almendra: 18, Bailarina: 6, Stiletto: 22 }[forma] ?? 14, punta = forma === 'Stiletto' || forma === 'Almendra';
  const una = (x, h, i) => { const w = 34, y = 150 - h; const path = punta ? `M${x} ${y + h}V${y + 22}Q${x} ${y} ${x + w / 2} ${y - (forma === 'Stiletto' ? 18 : 6)}Q${x + w} ${y} ${x + w} ${y + 22}V${y + h}Z` : `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
    const det = deco === 'frances' ? `<g clip-path="url(#k${i})"><path d="${path}" fill="#fff" transform="translate(0 ${-h * 0.8})"/></g>` : deco === 'puntos' ? [0, 1, 2].map(k => `<circle cx="${x + 9 + k * 8}" cy="${y + 26 + (k % 2) * 12}" r="3" fill="#fff" opacity=".9"/>`).join('') : deco === 'brillo' ? [0, 1, 2, 3, 4].map(k => `<circle cx="${x + 6 + (k * 7) % 24}" cy="${y + 14 + k * 9}" r="1.6" fill="#FFF3B0"/>`).join('') : deco === 'flor' ? `<g transform="translate(${x + w / 2} ${y + 40})">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="4" ry="8" transform="rotate(${a}) translate(0 -6)" fill="#fff" opacity=".92"/>`).join('')}<circle r="3" fill="#FFD166"/></g>` : deco === 'ombre' ? '' : '';
    return `<clipPath id="k${i}"><path d="${path}"/></clipPath><path d="${path}" fill="url(#g)"/>${det}<path d="${path}" fill="none" stroke="#7A4B4B" stroke-opacity=".18" stroke-width="1.5"/><path d="M${x + 7} ${y + 30}v${h - 44}" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>`; };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${deco === 'ombre' ? '#fff' : c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="240" height="180" fill="#FBF6F2"/>${[[22, 96], [62, 112], [102, 120], [142, 110], [182, 88]].map(([x, h], i) => una(x, h, i)).join('')}</svg>`;
  return 'data:image/svg+xml;base64,' + (typeof btoa === 'function' ? btoa(svg) : Buffer.from(svg).toString('base64'));
}
function seedUnas(dbx) {
  dbx.tenants.filter(t => t.demo && t.tipo === 'unas').forEach(t => {
    if (dbx.disenos.some(d => d.tid === t.id)) return;
    const sv = n => dbx.services.find(x => x.tid === t.id && x.nombre === n)?.id || dbx.services.find(x => x.tid === t.id)?.id;
    [['Francés clásico', 'Manicure semipermanente', 5, 10, { c1: '#F6D5CF', c2: '#EFC2B8', deco: 'frances', forma: 'Almendra' }],
     ['Nude con brillo', 'Manicure semipermanente', 6, 10, { c1: '#E9C4B0', c2: '#C98F78', deco: 'brillo', forma: 'Bailarina' }],
     ['Flores de verano', 'Acrílicas', 12, 25, { c1: '#9BD7F5', c2: '#3E8EDE', deco: 'flor', forma: 'Almendra' }],
     ['Ombré rosado', 'Poligel', 10, 20, { c1: '#fff', c2: '#E25A86', deco: 'ombre', forma: 'Bailarina' }],
     ['Puntos minimalistas', 'Manicure semipermanente', 4, 10, { c1: '#2B2B35', c2: '#111118', deco: 'puntos', forma: 'Cuadrada' }],
     ['Stiletto rojo', 'Acrílicas', 8, 15, { c1: '#E63946', c2: '#9D0208', deco: 'liso', forma: 'Stiletto' }]]
      .forEach(([nombre, base, precio, dur, look], i) => dbx.disenos.push({ id: uid('dz'), tid: t.id, nombre, servicio: sv(base), precio, dur, forma: look.forma, foto: unaSvg(look), ejemplo: true, orden: i, creado: iso(new Date()) }));
  });
}

/** Precio de una reserva: servicios (con precio por profesional), extras, oferta y cupón. */
/* ===== Importar clientes: lista pegada o .csv de Excel, Google Sheets u otra app de citas (columnas en cualquier orden) ===== */
function filasCsv(texto) {
  const lin = String(texto || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const sep = [',', ';', '\t'].map(s => [s, (lin[0] || '').split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  return lin.map(l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i];
    if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur.trim()); cur = ''; } else cur += ch; }
    out.push(cur.trim()); return out; });
}
const COLS_CLI = { nombre: /^(nombre( completo)?|cliente|name|full ?name|client)$/, pnombre: /^(primer nombre|first ?name|nombres?)$/, apellido: /^(apellidos?|last ?name|surname)$/,
  tel: /(tel|cel|phone|m[oó]vil|mobile|whats)/, email: /(e-?mail|correo)/, cumple: /(cumple|nacimiento|birth|dob)/, notas: /(nota|notes|comentario|alergia|observ)/ };
function fechaCumple(v) { v = String(v || '').trim(); let m;
  if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/))) { const y = m[3].length === 2 ? (+m[3] > 30 ? '19' : '20') + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; } // día/mes/año (Panamá)
  return ''; }
export function leerClientes(texto) {
  const filas = filasCsv(texto); if (!filas.length) return [];
  const cab = filas[0].map(h => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()); const idx = {};
  cab.forEach((h, i) => { for (const [k, re] of Object.entries(COLS_CLI)) if (idx[k] === undefined && re.test(h)) { idx[k] = i; break; } });
  const conCab = idx.tel !== undefined && (idx.nombre !== undefined || idx.pnombre !== undefined);
  const datos = conCab ? filas.slice(1) : filas.filter(f => !/^nombre$/i.test(f[0] || ''));
  const g = (f, k) => idx[k] === undefined ? '' : (f[idx[k]] || '').trim();
  return datos.map(f => {
    const nombre = conCab ? (g(f, 'nombre') || [g(f, 'pnombre'), g(f, 'apellido')].filter(Boolean).join(' ')) : (f[0] || '').trim();
    const tel = conCab ? g(f, 'tel') : (f[1] || ''); const extra = conCab ? '' : (f[2] || '');
    return { nombre: nombre.slice(0, 80), tel: tel.slice(0, 30), email: (conCab ? g(f, 'email') : (/@/.test(extra) ? extra : '')).slice(0, 120), cumple: fechaCumple(conCab ? g(f, 'cumple') : extra), notas: (conCab ? g(f, 'notas') : '').slice(0, 300) };
  }).filter(c => c.nombre && c.tel.replace(/\D/g, '').length >= 7);
}
/* ===== Servicio a domicilio (independientes y negocios que van a la casa del cliente) =====
   t.domicilio = { activo, solo (solo trabaja a domicilio), zonas: [{ nombre, recargo ($), traslado (min) }] } */
export const domicilioDe = t => (t?.domicilio?.activo && (t.domicilio.zonas || []).length) ? t.domicilio : null;
export function zonaDom(t, nombre) { const d = domicilioDe(t); return d ? d.zonas.find(z => z.nombre === nombre) || null : null; }
export function cotizar(tid, { items, extras = [], staffId, cupon = '', diseno = '', domicilio = null, fecha = '' }) {
  const dz = diseno ? disenos(tid).find(d => d.id === diseno) : null;
  const zn = domicilio?.zona ? zonaDom(tenant(tid), domicilio.zona) : null;
  const ex = [...extrasDe(tid).filter(e => extras.includes(e.id)), ...(dz ? [{ id: dz.id, nombre: 'Diseño: ' + dz.nombre, precio: +dz.precio || 0, dur: +dz.dur || 0, diseno: true }] : []),
    ...(zn ? [{ id: 'domicilio', nombre: 'A domicilio · ' + zn.nombre, precio: +zn.recargo || 0, dur: +zn.traslado || 0, domicilio: true }] : [])];
  const lineas = items.map(i => { const base = precio(i, staffId); const of = ofertaActiva(tid, i, fecha); const d = of ? (of.tipo === 'pct' ? base * of.valor / 100 : Math.min(base, of.valor)) : 0; return { id: i, nombre: service(i)?.nombre, base, desc: +d.toFixed(2), oferta: of?.titulo || '' }; });
  const sub = lineas.reduce((a, l) => a + l.base, 0) + ex.reduce((a, e) => a + e.precio, 0);
  const dOf = lineas.reduce((a, l) => a + l.desc, 0);
  const cp = cupon ? cuponValido(tid, cupon) : null; const dCp = cp ? +((sub - dOf) * (cp.tipo === 'pct' ? cp.valor / 100 : 0) + (cp.tipo === 'monto' ? Math.min(cp.valor, sub - dOf) : 0)).toFixed(2) : 0;
  const dur = items.reduce((a, i) => a + (service(i)?.dur || 0), 0) + ex.reduce((a, e) => a + (e.dur || 0), 0);
  return { lineas, extras: ex, sub, descuento: +(dOf + dCp).toFixed(2), cupon: cp, total: +Math.max(0, sub - dOf - dCp).toFixed(2), dur };
}
export function cuponValido(tid, code) { if (!tiene(tenant(tid), 'promos') && !/^AMIGO-/i.test(String(code).trim())) return null; /* Personal: solo el cupón de referidos */ const c = coupons(tid).find(x => x.codigo.toUpperCase() === String(code).trim().toUpperCase()); if (!c || !c.activo) return null; if (c.vence && c.vence < ymd(new Date())) return null; if (c.max && (c.usos || 0) >= c.max) return null; return c; }
/* reemplaza = id de la cita que se está cambiando de hora: la nueva se crea primero (si el horario ya no está libre, la vieja queda intacta),
   hereda el abono ya pagado y solo entonces la vieja pasa a "cancelada" sin avisar al cliente (Max, 9 dic). */
export function crearCita(tid, { items, extras = [], staffId, inicio, cliente, nota = '', origen = 'app', deposito = 0, metodo = '', cupon = '', sucursal = '', diseno = '', referencia = null, pagoEnLinea = null, domicilio = null, ficha = null, reemplaza = null, grupo = '', grupoN = 0, grupoDe = 0, para = '' }) {
  if (origen === 'app' && vetado(tid, cliente?.tel)) throw new Error(AVISO_VETO);
  const vieja = reemplaza ? booking(reemplaza) : null; const excl = vieja && vieja.tid === tid && ['confirmada', 'llegó', 'pendiente'].includes(vieja.estado) ? vieja.id : null;
  const q = cotizar(tid, { items, extras, staffId, cupon, diseno, domicilio, fecha: inicio });
  const zd = q.extras.find(e => e.domicilio);
  if (esClase(items[0])) { const ses = sesiones(tid, items[0], parse(inicio), staffId).find(x => `${inicio.slice(0, 10)}T${x.hora}` === inicio);
    if (!ses) throw new Error('Esa clase ya se llenó o ya no está disponible. Elige otro horario, por favor.'); }
  else if (!libre(tid, staffId, inicio, q.dur, excl, items)) throw new Error(zd ? 'Con el tiempo de traslado ya no cabe en esa hora. Elige otra, por favor.' : 'Ese horario se acaba de ocupar. Elige otro, por favor.');
  const c = upsertClient(tid, cliente);
  if (esClase(items[0]) && activas(tid).some(b => b.id !== excl && b.inicio === inicio && b.items?.[0] === items[0] && b.cid === c.id)) throw new Error('Ya estás inscrito en esa clase.');
  const t = tenant(tid); const ya = excl ? (vieja.pago?.pagado || 0) : 0;
  const b = { id: uid('b'), tid, cid: c.id, items, extras, staffId, inicio, dur: q.dur, total: q.total, bruto: q.sub, descuento: q.descuento, cupon: q.cupon?.codigo || '', estado: 'confirmada', origen, ...(origen === 'app' && viaDe(t.slug) ? { via: viaDe(t.slug) } : {}), nota, sucursal,
    pago: { deposito: ya + deposito, pagado: ya + (deposito > 0 ? deposito : 0), metodo: metodo || (ya ? vieja.pago.metodo : '') }, creado: iso(new Date()), codigo: codigo(t), avisos: {}, ...(grupo ? { grupo, grupoN, grupoDe } : {}), ...(para ? { para: String(para).slice(0, 60) } : {}), ...(excl ? { reagendada: excl } : {}) };
  /* Abono real con Tilopay: la cita nace sin pagar; el servidor marca el pago cuando Tilopay lo aprueba.
     Si el abono es obligatorio queda "pendiente" (aparta la hora 30 min); si es opcional, la cita ya está confirmada.
     Si viene de un cambio de hora, lo ya pagado se conserva (Max, 18 dic). */
  if (pagoEnLinea && deposito > 0) { b.pago = { deposito: ya + deposito, pagado: ya, metodo: 'Tarjeta', pendiente: true }; if (pagoEnLinea.obligatorio) b.estado = 'pendiente'; }
  const dz = q.extras.find(e => e.diseno); if (dz) b.diseno = { id: dz.id, nombre: dz.nombre.replace(/^Diseño: /, '') };
  const rf = limpiaRef(referencia); if (rf) b.referencia = rf;
  const fi = limpiaFicha(ficha, tid, items); if (fi) b.ficha = fi; else if (excl && vieja.ficha && fichasPara(t, items).some(f => f.id === vieja.ficha.id)) b.ficha = vieja.ficha; /* cambio de hora: la ficha firmada viaja a la cita nueva */
  if (zd) b.domicilio = { zona: zd.nombre.replace(/^A domicilio · /, ''), direccion: String(domicilio.direccion || '').trim().slice(0, 200), referencia: String(domicilio.referencia || '').trim().slice(0, 120), recargo: zd.precio, traslado: zd.dur };
  /* Invita a un amigo: si reservó con el link/cupón de otro cliente y es su primera cita, queda anotado quién lo trajo */
  const rcid = q.cupon?.refDe;
  if (rcid && rcid !== c.id && t.referidos?.activo !== false && client(rcid) && !client(c.id).invitadoPor && !bookings(tid).some(x => x.cid === c.id && x.estado !== 'cancelada')) {
    put('clients', { id: c.id, invitadoPor: rcid, invitadoEn: iso(new Date()) }); b.referido = rcid; }
  /* regalo de bienvenida: sellos gratis la primera vez que el cliente reserva en este negocio desde la app (una sola vez por número) */
  const reg = t.fidelidad?.regalo ?? 2;
  if (daSellos(t) && origen === 'app' && reg > 0 && !c.bienvenida) { const cc = client(c.id); put('clients', { id: c.id, sellos: Math.min((t.fidelidad?.meta || 12) - 1, (cc.sellos || 0) + reg), bienvenida: iso(new Date()) }); b.bienvenida = reg; }
  put('bookings', b);
  /* solo estado y nota: en la nube el cliente no puede cambiar otros campos de su cita (firestore.rules · cambiaPoco) */
  if (excl) estado(excl, 'cancelada', { nota: `${origen === 'app' ? 'Reagendada por el cliente' : 'Reagendada'} → ${inicio.replace('T', ' ')}${ya ? ' (el abono pasó a la nueva cita)' : ''}` }, { silencio: true });
  if (q.cupon) put('coupons', { id: q.cupon.id, usos: (q.cupon.usos || 0) + 1 });
  if (b.estado !== 'pendiente' && !b.grupoN) disparar(tid, 'confirmacion', { b });
  if (b.bienvenida) disparar(tid, 'bienvenida_sellos', { b, v: { sellos: b.bienvenida } });
  disparar(tid, 'nueva_cita_equipo', { b }); disparar(tid, 'nueva_cita_dueno', { b });
  return b;
}
function codigo(t) { return (t.nombre.match(/\b\w/g) || ['G']).join('').slice(0, 2).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(); }

export function estado(bid, estado, extra = {}, opts = {}) {
  const b = booking(bid); if (!b) return; const antes = b.estado;
  put('bookings', { id: bid, estado, ['t_' + estado]: iso(new Date()), ...extra });
  const t = tenant(b.tid); const bb = booking(bid);
  if (estado === 'cancelada' && antes !== 'cancelada') {
    if (!opts.silencio) disparar(b.tid, 'cancelacion', { b: bb });
    disparar(b.tid, 'cancelacion_equipo', { b: bb }); avisarEspera(b.tid, b.inicio.slice(0, 10));
  }
  if (estado === 'no-show' && antes !== 'no-show' && !opts.silencio) disparar(b.tid, 'no_show', { b: bb });
  if (estado === 'llegó' && antes !== 'llegó') disparar(b.tid, 'llegada_equipo', { b: bb });
  if (estado === 'completada' && antes !== 'completada' && !bb.selloDado) { // selloDado: se anuló un cobro equivocado y se cobra otra vez; el sello ya lo tiene
    const c = client(b.cid);
    if (c && daSellos(t)) { const meta = t.fidelidad?.meta || 12; const nuevos = (c.sellos || 0) + 1; const lleno = nuevos >= meta; /* >= : si el dueño baja la meta, quien ya la pasó también gana */
      put('clients', { id: c.id, sellos: lleno ? 0 : nuevos, premios: lleno ? (c.premios || 0) + 1 : (c.premios || 0) });
      if (lleno) crearPremio(t, client(c.id)); else if (meta - nuevos <= 2) disparar(b.tid, 'tarjeta_casi', { b: bb, v: { faltan: meta - nuevos } }); }
    /* Invita a un amigo: en su primera visita completada, el amigo y quien lo invitó ganan sello(s) de regalo */
    if (bb.referido && !bb.refPagado && c) {
      const n = Math.max(1, +(t.referidos?.sellos ?? 1)); const r = client(bb.referido);
      put('bookings', { id: bid, refPagado: iso(new Date()) });
      sumarSellos(t, c.id, n); if (r) sumarSellos(t, r.id, n);
      disparar(b.tid, 'referido_bienvenida', { b: booking(bid), v: { sellos: n, amigo: (r?.nombre || '').split(' ')[0] } });
      if (r) disparar(b.tid, 'referido_gano', { c: client(r.id), v: { sellos: n, amigo: c.nombre.split(' ')[0] } });
      disparar(b.tid, 'referido_dueno', { b: booking(bid), v: { amigo: r?.nombre || '' } });
    }
  }
}
/* demo: algunos clientes que llegaron invitados por otros, para ver el informe de Invita a un amigo */
function seedReferidos(dbx) {
  dbx.tenants.filter(t => t.demo).forEach(t => {
    const cs = dbx.clients.filter(c => c.tid === t.id && !c.invitadoPor); if (cs.length < 12) return;
    const raiz = cs.slice(0, 3); const resto = cs.slice(cs.length - 9);
    const plan = [[0, 1], [0, 2], [0, 5], [1, 3], [1, 6], [2, 4], [2, 7], [3, 8]]; const lista = [...raiz, ...resto];
    plan.forEach(([de, a], i) => { const h = resto[a]; const p = de < 3 ? raiz[de] : resto[de - 3]; if (!h || !p || h === p) return;
      h.invitadoPor = p.id; h.invitadoEn = iso(addDays(new Date(), -(i % 6) - (i > 5 ? 9 : 0))); });
    void lista;
  });
}
/** Suma sellos a la tarjeta de un cliente; si la completa, crea su premio. */
export function sumarSellos(t, cid, n = 1) {
  const meta = t.fidelidad?.meta || 12;
  for (let i = 0; i < n; i++) { const c = client(cid); if (!c) return; const nuevos = (c.sellos || 0) + 1; const lleno = nuevos >= meta; /* >= : si el dueño baja la meta, quien ya la pasó también gana */
    put('clients', { id: cid, sellos: lleno ? 0 : nuevos, premios: lleno ? (c.premios || 0) + 1 : (c.premios || 0) }); if (lleno) crearPremio(t, client(cid)); }
}
/* ===== Tarjeta de sellos sin citas (cafeterías, tiendas, autolavados): quien atiende suma el sello en caja ===== */
export const visitas = tid => lista('visitas', tid);
export const ultimaVisita = (tid, cid) => visitas(tid).filter(v => v.cid === cid && !v.anulada).reduce((m, v) => v.fecha > m ? v.fecha : m, '');
/** Suma sellos a un cliente y lo anota. Devuelve { lleno, sellos, meta }. */
export function sellar(tid, cid, n = 1, por = '') {
  const t = tenant(tid), antes = client(cid)?.premios || 0; if (!client(cid)) return null; const v = put('visitas', { id: uid('vi'), tid, cid, n, por, fecha: iso(new Date()) });
  sumarSellos(t, cid, n); const c = client(cid), lleno = (c.premios || 0) > antes; if (lleno) put('visitas', { id: v?.id || visitas(tid).slice(-1)[0].id, lleno: true });
  return { lleno, sellos: c.sellos || 0, meta: t.fidelidad?.meta || 12 };
}
/** Un cliente que cambió de celular abre otra tarjeta: se juntan sus sellos en la más nueva (la que ve en su teléfono). */
export function unirTarjetas(tid, tel) { const d = String(tel).replace(/\D/g, '').slice(-8), t = tenant(tid); if (d.length < 7) return null;
  const xs = clients(tid).filter(c => String(c.tel || '').replace(/\D/g, '').slice(-8) === d).sort((a, b) => String(b.creado).localeCompare(String(a.creado))); if (xs.length < 2) return xs[0] || null;
  const [nueva, ...viejas] = xs, tot = xs.reduce((a, c) => a + (c.sellos || 0), 0) - viejas.length * (nueva.bienvenida ? (t.fidelidad?.regalo ?? 1) : 0);
  viejas.forEach(c => { vouchers(tid).filter(v => v.cid === c.id).forEach(v => put('vouchers', { id: v.id, cid: nueva.id })); visitas(tid).filter(v => v.cid === c.id).forEach(v => put('visitas', { id: v.id, cid: nueva.id })); bookings(tid).filter(b => b.cid === c.id).forEach(b => put('bookings', { id: b.id, cid: nueva.id })); put('clients', { id: c.id, sellos: 0, premios: 0, tel: '', etiquetas: 'unida', unidaA: nueva.id }); });
  const pr = premiosDe(tid, nueva.id).slice(-1)[0]; put('clients', { id: nueva.id, sellos: Math.min((t.fidelidad?.meta || 12) - 1, Math.max(nueva.sellos || 0, tot)), premios: premiosDe(tid, nueva.id).length, ...(pr ? { ultPremio: { id: pr.id, codigo: pr.codigo, titulo: pr.titulo, creado: pr.creado, vence: pr.vence, estado: 'activo' } } : {}) }); return client(nueva.id); }
/** Deshace un sello puesto por error (si ya dio un premio, no se toca). */
export function quitarSello(vid) { const v = (db.visitas || []).find(x => x.id === vid); if (!v || v.anulada || v.lleno) return false; const c = client(v.cid); if (c) put('clients', { id: c.id, sellos: Math.max(0, (c.sellos || 0) - (v.n || 1)) }); put('visitas', { id: vid, anulada: true }); return true; }
/** El cliente abre su tarjeta con su nombre y su WhatsApp; la primera vez recibe los sellos de regalo. */
export function abrirTarjeta(tid, datos) { const t = tenant(tid), habia = clients(tid).length; let c = upsertClient(tid, datos); if (viaDe(t.slug) && clients(tid).length > habia) put('clients', { id: c.id, via: viaDe(t.slug) }); c = client(c.id); const r = t.fidelidad?.regalo ?? 1;
  if (daSellos(t) && !c.bienvenida && !(c.sellos > 0)) put('clients', { id: c.id, sellos: Math.min(r, (t.fidelidad?.meta || 12) - 1), bienvenida: iso(new Date()) }); return client(c.id); }
/** Invita a un amigo: clientes nuevos que llegaron invitados, quién trae más y el árbol de quién trajo a quién. */
export function referidosInfo(tid, dias = 7) {
  const cs = clients(tid); const desde = iso(addDays(new Date(), -dias));
  const inv = cs.filter(c => c.invitadoPor && client(c.invitadoPor));
  const vino = new Set(bookings(tid).filter(b => b.estado === 'completada').map(b => b.cid));
  const nuevos = inv.filter(c => (c.invitadoEn || '') >= desde).sort((a, b) => (b.invitadoEn || '').localeCompare(a.invitadoEn || '')).map(c => ({ c, por: client(c.invitadoPor), vino: vino.has(c.id) }));
  const cuenta = {}; inv.forEach(c => { cuenta[c.invitadoPor] = (cuenta[c.invitadoPor] || 0) + 1; });
  const top = Object.entries(cuenta).map(([id, n]) => ({ c: client(id), n })).filter(x => x.c).sort((a, b) => b.n - a.n);
  const hijos = id => inv.filter(c => c.invitadoPor === id).map(c => ({ c, hijos: hijos(c.id) }));
  const raices = top.filter(x => !x.c.invitadoPor).map(x => ({ c: x.c, hijos: hijos(x.c.id) }));
  const semana = bookings(tid).filter(b => b.referido && b.inicio >= desde.slice(0, 10)); const ventas = sales(tid).filter(v => semana.some(b => b.id === v.bid)).reduce((a, v) => a + v.total, 0);
  return { nuevos, top, raices, total: inv.length, ventas: +ventas.toFixed(2) };
}
/** Cobro en caja: cita (opcional) + productos, con descuento, propina, tarjeta de regalo y paquete. */
export function cobrar(bid, { metodo, propina = 0, descuento = 0, productos = [], gift = '', paquete = '', membresia = false, dividido = null, tid = null, cid = null, staffId = null }) {
  const b = bid ? booking(bid) : null; tid = b?.tid || tid;
  let servicios = b ? b.total : 0; let usoPaquete = null;
  if (b && paquete) { const cp = cpackages(tid).find(x => x.id === paquete && x.restantes > 0); if (cp) { usoPaquete = cp; servicios = 0; } }
  const club = b && membresia && !usoPaquete ? conMembresia(b) : null; if (club) servicios = +Math.max(0, servicios - club.cubre - club.desc).toFixed(2);
  const prods = productos.map(x => ({ ...x, p: product(x.pid) })).filter(x => x.p);
  const vProd = prods.reduce((a, x) => a + x.p.precio * x.qty, 0);
  const sub = +Math.max(0, servicios + vProd - descuento).toFixed(2); const itbms = +(sub * ITBMS).toFixed(2);
  let total = +(sub + itbms + Number(propina || 0)).toFixed(2);
  const previo = b?.pago?.pagado || 0; let pendiente = +(total - previo).toFixed(2);
  let pagoGift = 0;
  if (gift) { const g = giftcards(tid).find(x => x.codigo.toUpperCase() === gift.toUpperCase()); if (g && g.saldo > 0) { pagoGift = Math.min(g.saldo, pendiente); put('giftcards', { id: g.id, saldo: +(g.saldo - pagoGift).toFixed(2) }); pendiente = +(pendiente - pagoGift).toFixed(2); } }
  /* dos métodos: lo que pagó con el primero y el resto con el segundo */
  let pagos = null; if (dividido) { const a = +(+dividido.monto).toFixed(2); if (a > 0 && a < pendiente && dividido.m1 !== dividido.m2) { pagos = { [dividido.m1]: a, [dividido.m2]: +(pendiente - a).toFixed(2) }; metodo = `${dividido.m1} + ${dividido.m2}`; } else metodo = dividido.m1; }
  prods.forEach(x => put('products', { id: x.p.id, stock: Math.max(0, (x.p.stock || 0) - x.qty), vendidos: (x.p.vendidos || 0) + x.qty }));
  if (usoPaquete) put('cpackages', { id: usoPaquete.id, restantes: usoPaquete.restantes - 1 });
  if (club?.cubre) put('clients', { id: b.cid, membresiaUsos: (client(b.cid).membresiaUsos || 0) + 1 });
  put('sales', { id: uid('v'), tid, ...(club ? { cubierto: club.cubre, membresia: club.m.nombre } : {}), bid: bid || null, cid: b?.cid || cid, staffId: b?.staffId || staffId, fecha: iso(new Date()), sub, servicios, productos: prods.map(x => ({ pid: x.pid, nombre: x.p.nombre, qty: x.qty, precio: x.p.precio })), itbms, propina: Number(propina || 0), total, cobrado: pendiente, gift: pagoGift, ...(pagoGift ? { giftCod: gift.toUpperCase() } : {}), paquete: !!usoPaquete, ...(usoPaquete ? { paqueteId: usoPaquete.id } : {}), metodo, ...(pagos ? { pagos } : {}) });
  if (b) { estado(bid, 'completada', { pago: { ...b.pago, pagado: total, metodo } });
    if (!b.selloDado) disparar(tid, 'gracias', { b: booking(bid) }); }
  prods.forEach(x => { const p = product(x.pid); if (p && p.stock > 3 && (p.auto || {}).stock) put('products', { id: p.id, auto: { ...(p.auto || {}), stock: 0 } }); if (p && p.stock <= 3 && !(p.auto || {}).stock) { disparar(tid, 'stock_bajo', { v: { producto: p.nombre, stock: p.stock } }); put('products', { id: p.id, auto: { ...(p.auto || {}), stock: 1 } }); } });
  return { sub, itbms, total, pendiente, pagoGift };
}
/* Seguridad: si la compra la hace el cliente desde la app y el pago todavía no es real, la tarjeta nace "pendiente"
   con saldo 0. Solo el negocio la activa al cobrarla (así nadie se regala saldo sin pagar). */
/** El negocio cobró una tarjeta de regalo pendiente: se activa con su saldo y se registra la venta. */
export function activarRegalo(gid, metodo = 'Efectivo') {
  const g = db.giftcards.find(x => x.id === gid); if (!g || g.estado !== 'pendiente') return null;
  put('giftcards', { id: gid, estado: 'activa', saldo: g.monto, activada: iso(new Date()) });
  put('sales', { id: uid('v'), tid: g.tid, bid: null, fecha: iso(new Date()), sub: g.monto, servicios: 0, productos: [], itbms: 0, propina: 0, total: g.monto, cobrado: g.monto, metodo, concepto: 'Tarjeta de regalo ' + g.codigo });
  return db.giftcards.find(x => x.id === gid);
}
export function venderRegalo(tid, { monto, de, para, tel, metodo, pendiente = false }) {
  if (pendiente) return put('giftcards', { id: uid('g'), tid, codigo: 'REGALO-' + Math.random().toString(36).slice(2, 6).toUpperCase(), monto: +monto, saldo: 0, estado: 'pendiente', de, para, tel, creado: iso(new Date()) });
  const g = put('giftcards', { id: uid('g'), tid, codigo: 'REGALO-' + Math.random().toString(36).slice(2, 6).toUpperCase(), monto: +monto, saldo: +monto, estado: 'activa', de, para, tel, creado: iso(new Date()) });
  put('sales', { id: uid('v'), tid, bid: null, fecha: iso(new Date()), sub: +monto, servicios: 0, productos: [], itbms: 0, propina: 0, total: +monto, cobrado: +monto, metodo, concepto: 'Tarjeta de regalo ' + g.codigo });
  return g;
}
/* ===== Membresías del negocio (las diseña cada dueño; apagadas hasta que él las encienda en su panel) =====
   { id, nombre, precio, incluye, activa, usos: visitas incluidas al mes (0 = sin límite), servicios: [ids] ([] = todos), desc: % en lo demás }
   En el cliente: membresia (nombre), membresiaId, membresiaDesde, membresiaVence, membresiaUsos. */
export const clubOn = t => !!t && tiene(t, 'paquetes') && (t.club ?? (t.membresias || []).some(m => m.activa)) === true;
export const unMes = f => { const d = parse(f + 'T00:00'), x = new Date(d.getFullYear(), d.getMonth() + 1, 1); x.setDate(Math.min(d.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return ymd(x); };
/** La membresía vigente de un cliente: { m, vence, quedan } o null si no tiene o ya venció. quedan = null cuando no hay límite. */
export function socio(c) {
  if (!c?.membresia) return null; const m = (tenant(c.tid)?.membresias || []).find(x => x.id === c.membresiaId) || (tenant(c.tid)?.membresias || []).find(x => x.nombre === c.membresia); if (!m) return null;
  if (c.membresiaVence && c.membresiaVence < ymd(new Date())) return null;
  return { m, vence: c.membresiaVence || '', quedan: m.usos ? Math.max(0, m.usos - (c.membresiaUsos || 0)) : null };
}
/** El negocio cobró un mes: activa o renueva la membresía y registra la venta. Renovar antes de que venza suma el mes al final. */
export function activarMembresia(tid, { cid, mid, metodo = 'Efectivo' }) {
  const c = client(cid), m = (tenant(tid).membresias || []).find(x => x.id === mid); if (!c || !m) return null; const hoy = ymd(new Date()), ya = socio(c), sigue = ya && ya.m.id === m.id && ya.vence;
  put('clients', { id: cid, membresia: m.nombre, membresiaId: m.id, membresiaDesde: sigue ? c.membresiaDesde : hoy, membresiaVence: unMes(sigue ? ya.vence : hoy), membresiaUsos: 0, membresiaAviso: '' });
  const itbms = +(m.precio * ITBMS).toFixed(2), total = +(m.precio + itbms).toFixed(2);
  put('sales', { id: uid('v'), tid, bid: null, cid, fecha: iso(new Date()), sub: m.precio, servicios: m.precio, productos: [], itbms, propina: 0, total, cobrado: total, metodo, concepto: 'Membresía ' + m.nombre });
  return client(cid);
}
export const quitarMembresia = cid => put('clients', { id: cid, membresia: '', membresiaId: '', membresiaVence: '', membresiaUsos: 0, membresiaAviso: '' });
/** Cuánto de esta cita cubre la membresía del cliente. { cubre: $, desc: $, m, quedan } o null si no aplica. */
export function conMembresia(b) {
  const s = b && socio(client(b.cid)); if (!s) return null; const entra = i => !(s.m.servicios || []).length || enLista(s.m.servicios, i);
  const cubre = s.quedan === 0 ? 0 : Math.min(b.total, (b.items || []).filter(entra).reduce((a, i) => a + precio(i, b.staffId), 0)), desc = +((b.total - cubre) * (+s.m.desc || 0) / 100).toFixed(2);
  return cubre || desc ? { cubre: +cubre.toFixed(2), desc, m: s.m, quedan: s.quedan } : null;
}
/** Cuánto se puede devolver todavía de una venta. */
export const porDevolver = v => v?.anula ? 0 : +Math.max(0, (v?.cobrado || 0) - (v?.devuelto || 0)).toFixed(2);
/** Devuelve una venta (toda o una parte) o la anula para cobrarla bien. No borra nada: agrega una línea en negativo, así caja, reportes, impuesto y comisión quedan correctos y se ve qué pasó. */
export function devolver(vid, { motivo = '', monto = null, reabrir = false } = {}) {
  const v = db.sales.find(x => x.id === vid), queda = porDevolver(v); if (!v || v.anula || (queda <= 0 && !(reabrir && !v.devuelto))) return null; if (reabrir && v.devuelto) return null;
  const n = reabrir || monto == null ? queda : Math.min(queda, +(+monto).toFixed(2)), f = v.cobrado ? n / v.cobrado : 1, todo = reabrir || n === v.cobrado, neg = x => +(-(x || 0) * f).toFixed(2);
  const pagos = v.pagos ? (() => { const ks = Object.keys(v.pagos), a = neg(v.pagos[ks[0]]); return { [ks[0]]: a, [ks[1]]: +(-n - a).toFixed(2) }; })() : null;
  const r = put('sales', { id: uid('v'), tid: v.tid, anula: v.id, motivo, bid: v.bid || null, cid: v.cid || null, staffId: v.staffId || null, fecha: iso(new Date()), concepto: (reabrir ? 'Cobro anulado' : 'Devolución') + (client(v.cid) ? ' · ' + client(v.cid).nombre : ''), sub: neg(v.sub), servicios: neg(v.servicios), productos: todo ? (v.productos || []).map(p => ({ ...p, qty: -p.qty })) : [], itbms: neg(v.itbms), propina: neg(v.propina), total: neg(v.total), cobrado: -n, gift: todo ? -(v.gift || 0) : 0, ...(v.cubierto ? { cubierto: neg(v.cubierto) } : {}), metodo: v.metodo, ...(pagos ? { pagos } : {}) });
  put('sales', { id: v.id, devuelto: +((v.devuelto || 0) + n).toFixed(2), ...(todo ? { anulada: true } : {}) });
  if (todo) { (v.productos || []).forEach(p => { const x = product(p.pid); if (x) put('products', { id: x.id, stock: (x.stock || 0) + p.qty, vendidos: Math.max(0, (x.vendidos || 0) - p.qty) }); });
    if (v.gift && v.giftCod) { const g = giftcards(v.tid).find(x => x.codigo.toUpperCase() === v.giftCod); if (g) put('giftcards', { id: g.id, saldo: +(g.saldo + v.gift).toFixed(2) }); }
    if (v.paqueteId) { const k = cpackages(v.tid).find(x => x.id === v.paqueteId); if (k) put('cpackages', { id: k.id, restantes: k.restantes + 1 }); }
    if (v.cubierto && client(v.cid)?.membresiaUsos) put('clients', { id: client(v.cid).id, membresiaUsos: client(v.cid).membresiaUsos - 1 }); }
  const b = v.bid && booking(v.bid); if (b) { const previo = +Math.max(0, v.total - v.cobrado - (v.gift || 0)).toFixed(2);
    if (reabrir) put('bookings', { id: b.id, estado: 'en curso', selloDado: true, pago: { ...b.pago, pagado: previo } }); else put('bookings', { id: b.id, pago: { ...b.pago, pagado: +Math.max(0, (b.pago?.pagado || 0) - n).toFixed(2) }, devuelto: +((b.devuelto || 0) + n).toFixed(2) }); }
  return r;
}
/** Sobre qué monto gana comisión el profesional: lo cubierto por una membresía también es trabajo hecho. */
export const baseCom = v => (v.sub || 0) + (v.cubierto || 0);
export function venderPaquete(tid, { pkgId, cid, metodo }) {
  const k = packages(tid).find(x => x.id === pkgId); const cp = put('cpackages', { id: uid('k'), tid, cid, pkgId, nombre: k.nombre, servicio: k.servicio, restantes: k.sesiones, total: k.sesiones, vence: ymd(addDays(new Date(), k.dias || 90)), creado: iso(new Date()) });
  put('sales', { id: uid('v'), tid, bid: null, cid, fecha: iso(new Date()), sub: k.precio, servicios: k.precio, productos: [], itbms: +(k.precio * ITBMS).toFixed(2), propina: 0, total: +(k.precio * (1 + ITBMS)).toFixed(2), cobrado: +(k.precio * (1 + ITBMS)).toFixed(2), metodo, concepto: 'Paquete ' + k.nombre });
  return cp;
}
/* fila de clientes sin cita */
export function unirseFila(tid, { nombre, tel, servicio }) { const n = queue(tid).filter(q => q.creado.startsWith(ymd(new Date()))).length + 1; return put('queue', { id: uid('q'), tid, nombre, tel, servicio, numero: n, estado: 'esperando', creado: iso(new Date()) }); }
export function esperaFila(tid) { const w = queue(tid).filter(q => q.estado === 'esperando' && q.creado.startsWith(ymd(new Date()))); const libres = Math.max(1, staff(tid).filter(m => m.estadoFila !== 'almorzando').length); return w.map((q, i) => ({ ...q, pos: i + 1, min: Math.round((i + 1) * 30 / libres) })); }
/* ---------- disponibilidad ---------- */
/** Día que cierra antes de lo normal (31 de diciembre, un evento…): { fecha, hasta, motivo } o undefined. */
export const tempranoEn = (t, f) => (t?.temprano || []).find(c => c.fecha === f);
/** Horario real del local ese día: [] si está cerrado y recortado si cierra temprano. */
export function horasDia(t, fecha, h = t?.horario?.[fecha.getDay()] || []) {
  const f = ymd(fecha); if ((t?.cierres || []).some(c => c.fecha === f)) return [];
  const x = tempranoEn(t, f)?.hasta; return x ? h.filter(([a]) => a < x).map(([a, b]) => [a, b > x ? x : b]) : h;
}
export function horarioDe(tid, staffId, fecha) {
  const t = tenant(tid); const dow = fecha.getDay();
  const m = staffId ? member(staffId) : null;
  if (m?.libres?.includes(ymd(fecha))) return [];
  const h = horasDia(t, fecha, (m?.horario && m.horario[dow]) || t.horario[dow] || []);
  return h.map(([a, b]) => [toMin(a), toMin(b)]);
}
/** Minutos que el profesional necesita después de un servicio (limpiar, preparar la silla). El cliente no los ve ni los paga. */
export const pausaDe = items => (items || []).reduce((a, i) => Math.max(a, +service(i)?.pausa || 0), 0);
export function ocupado(tid, staffId, fecha, excl = null) {
  const d = ymd(fecha);
  const ev = delDia(tid, d).filter(b => b.id !== excl && b.staffId === staffId).map(b => [toMin(b.inicio.slice(11)), toMin(b.inicio.slice(11)) + b.dur + pausaDe(b.items)]);
  const bl = (member(staffId)?.bloqueos || []).filter(x => x.fecha === d).map(x => [toMin(x.desde), toMin(x.hasta)]);
  // las clases que da este profesional ocupan su horario aunque todavía nadie se haya inscrito
  const cl = clasesDe(tid).flatMap(s => (s.clase.horarios || []).filter(h => +h[0] === fecha.getDay() && h[2] === staffId).map(h => [toMin(h[1]), toMin(h[1]) + (s.dur || 60)]));
  return ev.concat(bl, cl);
}
export function libre(tid, staffId, inicio, dur, excl = null, items = null) {
  const f = parse(inicio); const a = toMin(inicio.slice(11)), b = a + dur;
  const dentro = horarioDe(tid, staffId, f).some(([x, y]) => a >= x && b <= y);
  const p = pausaDe(items); return dentro && !ocupado(tid, staffId, f, excl).some(([x, y]) => a < y && b + p > x) && (!items || recursosLibres(tid, items, inicio, dur, excl));
}

/* ===== Salas y equipos (camilla, sala de masajes, máquina de láser…): t.recursos = [{ id, nombre, cantidad }], service.recursos = [ids] ===== */
export const recursosDe = tid => (tenant(tid)?.recursos || []).filter(r => r.nombre && +r.cantidad > 0);
export function recursosLibres(tid, items, inicio, dur, excl = null) {
  const pide = [...new Set(items.flatMap(i => service(i)?.recursos || []))]; if (!pide.length) return true;
  const d = inicio.slice(0, 10), a = toMin(inicio.slice(11)), b = a + dur; const rs = recursosDe(tid);
  const cruzan = delDia(tid, d).filter(x => x.id !== excl && toMin(x.inicio.slice(11)) < b && toMin(x.inicio.slice(11)) + x.dur > a);
  return pide.every(rid => { const r = rs.find(z => z.id === rid); if (!r) return true; // recurso borrado: no bloquea
    // una clase usa la sala una sola vez aunque tenga varios inscritos
    const usos = new Set(cruzan.filter(x => (x.items || []).some(i => (service(i)?.recursos || []).includes(rid))).map(x => service(x.items?.[0])?.clase ? 'clase:' + x.items[0] + x.inicio : x.id));
    return usos.size < +r.cantidad; });
}

/* ===== Fichas y consentimientos firmados: t.fichas = [{ id, nombre, servicios: [ids] (vacío = todos), preguntas: [{ texto, tipo: 'texto'|'sino' }], consentimiento, primeraVez }] ===== */
export const fichasPara = (t, items) => (t?.fichas || []).filter(f => f.activa !== false && (!(f.servicios || []).length || items.some(i => enLista(f.servicios, i))));
/** Ficha propia del oficio, lista para firmarse antes de la primera cita. */
export const fichaDeOficio = tipo => { const p = PLANTILLAS_FICHA[oficio(tipo).f]; return p && { id: uid('f'), nombre: p.nombre, preguntas: p.preguntas.map(([texto, k]) => ({ texto, tipo: k })), consentimiento: p.consentimiento, servicios: [], primeraVez: true, activa: true }; };
export const PLANTILLAS_FICHA = { ...FICHAS,
  estetica: { nombre: 'Ficha de tratamiento estético', preguntas: [['¿Estás embarazada o lactando?', 'sino'], ['¿Tienes alergias? ¿A qué?', 'texto'], ['¿Tomas algún medicamento?', 'texto'], ['¿Te has hecho este tratamiento antes?', 'sino'], ['¿Tienes alguna condición de la piel?', 'texto']], consentimiento: 'Declaro que la información que di es verdadera. Me explicaron el tratamiento, sus cuidados y posibles reacciones, y autorizo que se realice.' },
  tatuaje: { nombre: 'Consentimiento de tatuaje o piercing', preguntas: [['¿Eres mayor de 18 años?', 'sino'], ['¿Tienes alergias o problemas de cicatrización?', 'texto'], ['¿Tomas anticoagulantes u otro medicamento?', 'texto']], consentimiento: 'Soy mayor de edad, me explicaron el procedimiento y los cuidados posteriores, y acepto que es permanente.' },
  masaje: { nombre: 'Ficha de masaje o fisioterapia', preguntas: [['¿Tienes alguna lesión o dolor? ¿Dónde?', 'texto'], ['¿Estás embarazada?', 'sino'], ['¿Tienes presión alta o algún problema del corazón?', 'sino'], ['¿Qué presión prefieres? (suave, media, fuerte)', 'texto']], consentimiento: 'La información que di es verdadera y autorizo el tratamiento. Avisaré si siento molestias durante la sesión.' },
  alergias: { nombre: 'Ficha de alergias (uñas, pestañas, color)', preguntas: [['¿Tienes alergia a algún producto (acrílico, pegamento, tinte)?', 'texto'], ['¿Te has hecho la prueba de alergia antes?', 'sino']], consentimiento: 'La información que di es verdadera y entiendo los cuidados después del servicio.' },
};
function limpiaFicha(f, tid, items) {
  if (!f || !f.id) return null; const def = fichasPara(tenant(tid), items).find(x => x.id === f.id); if (!def) return null;
  const respuestas = (def.preguntas || []).slice(0, 30).map((p, i) => ({ p: String(p.texto).slice(0, 160), r: String(f.respuestas?.[i] ?? '').slice(0, 300) }));
  const firma = typeof f.firma === 'string' && /^data:image\/png;base64,/.test(f.firma) && f.firma.length <= 90000 ? f.firma : '';
  return { id: def.id, nombre: String(def.nombre).slice(0, 80), respuestas, consentimiento: String(def.consentimiento || '').slice(0, 1200), firma, nombreFirma: String(f.nombreFirma || '').slice(0, 80), acepto: iso(new Date()) };
}
/* ===== Clases con cupos (yoga, spinning, talleres…): service.clase = { cupo, horarios: [[díaSemana 0-6, 'HH:MM', staffId]] } ===== */
export const esClase = sid => !!service(sid)?.clase?.cupo;
export const clasesDe = tid => services(tid).filter(s => s.clase?.cupo && (s.clase.horarios || []).length && !s.borrado);
export function inscritos(tid, sid, inicio, excl = null) { return activas(tid).filter(b => b.id !== excl && b.inicio === inicio && (b.items || [])[0] === sid).length; }
export function sesiones(tid, sid, fecha, staffId = null) {
  const s = service(sid); if (!s?.clase?.cupo) return []; const d = ymd(fecha);
  if ((tenant(tid).cierres || []).some(c => c.fecha === d)) return [];
  const ahora = new Date(); const min = ymd(ahora) === d ? ahora.getHours() * 60 + ahora.getMinutes() + 15 : 0;
  return (s.clase.horarios || []).filter(h => +h[0] === fecha.getDay() && (!staffId || h[2] === staffId) && toMin(h[1]) >= min && !member(h[2])?.libres?.includes(d))
    .map(h => ({ hora: h[1], staffId: h[2], cupos: Math.max(0, +s.clase.cupo - inscritos(tid, sid, `${d}T${h[1]}`)), cupo: +s.clase.cupo }))
    .filter(x => x.cupos > 0 && recursosLibres(tid, [sid], `${d}T${x.hora}`, s.dur || 60) || (x.cupos > 0 && inscritos(tid, sid, `${d}T${x.hora}`) > 0))
    .sort((a, b) => toMin(a.hora) - toMin(b.hora));
}
export function puede(m, items) { return items.every(i => !m.servicios || enLista(m.servicios, i)); }
/** Horas libres de un día. staffId null = cualquiera (devuelve también quién atiende). */
export function slots(tid, items, staffId, fecha, paso = 15, extraDur = 0) {
  const dur = items.reduce((a, i) => a + (service(i)?.dur || 0), 0) + extraDur; if (!items.length) return [];
  if (esClase(items[0])) return sesiones(tid, items[0], fecha, staffId);
  const pros = staffId ? [member(staffId)] : staff(tid).filter(m => puede(m, items)), pau = pausaDe(items);
  const ahora = new Date(); const hoy = ymd(ahora) === ymd(fecha); const min = hoy ? ahora.getHours() * 60 + ahora.getMinutes() + 30 : 0;
  const out = new Map();
  pros.forEach(m => {
    const oc = ocupado(tid, m.id, fecha); // una vez por profesional y día (antes se recalculaba en cada hora)
    horarioDe(tid, m.id, fecha).forEach(([x, y]) => {
      for (let a = Math.ceil(x / paso) * paso; a + dur <= y; a += paso) {
        if (a < min || out.has(a)) continue;
        if (!oc.some(([p, q]) => a < q && a + dur + pau > p) && recursosLibres(tid, items, `${ymd(fecha)}T${fromMin(a)}`, dur)) out.set(a, m.id);
      }
    });
  });
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map(([a, sid]) => ({ hora: fromMin(a), staffId: sid }));
}

/* ---------- métricas ---------- */
/** Venta de un día (sin impuesto), sumada una sola vez para todos los días. */
export const ventaDia = (tid, d) => cache('vd|' + tid, 'sales', () => { const m = new Map(); lista('sales', tid).forEach(v => { const k = String(v.fecha || '').slice(0, 10); m.set(k, (m.get(k) || 0) + (v.sub || 0)); }); return m; }).get(d) || 0;
export function metricas(tid, desde, hasta) {
  const bs = bookings(tid).filter(b => b.inicio >= desde && b.inicio < hasta);
  const vs = sales(tid).filter(v => v.fecha >= desde && v.fecha < hasta);
  const ingresos = vs.reduce((a, v) => a + v.sub, 0);
  const comp = bs.filter(b => b.estado === 'completada').length;
  const noshow = bs.filter(b => b.estado === 'no-show').length;
  const cancel = bs.filter(b => b.estado === 'cancelada').length;
  let cap = 0, usado = 0;
  for (let d = parse(desde + (desde.length === 10 ? 'T00:00' : '')); ymd(d) < hasta.slice(0, 10); d = addDays(d, 1))
    staff(tid).forEach(m => { horarioDe(tid, m.id, d).forEach(([x, y]) => cap += y - x); });
  bs.filter(b => b.estado !== 'cancelada').forEach(b => usado += b.dur);
  return { citas: bs.length, completadas: comp, noshow, cancel, ingresos, ticket: comp ? ingresos / comp : 0, ocupacion: cap ? Math.min(1, usado / cap) : 0 };
}

/* ---------- alta de negocio (onboarding) ---------- */
export const plantilla = tipo => (oficio(tipo).s || []).map(([cat, nombre, dur, precio]) => ({ cat, nombre, dur, precio }));
const MEMB = {
  barberia: [['Club Corte', 30, '2 cortes al mes + 10% en productos'], ['Club Corte + Barba', 45, '2 cortes + 2 barbas al mes, prioridad de agenda'], ['Club VIP', 75, 'Cortes y barbas ilimitados (1 por semana) + bebida']],
  unas: [['Manos siempre listas', 40, '2 manicures semipermanentes al mes'], ['Manos y pies', 65, '2 manicures + 1 pedicure spa al mes']],
  salon: [['Blower Club', 45, '4 blowers al mes'], ['Cabello perfecto', 85, '4 blowers + 1 hidratación profunda al mes']],
  spa: [['Calma mensual', 65, '1 masaje de 60 min al mes + 10% en productos'], ['Bienestar total', 120, '2 masajes + 1 facial al mes']],
  estetica: [['Cejas siempre', 25, '2 diseños de cejas al mes'], ['Mirada perfecta', 55, 'Cejas + lifting de pestañas cada mes']] };
export { PAISES, confPais };
export function paisDelNavegador() { try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; return Object.entries(PAISES).find(([, p]) => p.tz === tz)?.[0] || 'PA'; } catch (e) { return 'PA'; } }
export const ZONAS = { 'san francisco': [8.993, -79.505], 'costa del este': [9.012, -79.462], 'coronado': [8.534, -79.893], 'via espana': [8.999, -79.522], 'vía españa': [8.999, -79.522], 'bella vista': [8.983, -79.527], 'obarrio': [8.990, -79.517], 'el dorado': [9.007, -79.546], 'chorrera': [8.880, -79.783], 'arraijan': [8.948, -79.660], 'san miguelito': [9.033, -79.500], 'condado del rey': [9.028, -79.530], 'albrook': [8.973, -79.553], 'punta pacifica': [8.979, -79.509], 'vista alegre': [8.928, -79.700], 'david': [8.427, -82.431], 'santiago': [8.100, -80.983], 'colon': [9.359, -79.900], 'colón': [9.359, -79.900], 'chitre': [7.964, -80.429], 'boquete': [8.780, -82.441], 'penonome': [8.519, -80.357], 'las tablas': [7.765, -80.274], 'bocas': [9.340, -82.241], 'panama': [8.983, -79.519], 'panamá': [8.983, -79.519] };
export function geoDe(t) { if (t.geo) return t.geo; const z = (t.zona || '').toLowerCase(); const k = Object.keys(ZONAS).find(k => z.includes(k)); const g = ZONAS[k || 'panamá']; return [g[0] + (Math.random() - .5) * .004, g[1] + (Math.random() - .5) * .004]; }
/** distancia en km entre dos puntos [lat, lon] */
export function km(a, b) { const R = 6371, r = x => x * Math.PI / 180; const dLa = r(b[0] - a[0]), dLo = r(b[1] - a[1]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
export const TIPOS = Object.fromEntries(Object.entries(OFICIOS).map(([k, o]) => [k, o.n]));
/** Negocios de salud y asesoría: sin cupones, paquetes ni promos de ejemplo. */
export const ES_SALUD = Object.entries(OFICIOS).filter(([, o]) => o.salud || o.g === 'otros' && o.fid === false).map(([k]) => k);
const HOR = (a = '09:00', b = '19:00', dom = false) => ({ 0: dom ? [['10:00', '15:00']] : [], 1: [[a, b]], 2: [[a, b]], 3: [[a, b]], 4: [[a, b]], 5: [[a, b]], 6: [['09:00', '17:00']] });

const EXTRAS = {
  barberia: [['Diseño / rayitas', 3, 5], ['Lavado', 3, 10], ['Mascarilla negra', 6, 10], ['Cejas', 3, 5]],
  unas: [['Diseño por uña', 2, 5], ['Francés', 5, 10], ['Retiro de sistema', 8, 15], ['Parafina', 6, 10]],
  salon: [['Plancha adicional', 8, 15], ['Ampolla', 10, 5], ['Lavado especial', 5, 10], ['Ondas', 10, 15]],
  spa: [['Aromaterapia', 8, 0], ['Piedras calientes', 12, 15], ['Exfoliación de pies', 10, 15]],
  estetica: [['Tinte de cejas', 8, 10], ['Henna', 10, 10], ['Mascarilla calmante', 6, 10]] };
const PRODUCTOS = {
  barberia: [['Cera mate', 14, 18], ['Aceite para barba', 16, 12], ['Shampoo de barba', 12, 10], ['Pomada brillo', 13, 6], ['Peine de madera', 6, 25]],
  unas: [['Aceite de cutícula', 8, 20], ['Crema de manos', 10, 14], ['Lima profesional', 4, 30], ['Top coat', 9, 3]],
  salon: [['Shampoo sin sal', 18, 15], ['Mascarilla reparadora', 22, 9], ['Protector térmico', 16, 11], ['Sérum de puntas', 20, 4]],
  spa: [['Aceite de masaje', 18, 10], ['Vela aromática', 15, 8], ['Crema corporal', 20, 12]],
  estetica: [['Sérum de pestañas', 28, 7], ['Gel de cejas', 12, 10], ['Desmaquillante', 14, 9]] };
export const estiloDe = tipo => oficio(tipo).estilo || 'claro';
export function crearNegocio({ nombre, tipo = 'barberia', zona = '', color = '#FF7A59', color2 = '#FFB547', tel = '', equipo = ['Ana', 'Luis'], plan = 'Básico', demo = false, inst = 'propia', servicios = null, estilo = '', ref = '', pais = 'PA', modo = '', fid = null, conFicha = false }) {
  const O = oficio(tipo), md = modo || O.modo || 'citas', citas = md !== 'fidelidad'; const tid = uid('t'); const cp = confPais({ pais }); const invitacion = [...crypto.getRandomValues(new Uint8Array(6))].map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
  let slug = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'negocio';
  while (tenant(slug)) slug += '-' + Math.floor(Math.random() * 9);
  const anio = new Date().getFullYear();
  const t = { id: tid, slug, invitacion, nombre, tipo, zona, color, color2, tel, plan, pais: cp.codigo, tz: cp.tz, moneda: cp.moneda, impuesto: { nombre: cp.impuesto, tasa: cp.tasa }, estilo: estilo || estiloDe(tipo), estado: 'activo', creado: iso(new Date()), demo, ref: ref ? String(ref).toUpperCase() : '',
    cobro: demo ? null : (() => { const mg = !!(ref && aliado(ref)); const f = inst === 'propia' ? ymd(addDays(new Date(), PRUEBA_DIAS + (mg ? 30 : 0))) : ''; return { alta: ymd(new Date()), inst, instPagada: '', proximo: f, prueba: f, mesGratis: mg, avisos: {} }; })(),
    horario: HOR(), deposito: { activo: !!demo && citas, modo: O.dep?.[0] || 'opcional', tipo: 'fijo', monto: O.dep?.[1] || 5, pct: 20, a: 'todos', metodos: ['Yappy', 'Tarjeta'] }, politica: !citas ? '' : `Puedes cancelar o cambiar gratis hasta ${O.h >= 48 ? O.h / 24 + ' días' : (O.h || 4) + (O.h === 1 ? ' hora' : ' horas')} antes.`, cancelHoras: O.h || 4, modo: md,
    fidelidad: { activa: fid?.activa ?? (O.fid !== false || !citas), meta: +(fid?.meta || O.p?.[0] || 10), premio: fid?.premio || O.p?.[1] || 'Servicio gratis', regalo: +(fid?.regalo ?? (citas ? 2 : O.p?.[2] ?? 1)), sello: 'logo', fondo: 'marca', ...(O.por ? { por: O.por } : {}), ...(fid?.revisada ? { revisada: true } : {}) }, referidos: { activo: O.fid !== false && citas, pct: 10, sellos: 1 }, avisos: { h24: true, antes: 120, gracias: true, tetoca: O.toca || 21 },
    ...(conFicha && O.f ? { fichas: [fichaDeOficio(tipo)] } : {}),
    sucursales: [{ id: 'principal', nombre: zona ? zona.split(',')[0] : 'Principal', dir: zona }], fila: citas && !O.salud && O.g !== 'otros', idiomas: ['es', 'en'],
    cierres: [{ fecha: `${anio}-12-25`, motivo: 'Navidad' }, { fecha: `${anio + 1}-01-01`, motivo: 'Año Nuevo' }],
    /* En un negocio real nada se vende sin que el dueño lo encienda: extras y productos los agrega él; membresías, paquete y cupón quedan como sugerencias apagadas. */
    extras: (demo ? EXTRAS[tipo] || [] : []).map(([n, p, d]) => ({ id: uid('e'), nombre: n, precio: p, dur: d })),
    membresias: (MEMB[tipo] || []).map(([n, p, i]) => ({ id: uid('mb'), nombre: n, precio: p, incluye: i, activa: !!demo })),
    lema: O.lema || 'Reserva en segundos.' };
  t.geo = geoDe(t); t.geoAprox = true; // centro del barrio: sirve para el mapa general, no para llevar a un cliente
  db.tenants.push(t);
  const lista = !citas ? [] : servicios && servicios.length ? servicios.map(x => [x.cat || 'Servicios', x.nombre, +x.dur || 30, +x.precio || 0]) : O.s || [];
  const sids = lista.map(([cat, n, dur, precio], orden) => { const s = { id: uid('s'), tid, orden, cat, nombre: n, dur, precio, desde: false, precios: {} }; db.services.push(s); return s.id; });
  const colores = ['#FF7A59', '#7C5CFF', '#2EC5FF', '#3DDC97', '#FFB547', '#FF5C8A'];
  equipo.filter(Boolean).forEach((n, i) => db.staff.push({ id: uid('m'), tid, nombre: n, rol: i === 0 ? 'Dueño(a) · ' + (TIPOS[tipo] || '') : 'Profesional', color: colores[i % colores.length], pin: demo ? String(1111 * ((i % 9) + 1)).slice(0, 4) : String(1000 + Math.floor(Math.random() * 9000)), servicios: null, comision: 40, bloqueos: [], libres: [], sucursal: 'principal', bio: '', estadoFila: 'disponible' }));
  if (!demo && !citas) (servicios || []).filter(x => x.nombre).forEach(x => db.products.push({ id: uid('p'), tid, nombre: x.nombre, precio: +x.precio || 0, stock: 999, minimo: 0, costo: 0, vendidos: 0 }));
  if (demo) (PRODUCTOS[tipo] || (O.m || []).map(([n, p]) => [n, p, 50])).forEach(([n, p, st]) => db.products.push({ id: uid('p'), tid, nombre: n, precio: p, stock: st, minimo: 5, costo: +(p * 0.45).toFixed(2), vendidos: 0 }));
  if (!ES_SALUD.includes(tipo)) db.coupons.push({ id: uid('u'), tid, codigo: 'BIENVENIDA10', tipo: 'pct', valor: 10, activo: !!demo, usos: 0, max: 0, vence: '', nota: 'Primera visita' });
  if (sids.length && ![...ES_SALUD, 'tatuajes', 'taller', 'veterinaria'].includes(tipo)) db.packages.push({ id: uid('k'), tid, nombre: '5 visitas de ' + (db.services.find(x => x.id === sids[0])?.nombre || 'servicio'), servicio: sids[0], sesiones: 5, precio: +((db.services.find(x => x.id === sids[0])?.precio || 10) * 4.5).toFixed(2), dias: 120, activo: !!demo });
  if (!demo) { msg('glow', { canal: 'Panel', estado: 'entregado', tipo: 'Nuevo salón', texto: `${nombre} (${zona || tipo}) creó su app${t.ref ? ' con el link de ' + (aliado(t.ref)?.nombre || t.ref) : ''} y empezó sus ${PRUEBA_DIAS} días gratis.` });
    if (t.ref && aliado(t.ref)) msg('aliado:' + aliado(t.ref).codigo, { canal: 'WhatsApp', para: 'aliado', tipo: 'Nuevo registro', texto: `🙌 ${nombre} creó su app con tu link. Cuando pague su primer mes, tu comisión queda confirmada.` }); }
  save(); return t;
}


/* ---------- Salones de Wander como vitrina (King y Wanda) ----------
   Copia de sus apps actuales (servicios, precios, equipo, horarios). Son negocios de ejemplo (demo): nadie reserva
   de verdad aquí y no se le escribe al salón real; sirven para enseñarle Glow a otros dueños con salones reales. */
function vitrinaNegocio({ slug, nombre, tipo, zona, color, color2, plan, geo, politica, lema, ramas }) {
  const servicios = []; const vistos = new Set();
  ramas.forEach(r => r.datos.servicios.forEach(x => { if (!vistos.has(x.id)) { vistos.add(x.id); servicios.push(x); } }));
  const equipo = ramas.flatMap(r => r.datos.equipo.map(m => m.nombre));
  const t = crearNegocioSeed({ nombre, tipo, zona, color, color2, equipo, plan, servicios: servicios.map(x => ({ cat: x.cat, nombre: x.nombre, dur: x.dur, precio: x.precio })) }, slug);
  const svs = db.services.filter(x => x.tid === t.id); const mapa = {};
  servicios.forEach((x, i) => { mapa[x.id] = svs[i].id; svs[i].desde = !!x.desde; });
  const ms = db.staff.filter(m => m.tid === t.id); let k = 0;
  ramas.forEach(r => r.datos.equipo.forEach(e => { const m = ms[k++]; if (!m) return;
    m.rol = e.rol || 'Profesional'; m.horario = r.datos.horario[e.id] || null; if (ramas.length > 1) m.sucursal = r.id;
    const sk = r.datos.skills?.[e.id]; m.servicios = sk && sk.length ? sk.map(id => mapa[id]).filter(Boolean) : null; }));
  // horario del negocio: desde el que abre primero hasta el que cierra último, cada día
  const H = {}; for (let d = 0; d < 7; d++) { const rs = ms.map(m => m.horario?.[d]?.[0]).filter(Boolean); H[d] = rs.length ? [[rs.map(x => x[0]).sort()[0], rs.map(x => x[1]).sort().slice(-1)[0]]] : []; }
  Object.assign(t, { horario: H, geo, politica, lema, tel: '', vitrina: true, sucursales: ramas.map(r => ({ id: ramas.length > 1 ? r.id : 'principal', nombre: r.nombre, dir: r.dir })) });
  historia(t.id, { clientes: 45, desde: -6 });
  db.reviews = db.reviews.filter(r => r.tid !== t.id); // sin reseñas inventadas: son salones reales
  return t;
}
export function seedVitrina() {
  if (db.tenants.some(t => t.vitrina)) return;
  vitrinaNegocio({ slug: 'king-barbershop', nombre: 'King Barber Shop & Salon', tipo: 'barberia', zona: 'Coronado y Vía España, Panamá', color: '#151515', color2: '#F2C230', plan: 'Business', geo: [8.5287, -79.9006],
    politica: 'Cambios y cancelaciones sin costo hasta 2 horas antes. 15 minutos de tolerancia al llegar.', lema: 'Barbería, uñas y salón en Coronado y Vía España.',
    ramas: [{ id: 'coronado', nombre: 'Coronado', dir: 'Plaza del Supermercado Rey, planta baja, Coronado', datos: VIT.king.coronado }, { id: 'via', nombre: 'Vía España', dir: 'Calle Ricardo Arias, Edificio Esparta, Local 7, frente a la Iglesia del Carmen', datos: VIT.king.via }] });
  vitrinaNegocio({ slug: 'wanda-coronado', nombre: 'Wanda Fashion Salon · Coronado', tipo: 'salon', zona: 'Coronado, Panamá', color: '#1A1A1A', color2: '#E9D8C4', plan: 'Pro', geo: [8.5275, -79.8979],
    politica: 'Puedes cambiar o cancelar tu cita gratis hasta 2 horas antes.', lema: 'Tu salón de confianza en Coronado.',
    ramas: [{ id: 'principal', nombre: 'Coronado', dir: VIT.wanda.coronado.dir, datos: VIT.wanda.coronado }] });
  vitrinaNegocio({ slug: 'wanda-vista-alegre', nombre: 'Wanda Fashion Salon · Vista Alegre', tipo: 'salon', zona: 'Vista Alegre, Panamá Oeste', color: '#1A1A1A', color2: '#E9D8C4', plan: 'Pro', geo: [8.9330, -79.6620],
    politica: 'Puedes cambiar o cancelar tu cita gratis hasta 2 horas antes.', lema: 'Más de 30 años en el West.',
    ramas: [{ id: 'principal', nombre: 'Vista Alegre', dir: VIT.wanda.va.dir, datos: VIT.wanda.va }] });
  save();
}

/* ---------- datos de ejemplo ---------- */
function seed() {
  db = { v: 4, tenants: [], services: [], staff: [], clients: [], bookings: [], sales: [], waitlist: [], reviews: [], offers: [], coupons: [], giftcards: [], products: [], packages: [], cpackages: [], expenses: [], queue: [], outbox: [], promos: [], vouchers: [] };
  const a = crearNegocioSeed({ nombre: 'Barbería Ejemplo', tipo: 'barberia', zona: 'San Francisco, Panamá', color: '#FF7A59', color2: '#FFB547', equipo: ['Carlos', 'Andrés', 'Kevin'], plan: 'Pro' }, 'barberia-ejemplo');
  const b = crearNegocioSeed({ nombre: 'Nails Studio Ejemplo', tipo: 'unas', zona: 'Costa del Este, Panamá', color: '#FF5C8A', color2: '#FFB3C7', equipo: ['Valentina', 'Sofía'], plan: 'Básico' }, 'nails-ejemplo');
  const c = crearNegocioSeed({ nombre: 'Spa Ejemplo', tipo: 'spa', zona: 'Coronado, Panamá', color: '#3DDC97', color2: '#B8F5D9', equipo: ['Mariela', 'José'], plan: 'Pro' }, 'spa-ejemplo');
  // cada negocio con lo suyo: precios por profesional, ofertas, regalos, gastos, sucursales
  const BIOS = ['Más de 10 años de experiencia. Especialista en fades y diseño.', 'Detallista y puntual. Barba perfecta con toalla caliente.', 'Cortes modernos y para niños. Paciencia de oro.', 'Artista del color y las uñas esculpidas.', 'Manos suaves, masajes que se sienten.'];
  [a, b, c].forEach((t, k) => {
    const ms = db.staff.filter(m => m.tid === t.id); ms.forEach((m, i) => m.bio = BIOS[(i + k) % BIOS.length]);
    db.services.filter(s => s.tid === t.id).forEach(s => { s.precios = { [ms[0].id]: s.precio + (t.tipo === 'spa' ? 10 : 3) }; });
    const sv = db.services.filter(s => s.tid === t.id);
    db.offers.push({ id: uid('f'), tid: t.id, titulo: 'Martes de ' + sv[1].nombre.toLowerCase(), desc: '20% de descuento en ' + sv[1].nombre + ' todos los martes de diciembre.', tipo: 'pct', valor: 20, servicios: [sv[1].id], dias: [2], vence: ymd(addDays(new Date(), 30)), activa: true });
    db.offers.push({ id: uid('f'), tid: t.id, titulo: 'Combo navideño', desc: '$5 menos en ' + sv[sv.length - 3].nombre + ' hasta el 24.', tipo: 'monto', valor: 5, servicios: [sv[sv.length - 3].id], vence: ymd(addDays(new Date(), 26)), activa: true });
    db.coupons.push({ id: uid('u'), tid: t.id, codigo: 'NAVIDAD', tipo: 'monto', valor: 3, activo: true, usos: 4, max: 50, vence: ymd(addDays(new Date(), 30)), nota: 'Campaña de diciembre' });
    [['Ana Ríos', 'Para mamá', 40, 25], ['Luis Vega', 'Cumpleaños de Pedro', 25, 25]].forEach(([de, para, m, sal]) => db.giftcards.push({ id: uid('g'), tid: t.id, codigo: 'REGALO-' + Math.random().toString(36).slice(2, 6).toUpperCase(), monto: m, saldo: sal, de, para, tel: '', creado: iso(addDays(new Date(), -10)) }));
    [['Alquiler del local', 'Fijo', 900, -27], ['Luz y agua', 'Fijo', 140, -20], ['Productos (proveedor)', 'Insumos', 260, -12], ['Publicidad Instagram', 'Marketing', 60, -6], ['Limpieza', 'Insumos', 35, -2]].forEach(([c2, cat, m, d]) => db.expenses.push({ id: uid('x'), tid: t.id, concepto: c2, cat, monto: m, fecha: ymd(addDays(new Date(), d)) }));
  });
  a.sucursales = [{ id: 'principal', nombre: 'San Francisco', dir: 'Calle 74, San Francisco' }, { id: 'costa', nombre: 'Costa del Este', dir: 'Av. Centenario, Costa del Este' }];
  db.staff.filter(m => m.tid === a.id)[2].sucursal = 'costa';
  [a, b, c].forEach(t => historia(t.id));
  [a, b, c].forEach(t => seedPromos(db, t));
  [a, b, c].forEach(t => seedPremios(db, t));
  seedExtra(db);
  try { seedReferidos(db); db.refV1 = 1; } catch (e) { console.warn(e); }
  [a, b, c].forEach(t => db.clients.filter(c2 => c2.tid === t.id).slice(0, 7).forEach((c2, i) => { if (t.membresias[i % 2]) c2.membresia = t.membresias[i % 2].nombre; }));
  return db;
}
/* más negocios de ejemplo (livianos) para que el buscador de Glow se vea real */
const EXTRA = [
  ['Barbería El Clásico', 'barberia', 'Bella Vista, Panamá', [8.9842, -79.5269], '#C8202F', '#F2C14E', ['Luis', 'Pedro']],
  ['The Fade Lab', 'barberia', 'Costa del Este, Panamá', [9.0128, -79.4655], '#111827', '#9CA3AF', ['Jhon', 'Alex', 'Rey']],
  ['Studio Nails Obarrio', 'unas', 'Obarrio, Panamá', [8.9903, -79.5182], '#E0218A', '#FF9ACB', ['Daniela', 'Karla']],
  ['Glam Uñas', 'unas', 'El Dorado, Panamá', [9.0071, -79.5462], '#9B5DE5', '#F15BB5', ['Yesenia']],
  ['Salón Aurora', 'salon', 'San Francisco, Panamá', [8.9951, -79.5031], '#B8860B', '#F5D77A', ['Aurora', 'Nicole', 'Fran']],
  ['Bella Donna Salón', 'salon', 'Vía España, Panamá', [8.9996, -79.5228], '#D4547A', '#F7C6D3', ['Rosa', 'Lili']],
  ['Oasis Spa', 'spa', 'Costa del Este, Panamá', [9.0102, -79.4598], '#2A9D8F', '#A8E6CF', ['Mónica', 'Ernesto']],
  ['Piel Estética', 'estetica', 'Obarrio, Panamá', [8.9889, -79.5151], '#6C63FF', '#C7C3FF', ['Dra. Vega', 'Iris']],
  ['Barber Club Coronado', 'barberia', 'Coronado, Panamá', [8.5352, -79.8957], '#0F766E', '#5EEAD4', ['Iván', 'Didier']],
  ['Brisa Nails Coronado', 'unas', 'Coronado, Panamá', [8.5296, -79.9011], '#F472B6', '#FBCFE8', ['Mayra', 'Leidy']],
  ['Salón Marea', 'salon', 'Coronado, Panamá', [8.5401, -79.8889], '#0EA5E9', '#BAE6FD', ['Gisela', 'Tania']],
  ['Chame Barber Studio', 'barberia', 'Chame, Panamá', [8.5762, -79.8853], '#7C2D12', '#FDBA74', ['Rolando']],
  ['Spa Arena San Carlos', 'spa', 'San Carlos, Panamá', [8.4889, -79.9563], '#A16207', '#FDE68A', ['Elena', 'Ruth']],
  ['Glow Lab Estética', 'estetica', 'Coronado, Panamá', [8.5331, -79.8935], '#BE185D', '#F9A8D4', ['Dra. Pinzón']],
  ['Barbería Chiricana', 'barberia', 'David, Chiriquí', [8.4273, -82.4308], '#1E3A8A', '#93C5FD', ['Yeison', 'Abdiel']],
  ['Santiago Nails & Spa', 'unas', 'Santiago, Veraguas', [8.1003, -80.9834], '#9D174D', '#FBCFE8', ['Ilka']],
];
const TXT_R = ['Excelente atención, súper puntuales.', 'Me encantó, reservé en segundos.', 'El mejor de la zona. 10/10', 'Muy limpio y amables.', 'Siempre salgo feliz.', 'Buen ambiente y buena música.', 'Precio justo por la calidad.', 'Reservar por la app es facilísimo.'];
export function seedExtra(dbx) {
  const prev = db; db = dbx;
  EXTRA.forEach(([nombre, tipo, zona, geo, color, color2, equipo], k) => {
    const slug = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (dbx.tenants.some(t => t.slug === slug)) return;
    const t = crearNegocio({ nombre, tipo, zona, color, color2, equipo, plan: ['Básico', 'Pro', 'Pro', 'Business', 'Personal'][k % 5], demo: true }); t.slug = slug; t.demo = true; t.extra = true; t.geo = geo;
    const ms = dbx.staff.filter(m => m.tid === t.id); const n = 4 + (k * 7) % 9;
    for (let i = 0; i < n; i++) { const c = { id: uid('c'), tid: t.id, nombre: NOM[(i * 5 + k) % NOM.length] + ' ' + APE[(i * 3 + k) % APE.length], tel: '+507 6' + String(100 + rnd(899)) + '-' + String(1000 + rnd(8999)), creado: iso(addDays(new Date(), -60 - i)), sellos: rnd(8) };
      dbx.clients.push(c); dbx.reviews.push({ id: uid('r'), tid: t.id, staffId: ms[i % ms.length]?.id, cid: c.id, estrellas: (i + k) % 5 === 4 ? 4 : 5, texto: TXT_R[(i + k) % TXT_R.length], fecha: iso(addDays(new Date(), -i * 4 - 1)) }); }
    if (k % 3 !== 1) seedPromos(dbx, t);
    if (k === 1 || k === 6) t.destacado = { hasta: ymd(addDays(new Date(), 5 + k)), plan: 'Semana' };
  });
  db = prev;
}
function crearNegocioSeed(o, slug) { const t = crearNegocio({ ...o, demo: true }); t.slug = slug; t.demo = true; return t; }
const NOM = ['María', 'José', 'Ana', 'Luis', 'Carmen', 'Jorge', 'Gabriela', 'Ricardo', 'Paola', 'Daniel', 'Valeria', 'Andrés', 'Lucía', 'Fernando', 'Isabel', 'Miguel', 'Sara', 'Diego', 'Natalia', 'Roberto', 'Camila', 'Kevin', 'Yariela', 'Eduardo', 'Melissa', 'Óscar', 'Daniela', 'Alexis', 'Katherine', 'Iván'];
const APE = ['González', 'Rodríguez', 'Pérez', 'Castillo', 'Díaz', 'Herrera', 'Ríos', 'Vega', 'Moreno', 'Ortiz', 'Núñez', 'Batista', 'Samaniego', 'Quintero', 'Arosemena', 'Chen', 'Barría', 'Pinzón', 'Jaén', 'Méndez', 'Sánchez', 'De León', 'Tejada', 'Cedeño'];
function rnd(n) { return Math.floor(Math.random() * n); }
function historia(tid, { clientes = 260, desde = -90 } = {}) {
  // 260 clientes (ejemplo): unos fieles, muchos ocasionales y algunos que dejaron de venir
  const cs = Array.from({ length: clientes }, (_, i) => { const c = { id: uid('c'), tid, nombre: NOM[rnd(NOM.length)] + ' ' + APE[rnd(APE.length)], tel: '+507 6' + (100 + rnd(899)) + '-' + (1000 + rnd(8999)), email: '', creado: iso(addDays(new Date(), -150 + rnd(60))), sellos: 0, premios: 0, notas: i % 9 === 0 ? 'Prefiere la mañana.' : i % 13 === 0 ? 'Le gusta conversar poco.' : '', cumple: `19${80 + rnd(20)}-${pad(1 + rnd(12))}-${pad(1 + rnd(28))}`, perfil: i < 40 ? 'fiel' : i < 200 ? 'normal' : 'perdido' }; db.clients.push(c); return c; });
  const peso = cs.map(c => c.perfil === 'fiel' ? 2.6 : c.perfil === 'normal' ? 1 : 1.2); const tot = peso.reduce((a, b) => a + b, 0);
  const elegir = d => { for (let k = 0; k < 6; k++) { let r = Math.random() * tot, i = 0; while ((r -= peso[i]) > 0) i++; const c = cs[i]; if (c.perfil === 'perdido' && d > -55) continue; return c; } return cs[rnd(Math.min(200, cs.length))]; };
  const svs = db.services.filter(s => s.tid === tid); const ms = db.staff.filter(s => s.tid === tid);
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0); const ahoraMin = new Date().getHours() * 60 + new Date().getMinutes();
  for (let d = desde; d <= 10; d++) {
    const dia = addDays(hoy, d); const dow = dia.getDay(); const t = db.tenants.find(x => x.id === tid);
    const h = t.horario[dow]; if (!h || !h.length) continue;
    const fin_sem = dow === 5 || dow === 6 ? 0.12 : 0;
    ms.forEach(m => {
      const hm = (m.horario && m.horario[dow]) || h; if (!hm || !hm.length) return; // cada profesional con su horario y su día libre
      const svm = m.servicios ? svs.filter(x => m.servicios.includes(x.id)) : svs; if (!svm.length) return;
      let cur = toMin(hm[0][0]) + rnd(3) * 15; const fin = toMin(hm[0][1]);
      const prob = (d < 0 ? 0.42 : d === 0 ? 0.48 : Math.max(0.08, 0.36 - d * 0.03)) + fin_sem;
      while (cur < fin - 30) {
        if (Math.random() < prob) {
          const s = svm[rnd(svm.length)]; if (cur + s.dur > fin) break;
          const c = elegir(d); const inicio = `${ymd(dia)}T${fromMin(cur)}`;
          const pasado = d < 0 || (d === 0 && cur + s.dur < ahoraMin);
          const r = Math.random(); const est = pasado ? (r < 0.88 ? 'completada' : r < 0.94 ? 'no-show' : 'cancelada') : 'confirmada';
          const b = { id: uid('b'), tid, cid: c.id, items: [s.id], staffId: m.id, inicio, dur: s.dur, total: s.precio, estado: est, origen: ['app', 'app', 'instagram', 'whatsapp', 'google', 'recepción'][rnd(6)], nota: '', pago: { deposito: 0, pagado: est === 'completada' ? s.precio : 0, metodo: est === 'completada' ? ['Yappy', 'Yappy', 'Tarjeta', 'Efectivo'][rnd(4)] : '' }, creado: iso(addDays(dia, -rnd(5))), codigo: 'EJ-' + rnd(9999) };
          db.bookings.push(b);
          if (est === 'completada') { c.sellos = (c.sellos + 1) % 10; const it = +(s.precio * ITBMS).toFixed(2); const pr = rnd(4) ? 0 : 1 + rnd(3); db.sales.push({ id: uid('v'), tid, bid: b.id, cid: c.id, servicios: s.precio, productos: [], staffId: m.id, fecha: inicio, sub: s.precio, itbms: it, propina: pr, total: +(s.precio + it + pr).toFixed(2), cobrado: +(s.precio + it + pr).toFixed(2), metodo: b.pago.metodo }); }
          cur += s.dur + (rnd(3) ? 0 : 15);
        } else cur += 30;
      }
    });
  }
  ['Excelente atención, súper puntuales.', 'Me encantó, reservé en segundos.', 'El mejor de la zona. 10/10', 'Muy limpio y amables.', 'Siempre salgo feliz, recomendadísimo.', 'Rápido y sin esperar, como debe ser.', 'Me recordaron la cita y llegué a tiempo 🙌', 'Buen ambiente y buena música.', 'Precio justo por la calidad.'].forEach((txt, i) => db.reviews.push({ id: uid('r'), tid, staffId: ms[i % ms.length].id, cid: cs[i].id, estrellas: i % 4 === 3 ? 4 : 5, texto: txt, fecha: iso(addDays(new Date(), -i * 3)) }));
}

/* ================= GLOW COMO NEGOCIO: cobros a los salones, aliados y comisiones ================= */
/* Precios de Glow (desde el 1 de enero de 2027). Mensualidad sin contrato de permanencia.
   Instalación opcional: por tu cuenta (gratis), Express (remota) o Completa (presencial con material impreso y reel).
   Pago anual = 10 meses: Personal y Básico traen la Express incluida; Pro y Business, la Completa. */
export const PLANES = [
  { k: 'Personal', p: 25, pros: 1, wa: 150, camp: 0, d: 'Para barberos y estilistas que trabajan solos' },
  { k: 'Básico', p: 49, pros: 5, wa: 300, camp: 0, d: 'Para llenar la agenda de tu local' },
  { k: 'Pro', p: 79, pros: 12, wa: 800, camp: 100, d: 'Tu negocio agenda y vende solo, con IA' },
  { k: 'Business', p: 119, pros: 0, wa: 2000, camp: 400, d: 'Para varias sucursales y equipos grandes' },
];
/* Lo que incluye cada plan (igual que la tabla "Compara los planes" de la página principal).
   Cada función dice el plan mínimo que la incluye. tiene(t, 'caja') → true/false. */
const RANGO = { Personal: 0, 'Básico': 1, Pro: 2, Business: 3 };
export const FUNCION = {
  caja: ['Básico', 'Caja con ITBMS, productos, gastos y cierre del día'], recepcion: ['Básico', 'Recepción y agenda por profesional'], equipo_app: ['Básico', 'App del equipo con PIN y comisiones'],
  fila: ['Básico', 'Fila sin cita y lista de espera'], tv: ['Básico', 'Pantalla para la TV de recepción'], promos: ['Básico', 'Promociones, cupones y tarjetas de regalo'], disenos: ['Básico', 'Catálogo de diseños de uñas'],
  abono: ['Básico', 'Abono para separar la cita'], asistente: ['Pro', 'Asistente con IA en WhatsApp, Instagram y Facebook'], campanas: ['Pro', 'Campañas automáticas'], paquetes: ['Pro', 'Paquetes prepago y membresías'],
  reportes: ['Pro', 'Reportes por profesional, servicio y canal'], marketing: ['Pro', 'Marketing y campañas'],
};
export const rango = plan => RANGO[plan] ?? 1;
export const tiene = (t, f) => !!t && (!FUNCION[f] || rango(t.plan) >= rango(FUNCION[f][0]));
export const planPara = f => FUNCION[f]?.[0] || 'Básico';
export const limitePros = t => (PLANES.find(p => p.k === t?.plan)?.pros) || Infinity;
export const limiteSucursales = t => t?.plan === 'Business' ? 3 : 1;
/** ¿Cabe el negocio en otro plan? Si tiene más profesionales o sucursales de las que ese plan incluye, dice qué sobra (Max, 11 dic). */
export function cabeEnPlan(t, plan) {
  const n = { ...t, plan }; const pros = staff(t.id).length, lp = limitePros(n), suc = (t.sucursales || []).length, ls = limiteSucursales(n);
  if (pros > lp) return { ok: false, txt: `${plan} incluye hasta ${lp} profesional${lp > 1 ? 'es' : ''} y tienes ${pros}. Quita ${pros - lp} en Equipo antes de cambiar.` };
  if (suc > ls) return { ok: false, txt: `${plan} incluye ${ls} sucursal${ls > 1 ? 'es' : ''} y tienes ${suc}. Escríbenos por WhatsApp para quitar ${suc - ls > 1 ? "las que sobran" : "una"} antes de cambiar.` };
  return { ok: true, txt: '' };
}
export const INSTALACION = { propia: 0, express: 99, completa: 249 };
export const INST_NOMBRE = { propia: 'Por tu cuenta', express: 'Express', completa: 'Completa' };
export const PRECIOS = { instalacion: INSTALACION.completa, express: INSTALACION.express, Personal: 25, 'Básico': 49, Pro: 79, Business: 119 };
export const PRUEBA_DIAS = 15;
export const PROMO = { pct: 25, planes: ['Pro', 'Business'], hasta: '2027-02-28' };
export const COMISION_PCT = 100; // vendedores y aliados: 100% del primer mes que pague el salón…
export const COMISION_REC = 10, COMISION_MESES = 12; // …y 10% de cada mes siguiente, durante 12 meses, mientras siga pagando
export const anual = plan => (PRECIOS[plan] || 49) * 10;
export const instIncluida = plan => ['Pro', 'Business'].includes(plan) ? 'completa' : 'express';
/** Precio del primer mes pagado, con la promo de lanzamiento si aplica. */
/** Primer mes pagado: precio normal, o mitad de precio si Glow se lo dio como oferta de cierre (cobro.mitad). */
/** Mensualidad del negocio: el precio de su plan, o el precio especial que Glow le fijó (cobro.precioEspecial, todo incluido). */
export const mensualidad = t => Number(t?.cobro?.precioEspecial) > 0 ? Number(t.cobro.precioEspecial) : (PRECIOS[t?.plan] || 49);
export const primerMes = t => { const base = mensualidad(t); const m = t?.cobro?.mitad && !(Number(t?.cobro?.precioEspecial) > 0) ? Math.round(base * 50) / 100 : base; const cr = Number(t?.cobro?.credito) || 0; return cr > 0 && !t?.cobro?.pagos ? Math.max(1, Math.round((m - cr) * 100) / 100) : m; };
/** Registros nuevos: para empezar los 15 días gratis se verifica la tarjeta ($1 que se descuenta del primer mes) o se paga el primer mes. */
export const faltaTarjeta = t => !!(t?.cobro?.requiereTarjeta && !t.cobro.verificada && !t.cobro.pagos && !t.demo);
/** Lo que el negocio le debe pagar ahora a Glow (o el concepto pedido): { concepto, monto, txt }. */
export function porPagarGlow(t, concepto = '') { const c = t?.cobro || { inst: 'propia' };
  const inst = concepto ? concepto === 'instalacion' : (!c.instPagada && cuotaInst(t) > 0);
  return inst ? { concepto: 'instalacion', monto: cuotaInst(t), txt: 'Instalación ' + INST_NOMBRE[c.inst || 'propia'] } : { concepto: 'mensualidad', monto: c.pagos ? mensualidad(t) : primerMes(t), txt: 'Mensualidad plan ' + t.plan }; }
/* Capacitación: se agenda al terminar el pago. Express y "por tu cuenta" = videollamada; Completa = visita al local (instalación + capacitación).
   Horario de Glow: lunes a sábado, 9 a. m. a 5 p. m., bloques de 1 hora, desde mañana y por 10 días. Una capacitación por hora. */
export function horasCapacitacion(dias = 10) {
  const ocup = new Set(db.tenants.filter(x => x.capacitacion?.fecha).map(x => x.capacitacion.fecha + 'T' + x.capacitacion.hora));
  const out = [];
  for (let i = 1; out.length < dias && i < dias + 6; i++) { const d = addDays(new Date(), i); if (d.getDay() === 0) continue; const f = ymd(d);
    out.push({ fecha: f, horas: ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'].filter(h => !ocup.has(f + 'T' + h)) }); }
  return out;
}
export const modoCapacitacion = t => (t?.cobro?.inst || 'completa') === 'completa' ? 'En tu local' : 'Videollamada';
export function agendarCapacitacion(tid, { fecha, hora }) {
  const t = tenant(tid); if (!t || !fecha || !hora) return; const modo = modoCapacitacion(t);
  put('tenants', { id: tid, capacitacion: { fecha, hora, modo, agendada: iso(new Date()) } });
  const cuando = `${fechaTxt(fecha)} a las ${hora}`;
  msgGlow('glow', { tipo: 'Capacitación agendada', texto: `${t.nombre}: ${modo.toLowerCase()} el ${cuando}.` });
  msg(tid, { canal: 'Panel', estado: 'entregado', para: 'dueno', tipo: 'Capacitación', texto: `Tu capacitación quedó para el ${cuando} (${modo.toLowerCase()}).` });
  if (t.tel) msg(tid, { canal: 'WhatsApp', para: 'dueno', tipo: 'Capacitación agendada', tel: t.tel, texto: `📅 Listo, ${t.nombre}: tu capacitación de Glow es el ${cuando} (${modo.toLowerCase()}). ${modo === 'En tu local' ? 'Te visitamos con el material para tu local.' : 'Te mandamos el link de la videollamada el día antes.'} Ten a mano tu lista de servicios, precios y horarios.` });
}
/** Link de pago que Glow le manda al negocio por WhatsApp (en la versión real lo genera Tilopay). */
/** Link corto del negocio: somosglowapp.com/<slug> en el dominio real; en la demo o en pruebas, el link de siempre. */
export const linkSalon = slug => (typeof location === 'undefined' || /(^|\.)somosglowapp\.com$/.test(location.hostname) || /github\.io$/.test(location.hostname)) ? `https://somosglowapp.com/${slug}` : `${location.href.split('#')[0]}#/s/${slug}`;
export const linkPagoGlow = (t, concepto) => (typeof location !== 'undefined' ? location.href.split('#')[0] : 'https://somosglowapp.com/plataforma/') + '#/pagar/' + t.slug + (concepto ? '?c=' + concepto : '');
export const cuotaInst = t => INSTALACION[t?.cobro?.inst || 'propia'] ?? 0;
export const aliados = () => db.aliados.filter(a => !a.borrado);
export const aliado = cod => db.aliados.find(a => a.codigo.toUpperCase() === String(cod || '').toUpperCase());
export const chats = tid => of('chats', tid);
export const chat = id => db.chats.find(c => c.id === id);
export const saveChat = c => put('chats', c);
export const pagos = tid => tid ? db.pagos.filter(p => p.tid === tid) : db.pagos;
export const comisiones = cod => cod ? db.comisiones.filter(c => c.aliado === cod) : db.comisiones;
export const saveAliado = a => { const prev = a.id ? db.aliados.find(x => x.id === a.id) : null; return put('aliados', { id: a.id || uid('al'), creado: iso(new Date()), bonos: [[10, 100], [25, 300], [50, 750]], invitacion: prev?.invitacion || Math.random().toString(36).slice(2, 8).toUpperCase(), ...a }); };
export const BONOS_DEF = [[10, 100], [25, 300], [50, 750]];
/** Link de venta del aliado: el salón entra, crea su app y queda marcado como venta del aliado. */
export const linkAliado = a => (typeof location !== 'undefined' ? location.href.split('#')[0] : '') + '#/unete/' + a.codigo;
export const referidos = cod => db.tenants.filter(t => (t.ref || '').toUpperCase() === String(cod).toUpperCase());
/** Estado de cobro de un salón. */
export function estadoCobro(t) {
  const c = t.cobro; if (!c) return { k: 'demo', l: 'Ejemplo', dias: null };
  if (!c.instPagada && cuotaInst(t) > 0) return { k: 'instalar', l: 'Instalación pendiente', dias: null };
  if (!c.proximo) return { k: 'ok', l: 'En instalación', dias: null };
  if (c.cancelada) return { k: 'cancelada', l: c.proximo >= ymd(new Date()) ? 'Cancelada · activa hasta ' + c.proximo.slice(8, 10) + '/' + c.proximo.slice(5, 7) : 'Suscripción terminada', dias: null };
  if (c.prueba && !c.pagos && ymd(new Date()) <= c.prueba) return { k: 'prueba', l: 'Prueba gratis hasta ' + c.prueba.slice(8, 10) + '/' + c.prueba.slice(5, 7), dias: null };
  const dias = Math.round((parse(c.proximo + 'T00:00') - parse(ymd(new Date()) + 'T00:00')) / 864e5);
  if (dias < 0) return { k: 'atrasado', l: `Atrasado ${-dias} día${dias === -1 ? '' : 's'}`, dias };
  if (dias <= 3) return { k: 'pronto', l: dias === 0 ? 'Vence hoy' : `Vence en ${dias} día${dias === 1 ? '' : 's'}`, dias };
  return { k: 'ok', l: 'Al día', dias };
}
const msgGlow = (para, o) => msg(para, { canal: 'Panel', estado: 'entregado', ...o });
/* Instalación: 7 días desde el pago. Cada paso marcado le avisa al dueño por WhatsApp y queda en su panel. */
export const PASOS_INST = [
  ['pago', 'Pago de instalación', t => `¡Bienvenido a Glow, ${t.nombre}! 🧡 En 7 días tu app queda en línea. Primer paso: llena este formulario con tus servicios, precios, equipo y horarios: https://somosglowapp.com/onboarding/`],
  ['datos', 'Formulario de datos recibido', () => 'Recibimos tus datos ✓ Ya estamos armando tu app con tu logo y tus colores.'],
  ['app', 'App creada con su marca', t => `Tu app ya existe ✓ Mírala aquí: https://somosglowapp.com/${t.slug}`],
  ['google', 'Perfil de Google optimizado', () => 'Listo tu perfil de Google ✓ Ahora tiene el botón de reservar y la app para dejar reseñas.'],
  ['material', 'Vinil, póster NFC y stickers a impresión', () => 'Tu vinil, tu póster NFC y los stickers de tus estaciones están en impresión 🖨️', t => (t.cobro?.inst || 'completa') === 'completa'],
  ['meta', 'Meta y asistente IA conectados', () => 'Tu asistente ya responde y agenda solo por WhatsApp, Instagram y Facebook ✓', t => ['Pro', 'Business'].includes(t.plan) && (t.cobro?.inst || 'completa') !== 'propia'],
  ['visita', 'Instalación y capacitación', () => '¡Gracias por recibirnos! Tu equipo ya sabe usar Glow ✓ Cualquier duda, escríbeme por aquí.'],
  ['reel', 'Reel en colaboración publicado', () => 'Ya está publicado el reel en colaboración 🎬 Compártelo en tus historias.', t => (t.cobro?.inst || 'completa') === 'completa'],
  ['linea', 'App en línea (empieza la mensualidad)', t => `🎉 ¡${t.nombre} ya está en línea! Desde hoy tus clientes reservan solos aquí: https://somosglowapp.com/${t.slug}`],
];
export const pasosInst = t => PASOS_INST.filter(p => !p[3] || p[3](t));
export function pasoInstalacion(tid, k, hecho = true) {
  const t = tenant(tid); if (!t) return; const inst = { ...(t.inst || {}) }; const p = PASOS_INST.find(x => x[0] === k); if (!p) return;
  if (!hecho) { delete inst[k]; put('tenants', { id: tid, inst }); return; }
  if (inst[k]) return; inst[k] = iso(new Date()); const extra = {};
  if (k === 'linea' && t.cobro) { const c = { ...t.cobro }; c.enLinea = ymd(new Date()); if (!c.pagos) { c.prueba = ymd(addDays(new Date(), PRUEBA_DIAS + (c.mesGratis ? 30 : 0))); c.proximo = c.prueba; } extra.cobro = c; }
  put('tenants', { id: tid, inst, ...extra });
  const texto = p[2](t); msg(tid, { canal: 'Panel', estado: 'entregado', para: 'dueno', tipo: 'Instalación', texto });
  if (t.tel) msg(tid, { canal: 'WhatsApp', para: 'dueno', tipo: 'Instalación: ' + p[1], tel: t.tel, texto });
}
export function avanceInst(t) {
  const ps = pasosInst(t), inst = t.inst || {}; const hechos = ps.filter(p => inst[p[0]]).length; const ult = Object.values(inst).sort().pop();
  const parado = ult && hechos < ps.length ? Math.floor((Date.now() - parse(ult.slice(0, 16)).getTime()) / 864e5) : 0;
  return { hechos, total: ps.length, sig: ps.find(p => !inst[p[0]])?.[1] || '', parado };
}
/** Registra un pago de un salón a Glow (instalación o mensualidad). Si vino por un aliado, genera su comisión y sus bonos. */
export function registrarPago(tid, { concepto = 'mensualidad', monto, metodo = 'Tarjeta', nota = '' }) {
  const t = tenant(tid); const c = { ...(t.cobro || {}) }; const hoy = new Date();
  monto = Number(monto ?? (concepto === 'instalacion' ? cuotaInst(t) : c.pagos ? mensualidad(t) : primerMes(t)));
  const al = t.ref ? aliado(t.ref) : null; const pct = al ? (al.pct ?? COMISION_PCT) : 0;
  const comision = (concepto2, base, p = pct) => { if (!al || !(base > 0)) return; const m = Math.round(base * p) / 100; put('comisiones', { id: uid('cm'), aliado: al.codigo, tid, concepto: concepto2 + ': ' + t.nombre, monto: m, estado: 'pendiente', fecha: iso(hoy) }); msg('aliado:' + al.codigo, { canal: 'WhatsApp', para: 'aliado', tipo: 'Comisión', tel: al.tel || '', texto: `🎉 ${t.nombre} pagó su ${concepto2.toLowerCase()}. Ganaste ${money(m)} (${pct}%).` }); msgGlow('glow', { tipo: 'Comisión por pagar', texto: `${al.nombre}: ${money(m)} por ${concepto2.toLowerCase()} de ${t.nombre}.` }); };
  put('pagos', { id: uid('pg'), tid, concepto, monto, metodo, nota, fecha: iso(hoy) });
  if (concepto === 'instalacion' && !c.instPagada) {
    c.instPagada = iso(hoy);
    setTimeout(() => pasoInstalacion(tid, 'pago'), 0);
    comision('Instalación', monto);
    if (al) { const n = referidos(al.codigo).filter(x => x.id === tid || x.cobro?.instPagada || x.cobro?.pagos).length;
      (al.bonos || BONOS_DEF).forEach(([meta, bono]) => { if (n === meta) put('comisiones', { id: uid('cm'), aliado: al.codigo, tid: null, concepto: `Bono por ${meta} salones`, monto: bono, estado: 'pendiente', fecha: iso(hoy) }); }); }
  } else if (concepto === 'mensualidad') {
    if (!c.pagos) {
      comision('Primer mes', monto);
      if (al) { const n = referidos(al.codigo).filter(x => x.id === tid || x.cobro?.pagos).length; // bonos por salones que ya pagan
        (al.bonos || BONOS_DEF).forEach(([meta, bono]) => { if (n === meta) put('comisiones', { id: uid('cm'), aliado: al.codigo, tid: null, concepto: `Bono por ${meta} salones`, monto: bono, estado: 'pendiente', fecha: iso(hoy) }); }); }
    } else if (c.pagos <= COMISION_MESES) comision(`Mes ${c.pagos + 1}`, monto, al?.pctRec ?? COMISION_REC);
    c.pagos = (c.pagos || 0) + 1;
    const base = c.proximo && parse(c.proximo + 'T00:00') > hoy ? parse(c.proximo + 'T00:00') : hoy; c.proximo = ymd(addDays(base, 30));
    if (t.estado === 'pausado') put('tenants', { id: tid, estado: 'activo' });
  }
  put('tenants', { id: tid, cobro: { ...c, avisos: {} } });
  msg(tid, { canal: 'WhatsApp', para: 'dueno', tipo: 'Pago recibido', tel: t.tel, texto: `✅ Recibimos tu pago de ${money(monto)} (${concepto === 'instalacion' ? 'instalación' : 'mensualidad ' + t.plan}). ¡Gracias por confiar en Glow! ${c.proximo ? 'Próximo cobro: ' + fechaTxt(c.proximo) + '.' : 'Tu mensualidad empieza cuando tu app quede en línea, después de tus ' + PRUEBA_DIAS + ' días de prueba.'}` });
}
export function pagarComision(id, metodo = 'Transferencia') {
  const c = db.comisiones.find(x => x.id === id); if (!c || c.estado === 'pagada') return; put('comisiones', { id, estado: 'pagada', pagada: iso(new Date()), metodo });
  const a = aliado(c.aliado); msg('aliado:' + c.aliado, { canal: 'WhatsApp', para: 'aliado', tipo: 'Comisión pagada', tel: a?.tel || '', texto: `💸 Te pagamos ${money(c.monto)} por ${c.concepto.replace('Venta: ', '')} (${metodo}). ¡Gracias por crecer con Glow!` });
}
const c0 = t => t.cobro?.pagos ? mensualidad(t) : primerMes(t);
/** Recordatorios de cobro a los dueños y avisos a Glow. En la versión real corre cada día en el servidor. */
export function procesarGlow() {
  if (_nube.hook) return; /* negocios reales: cobra, recuerda y registra SOLO el servidor (cobros.js). Aquí se anotaría como pagado algo que nadie cobró. */
  enLote(() => db.tenants.filter(t => t.cobro && !t.demo).forEach(t => {
    const e = estadoCobro(t); const av = t.cobro.avisos || {}; const k = t.cobro.proximo;
    const aviso = (clave, texto, glow) => { if (av[clave] === k) return; msg(t.id, { canal: 'WhatsApp', para: 'dueno', tipo: 'Cobro Glow', tel: t.tel, texto }); if (glow) msgGlow('glow', { tipo: 'Cobro', texto: glow }); put('tenants', { id: t.id, cobro: { ...t.cobro, avisos: { ...av, [clave]: k } } }); };
    /* Cobro automático (en la versión real lo hace el servidor con Tilopay a las 8 a. m.; aquí se simula). */
    if (t.cobro.auto && t.cobro.tarjeta && k && k <= ymd(new Date()) && (t.cobro.instPagada || !cuotaInst(t))) { registrarPago(t.id, { concepto: 'mensualidad', monto: c0(t), metodo: 'Tarjeta (automático)', nota: 'Cobro automático' }); return; }
    if (e.k === 'pronto' && e.dias === 3 && t.cobro.auto && t.cobro.tarjeta) { aviso('d3', `Hola 👋 El ${fechaTxt(k)} se cobra automáticamente tu mensualidad de Glow (${money(c0(t))}) a tu ${t.cobro.tarjeta.replace(' (ejemplo)', '')}. No tienes que hacer nada.`); return; }
    if (e.k === 'pronto' && e.dias === 3) aviso('d3', `Hola 👋 Tu mensualidad de Glow (${money(c0(t))}) vence el ${fechaTxt(k)}. Puedes pagar con tarjeta o transferencia ACH desde tu panel, en Mi plan Glow. ¡Gracias!`);
    if (e.k === 'pronto' && e.dias === 0) aviso('d0', `Hoy vence tu mensualidad de Glow (${money(c0(t))}). Cuando pagues, envíanos el comprobante por aquí 🙏`);
    if (e.k === 'atrasado' && e.dias <= -5) aviso('d5', `Tu mensualidad de Glow tiene 5 días de atraso. Para que tus clientes sigan reservando sin interrupción, ponte al día hoy 🙏`, `${t.nombre} tiene 5 días de atraso.`);
  }));
}
function seedGlow(dbx) {
  if (!dbx.aliados.some(a => a.codigo === 'DIVAS')) dbx.aliados.push({ id: uid('al'), nombre: "Diva's Beauty Supply", codigo: 'DIVAS', tel: '', pin: '4444', pct: COMISION_PCT, bonos: BONOS_DEF, beneficio: 'Primer mes gratis', creado: iso(new Date()), demo: true });
}

/* arrancar al final: todas las funciones ya existen */
db = load();
if (!db.vitrinaV1) { try { seedVitrina(); } catch (e) { console.warn('vitrina', e); } db.vitrinaV1 = 1; save(); }
if (!db.vitrinaV2) { const vt = new Set(db.tenants.filter(t => t.vitrina).map(t => t.id)); db.reviews = db.reviews.filter(r => !vt.has(r.tid)); db.vitrinaV2 = 1; save(); }
