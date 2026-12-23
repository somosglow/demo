import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoCliente, estados, rutaEnvio } from './envios.js';
import { clienteDe, sistemaCliente } from './glow.js';
const n = { id: 't1', slug: 'king-via', nombre: 'King', tel: '6111-2222' };
const m = { para: 'cliente', flujo: 'rec24', texto: 'Hola Ana, te recordamos tu cita. Confírmala aquí: https://somosglowapp.com/king-via?confirmar=AB12. Gracias.' };
test('el aviso enviado desde el número de Glow deja anotado de qué negocio es el cliente', () => {
  const [ruta, d] = avisoCliente({ n, m, para: '50760001111' }); assert.equal(ruta, 'glow_clientes/50760001111'); assert.equal(d.tid, 't1');
  assert.equal(d.link, 'https://somosglowapp.com/king-via?confirmar=AB12'); assert.equal(d.telNegocio, '+50761112222');
  assert.equal(avisoCliente({ n, m, para: '50760001111', propio: true }), null); assert.equal(avisoCliente({ n, m: { ...m, para: 'dueno' }, para: '50760001111' }), null);
});
test('quien contesta un aviso reciente es cliente del negocio; con uno viejo o en otro canal, no', async () => {
  const db = f => ({ leer: async () => ({ tid: 't1', negocio: 'King', f }) }), w = { canal: 'whatsapp', de: '50760001111' };
  assert.equal((await clienteDe({}, w, db(Date.now())))?.tid, 't1'); assert.equal(await clienteDe({}, w, db(Date.now() - 11 * 864e5)), null);
  assert.equal(await clienteDe({}, { ...w, canal: 'instagram' }, db(Date.now())), null); assert.equal(await clienteDe({}, w, { leer: async () => null }), null);
});
test('las instrucciones para clientes no venden Glow ni prometen cambiar la cita', () => {
  const t = sistemaCliente({ negocio: 'King', texto: m.texto, link: 'https://somosglowapp.com/king-via?cita=AB12', reserva: 'https://somosglowapp.com/king-via', telNegocio: '' });
  assert.match(t, /TÚ NO puedes hacerlo/); assert.match(t, /nunca digas que confirmaste/i); assert.doesNotMatch(t, /\$\d/); assert.doesNotMatch(t, /undefined/);
});
test('si Meta rechaza un mensaje después de aceptarlo, queda como error con su motivo; si lo entrega, queda anotado', async () => {
  const w = {}, db = { leer: async (_, r) => r === rutaEnvio('wamid.A/b==') ? { ruta: 'negocios/t1/outbox/m1' } : null, escribir: async (_, r, d) => { w[r] = d; } };
  const d = s => ({ entry: [{ changes: [{ value: { statuses: [s] } }] }] });
  assert.equal(await estados({}, d({ id: 'wamid.A/b==', status: 'failed', errors: [{ code: 131042, title: 'Pago' }] }), { db, espera: 0 }), 1);
  assert.equal(w['negocios/t1/outbox/m1'].estado, 'error'); assert.equal(w['negocios/t1/outbox/m1'].entrega.codigo, 131042);
  await estados({}, d({ id: 'wamid.A/b==', status: 'delivered' }), { db, espera: 0 }); assert.equal(w['negocios/t1/outbox/m1'].entrega.estado, 'entregado'); assert.equal(w['negocios/t1/outbox/m1'].estado, undefined);
  assert.equal(await estados({}, d({ id: 'otro', status: 'failed' }), { db, espera: 0 }), 0); assert.equal(await estados({}, d({ id: 'wamid.A/b==', status: 'sent' }), { db, espera: 0 }), 0);
});
test('el link que recibe la IA es el de la cita de la persona, no el general del negocio', () => {
  const [, d] = avisoCliente({ n, accion: 'propia', para: '50760001111', m: { para: 'cliente', flujo: 'confirmacion', texto: 'Cita lista. Reserva otra: https://somosglowapp.com/king-via', wv: ['Ana', 'King', 'jueves', '9:00 am', 'Leo', 'https://somosglowapp.com/king-via?cita=AB-12'] } });
  assert.equal(d.link, 'https://somosglowapp.com/king-via?cita=AB-12'); assert.match(d.texto, /jueves a las 9:00 am con Leo/);
});
