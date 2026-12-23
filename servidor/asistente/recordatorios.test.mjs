import test from 'node:test';
import assert from 'node:assert/strict';
import { porEnviar, minutos, fechaTxt, hora12, variables } from './recordatorios.js';

const t = { nombre: 'King', avisos: { antes: 120 }, auto: {} };
const cita = (inicio, extra = {}) => ({ id: 'b' + inicio, estado: 'confirmada', inicio, cid: 'c1', creado: '2026-12-10T08:00:00', ...extra });
test('24 h antes y un rato antes, sin repetir', () => {
  const ahora = '2026-12-11T10:00';
  const r = porEnviar(t, [cita('2026-12-12T09:00'), cita('2026-12-11T11:30'), cita('2026-12-11T09:00'), cita('2026-12-12T09:00', { auto: { rec24: 1 } })], ahora);
  assert.deepEqual(r.map(x => [x.b.inicio, x.k]), [['2026-12-12T09:00', 'rec24'], ['2026-12-11T11:30', 'rec_antes']]);
});
test('si el negocio apagó el recordatorio, no se manda', () => {
  assert.equal(porEnviar({ ...t, auto: { rec24: { on: false } } }, [cita('2026-12-12T09:00')], '2026-12-11T10:00').length, 0);
  assert.equal(porEnviar({ ...t, avisos: { h24: false } }, [cita('2026-12-12T09:00')], '2026-12-11T10:00').length, 0);
});
test('cita recién reservada no recibe el de 24 h (ya le llegó la confirmación)', () => {
  assert.equal(porEnviar(t, [cita('2026-12-12T09:00', { creado: '2026-12-11T09:40:00' })], '2026-12-11T10:00').length, 0);
});
test('cancelada o pasada: nada', () => {
  assert.equal(porEnviar(t, [cita('2026-12-12T09:00', { estado: 'cancelada' }), cita('2026-12-10T09:00')], '2026-12-11T10:00').length, 0);
});
test('textos', () => {
  assert.equal(fechaTxt('2026-12-12T09:00'), 'sábado 12 de diciembre'); assert.equal(hora12('15:05'), '3:05 pm'); assert.equal(minutos('2026-12-11T10:30') - minutos('2026-12-11T10:00'), 30);
  const v = variables(t, cita('2026-12-12T09:00', { items: ['s1'], codigo: 'KB-1' }), { cliente: { nombre: 'Rubén Castillo' }, profesional: { nombre: 'Iván Pérez' }, servicios: { s1: { nombre: 'Corte' } }, link: 'L' });
  assert.equal(v.nombre, 'Rubén'); assert.equal(v.servicio, 'Corte'); assert.equal(v.link_cita, 'L?cita=KB-1&b=' + cita('2026-12-12T09:00').id);
});
