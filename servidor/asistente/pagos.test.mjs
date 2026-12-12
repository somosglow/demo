import test from 'node:test';
import assert from 'node:assert/strict';
import { hex, camposEnlace, leerOperacion, montoCuadra, base, dinero } from './pagos.js';

test('RETURN_URL va en hexadecimal', () => {
  assert.equal(hex('https://a.b/c?x=1'), '68747470733A2F2F612E622F633F783D31');
});
test('campos del enlace: monto con 2 decimales, solo tarjeta, descripción recortada', () => {
  const f = camposEnlace({ cclw: 'ABC', monto: 5, descripcion: 'x'.repeat(200), retorno: 'https://w/r', parms: { PARM_1: 'b1', MALO: 'no' } });
  assert.equal(f.CMTN, '5.00'); assert.equal(f.CDSC.length, 150); assert.equal(f.CARD_TYPE, 'CARD'); assert.equal(f.PARM_1, 'b1'); assert.equal(f.MALO, undefined);
  assert.equal(f.RETURN_URL, hex('https://w/r'));
});
test('PagueloFacil cobra desde $1 y exige CCLW', () => {
  assert.throws(() => camposEnlace({ cclw: 'A', monto: 0.5 }));
  assert.throws(() => camposEnlace({ cclw: '', monto: 5 }));
});
test('consulta: aprobada solo con estado aprobado y del codOper pedido', () => {
  assert.deepEqual(leerOperacion({ data: [{ codOper: 'X1', status: 1, totalPay: 5 }] }, 'X1').aprobada, true);
  assert.equal(leerOperacion({ data: [{ codOper: 'X1', status: 0, totalPay: 0 }] }, 'X1').aprobada, false);
  assert.equal(leerOperacion({ data: [] }, 'X1').aprobada, false);
  assert.equal(leerOperacion({}, 'X1').aprobada, false);
});
test('el monto aprobado tiene que cubrir lo esperado', () => {
  assert.equal(montoCuadra(5, 5), true); assert.equal(montoCuadra(4.98, 5), false); assert.equal(montoCuadra(59, 59), true);
});
test('entornos', () => {
  assert.match(base('produccion').checkout, /secure\.paguelofacil/); assert.match(base('x').checkout, /sandbox/); assert.equal(dinero(9.145), '9.15');
});
