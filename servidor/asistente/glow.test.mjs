import test from 'node:test';
import assert from 'node:assert/strict';
import { deGlow, esGlow, SISTEMA } from './glow.js';
const env = { GLOW_FB_PAGE_ID: '111', GLOW_IG_ID: '222', META_APP_ID: '999' };
test('solo toma las cuentas de Glow', () => {
  assert.equal(esGlow(env, '111'), true); assert.equal(esGlow(env, '333'), false); assert.equal(esGlow({}, ''), false);
  const d = { object: 'instagram', entry: [{ id: '222', messaging: [{ sender: { id: 'u1' }, message: { mid: 'm1', text: 'hola' } }] }, { id: '333', messaging: [{ sender: { id: 'u2' }, message: { mid: 'm2', text: 'x' } }] }] };
  const r = deGlow(env, d); assert.equal(r.mensajes.length, 1); assert.equal(r.mensajes[0].canal, 'instagram'); assert.equal(r.mensajes[0].de, 'u1');
});
test('eco de Wander calla la IA; eco de la app no', () => {
  const d = { object: 'page', entry: [{ id: '111', messaging: [
    { sender: { id: '111' }, recipient: { id: 'u1' }, message: { mid: 'e1', text: 'yo contesto', is_echo: true, app_id: 123 } },
    { sender: { id: '111' }, recipient: { id: 'u2' }, message: { mid: 'e2', text: 'ia', is_echo: true, app_id: 999 } } ] }] };
  const r = deGlow(env, d); assert.deepEqual(r.ecos, [{ canal: 'facebook', de: 'u1' }]); assert.equal(r.mensajes.length, 0);
});
test('whatsapp no pasa por aquí', () => assert.equal(deGlow(env, { object: 'whatsapp_business_account', entry: [] }).mensajes.length, 0));
test('el prompt no menciona WM', () => assert.ok(!/\bWM\b/.test(SISTEMA.replace('"WM"', ''))));
import { manychat } from './glow.js';
test('manychat: sin clave correcta no entra', async () => {
  const r = await manychat(new Request('https://x/glow/manychat', { method: 'POST', headers: { 'x-glow-clave': 'mal' }, body: '{}' }), { MANYCHAT_CLAVE: 'bien' });
  assert.equal(r.status, 401);
  const r2 = await manychat(new Request('https://x/glow/manychat', { method: 'POST', body: '{}' }), {});
  assert.equal(r2.status, 401);
});
test('manychat: mensaje vacío devuelve bloque sin mensajes', async () => {
  const r = await manychat(new Request('https://x/glow/manychat', { method: 'POST', headers: { 'x-glow-clave': 'bien' }, body: JSON.stringify({ id: '1', texto: '' }) }), { MANYCHAT_CLAVE: 'bien' });
  const j = await r.json(); assert.equal(j.version, 'v2'); assert.deepEqual(j.content.messages, []);
});
