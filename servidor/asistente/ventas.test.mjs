import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as VEN from './ventas.js';
import * as CO from './correo.js';

const env = { VENTAS_URL: 'https://script.google.com/x/exec', VENTAS_CLAVE: 'k' };
const espia = () => { const c = []; const f = async (u, o) => { c.push({ u, b: JSON.parse(o.body), o }); return { status: 302 }; }; return { c, f }; };

test('sin configuración no llama a nadie', async () => { const { c, f } = espia(); assert.equal(await VEN.registro({}, { id: 'a' }, {}, f), false); assert.equal(c.length, 0); });
test('registro manda evento con la clave y sin seguir la redirección', async () => {
  const { c, f } = espia(); assert.equal(await VEN.registro(env, { id: 'n1', nombre: 'Barbería X', email: 'a@b.co', tel: '61234567', plan: 'pro' }, {}, f), true);
  assert.equal(c[0].b.action, 'evento'); assert.equal(c[0].b.tipo, 'registro'); assert.equal(c[0].b.key, 'k'); assert.equal(c[0].b.tid, 'n1'); assert.equal(c[0].o.redirect, 'manual');
});
test('pago lleva monto y concepto legible', async () => { const { c, f } = espia(); await VEN.pago(env, { id: 'n1' }, { monto: 79, concepto: 'mensualidad', metodo: 'PayPal' }, f); assert.equal(c[0].b.concepto, 'Mensualidad'); assert.equal(c[0].b.monto, 79); });
test('sin Resend el correo sale por Gmail de Glow', async () => {
  const { c, f } = espia(); const ok = await CO.enviar(env, { para: ['a@b.co', 'malo'], asunto: 'Hola', html: '<b>x</b>' }, f);
  assert.equal(ok, true); assert.equal(c[0].b.action, 'correo'); assert.deepEqual(c[0].b.para, ['a@b.co']);
});
test('un error de red no rompe', async () => { assert.equal(await VEN.pago(env, { id: 'n' }, { monto: 1 }, async () => { throw new Error('x'); }), false); });
