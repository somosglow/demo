// Pruebas del planificador de envíos (sin red):  node --test servidor/asistente/envios.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { planear, cuerpoWA, paraWA, TOPE_DIA } from './envios.js';
const m = (i, tel, fecha = '2026-12-02T09:0' + i) => ({ id: 'm' + i, tel, fecha, texto: 'Hola ' + i });
test('número panameño de 8 dígitos lleva 507', () => { assert.equal(paraWA('+507 6123-4567'), '50761234567'); assert.equal(paraWA('6123-4567'), '50761234567'); });
test('sin plantilla y fuera de la ventana de 24 h no se envía', () => { assert.deepEqual(planear([m(1, '61234567')]).map(p => p.accion), ['falta_plantilla']); });
test('dentro de la ventana va como texto; fuera, con plantilla', () => {
  const r = planear([m(1, '61234567'), m(2, '62223333')], { ventana: new Set(['50761234567']), plantilla: 'glow_aviso' });
  assert.deepEqual(r.map(p => p.accion), ['texto', 'plantilla']); });
test(`tope de ${TOPE_DIA} al día por número, contando lo ya enviado hoy`, () => {
  const msgs = [1, 2, 3, 4, 5, 6, 7].map(i => m(i, '61234567'));
  const r = planear(msgs, { plantilla: 'p', enviadosHoy: { '50761234567': 2 } });
  assert.equal(r.filter(p => p.accion === 'plantilla').length, TOPE_DIA - 2); assert.equal(r.filter(p => p.accion === 'tope').length, 7 - (TOPE_DIA - 2)); });
test('sin número no se envía', () => { assert.equal(planear([m(1, '')], { plantilla: 'p' })[0].accion, 'sin_numero'); });
test('el cuerpo de plantilla lleva negocio y texto en una línea', () => {
  const c = cuerpoWA('plantilla', '50761234567', 'Hola\nmañana 9 am', { plantilla: 'glow_aviso', negocio: 'Barbería Ejemplo' });
  assert.equal(c.template.name, 'glow_aviso'); assert.deepEqual(c.template.components[0].parameters.map(p => p.text), ['Barbería Ejemplo', 'Hola mañana 9 am']); });

import { paraWA as pw } from './envios.js';
test('paraWA multipaís', () => {
  assert.equal(pw('6123-4567'), '50761234567');
  assert.equal(pw('+57 300 123 4567'), '573001234567');
  assert.equal(pw('300 123 4567', '57'), '573001234567');
  assert.equal(pw('55 1234 5678', '52'), '525512345678');
  assert.equal(pw('+507 6123-4567', '57'), '50761234567');
});
