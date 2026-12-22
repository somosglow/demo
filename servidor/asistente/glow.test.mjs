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
import { tienePalabra, textoComentario } from './glow.js';
test('comentarios: detecta la palabra clave', () => {
  assert.equal(tienePalabra({}, 'GLOW'), true);
  assert.equal(tienePalabra({}, 'quiero info!!'), true);
  assert.equal(tienePalabra({}, '¿Cuánto cuesta?'), true);
  assert.equal(tienePalabra({}, 'qué bonito 😍'), false);
  assert.equal(tienePalabra({}, 'glowing'), false);
  assert.equal(tienePalabra({ GLOW_PALABRAS: 'cita' }, 'quiero una cita'), true);
});
test('comentarios: separa comentarios de FB e IG y omite los de la propia cuenta', () => {
  const env = { GLOW_FB_PAGE_ID: '111', GLOW_IG_ID: '222' };
  const fb = { object: 'page', entry: [{ id: '111', changes: [
    { field: 'feed', value: { item: 'comment', verb: 'add', comment_id: 'c1', message: 'GLOW', from: { id: 'u1', name: 'Ana Pérez' }, post_id: 'p1' } },
    { field: 'feed', value: { item: 'comment', verb: 'add', comment_id: 'c2', message: 'gracias', from: { id: '111', name: 'Glow' }, post_id: 'p1' } },
    { field: 'feed', value: { item: 'reaction', verb: 'add' } } ] }] };
  const r = deGlow(env, fb); assert.equal(r.comentarios.length, 1); assert.equal(r.comentarios[0].nombre, 'Ana Pérez'); assert.equal(r.comentarios[0].id, 'c1');
  const ig = { object: 'instagram', entry: [{ id: '222', changes: [{ field: 'comments', value: { id: 'k1', text: 'info', from: { id: 'u9', username: 'salon.x' }, media: { id: 'm1' } } }] }] };
  const r2 = deGlow(env, ig); assert.equal(r2.comentarios[0].canal, 'instagram'); assert.equal(r2.comentarios[0].post, 'm1');
});
test('comentarios: el DM trae link y pregunta', () => {
  const t = textoComentario({ nombre: 'Ana Pérez' }, 'https://x/crear');
  assert.ok(t.includes('Ana') && t.includes('https://x/crear') && t.includes('15 días') && !/\bWM\b/.test(t));
});
test('whatsapp: solo toma mensajes al número de Glow', () => {
  const d = { object: 'whatsapp_business_account', entry: [{ changes: [
    { value: { metadata: { phone_number_id: '555' }, messages: [{ id: 'w1', from: '50760000000', type: 'text', text: { body: 'hola' } }] } },
    { value: { metadata: { phone_number_id: '999' }, messages: [{ id: 'w2', from: '507611', type: 'text', text: { body: 'cita' } }] } } ] }] };
  assert.equal(deGlow({}, d).mensajes.length, 0);
  const r = deGlow({ GLOW_WA_PHONE_ID: '555' }, d); assert.equal(r.mensajes.length, 1); assert.equal(r.mensajes[0].canal, 'whatsapp'); assert.equal(r.mensajes[0].de, '50760000000');
});
