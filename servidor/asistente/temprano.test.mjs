import { test } from 'node:test'; import assert from 'node:assert/strict';
import { recorta } from './db.js'; import { temprano } from './citas.js';
test('el día que cierra temprano no hay horas después del cierre', () => {
  const n = { temprano: [{ fecha: '2099-12-31', hasta: '16:00' }], cierres: [{ fecha: '2099-01-01' }] };
  assert.deepEqual(recorta(n, '2099-12-31', [['09:00', '20:00']]), [['09:00', '16:00']]);
  assert.deepEqual(recorta(n, '2099-12-31', [['09:00', '13:00'], ['17:00', '20:00']]), [['09:00', '13:00']]);
  assert.deepEqual(recorta(n, '2099-12-30', [['09:00', '20:00']]), [['09:00', '20:00']]);
  assert.match(temprano(n), /cierra a las 4/); assert.match(temprano(n), /no abre/); assert.equal(temprano({}), '');
});
