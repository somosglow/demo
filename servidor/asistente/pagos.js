/* Glow · Pagos en línea con PagueloFacil (Enlace de Pago).
   Dos usos con el mismo motor:
   1) Abono de una cita: el cliente paga en la página segura de PagueloFacil y el dinero va DIRECTO a la cuenta
      PagueloFacil del negocio (sus llaves están en negocios/{tid}/privado/pagos; Glow no toca ese dinero).
   2) Cobro de Glow a los negocios (instalación y mensualidad): usa las llaves de Glow (secretos PF_CCLW y PF_TOKEN).
   Seguridad: nunca confiamos en lo que llega al regresar del pago (se puede falsificar en la barra del navegador).
   Consultamos la operación en la API de PagueloFacil y solo si está aprobada y el monto cuadra la registramos.
   Documentación: developers.paguelofacil.com → Guías → Enlace de Pago; API-Transacciones (MerchantTransactions). */
import * as DB from './db.js';

/* ---------- Lógica pura (probada en pagos.test.mjs) ---------- */
export const BASES = {
  sandbox: { checkout: 'https://sandbox.paguelofacil.com/LinkDeamon.cfm', api: 'https://api-sand.pfserver.net' },
  produccion: { checkout: 'https://secure.paguelofacil.com/LinkDeamon.cfm', api: 'https://api.pfserver.net' },
};
export const base = entorno => BASES[entorno === 'produccion' ? 'produccion' : 'sandbox'];
/** PagueloFacil pide RETURN_URL (y PF_CF) en hexadecimal. */
export const hex = s => Array.from(new TextEncoder().encode(String(s))).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
export const dinero = n => (Math.round(Number(n) * 100) / 100).toFixed(2);

/** Campos del Enlace de Pago. Mínimo $1.00, solo USD; la descripción hasta 150 caracteres. */
export function camposEnlace({ cclw, monto, descripcion, retorno, parms = {}, expira = 900, soloTarjeta = true }) {
  const m = Number(monto);
  if (!cclw) throw new Error('El negocio no tiene PagueloFacil conectado');
  if (!(m >= 1)) throw new Error('PagueloFacil cobra desde $1.00');
  const f = { CCLW: cclw, CMTN: dinero(m), CDSC: String(descripcion || 'Pago').slice(0, 150), EXPIRES_IN: String(expira) };
  if (retorno) f.RETURN_URL = hex(retorno);
  if (soloTarjeta) f.CARD_TYPE = 'CARD';
  Object.entries(parms).forEach(([k, v]) => { if (/^PARM_\d+$/.test(k)) f[k] = String(v).slice(0, 150); });
  return f;
}
/** Lee la respuesta de la consulta de operaciones y decide si el pago está aprobado. */
export function leerOperacion(j, codOper) {
  const lista = Array.isArray(j?.data) ? j.data : Array.isArray(j?.data?.data) ? j.data.data : j?.data ? [j.data] : [];
  const op = lista.find(x => String(x.codOper || x.CodOper || x.oper || '') === String(codOper)) || lista[0];
  if (!op) return { aprobada: false, monto: 0, codOper };
  const est = String(op.status ?? op.estado ?? op.Status ?? op.txStatus ?? '').toLowerCase();
  const aprobada = op.status === 1 || ['1', 'approved', 'aprobada', 'aprobado', 'success'].includes(est);
  return { aprobada, monto: Number(op.totalPay ?? op.amount ?? op.TotalPagado ?? 0), codOper: op.codOper || codOper, tarjeta: op.cardType || op.Tipo || '' };
}
/** El monto aprobado tiene que cubrir lo que se esperaba (con un centavo de tolerancia). */
export const montoCuadra = (pagado, esperado) => Number(pagado) + 0.01 >= Number(esperado);

/* ---------- Llamadas a PagueloFacil ---------- */
export async function crearEnlace(cred, datos) {
  const f = camposEnlace({ cclw: cred.cclw, ...datos });
  const r = await fetch(base(cred.entorno).checkout, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(f).toString() });
  const j = await r.json().catch(() => ({}));
  if (!(j?.headerStatus?.code === 200 || j?.success) || !j?.data?.url) throw new Error('PagueloFacil no creó el enlace: ' + (j?.headerStatus?.description || j?.message || r.status));
  return { url: j.data.url, codigo: j.data.code || '' };
}
export async function consultar(cred, codOper) {
  const u = `${base(cred.entorno).api}/PFManagementServices/api/v1/MerchantTransactions?filter=${encodeURIComponent('codOper::' + codOper)}`;
  const r = await fetch(u, { headers: { authorization: cred.token, 'content-type': 'application/json' } });
  return leerOperacion(await r.json().catch(() => ({})), codOper);
}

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
const credNegocio = async (env, tid) => { const p = await DB.leer(env, `negocios/${tid}/privado/pagos`); return p?.cclw && p?.token ? { cclw: p.cclw, token: p.token, entorno: p.entorno || 'sandbox' } : null; };
const credGlow = env => ({ cclw: env.PF_CCLW, token: env.PF_TOKEN, entorno: env.PF_ENTORNO === 'produccion' ? 'produccion' : 'sandbox' });
const appUrl = (env, n) => `${env.APP_URL || 'https://somosglow.github.io/demo/plataforma/'}#/s/${n.slug}`;

/** POST /pagos/abono { tid, bid } → { url } del pago seguro del abono de esa cita. El monto lo pone el servidor, no el cliente. */
export async function abono(req, env) {
  const { tid, bid } = await req.json().catch(() => ({}));
  if (!/^[\w-]{3,40}$/.test(tid || '') || !/^[\w-]{3,40}$/.test(bid || '')) return json({ error: 'faltan datos' }, 400);
  const [n, b, cred] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/bookings/${bid}`), credNegocio(env, tid)]);
  if (!n || !b) return json({ error: 'no existe' }, 404);
  if (!cred || !n.pagos?.enLinea) return json({ error: 'Este negocio todavía no recibe pagos en línea' }, 409);
  const falta = Math.min(Number(b.pago?.deposito || 0), Number(b.total || 0)) - Number(b.pago?.pagado || 0);
  if (!(falta >= 1)) return json({ error: 'Esta cita no tiene abono pendiente' }, 409);
  const retorno = `${new URL(req.url).origin}/pagos/retorno?t=abono&tid=${tid}&bid=${bid}`;
  const e = await crearEnlace(cred, { monto: falta, descripcion: `Abono de tu cita en ${n.nombre}`, retorno, parms: { PARM_1: bid }, expira: 900 });
  await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago: { ...(b.pago || {}), enlace: e.codigo, enlaceEn: DB.ahoraPA() } });
  return json({ url: e.url });
}

/** POST /cobros/enlace { tid, c: instalacion|mensualidad, guardar } → { url } para que el negocio le pague a Glow. */
export async function enlaceGlow(req, env, { montoMensual, cuotaInstalacion }) {
  const { tid, c, guardar } = await req.json().catch(() => ({}));
  const n = /^[\w-]{3,40}$/.test(tid || '') ? await DB.leer(env, `negocios/${tid}`) : null; if (!n) return json({ error: 'no existe' }, 404);
  if (!env.PF_CCLW || !env.PF_TOKEN) return json({ error: 'Glow todavía no tiene PagueloFacil conectado' }, 409);
  const concepto = c === 'instalacion' ? 'instalacion' : 'mensualidad';
  const monto = concepto === 'instalacion' ? cuotaInstalacion(n) : montoMensual(n);
  if (!(monto >= 1)) return json({ error: 'No hay nada por pagar' }, 409);
  const retorno = `${new URL(req.url).origin}/pagos/retorno?t=glow&tid=${tid}&c=${concepto}&g=${guardar ? 1 : 0}`;
  const e = await crearEnlace(credGlow(env), { monto, descripcion: `Glow · ${concepto === 'instalacion' ? 'Instalación' : 'Mensualidad plan ' + n.plan} · ${n.nombre}`, retorno, parms: { PARM_1: tid, PARM_2: concepto }, expira: 1800 });
  return json({ url: e.url });
}

/** GET /pagos/retorno: PagueloFacil devuelve al cliente aquí. Verificamos con la API y lo mandamos de vuelta a la app. */
export async function retorno(req, env, { registrarGlow, esperadoGlow }) {
  const q = new URL(req.url).searchParams; const t = q.get('t'); const tid = q.get('tid') || ''; const oper = q.get('Oper') || q.get('oper') || '';
  const n = /^[\w-]{3,40}$/.test(tid) ? await DB.leer(env, `negocios/${tid}`) : null;
  if (!n) return new Response('Negocio no encontrado', { status: 404 });
  const volver = (extra) => ir(t === 'glow' ? `${env.APP_URL || 'https://somosglow.github.io/demo/plataforma/'}#/pagar/${n.slug}?${extra}` : `${appUrl(env, n)}?${extra}`);
  if (!/^[\w-]{4,80}$/.test(oper)) return volver('pago=no');
  if (t === 'abono') {
    const bid = q.get('bid') || ''; const b = /^[\w-]{3,40}$/.test(bid) ? await DB.leer(env, `negocios/${tid}/bookings/${bid}`) : null; const cred = await credNegocio(env, tid);
    if (!b || !cred) return volver('pago=no');
    const v = await consultar(cred, oper); const esperado = Math.min(Number(b.pago?.deposito || 0), Number(b.total || 0)) - Number(b.pago?.pagado || 0);
    if (!v.aprobada || !montoCuadra(v.monto, Math.max(0, esperado))) return volver(`cita=${b.codigo}&pago=no`);
    if (await DB.yaProcesado(env, 'pfa_' + oper)) return volver(`cita=${b.codigo}&pago=ok`);
    const pago = { ...(b.pago || {}), pagado: Number(b.pago?.pagado || 0) + v.monto, metodo: 'Tarjeta', codOper: oper, pagadoEn: DB.ahoraPA(), enLinea: true };
    await DB.escribir(env, `negocios/${tid}/bookings/${bid}`, { pago, ...(b.estado === 'pendiente' ? { estado: 'confirmada' } : {}) });
    const c = b.cid ? await DB.leer(env, `negocios/${tid}/clients/${b.cid}`) : null;
    if (c?.tel) await DB.escribir(env, `negocios/${tid}/outbox/o${oper.replace(/\W/g, '').slice(-12)}`, { tid, cid: c.id, bid, canal: 'WhatsApp', para: 'cliente', tipo: 'Abono recibido', tel: c.tel, estado: 'pendiente', fecha: DB.ahoraPA(),
      texto: `✅ ${n.nombre} recibió tu abono de $${dinero(v.monto)}. Tu cita quedó apartada (código ${b.codigo}). Se descuenta del total. N.º de operación ${oper}.` });
    await DB.escribir(env, `negocios/${tid}/outbox/p${oper.replace(/\W/g, '').slice(-12)}`, { tid, bid, canal: 'Panel', para: 'dueno', tipo: 'Abono en línea', estado: 'entregado', fecha: DB.ahoraPA(), texto: `💳 ${c?.nombre || 'Un cliente'} abonó $${dinero(v.monto)} en línea para su cita ${b.codigo}.` });
    return volver(`cita=${b.codigo}&pago=ok`);
  }
  if (t === 'glow') {
    const concepto = q.get('c') === 'instalacion' ? 'instalacion' : 'mensualidad';
    const v = await consultar(credGlow(env), oper);
    if (!v.aprobada || !montoCuadra(v.monto, esperadoGlow(n, concepto))) return volver('pago=no');
    if (await DB.yaProcesado(env, 'pf_' + oper)) return volver('pago=ok');
    await registrarGlow(env, n, { concepto, monto: v.monto, metodo: 'Tarjeta', codOper: oper, guardar: q.get('g') === '1' });
    return volver('pago=ok');
  }
  return new Response('no', { status: 400 });
}

/** POST /pagos/probar { cclw, token, entorno }: el dueño prueba sus llaves antes de guardarlas (crea un enlace de $1 que no se usa). */
export async function probar(req) {
  const { cclw, token, entorno } = await req.json().catch(() => ({}));
  if (!cclw || !token) return json({ ok: false, error: 'Faltan el CCLW o el token' }, 400);
  try { await crearEnlace({ cclw, token, entorno }, { monto: 1, descripcion: 'Prueba de conexión Glow', expira: 60 }); return json({ ok: true }); }
  catch (e) { return json({ ok: false, error: e.message }, 200); }
}
