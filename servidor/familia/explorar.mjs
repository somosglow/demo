// Corrida 2: 2026-12-20_2122
// Explora (solo lectura) las bases de las apps viejas de King y Wanda para preparar la copia a Glow.
// No imprime datos personales (el repositorio y sus logs son públicos): solo nombres de colecciones, cantidades y nombres de campos.
// Claves: secretos KING_FIREBASE_SA y WANDA_FIREBASE_SA en GitHub Actions.
async function token(sa) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const cuerpo = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Buffer.from(pem, 'base64'), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const firma = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(cuerpo))).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + cuerpo + '.' + firma });
  const j = await r.json(); if (!j.access_token) throw new Error('token: ' + (j.error || r.status)); return j.access_token;
}
async function explorar(nombre, sa) {
  const tk = await token(sa); const base = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
  const api = async (url, body) => (await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + tk, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })).json();
  const colecciones = async ruta => (await api(`${base}${ruta ? '/' + ruta : ''}:listCollectionIds`, { pageSize: 100 })).collectionIds || [];
  const contar = async (ruta, col) => { let n = 0, pt = '', campos = new Set(), ids = []; do { const j = await api(`${base}/${ruta ? ruta + '/' : ''}${col}?pageSize=300${col === 'salons' ? '&showMissing=true' : ''}${pt ? '&pageToken=' + pt : ''}`); (j.documents || []).forEach(d => { n++; if (ids.length < 8) ids.push(d.name.split('/').pop()); Object.keys(d.fields || {}).forEach(k => campos.add(k)); }); pt = j.nextPageToken || ''; } while (pt); return { n, campos: [...campos].sort(), ids }; };
  console.log(`\n===== ${nombre} (${sa.project_id})`);
  for (const col of await colecciones('')) {
    const c = await contar('', col); console.log(`/${col}: ${c.n} docs · ids ${col === 'salons' ? c.ids.join(',') : '(ocultos)'} · campos: ${c.campos.join(', ')}`);
    if (col === 'salons') for (const id of c.ids) for (const sub of await colecciones(`salons/${id}`)) { const s = await contar(`salons/${id}`, sub); console.log(`   salons/${id}/${sub}: ${s.n} docs · campos: ${s.campos.join(', ')}`); }
  }
}
for (const [nombre, k] of [['King', 'KING_FIREBASE_SA'], ['Wanda', 'WANDA_FIREBASE_SA']]) {
  if (!process.env[k]) { console.log(`${nombre}: falta el secreto ${k}`); continue; }
  try { await explorar(nombre, JSON.parse(process.env[k])); } catch (e) { console.log(`${nombre}: error ${e.message}`); }
}
