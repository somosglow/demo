import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import * as WL from './wallet.js';
test('Wallet: pase de cita con QR y fecha en español; JWT firmado RS256 con UTF-8', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const env = { GOOGLE_WALLET_ISSUER: '3388', FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }) };
  assert.deepEqual(WL.fechaTexto('2026-12-16T10:00'), { dia: 'Miércoles 16 de diciembre', hora: '10:00 am' });
  const p = WL.paseCita('3388', { n: { id: 't1', nombre: 'Salón Peña', color: '#112233', zona: 'Panamá' }, b: { id: 'b1', inicio: '2026-12-16T15:30', codigo: 'SN-1' }, servicios: 'Corte', profesional: 'Ana', url: 'https://x/#/s/a?cita=SN-1' });
  assert.equal(p.genericObjects[0].barcode.value, 'https://x/#/s/a?cita=SN-1'); assert.equal(p.genericObjects[0].header.defaultValue.value, 'Miércoles 16 de diciembre · 3:30 pm');
  const jwt = await WL.firmar(env, p); const [h, c, f] = jwt.split('.');
  const v = createVerify('RSA-SHA256'); v.update(h + '.' + c); assert.ok(v.verify(publicKey, Buffer.from(f, 'base64url')));
  const cuerpo = JSON.parse(Buffer.from(c, 'base64url').toString()); assert.equal(cuerpo.typ, 'savetowallet'); assert.equal(cuerpo.payload.genericObjects[0].cardTitle.defaultValue.value, 'Salón Peña');
});
test('Wallet: la tarjeta lleva el QR que se escanea en caja y se actualiza con los sellos reales', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const env = { FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'sa@x', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }) };
  const p = WL.paseFidelidad('3388', { n: { id: 't1', nombre: 'Café', color: '#112233', fidelidad: { meta: 10, premio: 'Café gratis' } }, c: { id: 'c9', nombre: 'Ana', sellos: 4 }, url: 'https://x' });
  const o = p.genericObjects[0]; assert.equal(o.barcode.value, 'GLOW-FID-c9'); assert.match(o.heroImage.sourceUri.uri, /sellos\/10-4\.png$/);
  let pedido; const f = estado => async (u, op) => u.includes('oauth2') ? Response.json({ access_token: 'x' }) : (pedido = { u, op }, new Response('{}', { status: estado }));
  assert.equal(await WL.actualizar(env, p, f(200)), 'actualizada'); assert.equal(pedido.op.method, 'PATCH'); assert.ok(pedido.u.endsWith('3388.fid_t1_c9')); assert.equal(JSON.parse(pedido.op.body).textModulesData[0].body, '4 de 10');
  assert.equal(await WL.actualizar(env, p, f(404)), 'sin guardar'); assert.equal(await WL.actualizar(env, p, f(403)), 'error 403');
});
