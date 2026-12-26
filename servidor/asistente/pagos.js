/* Glow · Pagos en línea con Tilopay (tarjeta, Amex y Yappy). PagueloFacil quedó desconectado (dic 2026).
   Dos usos con el mismo motor (tilopay.js):
   1) Abono de una cita: el cliente paga en la página de Tilopay y el dinero va DIRECTO a la cuenta Tilopay del negocio
      (sus credenciales están en negocios/{tid}/privado/pagos: apiuser, password, key; Glow no toca ese dinero).
   2) Cobro de Glow a los negocios (instalación y mensualidad): credenciales de Glow en los secretos
      TILOPAY_USER, TILOPAY_PASS y TILOPAY_KEY.
   Seguridad: nunca confiamos en lo que llega al regresar del pago. La orden la guardamos antes de cobrar y al volver
   consultamos ESA orden en Tilopay; solo si está aprobada y el monto cuadra la registramos (una sola vez). */
import * as DB from './db.js';
import * as TP from './tilopay.js';
import * as COS from './correos.js';
import * as CO from './correo.js';
import * as YP from './yappy.js';
import * as WL from './wallet.js';
import { texto, fechaTxt, hora12 } from './recordatorios.js';
import { rellenar, valoresWA } from '../../plataforma/js/flujos.js';

/** El aviso de WhatsApp al cliente cuando su abono en línea entró (con los valores de la plantilla aprobada glow_abono_recibido). */
export function avisoAbono(n, b, c, monto, comprobante) {
  const v = { nombre: String(c.nombre || '').trim().split(/\s+/)[0] || 'cliente', negocio: n.nombre, monto: '$' + dinero(monto), fecha: b.inicio ? fechaTxt(b.inicio) : '', hora: b.inicio ? hora12(b.inicio.slice(11, 16)) : '', codigo: b.codigo, comprobante }, wv = valoresWA('abono_recibido', v);
  return { cid: c.id, canal: 'WhatsApp', para: 'cliente', flujo: 'abono_recibido', tipo: 'Abono recibido', grupo: 'Citas', tel: c.tel, estado: 'pendiente', fecha: DB.ahoraPA(), texto: rellenar(texto(n, 'abono_recibido'), v), ...(wv ? { wv } : {}) };
}
export const { dinero, montoCuadra } = TP;

/* ---------- Rutas del servidor ---------- */
const json = (o, s = 200, extra = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...cors(), ...extra } });
/* Solo la app de Glow puede llamar a estas rutas desde el navegador (APP_ORIGENES, separadas por coma). */
let ORIGEN = 'https://somosglowapp.com';
export const fijarOrigen = (req, env) => { const o = req.headers.get('origin') || ''; const ok = String(env.APP_ORIGENES || 'https://somosglowapp.com,https://somosglow.github.io').split(',').map(x => x.trim()); ORIGEN = ok.includes(o) ? o : ok[0]; return !o || ok.includes(o); };
export const cors = () => ({ 'access-control-allow-origin': ORIGEN, vary: 'origin', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' });
/* Límite de intentos por IP (por instancia del servidor; además conviene una regla de Cloudflare). */
const VISTAS = new Map();
export function demasiados(req, max = 20, ventanaMs = 60e3) {
  const ip = req.headers.get('cf-connecting-ip') || 'x'; const ahora = Date.now(); const l = (VISTAS.get(ip) || []).filter(t => ahora - t < ventanaMs); l.push(ahora); VISTAS.set(ip, l);
  if (VISTAS.size > 5000) VISTAS.clear(); return l.length > max;
}
const ir = url => new Response(null, { status: 302, headers: { location: url } });
const credNegocio = async (env, tid) => { const p = await DB.leer(env, `negocios/${tid}/privado/pagos`); return p?.apiuser && p?.password && p?.key ? { apiuser: p.apiuser, password: p.password, key: p.key } : null; };
export const credGlow = env => env.TILOPAY_USER && env.TILOPAY_PASS && env.TILOPAY_KEY ? { apiuser: env.TILOPAY_USER, password: env.TILOPAY_PASS, key: env.TILOPAY_KEY } : null;
const appUrl = (env, n) => `${env.APP_URL || 'https://somosglowapp.com/plataforma/?nube=1'}#/s/${n.slug}`;

/** Abono máximo que permite el negocio para un total (misma regla que la app, store.js → abonoConf/abonoPara). */
export function abonoMaximo(n, total) {
  const d = n?.deposito || {}; if (!d.activo || n.plan === 'Personal' || !(total > 0)) return 0;
  const pct = Math.min(100, Math.max(5, +d.pct || 20)), monto = Math.max(1, +d.monto || 5);
  return d.tipo === 'pct' ? Math.ceil(total * pct / 100) : Math.min(monto, Math.ceil(total));
}
/** Guarda la cita que manda la app cuando aún no llegó a la base (red lenta del celular). El abono lo valida el servidor con los precios guardados. */
async function citaDesdeApp(env, n, bid, c, { conAbono = true, cliente = null, servicios = null, orden = '' } = {}) {
  if (!c || c.id !== bid || c.tid !== n.id || !Array.isArray(c.items) || !c.items.length || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(c.inicio || '')) return null;
  const svs = (servicios || await DB.lista(env, `negocios/${n.id}/services`)).filter(s => s.activo !== false); const precio = id => svs.find(s => s.id === id)?.precio;
  if (c.items.some(id => precio(id) == null)) return null;
  const total = c.items.reduce((a, id) => a + Number(precio(id) || 0), 0);
  const dep = Math.min(Number(c.pago?.deposito || 0), abonoMaximo(n, total)); if (conAbono && !(dep >= 1)) return null;
  const b = { id: bid, tid: n.id, cid: String(c.cid || ''), items: c.items.map(String), extras: [], staffId: String(c.staffId || ''), inicio: c.inicio, dur: Number(c.dur) || 30, total: Number(c.total) || total,
    estado: c.estado === 'pendiente' ? 'pendiente' : 'confirmada', origen: 'app', nota: String(c.nota || '').slice(0, 300), sucursal: String(c.sucursal || ''), codigo: String(c.codigo || '').slice(0, 12),
    creado: String(c.creado || DB.ahoraPA()), avisos: {}, origenServidor: true, pago: dep >= 1 ? { deposito: dep, pagado: 0, metodo: 'Tarjeta', pendiente: !!c.pago?.pendiente || conAbono, ...(orden ? { orden, ordenEn: DB.ahoraPA() } : {}) } : { deposito: 0, pagado: 0, metodo: String(c.pago?.metodo || '') } };
  if (/^[\w-]{3,40}$/.test(c.grupo || '')) Object.assign(b, { grupo: c.grupo, grupoN: Math.max(0, Math.min(9, +c.grupoN || 0)), grupoDe: Math.max(1, Math.min(10, +c.grupoDe || 1)) }); if (c.para) b.para = String(c.para).slice(0, 60); // visita de varias personas
  const cli = cliente && /^[\w-]{3,40}$/.test(cliente.id || '') && cliente.id === b.cid
    ? DB.escribir(env, `negocios/${n.id}/clients/${cliente.id}`, { id: cliente.id, tid: n.id, nombre: String(cliente.nombre || '').slice(0, 80), tel: String(cliente.tel || '').slice(0, 30), email: '', creado: DB.ahoraPA(), sellos: 0, premios: 0 }, { soloSiNuevo: true }).catch(() => {}) : null;
  const [ok] = await Promise.all([ // todo a la vez: cita, hora ocupada y cliente
    DB.escribir(env, `negocios/${n.id}/bookings/${bid}`, b, { soloSiNuevo: true }).then(() => true, () => false),
    DB.escribir(env, `negocios/${n.id}/ocupado/${bid}`, { staffId: b.staffId || null, inicio: b.inicio, dur: b.dur, items: (b.items || []).slice(0, 10), estado: b.estado, sucursal: b.sucursal }).catch(() => {}), cli]);
  return ok ? b : DB.leer(env, `negocios/${n.id}/bookings/${bid}`);
}

/** POST /citas/guardar { tid, cita, cliente }: la app manda cada reserva también aquí, así llega al negocio aunque el celular
    no logre escribir en la base (redes lentas, Safari). El servidor revisa servicios y precios; si ya existe, no la toca. */
export async function guardarCita(req, env) {
  const { tid, cita, cliente } = await req.json().catch(() => ({}));
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(cita?.id || '')) return json({ error: 'faltan datos' }, 400);
  const n = await DB.leer(env, `negocios/${tid}`); if (!n || n.demo) return json({ error: 'no existe' }, 404);
  const ya = await DB.leer(env, `negocios/${tid}/bookings/${cita.id}`); if (ya) { await apartar(env, tid, ya); return json({ ok: true, ya: true }); }
  const b = await citaDesdeApp(env, n, cita.id, cita, { conAbono: false, cliente }); await apartar(env, tid, b);
  return b ? json({ ok: true }) : json({ error: 'cita inválida' }, 422);
}
/* Citas con abono obligatorio: la hora queda apartada 35 minutos mientras el cliente paga. Si no paga, el servidor la libera
   (antes solo se liberaba si el dueño tenía su panel abierto). */
const APARTADA_MIN = 35;
async function apartar(env, tid, b) {
  if (b?.estado !== 'pendiente' || !b.pago?.pendiente || b.pago?.pagado > 0) return;
  await DB.escribir(env, `porpagar/${tid}_${b.id}`, { tid, bid: b.id, vence: Date.now() + APARTADA_MIN * 60000 }, { soloSiNuevo: true }).catch(() => {});
}
/** Lo llama el Cron Trigger: cancela las que vencieron sin pago. */
const NOTA_SIN_PAGAR = 'Abono no pagado a tiempo';
export async function liberarSinPagar(env) {
  let n = 0;
  for (const x of (await DB.lista(env, 'porpagar')).filter(x => x.vence < Date.now()).slice(0, 5)) {
    const b = await DB.leer(env, `negocios/${x.tid}/bookings/${x.bid}`);
    if (b?.estado === 'pendiente' && b.pago?.pendiente && !(b.pago?.pagado > 0)) {
      /* antes de soltar la hora se le pregunta a Tilopay: pudo pagar y cerrar la página. Si no responde, se deja para la próxima vuelta (hasta 2 h). */
      if (b.pago.orden && b.pago.via !== 'yappy') { const r = await (async () => { const [n, cred] = await Promise.all([DB.leer(env, `negocios/${x.tid}`), credNegocio(env, x.tid)]); return n && cred ? asentarAbono(env, { ...n, id: x.tid }, { ...b, id: x.bid }, cred) : 'no'; })().catch(e => (console.error('liberar', e.message), 'error'));
        if (r === 'ok') { await DB.borrarDoc(env, `porpagar/${x.tid}_${x.bid}`); continue; } if (r === 'error' && Date.now() - x.vence < 2 * 3600e3) continue; }
      await DB.escribir(env, `negocios/${x.tid}/bookings/${x.bid}`, { estado: 'cancelada', nota: NOTA_SIN_PAGAR });
      await DB.escribir(env, `negocios/${x.tid}/ocupado/${x.bid}`, { estado: 'cancelada' }); n++;
    }
    await DB.borrarDoc(env, `porpagar/${x.tid}_${x.bid}`);
  }
  return n;
}
/** POST /citas/apartar { tid, quien, staffId, inicio, dur, excl }: la app lo pide justo antes de confirmar. { libre: true|false } */
export async function apartarCita(req, env) {
  const d = await req.json().catch(() => ({})); const ID = /^[\w-]{3,40}$/; const dur = Math.round(+d.dur);
  if (!ID.test(d.tid || '') || !ID.test(d.quien || '') || !ID.test(d.staffId || '') || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(d.inicio || '') || !(dur >= 5 && dur <= 720)) return json({ error: 'faltan datos' }, 400);
  if (d.tel) { const n = await DB.leer(env, `negocios/${d.tid}`).catch(() => null), c = n && await DB.clientePorTel(env, n, String(d.tel).slice(0, 30)).catch(() => null); if (c?.vetado) return json({ libre: false, vetado: true }); } // el negocio pidió que este cliente no reserve solo
  return json({ libre: await DB.apartarHora(env, d.tid, { id: d.quien, staffId: d.staffId, inicio: d.inicio, dur, excl: ID.test(d.excl || '') ? d.excl : '' }) });
}
/** POST /diag { donde, codigo, detalle }: errores de la app del cliente (para ver qué falla en cada celular). Solo va al registro. */
export async function diag(req) {
  const d = await req.json().catch(() => ({}));
  console.warn('diag', JSON.stringify({ donde: String(d.donde || '').slice(0, 40), codigo: String(d.codigo || '').slice(0, 80), detalle: String(d.detalle || '').slice(0, 300), ua: (req.headers.get('user-agent') || '').slice(0, 160) }));
  return json({ ok: true });
}

/** Prepara el abono de una cita: lee todo a la vez, guarda la cita si el celular aún no la subió y deja la orden guardada antes de cobrar.
    Devuelve { error, status } o { cred, n, b, c, falta, orden, retorno, cita }. El monto lo pone el servidor, no el cliente. */
/** Yappy Comercial de Glow (para que los salones paguen la mensualidad): ID y clave como secretos del servidor. */
export const credYappyGlow = env => { const c = { merchantId: String(env.GLOW_YAPPY_ID || '').trim(), clave: String(env.GLOW_YAPPY_CLAVE || '').trim(), dominio: YP.DOMINIO }; return YP.credValida(c) ? c : null; };
const credYappy = async (env, tid) => { const p = await DB.leer(env, `negocios/${tid}/privado/yappy`); return YP.credValida(p) ? { merchantId: p.merchantId, clave: p.clave, dominio: p.dominio || YP.DOMINIO } : null; };
async function prepararAbono(req, env, { tid, bid, cita }, via = 'tilopay') {
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(bid || '')) return { error: 'faltan datos', status: 400 };
  const cid = cita?.cid && /^[\w-]{3,40}$/.test(cita.cid) ? cita.cid : '';
  let [n, b, cred, svs, c] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/bookings/${bid}`), via === 'yappy' ? credYappy(env, tid) : credNegocio(env, tid),
    cita ? DB.lista(env, `negocios/${tid}/services`) : null, cid ? DB.leer(env, `negocios/${tid}/clients/${cid}`) : null]);
  if (!n) return { error: 'no existe', status: 404 };
  if (!cred || !(via === 'yappy' ? n.pagos?.yappy : n.pagos?.enLinea)) return { error: via === 'yappy' ? 'Este negocio todavía no recibe Yappy en línea' : 'Este negocio todavía no recibe pagos en línea', status: 409 };
  const orden = via === 'yappy' ? YP.nuevaOrden() : TP.nuevaOrden('ab', bid);
  if (!b && cita) b = await citaDesdeApp(env, n, bid, cita, { servicios: svs, orden }).catch(e => { console.error('cita', e.message); return null; }); // el celular todavía no la subió: la guarda el servidor
  if (!b) return { error: 'no existe', status: 404 };
  const falta = Math.min(Number(b.pago?.deposito || 0), Number(b.total || 0)) - Number(b.pago?.pagado || 0);
  if (!(falta >= 1)) return { error: 'Esta cita no tiene abono pendiente', status: 409 };
  if (!c && b.cid && b.cid !== cid) c = await DB.leer(env, `negocios/${tid}/clients/${b.cid}`);
  await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago: { ...(b.pago || {}), orden, ordenEn: DB.ahoraPA(), via, ordenMonto: falta, estadoEnLinea: 'esperando', previas: b.pago?.orden && b.pago.orden !== orden && b.pago.ordenMonto ? [{ orden: b.pago.orden, monto: b.pago.ordenMonto }, ...(b.pago.previas || [])].slice(0, PREVIAS) : (b.pago?.previas || []) } }); // la orden queda guardada antes de cobrar
  const retorno = `${new URL(req.url).origin}/pagos/retorno?t=abono&tid=${tid}&bid=${bid}`;
  return { cred, n, b, c, falta, orden, retorno, cliente: { nombre: c?.nombre || cita?.nombreCliente || '', tel: c?.tel || '', email: c?.email } };
}

/** POST /pagos/abono { tid, bid, cita } → { url } de la página de pago de Tilopay (respaldo si el pago dentro de Glow no carga). */
export async function abono(req, env) {
  const d = await req.json().catch(() => ({}));
  const tok = credNegocio(env, d.tid || '').then(cr => cr && TP.token(cr)).catch(() => {}); // calienta la sesión con Tilopay mientras se guarda la cita
  const p = await prepararAbono(req, env, d); if (p.error) return json({ error: p.error }, p.status);
  await tok;
  const e = await TP.crearPago(p.cred, { monto: p.falta, orden: p.orden, retorno: p.retorno, cliente: p.cliente, datos: { t: 'abono', tid: d.tid, bid: d.bid } });
  return json({ url: e.url });
}

/** POST /pagos/sdk { tipo: abono|glow, ... } → datos para pagar DENTRO de Glow con el SDK de Tilopay (la tarjeta va directo a Tilopay).
    abono: { tid, bid, cita }. glow: { tid, c, suscribir } (suscribir: la tarjeta queda guardada para la mensualidad, como Netflix). */
export async function sdk(req, env, { montoMensual, cuotaInstalacion }) {
  const d = await req.json().catch(() => ({}));
  if (d.tipo === 'glow') {
    const g = await prepararGlow(req, env, { ...d, guardar: !!d.suscribir && d.c !== 'instalacion' }, { montoMensual, cuotaInstalacion }); // suscripción: Tilopay guarda la tarjeta (subscription=1) para cobrar cada mes
    if (g.error) return json({ error: g.error }, g.status);
    const token = await TP.tokenSdk(g.cred);
    return json({ token, ...TP.datosSdk({ monto: g.monto, orden: g.orden, retorno: g.retorno, webhook: g.webhook, cliente: g.cliente, emailRespaldo: `negocio-${g.n.id}@somosglow.app` }) });
  }
  const tok = credNegocio(env, d.tid || '').then(cr => cr && TP.tokenSdk(cr)).catch(() => null); // el token se pide mientras se prepara la cita
  const p = await prepararAbono(req, env, d); if (p.error) return json({ error: p.error }, p.status);
  const token = (await tok) || await TP.tokenSdk(p.cred);
  return json({ token, ...TP.datosSdk({ monto: p.falta, orden: p.orden, retorno: p.retorno, cliente: p.cliente, emailRespaldo: `cita-${p.b.id}@clientes.somosglow.app` }) });
}

/** POST /pagos/yappy { tid, bid, cita, tel } → { transactionId, token, documentName, cdn } para el botón de Yappy del navegador.
    La solicitud le llega al Yappy del cliente; el dinero va directo al Yappy Comercial del salón. */
export async function yappy(req, env) {
  const d = await req.json().catch(() => ({}));
  if (!YP.telValido(d.tel)) return json({ error: 'Revisa tu número de Yappy (8 dígitos, empieza con 6)' }, 400);
  const p = await prepararAbono(req, env, d, 'yappy'); if (p.error) return json({ error: p.error }, p.status);
  const ipnUrl = `${new URL(req.url).origin}/pagos/yappy/ipn/${d.tid}/${d.bid}`;
  try {
    const o = await YP.crearOrden(p.cred, { monto: p.falta, orden: p.orden, tel: d.tel, ipnUrl });
    return json({ ...o, orden: p.orden, monto: TP.dinero(p.falta), cdn: YP.CDN.prod });
  } catch (e) { console.warn('yappy', e.codigo || '', e.message); return json({ error: e.message, codigo: e.codigo || '' }, 422); }
}
/** GET /pagos/yappy/ipn/{tid}/{bid}?orderId&status&domain&hash: Yappy avisa el resultado. Verificamos la firma con la clave del salón. */
export async function yappyIpn(req, env) {
  const u = new URL(req.url); const [, , , , tid, bid] = u.pathname.split('/'); const q = Object.fromEntries(u.searchParams);
  const no = (m, s = 400) => { console.warn('yappy ipn', m, tid, bid, q.orderId, q.status); return new Response(JSON.stringify({ success: false }), { status: s, headers: { 'content-type': 'application/json' } }); };
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(bid || '')) return no('ruta');
  const [n, b, cred] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/bookings/${bid}`), credYappy(env, tid)]);
  if (!n || !b || !cred) return no('no existe', 404);
  if (!(await YP.ipnValido(cred, q))) return no('firma');
  const laOrden = [{ orden: b.pago?.orden, monto: b.pago?.ordenMonto }, ...(b.pago?.previas || [])].find(o => o.orden && String(o.orden) === String(q.orderId)); if (!laOrden) return no('orden');
  const ok = json => new Response(JSON.stringify(json), { headers: { 'content-type': 'application/json' } });
  if (q.status !== 'E') { await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago: { ...(b.pago || {}), estadoEnLinea: YP.ESTADOS[q.status] || 'fallido' } }); return ok({ success: true }); }
  if (await DB.yaProcesado(env, 'ya_' + tid + '_' + q.orderId)) return ok({ success: true, confirmation: q.orderId });
  const monto = Number(laOrden.monto || 0);
  const pago = { ...(b.pago || {}), pagado: Number(b.pago?.pagado || 0) + monto, metodo: 'Yappy', idYappy: String(q.confirmationNumber || q.orderId).slice(0, 40), pagadoEn: DB.ahoraPA(), enLinea: true, estadoEnLinea: 'pagado', pendiente: false };
  await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago, ...(b.estado === 'pendiente' ? { estado: 'confirmada' } : {}) });
  const c = b.cid ? await DB.leer(env, `negocios/${tid}/clients/${b.cid}`) : null; const ref = q.orderId.slice(-12);
  if (c?.tel) await DB.escribir(env, `negocios/${tid}/outbox/y${ref}`, { tid, bid, ...avisoAbono(n, b, c, monto, pago.idYappy) });
  await DB.escribir(env, `negocios/${tid}/outbox/q${ref}`, { tid, bid, canal: 'Panel', para: 'dueno', tipo: 'Abono por Yappy', estado: 'entregado', fecha: DB.ahoraPA(), texto: `💙 ${c?.nombre || 'Un cliente'} abonó $${dinero(monto)} por Yappy para su cita ${b.codigo}. Ya está en tu Yappy Comercial.` });
  await Promise.all([c?.email ? CO.enviar(env, { para: c.email, ...CO.abonoCliente(n, b, monto, q.orderId) }) : null, COS.pagado(env, n, { ...b, pago }, monto, q.orderId)].filter(Boolean)).catch(e => console.error('correo', e.message));
  return ok({ success: true, confirmation: q.orderId });
}
/** POST /pagos/yappy/regalo { tid, gid, regalo, tel }: tarjeta de regalo pagada con Yappy, directo al salón.
    Si la tarjeta aún no llegó a la base (celular lento), la crea el servidor con un monto permitido. Al pagar se activa sola. */
const MONTOS_REGALO = [10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
export async function regaloYappy(req, env) {
  const d = await req.json().catch(() => ({})); const { tid, gid } = d;
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(gid || '')) return json({ error: 'faltan datos' }, 400);
  if (!YP.telValido(d.tel)) return json({ error: 'Revisa tu número de Yappy (8 dígitos, empieza con 6)' }, 400);
  let [n, g, cred] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/giftcards/${gid}`), credYappy(env, tid)]);
  if (!n || !cred || !n.pagos?.yappy) return json({ error: 'Este negocio todavía no recibe Yappy en línea' }, 409);
  if (!g) {
    const r = d.regalo || {}; const monto = Number(r.monto);
    if (!MONTOS_REGALO.includes(monto) || !/^REGALO-[A-Z0-9]{4,8}$/.test(r.codigo || '')) return json({ error: 'Tarjeta inválida' }, 422);
    g = { id: gid, tid, codigo: r.codigo, monto, saldo: 0, estado: 'pendiente', de: String(r.de || '').slice(0, 60), para: String(r.para || '').slice(0, 60), tel: String(r.tel || '').slice(0, 30), creado: DB.ahoraPA(), origenServidor: true };
    await DB.escribir(env, `negocios/${tid}/giftcards/${gid}`, g, { soloSiNuevo: true }).catch(() => {});
  }
  if (g.estado !== 'pendiente') return json({ error: 'Esta tarjeta ya está pagada' }, 409);
  const orden = YP.nuevaOrden();
  await DB.escribir(env, `negocios/${tid}/giftcards/${gid}`, { orden, ordenMonto: Number(g.monto), estadoEnLinea: 'esperando' });
  try {
    const o = await YP.crearOrden(cred, { monto: g.monto, orden, tel: d.tel, ipnUrl: `${new URL(req.url).origin}/pagos/yappy/ipn-regalo/${tid}/${gid}` });
    return json({ ...o, orden, monto: TP.dinero(g.monto) });
  } catch (e) { console.warn('yappy regalo', e.codigo || '', e.message); return json({ error: e.message, codigo: e.codigo || '' }, 422); }
}
/** GET /pagos/yappy/ipn-regalo/{tid}/{gid}: Yappy confirma la tarjeta de regalo; se activa con su saldo y se avisa a quien la recibe. */
export async function regaloIpn(req, env) {
  const u = new URL(req.url); const [, , , , tid, gid] = u.pathname.split('/'); const q = Object.fromEntries(u.searchParams);
  const res = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(gid || '')) return res({ success: false }, 400);
  const [n, g, cred] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/giftcards/${gid}`), credYappy(env, tid)]);
  if (!n || !g || !cred || !(await YP.ipnValido(cred, q)) || String(q.orderId) !== String(g.orden || '')) { console.warn('yappy ipn regalo rechazado', tid, gid, q.orderId); return res({ success: false }, 400); }
  if (q.status !== 'E') { await DB.escribir(env, `negocios/${tid}/giftcards/${gid}`, { estadoEnLinea: YP.ESTADOS[q.status] || 'fallido' }); return res({ success: true }); }
  if (await DB.yaProcesado(env, 'yr_' + tid + '_' + q.orderId)) return res({ success: true, confirmation: q.orderId });
  const monto = Number(g.ordenMonto || g.monto);
  await DB.escribir(env, `negocios/${tid}/giftcards/${gid}`, { estado: 'activa', saldo: monto, activada: DB.ahoraPA(), metodo: 'Yappy', estadoEnLinea: 'pagado', idYappy: String(q.confirmationNumber || q.orderId).slice(0, 40) });
  await DB.escribir(env, `negocios/${tid}/sales/vy${q.orderId}`, { id: 'vy' + q.orderId, tid, bid: null, fecha: DB.ahoraPA(), sub: monto, servicios: 0, productos: [], itbms: 0, propina: 0, total: monto, cobrado: monto, metodo: 'Yappy', concepto: 'Tarjeta de regalo ' + g.codigo });
  const ref = q.orderId.slice(-12);
  if (g.tel) await DB.escribir(env, `negocios/${tid}/outbox/r${ref}`, { tid, canal: 'WhatsApp', para: 'cliente', tipo: 'Tarjeta de regalo', tel: g.tel, estado: 'pendiente', fecha: DB.ahoraPA(),
    texto: `🎁 ${g.de || 'Alguien'} te regaló $${dinero(monto)} para usar en ${n.nombre}. Tu código: ${g.codigo}. Muéstralo al pagar.` });
  await DB.escribir(env, `negocios/${tid}/outbox/s${ref}`, { tid, canal: 'Panel', para: 'dueno', tipo: 'Tarjeta de regalo pagada', estado: 'entregado', fecha: DB.ahoraPA(), texto: `🎁 ${g.de || 'Un cliente'} pagó por Yappy una tarjeta de regalo de $${dinero(monto)} para ${g.para || 'alguien'} (${g.codigo}). Ya está activa.` });
  return res({ success: true, confirmation: q.orderId });
}
/** GET /pagos/wallet?tid&bid (pase de la cita) o ?tid&cid (tarjeta de fidelidad) → redirige a "Guardar en Google Wallet". */
export async function wallet(req, env) {
  const q = new URL(req.url).searchParams; const tid = q.get('tid') || '', bid = q.get('bid') || '', cid = q.get('cid') || '';
  if (q.get('estado') != null) return json({ google: WL.disponible(env), apple: false }, 200, { 'cache-control': 'max-age=300' });
  if (q.get('probar') != null && WL.disponible(env)) return json(await WL.probar(env));
  if (!WL.disponible(env)) return new Response('Google Wallet todavía no está activado en Glow.', { status: 503 });
  if (!/^[\w-]{3,40}$/.test(tid) || !(/^[\w-]{3,40}$/.test(bid) || /^[\w-]{3,40}$/.test(cid))) return new Response('faltan datos', { status: 400 });
  const n = await DB.leer(env, `negocios/${tid}`); if (!n) return new Response('no existe', { status: 404 });
  const app = (env.APP_URL || 'https://somosglowapp.com/plataforma/?nube=1') + '#/s/' + n.slug;
  let pase;
  if (bid) {
    const b = await DB.leer(env, `negocios/${tid}/bookings/${bid}`); if (!b) return new Response('no existe', { status: 404 });
    const [svs, m] = await Promise.all([DB.lista(env, `negocios/${tid}/services`), b.staffId ? DB.leer(env, `negocios/${tid}/staff/${b.staffId}`) : null]);
    pase = WL.paseCita(env.GOOGLE_WALLET_ISSUER, { n, b, servicios: (b.items || []).map(i => svs.find(s => s.id === i)?.nombre).filter(Boolean).join(' + '), profesional: m?.nombre, url: app + '?cita=' + encodeURIComponent(b.codigo || '') + '&b=' + encodeURIComponent(q.get('bid') || b.id || '') });
  } else {
    const c = await DB.leer(env, `negocios/${tid}/clients/${cid}`); if (!c) return new Response('no existe', { status: 404 });
    pase = WL.paseFidelidad(env.GOOGLE_WALLET_ISSUER, { n, c, url: app });
  }
  return new Response(null, { status: 302, headers: { location: 'https://pay.google.com/gp/v/save/' + await WL.firmar(env, pase) } });
}

/** POST /pagos/wallet/actualizar?tid&cid: tras sumar un sello, la tarjeta guardada en Google Wallet se pone al día con lo que diga la base (no acepta datos de afuera). */
export async function walletActualizar(req, env) {
  const q = new URL(req.url).searchParams, tid = q.get('tid') || '', cid = q.get('cid') || '';
  if (!WL.disponible(env) || !/^[\w-]{3,40}$/.test(tid) || !/^[\w-]{3,40}$/.test(cid)) return json({ ok: false }, 400);
  const [n, c] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/clients/${cid}`)]); if (!n || !c) return json({ ok: false }, 404);
  const r = await WL.actualizar(env, WL.paseFidelidad(env.GOOGLE_WALLET_ISSUER, { n, c, url: (env.APP_URL || 'https://somosglowapp.com/plataforma/?nube=1') + '#/s/' + n.slug }));
  return json({ ok: !r.startsWith('error'), estado: r });
}

/** GET /pagos/estado?tid&bid → { pagado, estado }: la app pregunta mientras el cliente aprueba en Yappy. */
export async function estado(req, env) {
  const q = new URL(req.url).searchParams; const tid = q.get('tid') || '', bid = q.get('bid') || '', gid = q.get('gid') || '';
  if (q.get('glow') && /^[\w-]{3,40}$/.test(tid)) { const p = await DB.leer(env, `negocios/${tid}/privado/cobroPendiente`); return json({ pagado: p?.via === 'yappy' && p?.estadoEnLinea === 'pagado', estado: p?.estadoEnLinea || '' }, 200, { 'cache-control': 'no-store' }); }
  if (gid && /^[\w-]{3,40}$/.test(tid) && /^[\w-]{3,40}$/.test(gid)) { const g = await DB.leer(env, `negocios/${tid}/giftcards/${gid}`); return json({ pagado: g?.estado === 'activa', estado: g?.estadoEnLinea || '' }, 200, { 'cache-control': 'no-store' }); }
  if (!/^[\w-]{3,40}$/.test(tid) || !/^[\w-]{3,40}$/.test(bid)) return json({ error: 'faltan datos' }, 400);
  const b = await DB.leer(env, `negocios/${tid}/bookings/${bid}`); if (!b) return json({ error: 'no existe' }, 404);
  return json({ pagado: Number(b.pago?.pagado || 0) >= 1 && b.pago?.estadoEnLinea === 'pagado', estado: b.pago?.estadoEnLinea || '' }, 200, { 'cache-control': 'no-store' });
}
/** POST /pagos/yappy/glow { tid, c: mensualidad|instalacion, tel }: el salón le paga a Glow con Yappy (va al Yappy Comercial de Glow). */
export async function glowYappy(req, env, { montoMensual, cuotaInstalacion }) {
  const d = await req.json().catch(() => ({})); const tid = d.tid || '';
  if (!YP.telValido(d.tel)) return json({ error: 'Revisa tu número de Yappy (8 dígitos, empieza con 6)' }, 400);
  const n = /^[\w-]{3,40}$/.test(tid) ? await DB.leer(env, `negocios/${tid}`) : null; if (!n) return json({ error: 'no existe' }, 404);
  const cred = credYappyGlow(env); if (!cred) return json({ error: 'Glow todavía no recibe pagos por Yappy' }, 409);
  const concepto = d.c === 'instalacion' ? 'instalacion' : 'mensualidad';
  const monto = concepto === 'instalacion' ? cuotaInstalacion(n) : montoMensual(n);
  if (!(monto >= 1)) return json({ error: 'No hay nada por pagar' }, 409);
  const orden = YP.nuevaOrden();
  await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { orden, concepto, monto, via: 'yappy', guardar: false, estadoEnLinea: 'esperando', fecha: DB.ahoraPA(), previas: await previasGlow(env, tid) });
  try {
    const o = await YP.crearOrden(cred, { monto, orden, tel: d.tel, ipnUrl: `${new URL(req.url).origin}/pagos/yappy/ipn-glow/${tid}` });
    return json({ ...o, orden, monto: TP.dinero(monto) });
  } catch (e) { console.warn('yappy glow', e.codigo || '', e.message); return json({ error: e.message, codigo: e.codigo || '' }, 422); }
}
/** GET /pagos/yappy/ipn-glow/{tid}: Yappy confirma la mensualidad pagada a Glow. Firma verificada con la clave de Glow. */
export async function glowYappyIpn(req, env, { registrarGlow, esperadoGlow }) {
  const u = new URL(req.url); const tid = u.pathname.split('/')[4] || ''; const q = Object.fromEntries(u.searchParams);
  const res = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  if (!/^[\w-]{3,40}$/.test(tid)) return res({ success: false }, 400);
  const cred = credYappyGlow(env);
  const [n, todas] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/privado/cobroPendiente`)]);
  const pend = conPrevias(todas).find(o => o.via === 'yappy' && String(o.orden) === String(q.orderId));
  if (!n || !pend || !cred || !(await YP.ipnValido(cred, q))) { console.warn('yappy ipn glow rechazado', tid, q.orderId); return res({ success: false }, 400); }
  if (q.status !== 'E') { await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { estadoEnLinea: YP.ESTADOS[q.status] || 'fallido' }); return res({ success: true }); }
  if (await DB.yaProcesado(env, 'yg_' + tid + '_' + q.orderId)) return res({ success: true, confirmation: q.orderId });
  if (!montoCuadra(Number(pend.monto), esperadoGlow(n, pend.concepto))) console.warn('yappy glow: el precio cambió entre la orden y el pago', tid, pend.monto);
  await registrarGlow(env, n, { concepto: pend.concepto, monto: Number(pend.monto), metodo: 'Yappy', codOper: String(q.confirmationNumber || q.orderId).slice(0, 40) });
  await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { estadoEnLinea: 'pagado' });
  return res({ success: true, confirmation: q.orderId });
}
/** POST /pagos/yappy/probar { merchantId, clave }: el dueño prueba su botón de Yappy antes de guardarlo (no cobra nada). */
export async function yappyProbar(req) {
  const { merchantId, clave } = await req.json().catch(() => ({}));
  const cred = { merchantId: String(merchantId || '').trim(), clave: String(clave || '').trim(), dominio: YP.DOMINIO };
  if (!/^[\w-]{4,80}$/.test(cred.merchantId)) return json({ ok: false, error: 'Revisa el ID del comercio' });
  if (!YP.llaveHmac(cred.clave)) return json({ ok: false, error: 'La clave secreta no se ve completa: cópiala de nuevo desde Yappy Comercial' });
  try { await YP.validar(cred); return json({ ok: true, dominio: YP.DOMINIO }); }
  catch (e) { return json({ ok: false, error: e.message + ` (en Yappy Comercial, el sitio web del botón debe ser exactamente ${YP.DOMINIO})` }); }
}

/** GET /pagos/calentar?tid=: la app lo llama al llegar a confirmar la cita; deja lista la sesión con Tilopay y la base. */
export async function calentar(req, env) {
  const tid = new URL(req.url).searchParams.get('tid') || '';
  if (/^[\w-]{3,40}$/.test(tid)) { const cred = await credNegocio(env, tid).catch(() => null); if (cred) await Promise.all([TP.token(cred).catch(() => {}), TP.tokenSdk(cred).catch(() => {})]); }
  return json({ ok: true }, 200, { 'cache-control': 'no-store' });
}

/* Órdenes anteriores que siguen abiertas: si alguien abre el pago dos veces y paga la primera, el pago también cuenta. */
export const PREVIAS = 4;
export const conPrevias = p => p?.orden ? [p, ...(p.previas || [])] : [];
const previasGlow = async (env, tid) => conPrevias(await DB.leer(env, `negocios/${tid}/privado/cobroPendiente`)).slice(0, PREVIAS).map(({ orden, concepto, monto, via, guardar, acepto, correo }) => ({ orden, concepto, monto, via: via || 'tilopay', guardar: !!guardar, acepto: acepto || null, correo: correo || '' }));
async function prepararGlow(req, env, { tid, c, guardar, acepto }, { montoMensual, cuotaInstalacion }) {
  const n = /^[\w-]{3,40}$/.test(tid || '') ? await DB.leer(env, `negocios/${tid}`) : null; if (!n) return { error: 'no existe', status: 404 };
  const cred = credGlow(env); if (!cred) return { error: 'Glow todavía no tiene Tilopay conectado', status: 409 };
  const concepto = c === 'instalacion' ? 'instalacion' : c === 'verificacion' ? 'verificacion' : 'mensualidad';
  if (concepto === 'verificacion' && (n.cobro?.verificada || n.cobro?.pagos)) return { error: 'Tu tarjeta ya está verificada', status: 409 };
  const monto = concepto === 'instalacion' ? cuotaInstalacion(n) : concepto === 'verificacion' ? 1 : montoMensual(n);
  if (!(monto >= 1)) return { error: 'No hay nada por pagar', status: 409 };
  const version = /^[\w.-]{4,20}$/.test(acepto?.version || '') ? acepto.version : '';
  if (guardar && !version) return { error: 'Acepta los Términos del servicio para activar el cobro automático. Si no ves la casilla, actualiza la página.', status: 400 };
  const orden = TP.nuevaOrden('gl', tid), contrato = version ? { version, fecha: DB.ahoraPA(), auto: !!guardar, mensual: montoMensual({ ...n, cobro: { ...(n.cobro || {}), pagos: 1 } }) } : null;
  /* prueba de lo que aceptó, en un lugar que solo toca el servidor (ni el negocio ni la app lo pueden leer o cambiar) */
  if (contrato) await DB.escribir(env, `contratos/${orden}`, { ...contrato, tid, negocio: n.nombre || '', concepto, monto, equipo: (req.headers.get('user-agent') || '').slice(0, 160) });
  const correo = TP.correoTarjeta(tid, n.email); // se guarda con la tarjeta: el cobro de cada mes usa el mismo aunque el dueño cambie su correo
  await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { orden, concepto, monto, via: 'tilopay', correo, guardar: !!guardar, acepto: contrato, fecha: DB.ahoraPA(), previas: await previasGlow(env, tid) });
  const o = new URL(req.url).origin;
  return { n, cred, concepto, monto, orden, retorno: `${o}/pagos/retorno?t=glow&tid=${tid}`, webhook: `${o}/cobros/aviso?tid=${tid}`,
    cliente: { nombre: n.dueno || n.nombre, tel: n.tel, email: correo } };
}
/** POST /cobros/enlace { tid, c: instalacion|mensualidad, guardar } → { url } para que el negocio le pague a Glow en la página de Tilopay. */
export async function enlaceGlow(req, env, precios) {
  const d = await req.json().catch(() => ({}));
  const g = await prepararGlow(req, env, d, precios); if (g.error) return json({ error: g.error }, g.status);
  const e = await TP.crearPago(g.cred, { monto: g.monto, orden: g.orden, retorno: g.retorno, webhook: g.webhook, guardarTarjeta: !!d.guardar, cliente: g.cliente, datos: { t: 'glow', tid: d.tid, concepto: g.concepto } });
  return json({ url: e.url });
}

/** Pregunta a Tilopay por las órdenes de una cita y, si alguna está pagada, la registra una sola vez y confirma la cita. Devuelve 'ok' o 'no'.
    La usan el regreso del cliente y el repaso antes de soltar una hora sin pagar (por si cerró la página justo después de pagar). */
export async function asentarAbono(env, n, b, cred) {
  const tid = n.id, bid = b.id, esperado = Math.min(Number(b.pago?.deposito || 0), Number(b.total || 0)) - Number(b.pago?.pagado || 0);
  let v = null, orden = ''; // la última orden y, si no está pagada, las anteriores (abrió el pago más de una vez)
  for (const o of [b.pago.orden, ...(b.pago.previas || []).map(x => x.orden)].filter(Boolean)) { const x = await TP.asegurarCaptura(cred, await TP.consultar(cred, o)); if (!x.aprobada) continue;
    if (await DB.leer(env, `procesados/${encodeURIComponent('tpa_' + o)}`)) { if (!(esperado >= 1)) return 'ok'; continue; } v = x; orden = o; break; } // ya registrada: recargó la página
  if (!v || !montoCuadra(v.monto, Math.max(0, esperado))) return 'no';
  if (await DB.yaProcesado(env, 'tpa_' + orden)) return 'ok';
  /* pagó tarde y la hora ya se había soltado: se recupera si sigue libre; si no, queda el pago y el negocio lo ve */
  let vuelve = b.estado === 'pendiente'; const tarde = b.estado === 'cancelada' && b.nota === NOTA_SIN_PAGAR;
  if (tarde) { const min = h => +h.slice(11, 13) * 60 + +h.slice(14, 16), a = min(b.inicio), dia = b.inicio.slice(0, 10); vuelve = b.inicio > DB.ahoraPA() && !(await DB.rango(env, `negocios/${tid}`, 'ocupado', 'inicio', dia, dia + '~')).some(o => o.id !== bid && o.staffId === b.staffId && !['cancelada', 'no-show'].includes(o.estado) && min(o.inicio) < a + (b.dur || 30) && min(o.inicio) + (o.dur || 30) > a); }
  const pago = { ...(b.pago || {}), pagado: Number(b.pago?.pagado || 0) + v.monto, metodo: 'Tilopay', idTilopay: v.id, pagadoEn: DB.ahoraPA(), enLinea: true, estadoEnLinea: 'pagado', pendiente: false, prueba: v.entorno === 'Test' };
  await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago, ...(vuelve ? { estado: 'confirmada', ...(tarde ? { nota: '' } : {}) } : {}) });
  if (vuelve) await DB.escribir(env, `negocios/${tid}/ocupado/${bid}`, { estado: 'confirmada' });
  const c = b.cid ? await DB.leer(env, `negocios/${tid}/clients/${b.cid}`) : null; const ref = orden.replace(/\W/g, '').slice(-12), refPago = v.id || orden;
  if (c?.tel && vuelve) await DB.escribir(env, `negocios/${tid}/outbox/o${ref}`, { tid, bid, ...avisoAbono(n, b, c, v.monto, refPago) });
  await DB.escribir(env, `negocios/${tid}/outbox/p${ref}`, { tid, bid, canal: 'Panel', para: 'dueno', tipo: 'Abono en línea', estado: 'entregado', fecha: DB.ahoraPA(), texto: `💳 ${c?.nombre || 'Un cliente'} abonó $${dinero(v.monto)} en línea para su cita ${b.codigo}.${v.entorno === 'Test' ? ' (pago de prueba)' : ''}${tarde && !vuelve ? ' OJO: pagó tarde y su hora ya no está libre. Escríbele para darle otra.' : ''}` });
  await Promise.all([ // comprobantes por correo (si hay correo y el servicio está activo)
    c?.email ? CO.enviar(env, { para: c.email, ...CO.abonoCliente(n, b, v.monto, refPago) }) : null,
    COS.pagado(env, n, { ...b, pago }, v.monto, refPago),
  ].filter(Boolean)).catch(e => console.error('correo', e.message));
  return 'ok';
}
/** GET /pagos/retorno: Tilopay devuelve al cliente aquí. Consultamos en Tilopay la orden que NOSOTROS guardamos y volvemos a la app. */
export async function retorno(req, env, { registrarGlow, esperadoGlow }) {
  const q = new URL(req.url).searchParams; const t = q.get('t'); const tid = q.get('tid') || '';
  const n = /^[\w-]{3,40}$/.test(tid) ? await DB.leer(env, `negocios/${tid}`) : null;
  if (!n) return new Response('Negocio no encontrado', { status: 404 });
  const volver = (extra) => ir(t === 'glow' ? `${env.APP_URL || 'https://somosglowapp.com/plataforma/?nube=1'}#/pagar/${n.slug}?${extra}` : `${appUrl(env, n)}?${extra}`);
  if (t === 'abono') {
    const bid = q.get('bid') || ''; const b = /^[\w-]{3,40}$/.test(bid) ? await DB.leer(env, `negocios/${tid}/bookings/${bid}`) : null; const cred = await credNegocio(env, tid);
    if (!b || !cred || !b.pago?.orden) return volver('pago=no');
    const r = await asentarAbono(env, n, b, cred);
    if (r === 'ok') return volver(`cita=${b.codigo}&b=${bid}&pago=ok`);
    const motivo = encodeURIComponent(String(q.get('description') || '').replace(/[<>]/g, '').slice(0, 140)); // lo que dijo Tilopay o el banco
    return volver(`cita=${b.codigo}&b=${bid}&pago=${/approv|aprobad/i.test(q.get('description') || '') ? 'revisar' : 'no'}${motivo ? '&motivo=' + motivo : ''}`);
  }
  if (t === 'glow') {
    const todas = await DB.leer(env, `negocios/${tid}/privado/cobroPendiente`); const cred = credGlow(env);
    if (!todas?.orden || !cred) return volver('pago=no');
    let v = null, pend = null; // la última orden y, si no está pagada, las anteriores que quedaron abiertas
    for (const o of conPrevias(todas).filter(o => o.via !== 'yappy')) { const x = await TP.asegurarCaptura(cred, await TP.consultar(cred, o.orden)); if (x.aprobada && montoCuadra(x.monto, esperadoGlow(n, o.concepto) || o.monto) || x.aprobada && montoCuadra(x.monto, o.monto)) { v = x; pend = o; break; } }
    if (!v) return volver(/approv|aprobad/i.test(q.get('description') || '') ? 'pago=revisar' : 'pago=no');
    const crd = q.get('crd') || '';
    if (await DB.yaProcesado(env, 'tp_' + pend.orden)) { /* el aviso de Tilopay llegó antes que el cliente: el pago ya está, falta la tarjeta (una sola vez por orden) */
      if (pend.guardar && TP.tokenValido(crd) && (await DB.leer(env, `negocios/${tid}/privado/cobro`))?.orden !== pend.orden) { await DB.escribir(env, `negocios/${tid}/privado/cobro`, { token: crd, correo: pend.correo || TP.correoTarjeta(tid, n.email), ultimos: v.ultimos || '', orden: pend.orden, desde: DB.ahoraPA() });
        await DB.escribir(env, `negocios/${tid}`, { cobro: { ...(n.cobro || {}), auto: true, cancelada: null, token: 'tilopay', tarjeta: v.ultimos ? 'Tarjeta •••• ' + String(v.ultimos).slice(-4) : 'Tarjeta guardada' } }); }
      return volver('pago=ok'); }
    if (pend.guardar && TP.tokenValido(crd)) await DB.escribir(env, `negocios/${tid}/privado/cobro`, { token: crd, correo: pend.correo || TP.correoTarjeta(tid, n.email), ultimos: v.ultimos || '', orden: pend.orden, desde: DB.ahoraPA() }); // tarjeta para la mensualidad: solo la lee el servidor
    if (pend.guardar && !TP.tokenValido(crd)) { // se suscribió pero Tilopay no devolvió la tarjeta: avisar a Glow para revisarlo (el cobro de cada mes no correría solo)
      console.warn('suscripcion sin crd', tid, [...q.keys()].join(','));
      await DB.escribir(env, `negocios/glow/outbox/o${Date.now().toString(36)}`, { id: `o${Date.now().toString(36)}`, canal: 'Panel', estado: 'entregado', tipo: 'Revisar suscripción', texto: `${n.nombre} pagó su suscripción, pero Tilopay no devolvió la tarjeta guardada. Su próximo mes no se cobraría solo: revisar.`, fecha: DB.ahoraPA() }); }
    await registrarGlow(env, n, { concepto: pend.concepto, monto: v.monto, metodo: 'Tilopay', codOper: v.id || pend.orden, guardar: !!pend.guardar && TP.tokenValido(crd), ultimos: v.ultimos || '', acepto: pend.acepto || null });
    return volver('pago=ok');
  }
  return new Response('no', { status: 400 });
}

/** POST /pagos/probar { apiuser, password, key }: el dueño prueba sus credenciales de Tilopay antes de guardarlas (no cobra nada). */
export async function probar(req) {
  const { apiuser, password, key } = await req.json().catch(() => ({}));
  if (!apiuser || !password || !key) return json({ ok: false, error: 'Faltan el usuario, la contraseña o la llave de API' }, 400);
  try { await TP.probar({ apiuser, password, key }); return json({ ok: true }); }
  catch (e) { return json({ ok: false, error: e.message }, 200); }
}
