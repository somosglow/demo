import test from 'node:test'; import assert from 'node:assert/strict';
import { capturaValida } from './paypal.js';
const r = (st, cst, v, cur = 'USD') => ({ status: st, purchase_units: [{ payments: { captures: [{ id: 'CAP1', status: cst, amount: { currency_code: cur, value: v } }] } }] });
test('captura completa con el monto correcto', () => assert.deepEqual(capturaValida(r('COMPLETED', 'COMPLETED', '15.00'), 15), { ok: true, id: 'CAP1', pendiente: false }));
test('monto distinto o moneda distinta: no', () => { assert.equal(capturaValida(r('COMPLETED', 'COMPLETED', '1.00'), 15).ok, false); assert.equal(capturaValida(r('COMPLETED', 'COMPLETED', '15.00', 'EUR'), 15).ok, false); });
test('orden no completada: no', () => assert.equal(capturaValida(r('APPROVED', 'COMPLETED', '15.00'), 15).ok, false));
test('captura pendiente (revisión de PayPal) cuenta como pagada y pendiente', () => assert.equal(capturaValida(r('COMPLETED', 'PENDING', '59.00'), 59).pendiente, true));
