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
