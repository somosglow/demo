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
import * as CO from './correo.js';
export const { dinero, montoCuadra } = TP;

/* ---------- Rutas del servidor ---------- */
const json = (o, s = 200, extra = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...cors(), ...extra } });
/* Solo la app de Glow puede llamar a estas rutas desde el navegador (APP_ORIGENES, separadas por coma). */
let ORIGEN = 'https://somosglow.github.io';
export const fijarOrigen = (req, env) => { const o = req.headers.get('origin') || ''; const ok = String(env.APP_ORIGENES || 'https://somosglow.github.io').split(',').map(x => x.trim()); ORIGEN = ok.includes(o) ? o : ok[0]; return !o || ok.includes(o); };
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
const appUrl = (env, n) => `${env.APP_URL || 'https://somosglow.github.io/demo/plataforma/'}#/s/${n.slug}`;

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
  const cli = cliente && /^[\w-]{3,40}$/.test(cliente.id || '') && cliente.id === b.cid
    ? DB.escribir(env, `negocios/${n.id}/clients/${cliente.id}`, { id: cliente.id, tid: n.id, nombre: String(cliente.nombre || '').slice(0, 80), tel: String(cliente.tel || '').slice(0, 30), email: '', creado: DB.ahoraPA(), sellos: 0, premios: 0 }, { soloSiNuevo: true }).catch(() => {}) : null;
  const [ok] = await Promise.all([ // todo a la vez: cita, hora ocupada y cliente
    DB.escribir(env, `negocios/${n.id}/bookings/${bid}`, b, { soloSiNuevo: true }).then(() => true, () => false),
    DB.escribir(env, `negocios/${n.id}/ocupado/${bid}`, { staffId: b.staffId || null, inicio: b.inicio, dur: b.dur, estado: b.estado, sucursal: b.sucursal }).catch(() => {}), cli]);
  return ok ? b : DB.leer(env, `negocios/${n.id}/bookings/${bid}`);
}

/** POST /citas/guardar { tid, cita, cliente }: la app manda cada reserva también aquí, así llega al negocio aunque el celular
    no logre escribir en la base (redes lentas, Safari). El servidor revisa servicios y precios; si ya existe, no la toca. */
export async function guardarCita(req, env) {
  const { tid, cita, cliente } = await req.json().catch(() => ({}));
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(cita?.id || '')) return json({ error: 'faltan datos' }, 400);
  const n = await DB.leer(env, `negocios/${tid}`); if (!n || n.demo) return json({ error: 'no existe' }, 404);
  if (await DB.leer(env, `negocios/${tid}/bookings/${cita.id}`)) return json({ ok: true, ya: true });
  const b = await citaDesdeApp(env, n, cita.id, cita, { conAbono: false, cliente });
  return b ? json({ ok: true }) : json({ error: 'cita inválida' }, 422);
}
/** POST /diag { donde, codigo, detalle }: errores de la app del cliente (para ver qué falla en cada celular). Solo va al registro. */
export async function diag(req) {
  const d = await req.json().catch(() => ({}));
  console.warn('diag', JSON.stringify({ donde: String(d.donde || '').slice(0, 40), codigo: String(d.codigo || '').slice(0, 80), detalle: String(d.detalle || '').slice(0, 300), ua: (req.headers.get('user-agent') || '').slice(0, 160) }));
  return json({ ok: true });
}

/** POST /pagos/abono { tid, bid } → { url } de la página de pago de Tilopay. El monto lo pone el servidor, no el cliente. */
export async function abono(req, env) {
  const { tid, bid, cita } = await req.json().catch(() => ({}));
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(bid || '')) return json({ error: 'faltan datos' }, 400);
  /* Todo lo que se necesita se pide a la vez (negocio, cita, credenciales, servicios, cliente) para que el pago abra rápido. */
  const cid = cita?.cid && /^[\w-]{3,40}$/.test(cita.cid) ? cita.cid : '';
  let [n, b, cred, svs, c] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/bookings/${bid}`), credNegocio(env, tid),
    cita ? DB.lista(env, `negocios/${tid}/services`) : null, cid ? DB.leer(env, `negocios/${tid}/clients/${cid}`) : null]);
  if (!n) return json({ error: 'no existe' }, 404);
  if (!cred || !n.pagos?.enLinea) return json({ error: 'Este negocio todavía no recibe pagos en línea' }, 409);
  if (cred) TP.token(cred).catch(() => {}); // calienta la sesión con Tilopay mientras se guarda la cita
  const orden = TP.nuevaOrden('ab', bid);
  if (!b && cita) b = await citaDesdeApp(env, n, bid, cita, { servicios: svs, orden }).catch(e => { console.error('cita', e.message); return null; }); // el celular todavía no la subió: la guarda el servidor
  if (!b) return json({ error: 'no existe' }, 404);
  const falta = Math.min(Number(b.pago?.deposito || 0), Number(b.total || 0)) - Number(b.pago?.pagado || 0);
  if (!(falta >= 1)) return json({ error: 'Esta cita no tiene abono pendiente' }, 409);
  if (!c && b.cid && b.cid !== cid) c = await DB.leer(env, `negocios/${tid}/clients/${b.cid}`);
  if (b.pago?.orden !== orden) await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago: { ...(b.pago || {}), orden, ordenEn: DB.ahoraPA() } }); // la orden queda guardada antes de cobrar
  const retorno = `${new URL(req.url).origin}/pagos/retorno?t=abono&tid=${tid}&bid=${bid}`;
  const e = await TP.crearPago(cred, { monto: falta, orden, retorno, cliente: { nombre: c?.nombre || cita?.nombreCliente || '', tel: c?.tel || '', email: c?.email }, datos: { t: 'abono', tid, bid } });
  return json({ url: e.url });
}

/** GET /pagos/calentar?tid=: la app lo llama al llegar a confirmar la cita; deja lista la sesión con Tilopay y la base. */
export async function calentar(req, env) {
  const tid = new URL(req.url).searchParams.get('tid') || '';
  if (/^[\w-]{3,40}$/.test(tid)) { const cred = await credNegocio(env, tid).catch(() => null); if (cred) await TP.token(cred).catch(() => {}); }
  return json({ ok: true }, 200, { 'cache-control': 'no-store' });
}

/** POST /cobros/enlace { tid, c: instalacion|mensualidad, guardar } → { url } para que el negocio le pague a Glow. */
export async function enlaceGlow(req, env, { montoMensual, cuotaInstalacion }) {
  const { tid, c, guardar } = await req.json().catch(() => ({}));
  const n = /^[\w-]{3,40}$/.test(tid || '') ? await DB.leer(env, `negocios/${tid}`) : null; if (!n) return json({ error: 'no existe' }, 404);
  const cred = credGlow(env); if (!cred) return json({ error: 'Glow todavía no tiene Tilopay conectado' }, 409);
  const concepto = c === 'instalacion' ? 'instalacion' : 'mensualidad';
  const monto = concepto === 'instalacion' ? cuotaInstalacion(n) : montoMensual(n);
  if (!(monto >= 1)) return json({ error: 'No hay nada por pagar' }, 409);
  const orden = TP.nuevaOrden('gl', tid);
  await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { orden, concepto, monto, guardar: !!guardar, fecha: DB.ahoraPA() });
  const retorno = `${new URL(req.url).origin}/pagos/retorno?t=glow&tid=${tid}`;
  const e = await TP.crearPago(cred, { monto, orden, retorno, webhook: `${new URL(req.url).origin}/cobros/aviso?tid=${tid}`, guardarTarjeta: !!guardar, cliente: { nombre: n.dueno || n.nombre, tel: n.tel, email: n.email }, datos: { t: 'glow', tid, concepto } });
  return json({ url: e.url });
}

/** GET /pagos/retorno: Tilopay devuelve al cliente aquí. Consultamos en Tilopay la orden que NOSOTROS guardamos y volvemos a la app. */
export async function retorno(req, env, { registrarGlow, esperadoGlow }) {
  const q = new URL(req.url).searchParams; const t = q.get('t'); const tid = q.get('tid') || '';
  const n = /^[\w-]{3,40}$/.test(tid) ? await DB.leer(env, `negocios/${tid}`) : null;
  if (!n) return new Response('Negocio no encontrado', { status: 404 });
  const volver = (extra) => ir(t === 'glow' ? `${env.APP_URL || 'https://somosglow.github.io/demo/plataforma/'}#/pagar/${n.slug}?${extra}` : `${appUrl(env, n)}?${extra}`);
  if (t === 'abono') {
    const bid = q.get('bid') || ''; const b = /^[\w-]{3,40}$/.test(bid) ? await DB.leer(env, `negocios/${tid}/bookings/${bid}`) : null; const cred = await credNegocio(env, tid);
    if (!b || !cred || !b.pago?.orden) return volver('pago=no');
    const v = await TP.asegurarCaptura(cred, await TP.consultar(cred, b.pago.orden)); const esperado = Math.min(Number(b.pago?.deposito || 0), Number(b.total || 0)) - Number(b.pago?.pagado || 0);
    if (!v.aprobada || !montoCuadra(v.monto, Math.max(0, esperado))) return volver(`cita=${b.codigo}&pago=no`);
    if (await DB.yaProcesado(env, 'tpa_' + b.pago.orden)) return volver(`cita=${b.codigo}&pago=ok`); // ya se registró (recargó la página)
    const pago = { ...(b.pago || {}), pagado: Number(b.pago?.pagado || 0) + v.monto, metodo: 'Tilopay', idTilopay: v.id, pagadoEn: DB.ahoraPA(), enLinea: true, prueba: v.entorno === 'Test' };
    await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago, ...(b.estado === 'pendiente' ? { estado: 'confirmada' } : {}) });
    const c = b.cid ? await DB.leer(env, `negocios/${tid}/clients/${b.cid}`) : null; const ref = b.pago.orden.replace(/\W/g, '').slice(-12);
    if (c?.tel) await DB.escribir(env, `negocios/${tid}/outbox/o${ref}`, { tid, cid: c.id, bid, canal: 'WhatsApp', para: 'cliente', tipo: 'Abono recibido', tel: c.tel, estado: 'pendiente', fecha: DB.ahoraPA(),
      texto: `✅ ${n.nombre} recibió tu abono de $${dinero(v.monto)}. Tu cita quedó apartada (código ${b.codigo}). Se descuenta del total. Comprobante: ${v.id || b.pago.orden}.` });
    await DB.escribir(env, `negocios/${tid}/outbox/p${ref}`, { tid, bid, canal: 'Panel', para: 'dueno', tipo: 'Abono en línea', estado: 'entregado', fecha: DB.ahoraPA(), texto: `💳 ${c?.nombre || 'Un cliente'} abonó $${dinero(v.monto)} en línea para su cita ${b.codigo}.${v.entorno === 'Test' ? ' (pago de prueba)' : ''}` });
    const refPago = v.id || b.pago.orden;
    await Promise.all([ // comprobantes por correo (si hay correo y el servicio está activo)
      c?.email ? CO.enviar(env, { para: c.email, ...CO.abonoCliente(n, b, v.monto, refPago) }) : null,
      n.email ? CO.enviar(env, { para: n.email, ...CO.abonoNegocio(n, b, v.monto, refPago, c?.nombre) }) : null,
    ].filter(Boolean)).catch(e => console.error('correo', e.message));
    return volver(`cita=${b.codigo}&pago=ok`);
  }
  if (t === 'glow') {
    const pend = await DB.leer(env, `negocios/${tid}/privado/cobroPendiente`); const cred = credGlow(env);
    if (!pend?.orden || !cred) return volver('pago=no');
    const v = await TP.asegurarCaptura(cred, await TP.consultar(cred, pend.orden));
    if (!v.aprobada || !montoCuadra(v.monto, esperadoGlow(n, pend.concepto))) return volver('pago=no');
    if (await DB.yaProcesado(env, 'tp_' + pend.orden)) return volver('pago=ok');
    const crd = q.get('crd') || '';
    if (pend.guardar && TP.tokenValido(crd)) await DB.escribir(env, `negocios/${tid}/privado/cobro`, { token: crd, ultimos: v.ultimos || '', desde: DB.ahoraPA() }); // tarjeta para la mensualidad: solo la lee el servidor
    await registrarGlow(env, n, { concepto: pend.concepto, monto: v.monto, metodo: 'Tilopay', codOper: v.id || pend.orden, guardar: !!pend.guardar && TP.tokenValido(crd), ultimos: v.ultimos || '' });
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
