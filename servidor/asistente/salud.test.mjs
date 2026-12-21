import test from 'node:test'; import assert from 'node:assert/strict';
import { evaluar } from './salud.js';
const T = Date.parse('2027-01-10T15:00:00Z'); const hace = m => new Date(T - m * 6e4).toISOString();
test('todo bien', () => assert.deepEqual(evaluar({ cron: hace(4), cobros: hace(60 * 7) }, T), []));
test('cron detenido', () => assert.match(evaluar({ cron: hace(45) }, T)[0], /45 min/));
test('sin latidos nunca', () => assert.match(evaluar(null, T)[0], /nunca/));
test('cobros atrasados', () => assert.match(evaluar({ cron: hace(1), cobros: hace(60 * 30) }, T)[0], /30 h/));
test('error reciente sí, viejo no', () => {
  assert.equal(evaluar({ cron: hace(1), errorCobros: { fecha: hace(30), mensaje: 'x' } }, T).length, 1);
  assert.equal(evaluar({ cron: hace(1), errorCobros: { fecha: hace(60 * 8), mensaje: 'x' } }, T).length, 0);
});
