import test from 'node:test'; import assert from 'node:assert/strict'; import * as C from './correos.js'; import * as DB from './db.js';
const base = () => { const ah = DB.ahoraEn(DB.tzDe({})), d = { 'negocios/x01': { id: 'x01', slug: 'uno', nombre: 'Uno <b>', avisosCorreo: true }, 'negocios/x01/privado/correos': { para: 'a@uno.com, b@uno.com malo', desde: '2020-01-01T00:00' }, 'negocios/x01/clients/c1': { nombre: 'Luz', tel: '+507 6000-0000' }, 'negocios/x01/staff/m1': { nombre: 'Iván' }, 'negocios/x01/services/s1': { nombre: 'Corte' } };
  const b = (id, o) => ({ id, cid: 'c1', staffId: 'm1', items: ['s1'], inicio: '2099-12-28T09:00', creado: ah, estado: 'confirmada', origen: 'app', total: 12, codigo: 'UN-1', ...o });
  const bs = [b('b1'), b('b2', { origen: 'recepción' }), b('b3', { estado: 'pendiente', pago: { deposito: 1 } }), b('b4', { pago: { enLinea: true, pagado: 1 } }), b('b5', { origen: 'app anterior' })];
  return { d, bs, leer: async (_, r) => d[r] || null, leerVarios: async (_, rs) => Object.fromEntries(rs.filter(r => d[r]).map(r => [r, d[r]])), escribir: async (_, r, v) => { d[r] = { ...d[r], ...v }; }, rango: async () => bs, negociosReales: async () => [d['negocios/x01']], ahoraEn: DB.ahoraEn, tzDe: DB.tzDe }; };
test('correo de cita nueva: una vez, solo las que agendó un cliente y ya están firmes', async () => {
  const db = base(), sale = [], enviar = async (_, m) => (sale.push(m), true); assert.equal(await C.repasar({}, { db, enviar }), 1);
  assert.deepEqual(sale[0].para, ['a@uno.com', 'b@uno.com']); assert.match(sale[0].asunto, /Cita nueva: Luz/); assert.match(sale[0].html, /Corte/); assert.match(sale[0].html, /Iván/); assert.doesNotMatch(sale[0].html, /Uno <b>|Tilopay/);
  assert.equal(await C.repasar({}, { db, enviar }), 0); assert.equal(sale.length, 1);
});
test('correo de abono: cita y pago en un solo correo', async () => {
  const db = base(), sale = []; await C.pagado({}, db.d['negocios/x01'], { ...db.bs[2], pago: { pagado: 1 } }, 1, 'ref9', { db, enviar: async (_, m) => (sale.push(m), true) });
  assert.match(sale[0].asunto, /abono pagado: Luz/); assert.match(sale[0].html, /\$1\.00/); assert.match(sale[0].html, /\$11\.00/); assert.match(sale[0].html, /ref9/);
});
test('al activarlo no manda las citas viejas y sin activar no manda nada', async () => {
  const db = base(), enviar = async () => assert.fail('no debía salir'); delete db.d['negocios/x01/privado/correos'].desde; assert.equal(await C.repasar({}, { db, enviar }), 0); assert.ok(db.d['negocios/x01/privado/correos'].desde);
  db.d['negocios/x01'].avisosCorreo = false; assert.equal(await C.repasar({}, { db, enviar }), 0);
});
