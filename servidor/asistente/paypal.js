// PayPal activo desde el 21 dic 2026 (clave recargada 14:19).
/* PayPal para la mensualidad o la instalación que los negocios le pagan a Glow (no para abonos de citas: ese dinero es del salón).
   Botón oficial de PayPal en la app (saldo PayPal o tarjeta). El servidor crea la orden con el monto que toca y, al aprobarla
   la persona, la captura y verifica estado, monto y moneda antes de registrar el pago.
   Variables: PAYPAL_CLIENT_ID (pública, en wrangler.toml o secreto) y secreto PAYPAL_SECRET. PAYPAL_ENV = "sandbox" para pruebas. */
import * as DB from './db.js';

/* El ID de cliente es público (va al navegador); la clave secreta jamás. Si alguien las cruzó al cargarlas, no se publica nada. */
const limpio = v => String(v || '').replace(/\s+/g, '');
const cid = env => limpio(env.PAYPAL_ID_PUBLICO || env.PAYPAL_CLIENT_ID);
// La clave secreta: PAYPAL_SECRET; si por error quedó en el otro secreto, se toma la que no es el ID.
const candidatas = env => [env.PAYPAL_SECRET, env.PAYPAL_CLIENT_ID].map(limpio).filter((v, i, a) => v && v !== cid(env) && a.indexOf(v) === i);
const sec = env => candidatas(env)[0] || '';
const idValido = env => cid(env) !== sec(env) && /^[AB][\w-]{40,}$/.test(cid(env));
export const idPublico = env => configurado(env) && idValido(env) ? cid(env) : '';
/** GET /pagos/paypal/estado: prueba las claves pidiendo un token a PayPal (no muestra valores). */
export async function probar(env, cors) { if (!configurado(env)) return json({ ok: false, estado: 'falta' }, 200, cors); try { await token(env); return json({ ok: true, candidatas: candidatas(env).length }, 200, cors); } catch (e) { return json({ ok: false, estado: 'clave rechazada por PayPal', detalle: ultimoError.slice(0, 160), idLargo: cid(env).length, claveLargo: sec(env).length, candidatas: candidatas(env).length }, 200, cors); } }
/** Para el diagnóstico (sin mostrar valores): 'ok', 'falta' o 'cruzadas'. */
export const estado = env => !configurado(env) ? 'falta' : idValido(env) ? 'ok' : 'cruzadas';
export const configurado = env => !!(cid(env) && sec(env));
const base = env => env.PAYPAL_ENV === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
const dinero = n => (Math.round(Number(n) * 100) / 100).toFixed(2);
const json = (o, s = 200, cors = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors } });

let buena = null, ultimoError = '';
async function token(env) {
  for (const k of buena ? [buena] : candidatas(env)) { // si las claves se cargaron cruzadas, sirve la que PayPal acepte
    const r = await fetch(base(env) + '/v1/oauth2/token', { method: 'POST', headers: { authorization: 'Basic ' + btoa(cid(env) + ':' + k), 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' });
    const j = await r.json().catch(() => ({})); if (r.ok && j.access_token) { buena = k; return j.access_token; }
    console.warn('paypal token', r.status, j.error || ''); ultimoError = `${r.status} ${j.error || ''} ${j.error_description || ''}`.trim();
  }
  throw new Error('PayPal no respondió. Intenta con tarjeta o Yappy.');
}
const pp = async (env, ruta, body) => { const r = await fetch(base(env) + ruta, { method: 'POST', headers: { authorization: 'Bearer ' + await token(env), 'content-type': 'application/json', prefer: 'return=representation' }, body: JSON.stringify(body || {}) }); return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) }; };

/** Revisa lo que PayPal devolvió al capturar (función pura). */
export function capturaValida(j, monto) {
  const cap = j?.purchase_units?.[0]?.payments?.captures?.[0];
  if (j?.status !== 'COMPLETED' || !cap || !['COMPLETED', 'PENDING'].includes(cap.status)) return { ok: false, motivo: 'no completado' };
  if (cap.amount?.currency_code !== 'USD' || Math.abs(Number(cap.amount?.value) - Number(monto)) > 0.009) return { ok: false, motivo: 'monto distinto' };
  return { ok: true, id: cap.id, pendiente: cap.status === 'PENDING' };
}

/** POST /pagos/paypal/orden { tid, c } → { id } */
export async function orden(req, env, { montoMensual, cuotaInstalacion, cors }) {
  if (!configurado(env)) return json({ error: 'Glow todavía no recibe pagos con PayPal' }, 409, cors);
  const d = await req.json().catch(() => ({})); const tid = String(d.tid || '');
  const n = /^[\w-]{3,40}$/.test(tid) ? await DB.leer(env, `negocios/${tid}`) : null; if (!n) return json({ error: 'no existe' }, 404, cors);
  const concepto = d.c === 'instalacion' ? 'instalacion' : 'mensualidad'; const monto = concepto === 'instalacion' ? cuotaInstalacion(n) : montoMensual(n);
  if (!(monto >= 1)) return json({ error: 'No hay nada por pagar' }, 409, cors);
  const r = await pp(env, '/v2/checkout/orders', { intent: 'CAPTURE', purchase_units: [{ reference_id: tid, custom_id: `${tid}|${concepto}`.slice(0, 127), description: `${concepto === 'instalacion' ? 'Instalación' : 'Mensualidad'} Glow · ${n.nombre}`.slice(0, 127), amount: { currency_code: 'USD', value: dinero(monto) } }], application_context: { brand_name: 'GLOW APP', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' } });
  if (!r.ok || !r.j.id) { console.warn('paypal orden', r.status, JSON.stringify(r.j).slice(0, 300)); return json({ error: 'No pudimos abrir PayPal. Intenta de nuevo.' }, 502, cors); }
  await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { orden: r.j.id, concepto, monto, via: 'paypal', guardar: false, estadoEnLinea: 'esperando', fecha: DB.ahoraPA() });
  return json({ id: r.j.id }, 200, cors);
}

/** POST /pagos/paypal/capturar { tid, orderID } → { ok } */
export async function capturar(req, env, { registrarGlow, cors }) {
  if (!configurado(env)) return json({ error: 'PayPal no está activo' }, 409, cors);
  const d = await req.json().catch(() => ({})); const tid = String(d.tid || ''), id = String(d.orderID || '');
  if (!/^[\w-]{3,40}$/.test(tid) || !/^[A-Z0-9]{8,40}$/.test(id)) return json({ error: 'datos inválidos' }, 400, cors);
  const [n, pend] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/privado/cobroPendiente`)]);
  if (!n || !pend || pend.via !== 'paypal' || pend.orden !== id) return json({ error: 'Ese pago no corresponde. Escríbenos y lo revisamos.' }, 409, cors);
  if (await DB.yaProcesado(env, 'pp_' + id)) return json({ ok: true }, 200, cors);
  const r = await pp(env, `/v2/checkout/orders/${id}/capture`);
  const v = capturaValida(r.j, pend.monto);
  if (!v.ok) { console.warn('paypal captura', tid, id, v.motivo, r.status); await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { estadoEnLinea: 'fallido' }); return json({ error: 'PayPal no confirmó el pago. No se te cobró; intenta de nuevo o usa otra forma de pago.' }, 402, cors); }
  await registrarGlow(env, n, { concepto: pend.concepto, monto: Number(pend.monto), metodo: 'PayPal', codOper: v.id });
  await DB.escribir(env, `negocios/${tid}/privado/cobroPendiente`, { estadoEnLinea: 'pagado' });
  return json({ ok: true, pendiente: v.pendiente }, 200, cors);
}
