// Índices de grupo de Firestore: dejan que el servidor revise las citas y la cola de avisos de TODOS los negocios en una sola consulta.
// Lo corre el workflow "Seguridad de la base". Si la cuenta de servicio no tiene permiso, avisa y no falla (el servidor sigue negocio por negocio).
import { createSign } from 'node:crypto';
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT); const PROY = 'glow-plataforma';
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const c = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
const jwt = c + '.' + createSign('RSA-SHA256').update(c).sign(sa.private_key).toString('base64url');
const tk = (await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt })).json()).access_token;
const h = { authorization: 'Bearer ' + tk, 'content-type': 'application/json' };
for (const [col, campo] of [['bookings', 'inicio'], ['outbox', 'estado']]) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROY}/databases/(default)/collectionGroups/${col}/fields/${campo}`;
  const ya = await (await fetch(url, { headers: h })).json(); const idx = ya.indexConfig?.indexes || [];
  if (idx.some(i => i.queryScope === 'COLLECTION_GROUP')) { console.log(`${col}.${campo}: listo`); continue; }
  const f = (queryScope, x) => ({ queryScope, fields: [{ fieldPath: campo, ...x }] });
  const indexes = [f('COLLECTION', { order: 'ASCENDING' }), f('COLLECTION', { order: 'DESCENDING' }), f('COLLECTION', { arrayConfig: 'CONTAINS' }), f('COLLECTION_GROUP', { order: 'ASCENDING' })]; // los 3 primeros son los automáticos
  const r = await fetch(url + '?updateMask=indexConfig', { method: 'PATCH', headers: h, body: JSON.stringify({ indexConfig: { indexes } }) }); const j = await r.json();
  console.log(`${col}.${campo}: ${r.ok ? 'índice pedido (tarda unos minutos)' : 'sin permiso o error ' + r.status + ' ' + String(j.error?.status || '')}`);
}
