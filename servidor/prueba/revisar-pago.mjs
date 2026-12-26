// Solo lectura: qué dice Tilopay de los abonos del salón de prueba. No imprime nombres, teléfonos ni tarjetas.
import * as DB from '../asistente/db.js'; import * as TP from '../asistente/tilopay.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, tid = 'tqvf3pvj3t';
const cred = { key: process.env.TILOPAY_KEY, apiuser: process.env.TILOPAY_USER, password: process.env.TILOPAY_PASS };
const bs = (await DB.lista(env, `negocios/${tid}/bookings`)).filter(b => (b.pago?.ordenEn || '') >= '2026-12-26');
const token = await TP.token(cred);
for (const b of bs) for (const o of [b.pago.orden, ...(b.pago.previas || []).map(x => x.orden)]) {
  const r = await fetch(`${TP.HOST}/api/v1/consult`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', authorization: 'bearer ' + token }, body: JSON.stringify({ key: cred.key, orderNumber: o, merchantId: '' }) }).then(r => r.json()).catch(e => ({ error: e.message }));
  const l = [].concat(r.response || []); console.log('RES', b.codigo, b.estado, 'orden', b.pago.ordenEn, 'pagado', b.pago.pagado || 0, '| tipo', r.type, r.message || r.error || '', '| intentos', l.length, 'claves', Object.keys(r).join(','), 'tipoResp', Array.isArray(r.response) ? 'lista' : typeof r.response, 'dep', b.pago.deposito, 'monto', b.pago.ordenMonto, 'leido', JSON.stringify({ ...TP.leerConsulta(r, o), orden: '', id: '#', auth: '#', ultimos: '#' }));
  for (const x of l) if (x && typeof x === 'object') console.log('RES   ', JSON.stringify(Object.fromEntries(['code', 'response', 'responseText', 'description', 'result', 'amount', 'currency', 'environment', 'date', 'capture', 'reason', 'state', 'status', 'orderNumber', 'type', 'modifications', 'is_approved', 'captured', 'approved', 'orderHash'].filter(k => k in x).map(k => [k + ':' + typeof x[k], k === 'orderNumber' ? String(x[k] === o) : String(typeof x[k] === 'object' ? JSON.stringify(x[k]) : x[k]).replace(/\d{6,}/g, '#').slice(0, 160)]))), 'campos', Object.keys(x).join(','));
}
