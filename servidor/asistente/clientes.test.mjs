import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoCliente } from './envios.js';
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
