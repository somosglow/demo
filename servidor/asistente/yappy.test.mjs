import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import * as YP from './yappy.js';

const llave = 'llave-secreta-de-prueba-123';
const clave = Buffer.from(llave + '.otra-parte.mas').toString('base64');

test('Yappy: la llave del HMAC es la primera parte de la clave decodificada', () => {
  assert.equal(YP.llaveHmac(clave), llave);
  assert.equal(YP.llaveHmac('no-es-base64!!'), '');
  assert.ok(YP.credValida({ merchantId: 'ABC123', clave }));
  assert.ok(!YP.credValida({ merchantId: '', clave }));
});

test('Yappy: IPN válido solo con la firma correcta (orderId + status + domain)', async () => {
  const q = { orderId: 'GABC123', status: 'E', domain: YP.DOMINIO };
  const hash = createHmac('sha256', llave).update(q.orderId + q.status + q.domain).digest('hex');
  assert.equal(await YP.ipnValido({ clave }, { ...q, hash }), true);
  assert.equal(await YP.ipnValido({ clave }, { ...q, status: 'R', hash }), false);
  assert.equal(await YP.ipnValido({ clave }, { ...q, hash: hash.replace(/.$/, '0') === hash ? hash.replace(/.$/, '1') : hash.replace(/.$/, '0') }), false);
});

test('Yappy: orden de máximo 15 caracteres alfanuméricos', () => {
  for (let i = 0; i < 50; i++) assert.match(YP.nuevaOrden(), /^[A-Z0-9]{1,15}$/);
  assert.ok(YP.telValido('6123-4567')); assert.ok(YP.telValido('+507 61234567')); assert.ok(!YP.telValido('2123-4567'));
});

test('Yappy: crearOrden valida comercio y crea la orden con montos en texto', async () => {
  const llamadas = [];
  const f = async (u, o) => { llamadas.push({ u, o, b: JSON.parse(o.body) });
    return { json: async () => u.endsWith('/validate/merchant') ? { status: { code: '0000' }, body: { token: 'TK', epochTime: 1700000000000 } } : { status: { code: '0000' }, body: { transactionId: 'TX1', token: 'T2', documentName: 'D' } } }; };
  const r = await YP.crearOrden({ merchantId: 'M1', clave }, { monto: 1, orden: 'GABC', tel: '6123-4567', ipnUrl: 'https://w/ipn' }, { fetcher: f });
  assert.deepEqual(r, { transactionId: 'TX1', token: 'T2', documentName: 'D' });
  assert.deepEqual(llamadas[0].b, { merchantId: 'M1', urlDomain: YP.DOMINIO });
  assert.equal(llamadas[1].o.headers.authorization, 'TK');
  assert.equal(llamadas[1].b.total, '1.00'); assert.equal(llamadas[1].b.aliasYappy, '61234567'); assert.equal(llamadas[1].b.paymentDate, 1700000000000);
  const g = async u => ({ json: async () => u.endsWith('/validate/merchant') ? { body: { token: 'TK' } } : { status: { code: 'E005', description: 'x' } } });
  await assert.rejects(YP.crearOrden({ merchantId: 'M1', clave }, { monto: 1, orden: 'GABC', tel: '61234567', ipnUrl: 'u' }, { fetcher: g }), /no tiene Yappy/);
});
