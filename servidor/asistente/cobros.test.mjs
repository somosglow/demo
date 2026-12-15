import test from 'node:test';
import assert from 'node:assert/strict';
import { montoMensual, tocaCobrar, trasPago, trasFallo, sumarDias, textoComprobante } from './cobros.js';

test('primer mes de Pro con descuento si se registró antes del 28 feb', () => {
  assert.equal(montoMensual({ plan: 'Pro', creado: '2027-01-10T10:00', cobro: {} }), 59);
  assert.equal(montoMensual({ plan: 'Business', creado: '2027-02-28T10:00', cobro: {} }), 89);
  assert.equal(montoMensual({ plan: 'Pro', creado: '2027-03-01T10:00', cobro: {} }), 79);
  assert.equal(montoMensual({ plan: 'Pro', creado: '2027-01-10T10:00', cobro: { pagos: 1 } }), 79);
  assert.equal(montoMensual({ plan: 'Básico', creado: '2027-01-10T10:00', cobro: {} }), 49);
});
test('solo cobra si tiene cobro automático, tarjeta guardada y ya llegó la fecha', () => {
  const n = { plan: 'Pro', cobro: { auto: true, token: 'tilopay', proximo: '2027-02-01' } };
  assert.equal(tocaCobrar(n, '2027-01-31'), false);
  assert.equal(tocaCobrar(n, '2027-02-01'), true);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, auto: false } }, '2027-02-01'), false);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, token: '' } }, '2027-02-01'), false);
  assert.equal(tocaCobrar({ ...n, demo: true }, '2027-02-01'), false);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, fallos: 1, reintento: '2027-02-04' } }, '2027-02-03'), false);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, fallos: 1, reintento: '2027-02-04' } }, '2027-02-04'), true);
});
test('después de pagar: +30 días desde la fecha que tocaba y se limpian los fallos', () => {
  const c = trasPago({ proximo: '2027-02-01', pagos: 1, fallos: 2, reintento: '2027-02-06' }, '2027-02-06');
  assert.equal(c.proximo, '2027-03-03'); assert.equal(c.pagos, 2); assert.equal(c.fallos, 0); assert.equal(c.reintento, null);
});
test('rechazos: reintento a los 3 días, luego a los 2, y al tercero se pausa', () => {
  const f1 = trasFallo({ proximo: '2027-02-01' }, '2027-02-01'); assert.equal(f1.cobro.reintento, '2027-02-04'); assert.equal(f1.pausar, false);
  const f2 = trasFallo(f1.cobro, '2027-02-04'); assert.equal(f2.cobro.reintento, '2027-02-06'); assert.equal(f2.pausar, false);
  const f3 = trasFallo(f2.cobro, '2027-02-06'); assert.equal(f3.pausar, true);
});
test('fechas y comprobante', () => {
  assert.equal(sumarDias('2027-12-20', 30), '2028-01-19');
  const t = textoComprobante({ nombre: 'Salón A', plan: 'Pro', cobro: { proximo: '2027-03-03' } }, { id: 'pgabc', concepto: 'mensualidad', monto: 79, metodo: 'Tarjeta (automático)', fecha: '2027-02-01T08:00' });
  assert.match(t, /Mensualidad plan Pro/); assert.match(t, /\$79/); assert.match(t, /no es una factura fiscal/);
});
