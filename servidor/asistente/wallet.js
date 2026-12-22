/* Glow · Pases para Google Wallet ("Guardar en Google Wallet"): el pase de la cita (con su QR) y la tarjeta de fidelidad.
   Se firma un JWT con la cuenta de servicio de Firebase (RS256) que incluye la clase y el objeto del pase; Google lo crea al guardarlo.
   Requisitos (una vez): cuenta de emisor en pay.google.com/business/console (gratis), agregar como usuario el correo de la cuenta
   de servicio, y el secreto GOOGLE_WALLET_ISSUER con el ID de emisor. Mientras el emisor esté en modo demo, solo los
   correos de prueba que agregues en la consola pueden guardar pases. Apple Wallet necesita la cuenta de desarrollador de Apple. */

const b64u = s => { const by = new TextEncoder().encode(typeof s === 'string' ? s : JSON.stringify(s)); let bin = ''; by.forEach(b => bin += String.fromCharCode(b)); return btoa(bin).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); };
const txt = (v, n = 80) => ({ defaultValue: { language: 'es', value: String(v || '').slice(0, n) || ' ' } });
const color = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#FF7A59';
const idSeguro = s => String(s).replace(/[^\w.-]/g, '_').slice(0, 120);
const ICONO = 'https://somosglowapp.com/plataforma/img/wallet-icono.png';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export function fechaTexto(inicio) {
  const [d, h] = String(inicio).split('T'); const [y, m, dd] = d.split('-').map(Number); const f = new Date(Date.UTC(y, m - 1, dd));
  const [hh, mm] = (h || '00:00').split(':').map(Number); const ap = hh >= 12 ? 'pm' : 'am'; const h12 = ((hh + 11) % 12) + 1;
  return { dia: `${DIAS[f.getUTCDay()][0].toUpperCase() + DIAS[f.getUTCDay()].slice(1)} ${dd} de ${MESES[m - 1]}`, hora: `${h12}:${String(mm).padStart(2, '0')} ${ap}` };
}
export const disponible = env => !!(env.GOOGLE_WALLET_ISSUER && env.FIREBASE_SERVICE_ACCOUNT);

async function firmarCon(env, datos) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const cuerpo = b64u({ alg: 'RS256', typ: 'JWT' }) + '.' + b64u({ iss: sa.client_email, iat: Math.floor(Date.now() / 1000), ...datos });
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''); const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const f = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(cuerpo)));
  let bin = ''; f.forEach(b => bin += String.fromCharCode(b));
  return cuerpo + '.' + btoa(bin).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}
export const firmar = (env, payload) => firmarCon(env, { aud: 'google', typ: 'savetowallet', origins: ['https://somosglowapp.com', 'https://www.somosglowapp.com', 'https://somosglow.github.io'], payload });

/* Permiso para actualizar pases ya guardados (dura 1 hora; se reutiliza). */
let tok = null, hasta = 0;
async function permiso(env, fetcher) {
  if (tok && Date.now() < hasta) return tok;
  const jwt = await firmarCon(env, { scope: 'https://www.googleapis.com/auth/wallet_object.issuer', aud: 'https://oauth2.googleapis.com/token', exp: Math.floor(Date.now() / 1000) + 3600 });
  const j = await (await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt })).json();
  if (!j.access_token) throw new Error('wallet: sin permiso'); tok = j.access_token; hasta = Date.now() + 50 * 60 * 1000; return tok;
}
/** Pone al día la tarjeta que el cliente ya guardó. Devuelve 'actualizada', 'sin guardar' o 'error NNN'. */
export async function actualizar(env, pase, fetcher = fetch) {
  const o = pase.genericObjects[0];
  const r = await fetcher('https://walletobjects.googleapis.com/walletobjects/v1/genericObject/' + encodeURIComponent(o.id), { method: 'PATCH', headers: { authorization: 'Bearer ' + await permiso(env, fetcher), 'content-type': 'application/json' }, body: JSON.stringify(o) });
  if (r.ok) return 'actualizada'; if (r.status === 404) return 'sin guardar';
  console.error('wallet', r.status, (await r.text()).slice(0, 200)); return 'error ' + r.status;
}

/** Pase de la cita: fecha, hora, servicio, profesional, sucursal y el mismo QR del pase de Glow. */
export function paseCita(issuer, { n, b, servicios, profesional, url }) {
  const { dia, hora } = fechaTexto(b.inicio);
  return { genericClasses: [{ id: `${issuer}.glow_cita` }], genericObjects: [{
    id: `${issuer}.${idSeguro(`cita_${n.id}_${b.id}`)}`, classId: `${issuer}.glow_cita`, state: 'ACTIVE',
    cardTitle: txt(n.nombre, 40), subheader: txt('Tu cita'), header: txt(`${dia} · ${hora}`, 60), hexBackgroundColor: color(n.color),
    logo: { sourceUri: { uri: ICONO }, contentDescription: txt('Glow') },
    barcode: { type: 'QR_CODE', value: url, alternateText: b.codigo || '' },
    textModulesData: [{ id: 'servicio', header: 'Servicio', body: String(servicios || 'Tu servicio').slice(0, 120) }, ...(profesional ? [{ id: 'pro', header: 'Con', body: String(profesional).slice(0, 60) }] : []),
      ...(n.zona ? [{ id: 'lugar', header: 'Dónde', body: String(n.zona).slice(0, 120) }] : [])],
    linksModuleData: { uris: [{ id: 'ver', uri: url, description: 'Ver o cambiar mi cita' }] },
  }] };
}
/** Tarjeta de fidelidad: el QR es el mismo que se escanea en caja para sumar el sello; la imagen muestra los sellos. */
export function paseFidelidad(issuer, { n, c, url }) {
  const meta = Number(n.fidelidad?.meta || 12), sellos = Math.min(meta, Number(c.sellos || 0));
  return { genericClasses: [{ id: `${issuer}.glow_fidelidad` }], genericObjects: [{
    id: `${issuer}.${idSeguro(`fid_${n.id}_${c.id}`)}`, classId: `${issuer}.glow_fidelidad`, state: 'ACTIVE',
    cardTitle: txt(n.nombre, 40), subheader: txt('Tarjeta de fidelidad'), header: txt(c.nombre || 'Cliente', 40), hexBackgroundColor: color(n.color),
    logo: { sourceUri: { uri: ICONO }, contentDescription: txt('Glow') },
    barcode: { type: 'QR_CODE', value: 'GLOW-FID-' + c.id, alternateText: 'Muéstralo en caja' },
    ...(meta >= 3 && meta <= 12 ? { heroImage: { sourceUri: { uri: `https://somosglowapp.com/plataforma/img/sellos/${meta}-${sellos}.png` }, contentDescription: txt(`${sellos} de ${meta} sellos`) } } : {}),
    textModulesData: [{ id: 'sellos', header: 'Sellos', body: `${sellos} de ${meta}` }, { id: 'premio', header: 'Premio', body: String(n.fidelidad?.premio || 'Servicio gratis').slice(0, 80) }],
    linksModuleData: { uris: [{ id: 'ver', uri: url, description: 'Ver mi tarjeta y reservar' }] },
  }] };
}

/** Comprueba con Google que el emisor responde y que Glow tiene permiso para actualizar pases (devuelve solo el código). */
export async function probar(env, fetcher = fetch) {
  const r = await fetcher(`https://walletobjects.googleapis.com/walletobjects/v1/genericClass?issuerId=${env.GOOGLE_WALLET_ISSUER}`, { headers: { authorization: 'Bearer ' + await permiso(env, fetcher) } });
  const j = await r.json().catch(() => ({})); return { codigo: r.status, clases: (j.resources || []).length, motivo: j.error?.details?.[0]?.reason || j.error?.status || '' };
}
