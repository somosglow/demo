// Pruebas de punta a punta del servidor con una base de datos de mentira (en memoria): recordatorios, envíos, cobros, registro y chats.
import test from 'node:test'; import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import * as DB from './db.js';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = JSON.stringify({ client_email: 'x@y', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
const RAIZ = 'projects/glow-plataforma/databases/(default)/documents/';
const deV = v => 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, deV(x)])) : 'arrayValue' in v ? (v.arrayValue.values || []).map(deV) : 'integerValue' in v ? +v.integerValue : Object.values(v)[0];
const aV = v => v == null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { doubleValue: v } : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(aV) } } : { mapValue: { fields: campos(v) } };
const campos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, aV(v)]));

/** base: { 'negocios/a': {...} }. op: { sinIndice, roto: /regex de rutas que fallan/, wa, tilopay } */
function mundo(base, op = {}) {
  const m = new Map(Object.entries(base)); const ver = {}; const log = { http: 0, leidos: 0, wa: [], cobros: 0 };
  const R = (o, status = 200) => new Response(JSON.stringify(o), { status });
  const D = (k, v) => ({ name: RAIZ + k, fields: campos(v), updateTime: 'v' + (ver[k] || 0) });
  const cumple = (v, w) => { if (!w) return true; if (w.compositeFilter) return w.compositeFilter.filters.every(f => cumple(v, f)); const { field, op: o, value } = w.fieldFilter; const x = field.fieldPath.split('.').reduce((a, k) => a?.[k], v), y = deV(value);
    return o === 'EQUAL' ? x === y : o === 'IN' ? y.includes(x) : x == null ? false : o === 'GREATER_THAN_OR_EQUAL' ? x >= y : x < y; };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => {
    url = String(url); log.http++;
    if (url.includes('oauth2')) return R({ access_token: 't' });
    if (url.includes('graph.facebook')) { log.wa.push(JSON.parse(o.body)); return R({ messages: [{ id: 'wamid' }] }); }
    if (!url.includes('firestore')) return op.tilopay ? op.tilopay(url, o, log) : R({});
    let p = decodeURIComponent(url.split('/documents')[1].split('?')[0]).replace(/^\//, ''); const q = new URLSearchParams(url.split('?')[1] || '');
    if (op.roto && op.roto.test(p)) return R({ error: { message: 'Quota exceeded.' } }, 429);
    if (p.endsWith(':batchGet')) return R(JSON.parse(o.body).documents.map(d => d.replace(RAIZ, '')).map(k => m.has(k) ? { found: D(k, m.get(k)) } : { missing: k }));
    if (p.endsWith(':commit')) { if (op.roto && JSON.parse(o.body).writes.some(w => op.roto.test(w.update.name.replace(RAIZ, '')))) return R({ error: { message: 'Quota exceeded.' } }, 429); JSON.parse(o.body).writes.forEach(w => { const k = w.update.name.replace(RAIZ, ''); m.set(k, { ...(m.get(k) || {}), ...deV({ mapValue: { fields: w.update.fields } }) }); }); return R({}); }
    if (p.endsWith(':runQuery')) { const s = JSON.parse(o.body).structuredQuery, f = s.from[0], padre = p.replace(/:runQuery$/, '');
      if (f.allDescendants && op.sinIndice) return R({ error: { message: 'The query requires an index' } }, 400);
      const r = [...m].filter(([k, v]) => { const t = k.split('/'); return t[t.length - 2] === f.collectionId && (f.allDescendants || k.split('/').slice(0, -2).join('/') === padre) && cumple(v, s.where); });
      log.leidos += r.length || 1; return R(r.map(([k, v]) => ({ document: D(k, v) }))); }
    if (o.method === 'DELETE') { m.delete(p); return R({}); }
    if (o.method === 'PATCH') { if (q.get('currentDocument.updateTime') && q.get('currentDocument.updateTime') !== 'v' + (ver[p] || 0)) return R({ error: { message: 'cambió' } }, 400); if (q.get('currentDocument.exists') === 'false' && m.has(p)) return R({ error: { message: 'existe' } }, 409); ver[p] = (ver[p] || 0) + 1; m.set(p, { ...(m.get(p) || {}), ...deV({ mapValue: { fields: JSON.parse(o.body).fields } }) }); return R({}); }
    if (p.split('/').length % 2) { const r = [...m].filter(([k]) => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1); log.leidos += r.length; return R({ documents: r.map(([k, v]) => D(k, v)) }); }
    log.leidos++; return m.has(p) ? R(D(p, m.get(p))) : R({}, 404);
  };
  return { m, log, fin: () => { globalThis.fetch = real; } };
}
const env = (x = {}) => ({ FIREBASE_SERVICE_ACCOUNT: SA, ...x });
const en = min => DB.ahoraPA(new Date(Date.now() + min * 60000));
let nmod = 0; const fresco = f => import(`${f}?v=${++nmod}`);
// DB guarda la lista de negocios 60 s: cada prueba adelanta el reloj para no heredarla
const salto = () => { const r = Date.now; const n = ++salto.n * 120e3; Date.now = () => r() + n; return () => { Date.now = r; }; }; salto.n = 0;

const salon = (id, x = {}) => ({ [`negocios/${id}`]: { id, nombre: 'Salón ' + id, slug: id, plan: 'Pro', ...x }, [`negocios/${id}/services/s1`]: { nombre: 'Corte', dur: 30, precio: 10 }, [`negocios/${id}/staff/m1`]: { nombre: 'Ana Ríos' },
  [`negocios/${id}/clients/c1`]: { nombre: 'Luis Vega', tel: '6123-4567' }, [`negocios/${id}/bookings/b1`]: { cid: 'c1', items: ['s1'], staffId: 'm1', inicio: en(110), estado: 'confirmada', codigo: 'GL-1', creado: en(-3000) } });

for (const sinIndice of [false, true]) test(`recordatorios: un negocio con error no frena a los demás (${sinIndice ? 'sin' : 'con'} índice de grupo)`, async () => {
  const volver = salto(); const w = mundo({ ...salon('aaa'), ...salon('bbb') }, { sinIndice, roto: /^negocios\/aaa\/outbox/ });
  try {
    const { generar } = await fresco('./recordatorios.js');
    await assert.rejects(generar(env()), /1 negocio/);
    assert.ok(w.m.get('negocios/bbb/outbox/ran_b1')?.texto, 'el segundo negocio sí generó su recordatorio');
    assert.equal(w.m.get('negocios/bbb/bookings/b1').auto.antes, 1);
    assert.equal(w.m.get('negocios/aaa/bookings/b1').auto, undefined, 'el que falló queda para la próxima corrida');
  } finally { w.fin(); volver(); }
});

test('recordatorios: si el aviso no se pudo guardar, la cita no queda marcada (no se pierde)', async () => {
  const volver = salto(); const w = mundo(salon('ccc'), { roto: /^negocios\/ccc\/outbox/ });
  try { const { generar } = await fresco('./recordatorios.js'); await assert.rejects(generar(env())); assert.equal(w.m.get('negocios/ccc/bookings/b1').auto, undefined); } finally { w.fin(); volver(); }
});

test('escala: 60 negocios caben en las 50 peticiones por corrida', async () => {
  const volver = salto(); const b = {}; for (let i = 0; i < 60; i++) { Object.assign(b, salon('n' + i)); b[`negocios/n${i}/bookings/b1`].inicio = en(600); }
  const w = mundo(b); try { const { generar } = await fresco('./recordatorios.js'); const { enviarPendientes } = await import('./envios.js'); const antes = w.log.http;
    assert.equal(await generar(env(), new Date('2027-01-05T03:01:00Z')), 60, 'salen los 60'); await enviarPendientes(env({ ENVIO_REAL: '1', ENVIO_NEGOCIOS: '*', CAMPANAS_NEGOCIOS: '*', GLOW_WA_PHONE_ID: '1', GLOW_WA_TOKEN: 't', WA_PLANTILLA: 'aviso' })); assert.equal(w.log.wa.length, 30, 'manda 30 y deja el resto para la siguiente'); assert.ok(w.log.http - antes <= 45, 'peticiones: ' + (w.log.http - antes)); } finally { w.fin(); volver(); }
});

test('envíos: aparta el mensaje antes de mandarlo; si la base falla no se manda', async () => {
  const cola = { 'negocios/ddd/outbox/o1': { tid: 'ddd', canal: 'WhatsApp', estado: 'pendiente', tel: '6123-4567', texto: 'hola', fecha: en(0) } };
  const E = env({ ENVIO_REAL: '1', ENVIO_NEGOCIOS: 'ddd', GLOW_WA_PHONE_ID: '1', GLOW_WA_TOKEN: 't', WA_PLANTILLA: 'aviso' });
  let volver = salto(); let w = mundo({ ...salon('ddd'), ...cola });
  try { const { enviarPendientes } = await fresco('./envios.js'); await enviarPendientes(E); assert.equal(w.log.wa.length, 1); assert.equal(w.m.get('negocios/ddd/outbox/o1').estado, 'enviado'); await enviarPendientes(E); assert.equal(w.log.wa.length, 1, 'no repite'); } finally { w.fin(); volver(); }
  volver = salto(); w = mundo({ ...salon('ddd'), ...cola }, { roto: /outbox\/o1/ });
  try { const { enviarPendientes } = await fresco('./envios.js'); await assert.rejects(enviarPendientes(E)); assert.equal(w.log.wa.length, 0); } finally { w.fin(); volver(); }
});

const consulta = b => new Response(JSON.stringify({ response: [{ orderNumber: b.orderNumber, amount: '49.00', code: '1', response: '1', auth: '123', capture: 'Captured', status: 'approved', description: 'Aprobada', id: '9' }] }));
test('cobros: el mismo mes nunca se cobra dos veces aunque falle guardar el pago', async () => {
  const cob = { auto: true, token: 'tilopay', proximo: '2020-01-01', pagos: 1 };
  const w = mundo({ 'negocios/eee': { id: 'eee', nombre: 'E', plan: 'Básico', cobro: cob }, 'negocios/eee/privado/cobro': { token: 'tarjeta-guardada' } }, { roto: /^negocios\/glow\/pagos/,
    tilopay: (url, o, log) => { const J = x => new Response(JSON.stringify(x)); if (/login/i.test(url)) return J({ access_token: 't' });
      if (/processRecurrentPayment/.test(url)) { log.cobros++; return J({ response: '1', tilopayTransaction: '9' }); } return consulta(JSON.parse(o.body || '{}')); } });
  try { const C = await fresco('./cobros.js'); const E = env({ COBRO_REAL: '1', TILOPAY_KEY: 'k', TILOPAY_USER: 'u', TILOPAY_PASS: 'p' });
    await assert.rejects(C.cobrosDelDia(E)); const n = w.log.cobros; assert.ok(n >= 1, 'se intentó cobrar'); await assert.rejects(C.cobrosDelDia(E), /sin confirmar/); assert.equal(w.log.cobros, n);
    assert.notEqual(C.claveCobro({ id: 'a', cobro: { proximo: 'x', fallos: 0 } }), C.claveCobro({ id: 'a', cobro: { proximo: 'x', fallos: 1 } }));
  } finally { w.fin(); }
});

test('cliente por teléfono: lo encuentra en cualquier formato y sin leer toda la lista', async () => {
  const b = {}; for (let i = 0; i < 500; i++) b[`negocios/f/clients/x${i}`] = { nombre: 'X', tel: '+507 6' + String(1000000 + i) }; b['negocios/f/clients/yo'] = { nombre: 'Yo', tel: '+507 6123-4567' };
  const w = mundo(b); try { for (const t of ['50761234567', '61234567', '+507 6123-4567', '6123 4567']) assert.equal((await DB.clientePorTel(env(), { id: 'f' }, t))?.nombre, 'Yo', t); assert.ok(w.log.leidos < 10); assert.equal(await DB.clientePorTel(env(), { id: 'f' }, '69999999'), null); } finally { w.fin(); }
});

test('registro: 80 servicios y 1.500 clientes se guardan completos en pocas peticiones', async () => {
  const w = mundo({}); try { const { crear } = await fresco('./registro.js');
    const docs = { services: Array.from({ length: 80 }, (_, i) => ({ id: 'serv' + i, nombre: 'S' + i })), clients: Array.from({ length: 1500 }, (_, i) => ({ id: 'cli' + i, nombre: 'C' + i, tel: '6' + i })), staff: [{ id: 'staf1', nombre: 'Ana', horario: { 1: [['09:00', '18:00']] } }] };
    const r = await crear(new Request('https://x', { method: 'POST', body: JSON.stringify({ token: 't', acepto: { version: '1' }, tenant: { id: 'nuevo1', slug: 'nuevo', nombre: 'Nuevo' }, docs }) }), env(), { verificar: async () => ({ uid: 'u1', email: 'a@b.co' }) });
    assert.equal(r.status, 200); const de = c => [...w.m.keys()].filter(k => k.startsWith(`negocios/nuevo1/${c}/`)).length; assert.equal(de('services'), 80); assert.equal(de('clients'), 1500); assert.ok(w.log.http < 40, 'peticiones: ' + w.log.http);
    assert.deepEqual((await DB.leer(env(), 'negocios/nuevo1/staff/staf1')).horario, { 1: [['09:00', '18:00']] });
  } finally { w.fin(); }
});

test('mensajes: botones y notas de voz de WhatsApp e Instagram no se quedan sin respuesta', async () => {
  const { entrantes } = await import('./worker.js'); const { leerWA, deGlow } = await import('./glow.js');
  const wa = msgs => ({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '9' }, messages: msgs } }] }] });
  const r = entrantes(wa([{ from: '1', id: 'a', type: 'button', button: { text: 'Confirmar' } }, { from: '1', id: 'b', type: 'audio', audio: {} }, { from: '1', id: 'c', type: 'sticker' }]));
  assert.deepEqual(r.map(x => [x.texto, !!x.voz]), [['Confirmar', false], ['[nota de voz]', true]]); assert.equal(leerWA({ type: 'reaction' }), null);
  assert.equal(deGlow({ GLOW_FB_PAGE_ID: '7' }, { object: 'page', entry: [{ id: '7', messaging: [{ sender: { id: '2' }, message: { mid: 'x', attachments: [{ type: 'audio' }] } }] }] }).mensajes[0].voz, true);
});

test('campañas: salen solas, respetan permisos y no se repiten', async () => {
  const D = n => new Date(Date.now() - 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10); const { delNegocio, tocaHoy } = await fresco('./campanas.js');
  const cita = (cid, n, x = {}) => ({ cid, items: ['s1'], inicio: D(n) + 'T10:00', estado: 'completada', codigo: 'K' + cid, ...x });
  const c = (nombre, x = {}) => ({ nombre, tel: '61234567', ...x });
  const w = mundo({ 'negocios/g/services/s1': { nombre: 'Corte' }, 'negocios/g/clients/a': c('Ana Ríos'), 'negocios/g/clients/b': c('Beto'), 'negocios/g/clients/n': c('No', { promos: false }), 'negocios/g/clients/v': c('Vuelve'), 'negocios/g/clients/x': c('Extra'),
    'negocios/g/clients/k': c('Cumple', { cumple: '1990' + D(0).slice(4) }), 'negocios/g/bookings/1': cita('a', -21), 'negocios/g/bookings/2': cita('n', -21), 'negocios/g/bookings/3': cita('v', -21), 'negocios/g/bookings/4': cita('v', 3, { estado: 'confirmada' }),
    'negocios/g/bookings/5': cita('x', -45), 'negocios/g/bookings/6': cita('b', -3), 'negocios/g/vouchers/q': { cid: 'a', estado: 'activo', vence: D(2), codigo: 'CP1', pid: 'p1' }, 'negocios/g/promos/p1': { titulo: '2x1' } });
  const t = { id: 'g', slug: 'glam', nombre: 'Glam', plan: 'Pro' }; const o = () => [...w.m].filter(([k]) => k.startsWith('negocios/g/outbox/')).map(([, v]) => v.flujo + ':' + v.cid).sort();
  try { await delNegocio(env(), t, D(0) + 'T10:30'); assert.deepEqual(o(), ['cumple:k', 'cupon_vence:a', 'extranamos:x', 'resena_2:b', 'tetoca:a']);
    assert.match([...w.m.values()].find(v => v.flujo === 'tetoca').texto, /Hola Ana.*Glam.*somosglowapp\.com\/glam/s); assert.equal(w.m.get(`topes/g_${D(0).slice(0, 7)}_camp`).n, 4);
    await delNegocio(env(), t, D(0) + 'T11:30'); assert.equal(o().length, 5, 'no repite');
  } finally { w.fin(); }
  const E = { ENVIO_NEGOCIOS: '*,-otro', CAMPANAS_NEGOCIOS: '*' }; assert.ok(tocaHoy(t, {}, E, '2027-01-05T10:00')); assert.ok(!tocaHoy(t, { g: '2027-01-05' }, E, '2027-01-05T10:00')); assert.ok(!tocaHoy(t, {}, E, '2027-01-05T21:00'));
  assert.ok(!tocaHoy({ ...t, slug: 'otro' }, {}, E, '2027-01-05T10:00')); assert.ok(!tocaHoy({ ...t, plan: 'Básico' }, {}, E, '2027-01-05T10:00')); assert.ok(!tocaHoy(t, {}, {}, '2027-01-05T10:00'));
});

test('abono sin pagar: la hora se libera sola y la pagada se respeta', async () => {
  const P = (id, pago, x = {}) => ({ [`negocios/h/bookings/${id}`]: { estado: 'pendiente', pago: { pendiente: true, pagado: 0, ...pago }, ...x }, [`negocios/h/ocupado/${id}`]: { estado: 'pendiente' }, [`porpagar/h_${id}`]: { tid: 'h', bid: id, vence: Date.now() - 1 } });
  const w = mundo({ ...P('b1', {}), ...P('b2', { pagado: 5, pendiente: false }, { estado: 'confirmada' }), 'porpagar/h_b3': { tid: 'h', bid: 'b3', vence: Date.now() + 1e6 } });
  try { const { liberarSinPagar } = await import('./pagos.js'); assert.equal(await liberarSinPagar(env()), 1); assert.equal(w.m.get('negocios/h/bookings/b1').estado, 'cancelada'); assert.equal(w.m.get('negocios/h/ocupado/b1').estado, 'cancelada');
    assert.equal(w.m.get('negocios/h/bookings/b2').estado, 'confirmada'); assert.deepEqual([...w.m.keys()].filter(k => k.startsWith('porpagar')), ['porpagar/h_b3']); } finally { w.fin(); }
});

test('dos personas a la misma hora en el mismo segundo: solo una se la lleva', async () => {
  const w = mundo({ 'negocios/k/ocupado/z': { staffId: 'm1', inicio: '2027-01-05T15:00', dur: 60, estado: 'confirmada' }, 'negocios/k/ocupado/y': { staffId: 'm1', inicio: '2027-01-05T17:00', dur: 60, estado: 'cancelada' } });
  const pide = (id, h, x = {}) => DB.apartarHora(env(), 'k', { id, staffId: 'm1', inicio: '2027-01-05T' + h, dur: 40, ...x });
  try { const r = await Promise.all(Array.from({ length: 5 }, (_, i) => pide('cl' + i, '10:00'))); assert.equal(r.filter(Boolean).length, 1);
    assert.equal(await pide('otro', '10:30'), false, 'se cruza'); assert.equal(await pide('otro', '10:40'), true, 'empieza justo al terminar'); assert.equal(await pide('otro', '10:00', { staffId: 'm2' }), true, 'otro profesional');
    assert.equal(await pide('otro', '15:30'), false, 'ya ocupada'); assert.equal(await pide('otro', '15:30', { excl: 'z' }), true, 'cambiar su propia cita'); assert.equal(await pide('otro', '17:00'), true, 'cancelada libera');
    const [q] = [r.indexOf(true)]; assert.equal(await pide('cl' + q, '10:00'), true, 'la misma persona puede reintentar');
  } finally { w.fin(); }
});

test('pago a Glow: si abrió el pago dos veces y pagó el primero, también cuenta (y una sola vez)', async () => {
  const pagada = 'gl1-vieja'; const w = mundo({ 'negocios/pag1': { id: 'pag1', nombre: 'P', plan: 'Básico', cobro: { pagos: 0, proximo: '2027-01-16' } }, 'negocios/pag1/privado/cobroPendiente': { orden: 'gl2-nueva', concepto: 'mensualidad', monto: 49, via: 'tilopay', previas: [{ orden: pagada, concepto: 'mensualidad', monto: 49, via: 'tilopay' }] } },
    { tilopay: (url, o) => { if (/login/i.test(url)) return new Response(JSON.stringify({ access_token: 't' })); const b = JSON.parse(o.body || '{}'); return b.orderNumber === pagada ? consulta(b) : new Response(JSON.stringify({ response: [] })); } });
  try { const C = await fresco('./cobros.js'); const E = env({ TILOPAY_KEY: 'k', TILOPAY_USER: 'u', TILOPAY_PASS: 'p' }); const pide = () => C.aviso(new Request('https://x/cobros/aviso?tid=pag1', { method: 'POST', body: '{}' }), E);
    assert.equal((await pide()).status, 200); assert.equal(w.m.get('negocios/pag1').cobro.pagos, 1); await pide(); assert.equal(w.m.get('negocios/pag1').cobro.pagos, 1);
  } finally { w.fin(); }
});

test('registro: comisión, teléfono y PIN del equipo no quedan en la ficha pública; logos y colores raros se descartan', async () => {
  const w = mundo({}); try { const { crear, codigoSeguro } = await fresco('./registro.js'); assert.match(codigoSeguro(6), /^[A-Z2-9]{6}$/);
    await crear(new Request('https://x', { method: 'POST', body: JSON.stringify({ token: 't', acepto: { version: '1' }, tenant: { id: 'seg1', slug: 'seg', nombre: 'Seg', logo: 'x) "><script>', color: 'red;}' }, docs: { staff: [{ id: 'm01', nombre: 'Ana', comision: 45, tel: '6000-0000', pin: '1234' }] } }) }), env(), { verificar: async () => ({ uid: 'u1', email: 'a@b.co' }) });
    const m = w.m.get('negocios/seg1/staff/m01'); assert.deepEqual(['comision', 'tel', 'pin'].filter(k => k in m), []); assert.equal(w.m.get('negocios/seg1/privado/equipo').m01.comision, 45); assert.equal(w.m.get('negocios/seg1/privado/pins').m01, '1234');
    assert.equal(w.m.get('negocios/seg1').logo, ''); assert.equal(w.m.get('negocios/seg1').color, '#FF7A59'); } finally { w.fin(); }
});

test('prueba gratis: el dueño se entera por correo antes del cobro, y quien no activó solo recibe recordatorio si está encendido', async () => {
  const C = await import('./cobros.js'); const hoy = DB.hoyPA(), mas = d => new Date(Date.parse(hoy + 'T12:00:00Z') + d * 864e5).toISOString().slice(0, 10);
  const correos = [];
  const w = mundo({ 'negocios/a': { id: 'a', slug: 'a', nombre: 'Salón A', plan: 'Básico', estado: 'activo', cobro: { prueba: mas(1), proximo: mas(1), requiereTarjeta: true, verificada: hoy, auto: true, pagos: 0 } }, 'negocios/a/privado/acceso': { duenoCorreo: 'a@a.com' },
    'negocios/b': { id: 'b', slug: 'b', nombre: 'Salón B', plan: 'Básico', estado: 'activo', cobro: { prueba: mas(12), requiereTarjeta: true, pagos: 0 } }, 'negocios/b/privado/acceso': { duenoCorreo: 'b@b.com' } },
    { tilopay: (u, o) => { if (u.includes('resend')) correos.push(JSON.parse(o.body)); return new Response('{}'); } });
  try {
    const env = { FIREBASE_SERVICE_ACCOUNT: SA, FIREBASE_PROJECT: 'glow-plataforma', RESEND_API_KEY: 'x' };
    await C.cobrosDelDia(env); assert.deepEqual(correos.map(c => c.to[0]), ['a@a.com']); assert.match(correos[0].html, /cancela hoy/);
    await C.cobrosDelDia({ ...env, AVISO_ACTIVACION: '1' }); await C.cobrosDelDia({ ...env, AVISO_ACTIVACION: '1' });
    assert.deepEqual(correos.map(c => c.to[0]), ['a@a.com', 'b@b.com']); // una sola vez cada uno
  } finally { w.fin(); }
});

test('Glow por WhatsApp: contesta a quien usa nombre de usuario (sin teléfono) y a stickers', async () => {
  const { deGlow, enviar } = await import('./glow.js'); const env = { GLOW_WA_PHONE_ID: '9', GLOW_WA_TOKEN: 't' };
  const d = { object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '9' }, messages: [{ from_user_id: 'PA.123', id: 'a', type: 'text', text: { body: 'buenas' } }, { from: '50760000000', id: 'b', type: 'sticker' }] } }] }] };
  const ms = deGlow(env, d).mensajes; assert.deepEqual(ms.map(x => [x.de, x.texto]), [['PA.123', 'buenas'], ['50760000000', '[sticker]']]);
  const f = globalThis.fetch, c = []; globalThis.fetch = async (u, o) => { c.push(JSON.parse(o.body)); return new Response('{}'); };
  try { for (const m of ms) await enviar(env, m, 'hola'); } finally { globalThis.fetch = f; }
  assert.equal(c[0].recipient, 'PA.123'); assert.equal(c[0].to, undefined); assert.equal(c[1].to, '50760000000');
});

test('Bandeja de Glow: solo administradores; contestar a mano pausa la IA y respeta las 24 h', async () => {
  const { bandeja } = await import('./glow.js'); const ahora = Date.now(), docs = { 'admins/jefe': { ok: 1 }, 'glow_chats/whatsapp_5076': { canal: 'whatsapp', de: '50760000000', nombre: 'Ana', msgs: [{ de: 'cliente', t: 'hola', f: ahora - 1000 }], actualizado: ahora, pide: { f: ahora, motivo: 'precio' } }, 'glow_chats/whatsapp_viejo': { canal: 'whatsapp', de: '50761111111', msgs: [{ de: 'cliente', t: 'hola', f: ahora - 30 * 3600e3 }], actualizado: ahora - 30 * 3600e3 } };
  const db = { leer: async (e, r) => docs[r] || null, escribir: async (e, r, d) => { Object.assign(docs[r], d); }, rango: async () => Object.entries(docs).filter(([k]) => k.startsWith('glow_chats/')).map(([k, v]) => ({ ...v, id: k.split('/')[1] })) };
  const env = [], llamar = (uid, body) => bandeja(new Request('https://x/', { method: 'POST', headers: { authorization: 'Bearer ' + uid }, body: JSON.stringify(body) }), {}, { db, verificar: async (e, t) => { if (!t) throw new Error('x'); return { uid: t }; }, enviar: async (e, m, t) => { env.push([m.de, t]); return new Response('{}'); } });
  assert.equal((await llamar('', { accion: 'lista' })).status, 401); assert.equal((await llamar('otro', { accion: 'lista' })).status, 403);
  const l = await (await llamar('jefe', { accion: 'lista' })).json(); assert.equal(l.chats[0].nombre, 'Ana'); assert.equal(l.chats[0].nuevo, true); assert.equal(l.chats[0].pide.motivo, 'precio');
  assert.equal((await llamar('jefe', { accion: 'ver', id: '../admins/jefe' })).status, 400);
  const j = await (await llamar('jefe', { accion: 'responder', id: 'whatsapp_5076', texto: 'Hola Ana' })).json(); assert.deepEqual(env, [['50760000000', 'Hola Ana']]); assert.equal(j.chat.msgs.at(-1).de, 'wander'); assert.ok(j.chat.pausada > ahora + 3600e3); assert.equal(j.chat.pide, null);
  assert.equal((await (await llamar('jefe', { accion: 'ia', id: 'whatsapp_5076', pausar: false })).json()).chat.pausada, 0);
  assert.equal((await llamar('jefe', { accion: 'responder', id: 'whatsapp_viejo', texto: 'x' })).status, 409); assert.equal(env.length, 1);
});

test('Marketplace: el resumen trae servicios, promos y estrellas reales, sin ocultos; no toca ejemplos', async () => {
  const { refrescar, repasoDiario } = await import('./mercado.js'); const w = [];
  const col = { services: [{ id: 'a', nombre: 'Corte', precio: 12, dur: 30, orden: 2 }, { id: 'b', nombre: 'Barba', precio: 8, orden: 1 }, { id: 'c', nombre: 'Secreto', precio: 1, oculto: true }], promos: [{ id: 'p', titulo: '2x1', precio: 10, normal: 20, cupos: 5, activa: true }, { id: 'q', titulo: 'x', precio: 1, normal: 2, activa: false }], reviews: [{ estrellas: 5 }, { estrellas: 4 }, { estrellas: 99 }] };
  const N = { uno: { id: 'uno', publico: true }, demo: { id: 'demo', demo: true, publico: true } };
  const db = { leer: async (e, r) => N[r.split('/')[1]], lista: async (e, r) => col[r.split('/')[2]], escribir: async (e, r, d) => { w.push([r, d]); }, consulta: async () => Object.values(N) };
  assert.equal((await refrescar({}, 'uno', { db })).ok, true); const mk = w[0][1].mk; assert.deepEqual(mk.s.map(x => x.nombre), ['Barba', 'Corte']); assert.equal(mk.r, 4.5); assert.equal(mk.rn, 2); assert.equal(mk.p.length, 1);
  assert.equal((await refrescar({}, 'demo', { db })).ok, false); assert.equal((await refrescar({}, '../x', { db })).ok, false); assert.equal(await repasoDiario({}, { db }), 1);
});

test('Visitas: cuenta por mes de Panamá y vía; ignora ejemplos y vías raras', async () => {
  const { visita } = await import('./mercado.js'); const s = [], N = { uno: {}, demo: { demo: true } }, db = { leer: async (e, r) => N[r.split('/')[1]], sumar: async (e, r, c) => { s.push([r, c.join('.')]); } }, ahora = Date.UTC(2027, 0, 1, 3);
  assert.equal((await visita({}, { tid: 'uno', via: 'qr' }, { db, ahora })).ok, true); assert.deepEqual(s, [['negocios/uno/privado/alcance', 'm202612.qr']]);
  for (const x of [{ tid: 'demo', via: 'qr' }, { tid: 'uno', via: 'x.y' }, { tid: 'nada', via: 'glow' }, { tid: '../a', via: 'qr' }]) assert.equal((await visita({}, x, { db, ahora })).ok, false); assert.equal(s.length, 1);
});

test('pedir un negocio: junta los nombres iguales, no acepta links y no guarda quién lo pidió', async () => {
  const { pedir } = await import('./mercado.js'); const e = [], n = []; const db = { escribir: async (x, r, d) => e.push([r, d]), sumar: async (x, r, c) => n.push([r, c]) };
  assert.equal((await pedir({}, { nombre: ' Barbería  <b>Don Beto</b>', zona: 'San Miguelito', tel: '60000000' }, { db })).ok, true); await pedir({}, { nombre: 'barberia bdon beto/b' }, { db });
  assert.equal(e[0][0], e[1][0]); assert.deepEqual(n[0][1], ['n']); assert.ok(!('tel' in e[0][1])); assert.ok(!/[<>]/.test(e[0][1].nombre));
  for (const x of ['', 'ab', 'http://malo.com', '///']) assert.equal((await pedir({}, { nombre: x }, { db })).ok, false);
});

test('abono en producción: la orden vuelve con un código delante, se registra una vez y un pago tarde recupera la hora', async () => {
  const TPM = await import('./tilopay.js'); const O = 'ab-b6y7a49b69-my45z59c';
  assert.ok(TPM.mismaOrden('PFC033720-' + O, O)); assert.ok(TPM.mismaOrden(O, O)); assert.ok(!TPM.mismaOrden('PFC033720-x' + O, O)); assert.ok(!TPM.mismaOrden('PFC-59c', '59c')); assert.ok(!TPM.mismaOrden('', ''));
  assert.equal(TPM.leerConsulta({ response: [{ orderNumber: 'PFC1-' + O, code: '54', amount: '1.00' }, { orderNumber: 'PFC1-' + O, code: '1', amount: '1.00' }] }, O).aprobada, true, 'manda el intento aprobado');
  const cita = x => ({ estado: 'pendiente', inicio: '2099-01-05T09:30', dur: 30, staffId: 'm1', total: 12, codigo: 'SN-1', pago: { deposito: 1, pagado: 0, pendiente: true, orden: O, via: 'tilopay', previas: [{ orden: 'ab-b6y7a49b69-vencida1' }] }, ...x });
  const prod = (url, o) => { if (/login/i.test(url)) return new Response(JSON.stringify({ access_token: 't' })); const b = JSON.parse(o.body || '{}'); return new Response(JSON.stringify({ type: '200', response: b.orderNumber === O ? [{ orderNumber: 'PFC033720-' + O, code: '1', amount: '1.00', currency: 'USD', environment: 'Production', capture: 'Capture', id_tilopay: 9 }] : [{ orderNumber: 'PFC033720-' + b.orderNumber, code: '54', amount: '1.00' }] })); };
  const mapa = (c, mas = {}) => ({ 'negocios/ppp': { id: 'ppp', slug: 'ppp', nombre: 'P' }, 'negocios/ppp/privado/pagos': { key: 'k', apiuser: 'u', password: 'p' }, 'negocios/ppp/bookings/bb1': c, 'negocios/ppp/ocupado/bb1': { staffId: 'm1', inicio: c.inicio, dur: 30, estado: c.estado }, ...mas });
  const PG = await fresco('./pagos.js'), aDonde = async r => r.headers.get('location') || await r.text(), va = (d = '') => PG.retorno(new Request('https://w/pagos/retorno?t=abono&tid=ppp&bid=bb1' + d), env(), {});
  let w = mundo(mapa(cita()), { tilopay: prod });
  try { let r = await va(); assert.match(await aDonde(r), /cita=SN-1&b=bb1&pago=ok/); let b = w.m.get('negocios/ppp/bookings/bb1'); assert.equal(b.estado, 'confirmada'); assert.equal(b.pago.pagado, 1); await va(); assert.equal(w.m.get('negocios/ppp/bookings/bb1').pago.pagado, 1, 'recargar no suma dos veces'); } finally { w.fin(); }
  w = mundo(mapa(cita(), { 'porpagar/ppp_bb1': { tid: 'ppp', bid: 'bb1', vence: Date.now() - 1 } }), { tilopay: prod });
  try { assert.equal(await PG.liberarSinPagar(env()), 0); assert.equal(w.m.get('negocios/ppp/bookings/bb1').estado, 'confirmada', 'pagó y cerró la página'); assert.ok(!w.m.has('porpagar/ppp_bb1')); } finally { w.fin(); }
  w = mundo(mapa(cita({ estado: 'cancelada', nota: 'Abono no pagado a tiempo' })), { tilopay: prod }); try { await va(); assert.equal(w.m.get('negocios/ppp/bookings/bb1').estado, 'confirmada', 'hora todavía libre'); } finally { w.fin(); }
  w = mundo(mapa(cita({ estado: 'cancelada', nota: 'Abono no pagado a tiempo' }), { 'negocios/ppp/ocupado/z': { staffId: 'm1', inicio: '2099-01-05T09:30', dur: 30, estado: 'confirmada' } }), { tilopay: prod });
  try { await va(); const b = w.m.get('negocios/ppp/bookings/bb1'); assert.equal(b.estado, 'cancelada', 'la hora ya es de otro'); assert.equal(b.pago.pagado, 1, 'pero el dinero queda anotado'); } finally { w.fin(); }
  w = mundo(mapa(cita()), { tilopay: (u, o) => /login/i.test(u) ? new Response(JSON.stringify({ access_token: 't' })) : new Response(JSON.stringify({ response: [] })) });
  try { assert.match(await aDonde(await va('&description=Transaction%20is%20approved')), /pago=revisar/, 'aprobado pero sin confirmar: nunca se le dice que no se cobró'); assert.match(await aDonde(await va('&description=Expired%20card')), /pago=no/); } finally { w.fin(); }
});

test('suscripción completa: guarda la tarjeta, cobra sola, manda comprobante; si falla, correo con link; y al pagar por el link vuelve', async () => {
  const hoy = DB.hoyPA(), correos = []; let pasa = true; const E = env({ TILOPAY_KEY: 'k', TILOPAY_USER: 'u', TILOPAY_PASS: 'p', RESEND_API_KEY: 'x', COBRO_REAL: '1' });
  const w = mundo({ 'negocios/sus1': { id: 'sus1', slug: 'sus', nombre: 'Sus', plan: 'Básico', estado: 'activo', cobro: { precioEspecial: 1, proximo: '' } }, 'negocios/sus1/privado/acceso': { duenoCorreo: 'd@sus.com' }, 'negocios/sus1/privado/cobroPendiente': { orden: 'gl-sus1-abcdefgh', concepto: 'mensualidad', monto: 1, via: 'tilopay', guardar: true } },
    { tilopay: (u, o) => { const J = x => new Response(JSON.stringify(x)); if (u.includes('resend')) { correos.push(JSON.parse(o.body)); return J({}); } if (/login/i.test(u)) return J({ access_token: 't' }); const b = JSON.parse(o.body || '{}');
      if (/processRecurrentPayment/.test(u)) { assert.equal(b.card, '411111_TOKEN1111'); return J(pasa ? { response: '1' } : { response: '0', description: 'Do not honor' }); }
      return J({ type: '200', response: [{ orderNumber: 'PFC033720-' + b.orderNumber, code: /^gl/.test(b.orderNumber) || pasa ? '1' : '05', amount: '1.00', last: '1111', capture: 'Capture', environment: 'Production', id_tilopay: 7 }] }); } });
  const doc = () => w.m.get('negocios/sus1');
  try { const PG = await fresco('./pagos.js'), C = await fresco('./cobros.js'); const vuelve = () => PG.retorno(new Request('https://w/pagos/retorno?t=glow&tid=sus1&code=1&crd=411111_TOKEN1111'), E, { registrarGlow: C.registrar, esperadoGlow: C.esperado });
    assert.equal((await C.aviso(new Request('https://w/cobros/aviso?tid=sus1', { method: 'POST', body: '{}' }), E)).status, 200); assert.ok(!doc().cobro.auto, 'sin tarjeta guardada no promete cobro automático');
    assert.match((await vuelve()).headers.get('location'), /pago=ok/); assert.equal(doc().cobro.pagos, 1); assert.equal(doc().cobro.auto, true); assert.equal(w.m.get('negocios/sus1/privado/cobro').token, '411111_TOKEN1111');
    assert.ok(correos.some(c => c.to.includes('d@sus.com') && /Comprobante/.test(c.subject))); await vuelve(); assert.equal(doc().cobro.pagos, 1);
    let atras = 0; const toca = () => { const f = new Date(Date.parse(hoy + 'T12:00Z') - atras++ * 864e5).toISOString().slice(0, 10); w.m.set('negocios/sus1', { ...doc(), cobro: { ...doc().cobro, proximo: f, ...(doc().cobro.reintento ? { reintento: f } : {}) } }); };
    correos.length = 0; toca(hoy); await C.cobrosDelDia(E); assert.equal(doc().cobro.pagos, 2); assert.equal(correos.length, 1); assert.match(correos[0].subject, /Comprobante/); await C.cobrosDelDia(E); assert.equal(doc().cobro.pagos, 2, 'no cobra dos veces');
    correos.length = 0; pasa = false; toca(hoy); await C.cobrosDelDia(E); assert.equal(doc().cobro.fallos, 1); assert.match(correos[0].subject, /No pudimos/); assert.match(correos[0].html, /#\/pagar\/sus\?c=mensualidad/); assert.doesNotMatch(correos[0].html.replace(/href="[^"]*"/g, ''), /https:/);
    for (let i = 0; i < 2; i++) { toca(hoy); await C.cobrosDelDia(E); } assert.equal(doc().estado, 'pausado'); assert.match(correos.at(-1).html, /en pausa/);
    w.m.set('negocios/sus1/privado/cobroPendiente', { orden: 'gl-sus1-segunda9', concepto: 'mensualidad', monto: 1, via: 'tilopay', guardar: true }); await vuelve(); assert.equal(doc().estado, 'activo'); assert.equal(doc().cobro.fallos, 0); assert.ok(doc().cobro.proximo > hoy);
  } finally { w.fin(); }
});

test('contrato: sin aceptar no se activa el cobro automático; al aceptar queda la prueba donde solo llega el servidor', async () => {
  const E = env({ TILOPAY_KEY: 'k', TILOPAY_USER: 'u', TILOPAY_PASS: 'p' }), w = mundo({ 'negocios/con1': { id: 'con1', slug: 'con', nombre: 'Con', plan: 'Pro', cobro: { credito: 1 } } }, { tilopay: u => new Response(JSON.stringify(/login/i.test(u) ? { access_token: 't' } : { type: '100', url: 'https://t/x' })) });
  try { const PG = await fresco('./pagos.js'), C = await fresco('./cobros.js'), pide = b => PG.enlaceGlow(new Request('https://w/cobros/enlace', { method: 'POST', body: JSON.stringify({ tid: 'con1', c: 'mensualidad', ...b }) }), E, C);
    const no = await pide({ guardar: true }); assert.equal(no.status, 400); assert.match((await no.json()).error, /Acepta los Términos/); assert.equal((await pide({ guardar: true, acepto: { version: '<x>' } })).status, 400);
    assert.equal((await pide({ guardar: true, acepto: { version: '2026-12d' } })).status, 200); const k = [...w.m.keys()].filter(x => x.startsWith('contratos/')); assert.equal(k.length, 1); const c = w.m.get(k[0]);
    assert.equal(c.version, '2026-12d'); assert.equal(c.auto, true); assert.equal(c.mensual, 79); assert.equal(c.monto, 78); assert.equal(c.tid, 'con1'); assert.equal(w.m.get('negocios/con1/privado/cobroPendiente').acepto.version, '2026-12d');
    const CO = await import('./correo.js'), h = CO.pagoGlow({ nombre: 'Con', plan: 'Pro', cobro: {} }, { concepto: 'mensualidad', monto: 78, metodo: 'Tilopay', fecha: '2026-12-26T05:00', id: 'pg1' }, c).html; assert.match(h, /Autorizaste el cobro automático de \$79\.00/); assert.match(h, /2026-12d/);
  } finally { w.fin(); }
});

test('cobro mensual: usa el mismo correo con el que Tilopay guardó la tarjeta, aunque el dueño cambie el suyo', async () => {
  const E = env({ TILOPAY_KEY: 'k', TILOPAY_USER: 'u', TILOPAY_PASS: 'p', COBRO_REAL: '1' });
  for (const email of ['', 'dueno@salon.com']) {
    let guardado = '', enviado = '';
    const w = mundo({ 'negocios/cor1': { id: 'cor1', slug: 'cor', nombre: 'Cor', plan: 'Básico', estado: 'activo', email, cobro: { precioEspecial: 1, proximo: '' } } },
      { tilopay: (u, o) => { const J = x => new Response(JSON.stringify(x)); if (/login/i.test(u)) return J({ access_token: 't' }); const b = JSON.parse(o.body || '{}');
        if (/processPayment/.test(u)) { guardado = b.billToEmail; return J({ type: '100', url: 'https://pago' }); }
        if (/processRecurrentPayment/.test(u)) { enviado = b.email; return J(b.email === guardado ? { response: '1' } : { response: '0', description: 'The card registered with the indicated email was not found' }); }
        return J({ type: '200', response: [{ orderNumber: 'PFC033720-' + b.orderNumber, code: /^gl/.test(b.orderNumber) || enviado === guardado ? '1' : '05', amount: '1.00', last: '1111', capture: 'Capture', id_tilopay: 7 }] }); } });
    try { const PG = await fresco('./pagos.js'), C = await fresco('./cobros.js'), doc = () => w.m.get('negocios/cor1');
      const r = await PG.enlaceGlow(new Request('https://w/cobros/enlace', { method: 'POST', body: JSON.stringify({ tid: 'cor1', c: 'mensualidad', guardar: true, acepto: { version: '2026-12d' } }) }), E, { montoMensual: C.montoMensual, cuotaInstalacion: () => 0 }); assert.equal(r.status, 200);
      await PG.retorno(new Request('https://w/pagos/retorno?t=glow&tid=cor1&code=1&crd=411111_TOKEN1111'), E, { registrarGlow: C.registrar, esperadoGlow: C.esperado }); assert.equal(doc().cobro.auto, true); assert.equal(w.m.get('negocios/cor1/privado/cobro').correo, guardado);
      w.m.set('negocios/cor1', { ...doc(), email: 'otro@correo.com', cobro: { ...doc().cobro, proximo: DB.hoyPA() } }); await C.cobrosDelDia(E); assert.equal(enviado, guardado); assert.equal(doc().cobro.pagos, 2); assert.equal(doc().cobro.fallos, 0);
    } finally { w.fin(); }
  }
});
