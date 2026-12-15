import test from 'node:test';
import assert from 'node:assert/strict';
import { cuerpoPago, leerConsulta, montoCuadra, dinero, nombreSeparado, nuevaOrden, crearPago, consultar, probar } from './tilopay.js';

test('cuerpo de processPayment: monto con 2 decimales, USD, captura y todos los billTo', () => {
  const c = cuerpoPago({ key: 'K', monto: 5, orden: 'ab-b1-x', retorno: 'https://w/r', cliente: { nombre: 'María José Pérez', tel: '+507 6123-4567', email: 'm@x.com' }, datos: { t: 'abono' } });
  assert.equal(c.amount, '5.00'); assert.equal(c.currency, 'USD'); assert.equal(c.capture, '1'); assert.equal(c.subscription, '0');
  assert.equal(c.billToCountry, 'PA'); assert.equal(c.billToTelephone, '50761234567'); assert.equal(c.billToEmail, 'm@x.com');
  for (const k of ['billToFirstName', 'billToLastName', 'billToAddress', 'billToAddress2', 'billToCity', 'billToState', 'billToZipPostCode']) assert.ok(c[k], k);
  assert.equal(JSON.parse(Buffer.from(c.returnData, 'base64').toString()).t, 'abono');
});
test('guardar tarjeta solo si se pide; correo inválido se reemplaza', () => {
  const c = cuerpoPago({ key: 'K', monto: 59, orden: 'gl-t1-x', retorno: 'r', guardarTarjeta: true, cliente: { email: 'malo' } });
  assert.equal(c.subscription, '1'); assert.notEqual(c.billToEmail, 'malo');
});
test('cobro mínimo $1, exige llave y orden válida', () => {
  assert.throws(() => cuerpoPago({ key: 'K', monto: 0.5, orden: 'ab-1-x' }));
  assert.throws(() => cuerpoPago({ key: '', monto: 5, orden: 'ab-1-x' }));
  assert.throws(() => cuerpoPago({ key: 'K', monto: 5, orden: 'a b' }));
});
test('consulta: aprobada solo con code 1 y de la orden pedida', () => {
  assert.equal(leerConsulta({ response: [{ orderNumber: 'o1', code: '1', amount: '5.00', environment: 'Test' }] }, 'o1').aprobada, true);
  assert.equal(leerConsulta({ response: [{ orderNumber: 'o1', code: '0', amount: '5.00' }] }, 'o1').aprobada, false);
  assert.equal(leerConsulta({ response: [{ orderNumber: 'otra', code: '1', amount: '5.00' }] }, 'o1').aprobada, false);
  assert.equal(leerConsulta({}, 'o1').aprobada, false);
});
test('monto, nombres y órdenes', () => {
  assert.equal(montoCuadra(5, 5), true); assert.equal(montoCuadra(4.98, 5), false); assert.equal(dinero(9.145), '9.15');
  assert.deepEqual(nombreSeparado('Ana'), { FirstName: 'Ana', LastName: 'Ana' });
  assert.deepEqual(nombreSeparado('Ana María Ruiz Paz'), { FirstName: 'Ana María', LastName: 'Ruiz Paz' });
  const a = nuevaOrden('ab', 'b-1'), b = nuevaOrden('ab', 'b-1'); assert.match(a, /^ab-b1-/); assert.ok(a.length <= 64); void b;
});
test('llamadas: login con bearer, processPayment devuelve la URL y consult verifica', async () => {
  const vistas = [];
  const f = async (url, o) => { vistas.push({ url, o }); const r = j => ({ json: async () => j });
    if (url.endsWith('/login')) return r({ access_token: 'TOK', expires_in: 86400 });
    if (url.endsWith('/processPayment')) return r({ type: '100', url: 'https://pago.tilopay/x' });
    if (url.endsWith('/consult')) return r({ response: [{ orderNumber: 'ab-1-x', code: '1', amount: '10.00', environment: 'Test' }] }); };
  const cred = { apiuser: 'u-' + Math.random(), password: 'p', key: 'K' };
  assert.equal((await crearPago(cred, { monto: 10, orden: 'ab-1-x', retorno: 'r' }, f)).url, 'https://pago.tilopay/x');
  const v = await consultar(cred, 'ab-1-x', f); assert.equal(v.aprobada, true); assert.equal(v.monto, 10);
  assert.equal(vistas.filter(x => x.url.endsWith('/login')).length, 1, 'el token se reutiliza');
  assert.equal(vistas[1].o.headers.authorization, 'bearer TOK');
});
test('credenciales malas: error claro', async () => {
  const f = async () => ({ json: async () => ({ message: 'Unauthorized' }) });
  await assert.rejects(() => probar({ apiuser: 'x', password: 'y', key: 'K' }, f), /no aceptó/);
});
