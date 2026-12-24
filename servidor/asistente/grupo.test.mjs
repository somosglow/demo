import { test } from 'node:test'; import assert from 'node:assert/strict'; import { porEnviar } from './recordatorios.js';
test('una visita con varios servicios manda un solo recordatorio, y si se cancela el primero sale el del segundo', () => {
  const b = (id, n, estado) => ({ id, grupo: 'g1', grupoN: n, estado, tel: '+50760000000', cid: 'c', inicio: `2027-03-10T1${n}:00`, creado: '2027-03-01T08:00' });
  const r = l => porEnviar({ id: 'x' }, l, '2027-03-09T18:00').map(x => x.b.id).join();
  assert.equal(r([b('a', 0, 'confirmada'), b('b', 1, 'confirmada')]), 'a'); assert.equal(r([b('a', 0, 'cancelada'), b('b', 1, 'confirmada')]), 'b');
});
