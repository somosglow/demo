// Max · 9 dic: ventana para cambiar/cancelar (por defecto 4 h antes). node --test servidor/asistente/ventana.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { dentroDeVentana } from './db.js';

test('a 3 h de la cita ya no se cancela solo (4 h por defecto)', () => {
  assert.equal(dentroDeVentana({}, '2026-12-10T15:00', '2026-12-10T12:00'), true);
});
test('a 5 h todavía se puede', () => {
  assert.equal(dentroDeVentana({}, '2026-12-10T17:00', '2026-12-10T12:00'), false);
});
test('cancelHoras 0 = siempre se puede', () => {
  assert.equal(dentroDeVentana({ cancelHoras: 0 }, '2026-12-10T12:30', '2026-12-10T12:00'), false);
});
test('ventana de 24 h cruza el día', () => {
  assert.equal(dentroDeVentana({ cancelHoras: 24 }, '2026-12-11T10:00', '2026-12-10T12:00'), true);
  assert.equal(dentroDeVentana({ cancelHoras: 24 }, '2026-12-11T13:00', '2026-12-10T12:00'), false);
});
