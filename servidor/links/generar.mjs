// Corrida: 3
// Crea una página real para el link corto de cada negocio (somosglowapp.com/<slug>/), con su nombre para que se vea bien
// al compartirlo por WhatsApp e Instagram y para que Google lo encuentre. Lleva al cliente a la app de reservas.
// Lee solo datos públicos del negocio (nombre, slug, frase, zona, tipo). Corre a diario y al cambiar este archivo.
import fs from 'node:fs';
import { directorio } from './directorio.mjs';
import { OFICIOS } from '../../plataforma/js/oficios.js';
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const cuerpo = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
const key = await crypto.subtle.importKey('pkcs8', Buffer.from(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''), 'base64'), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
const jwt = cuerpo + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(cuerpo))).toString('base64url');
const tk = (await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt })).json()).access_token;
const base = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
const val = v => v == null ? null : 'mapValue' in v ? (typeof v.mapValue.fields?._na?.stringValue === 'string' ? JSON.parse(v.mapValue.fields._na.stringValue) : Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)]))) : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : 'doubleValue' in v ? v.doubleValue : 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? +v.integerValue : null;
let negocios = [], pt = '';
do { const r = await fetch(`${base}/negocios?pageSize=300&mask.fieldPaths=slug&mask.fieldPaths=nombre&mask.fieldPaths=lema&mask.fieldPaths=zona&mask.fieldPaths=tipo&mask.fieldPaths=demo&mask.fieldPaths=publico&mask.fieldPaths=estado${['prueba', 'mercado', 'modo', 'mk', 'horario', 'sucursales', 'geo', 'geoAprox', 'color'].map(k => '&mask.fieldPaths=' + k).join('')}${pt ? '&pageToken=' + pt : ''}`, { headers: { authorization: 'Bearer ' + tk } }); const j = await r.json(); if (!r.ok) throw new Error('La base no respondió (' + r.status + '). No se toca ningún link.');
  negocios.push(...(j.documents || []).map(d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, val(v)])))); pt = j.nextPageToken || ''; } while (pt);

if (!negocios.length) throw new Error('La base respondió sin negocios. Por seguridad no se borra ningún link.');
const RESERVADOS = new Set(['app', 'asistente', 'glow-demo', 'onboarding', 'plataforma', 'presentacion', 'propuesta', 'ventas', 'servidor', 'glow', 'crear', 'llamar', 'negocios', 'aliado', 'salud', 'assets', 'img', 'privacidad', 'terminos', 'eliminar-datos', 'panel', 'equipo', 'recepcion', 'admin', 'login', 'api', 'www', 'directorio']);
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TIPO = { barberia: 'Barbería', salon: 'Salón de belleza', spa: 'Spa', unas: 'Salón de uñas', estetica: 'Estética', pestanas: 'Cejas y pestañas', facial: 'Faciales', tatuajes: 'Tatuajes y piercing', dental: 'Clínica dental', fisio: 'Fisioterapia' };
const pagina = (n, ruta, destino, indexar) => {
  const titulo = ruta === 'glow' ? 'Glow App · Panel' : `${n.nombre} · Reserva tu cita`;
  const desc = n.desc || `Reserva tu cita en ${n.nombre}${n.zona ? ', ' + n.zona : ''} en segundos, sin registrarte. ${n.lema || ''}`.trim();
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="https://somosglowapp.com/${ruta}/">
${indexar ? '' : '<meta name="robots" content="noindex">\n'}<meta property="og:type" content="website"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="https://somosglowapp.com/${ruta}/"><meta property="og:site_name" content="Glow App"><meta property="og:image" content="https://somosglowapp.com/logo.png"><meta name="theme-color" content="#FF7A59">
${n.slug ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': n.tipo === 'barberia' ? 'BarberShop' : n.tipo === 'spa' ? 'DaySpa' : n.tipo === 'unas' ? 'NailSalon' : 'BeautySalon', name: n.nombre, url: `https://somosglowapp.com/${ruta}/`, areaServed: n.zona || 'Panamá', potentialAction: { '@type': 'ReserveAction', target: `https://somosglowapp.com/${ruta}/` } }).replace(/</g, '\\u003c')}</script>\n` : ''}<script>(function(){var q=[location.search.slice(1),${JSON.stringify(!!n.slug)}?location.hash.replace(/^#\\/?\\??/,''):''].filter(Boolean).join('&');location.replace(${JSON.stringify(destino)}+(q?'?'+q:''))})()</script>
<style>body{font-family:system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;color:#222;text-align:center}a{color:#FF7A59}</style></head>
<body><main><h1>${esc(n.nombre)}</h1><p>${esc(n.slug ? (TIPO[n.tipo] || 'Reservas en línea') + (n.zona ? ' · ' + n.zona : '') : '')}</p><p><a href="${esc(destino)}">Abrir</a></p></main></body></html>
`;
};
const app = '/plataforma/?nube=1';
const fijas = [['glow', { nombre: 'Glow App' }, app + '#/glow', false], ['crear', { nombre: 'Crea la app de tu negocio', desc: 'Crea gratis la app de citas de tu salón, barbería, spa o salón de uñas. 15 días gratis.' }, app + '#/crear', true], ['negocios', { nombre: 'Negocios con Glow', desc: 'Salones, barberías, spas y salones de uñas en Panamá donde puedes reservar en línea.' }, app + '#/negocios', true]];
const sitemap = ['https://somosglowapp.com/', 'https://somosglowapp.com/crear/', 'https://somosglowapp.com/negocios/'];
let hechas = 0;
// Borra las páginas de negocios que ya no existen (solo las que creó este script)
const previas = fs.existsSync('links.json') ? JSON.parse(fs.readFileSync('links.json', 'utf8')) : [];
const ahora = [];
for (const [ruta, n, destino, idx] of fijas) { fs.mkdirSync(ruta, { recursive: true }); fs.writeFileSync(`${ruta}/index.html`, pagina(n, ruta, destino, idx)); ahora.push(ruta); }
for (const n of negocios) {
  const slug = String(n.slug || '').toLowerCase(); if (!n.nombre || n.demo || !/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug) || RESERVADOS.has(slug)) continue;
  const indexar = n.estado !== 'pausado' && !n.prueba && !slug.startsWith('prueba'); // el link de reservas de cada negocio sí va a Google (publico solo decide el directorio de Glow)
  fs.mkdirSync(slug, { recursive: true }); fs.writeFileSync(`${slug}/index.html`, pagina({ ...n, slug }, slug, `${app}#/s/${slug}`, indexar)); ahora.push(slug); hechas++;
  if (indexar) sitemap.push(`https://somosglowapp.com/${slug}/`);
}
for (const r of previas) if (!ahora.includes(r) && !RESERVADOS.has(r) && fs.existsSync(`${r}/index.html`)) fs.rmSync(r, { recursive: true });
// Directorio para Google: se rehace completo en cada corrida
const DIR = directorio(negocios.map(n => ({ ...n, slug: /^[a-z0-9][a-z0-9-]{1,60}$/.test(String(n.slug || '').toLowerCase()) ? String(n.slug).toLowerCase() : '' })), Object.fromEntries(Object.entries(OFICIOS).map(([k, o]) => [k, o.n])));
fs.rmSync('directorio', { recursive: true, force: true }); for (const [r, h] of Object.entries(DIR.out)) { fs.mkdirSync(r, { recursive: true }); fs.writeFileSync(`${r}index.html`, h); } sitemap.push(...DIR.urls);
fs.writeFileSync('links.json', JSON.stringify(ahora.filter(r => !fijas.some(f => f[0] === r)).sort(), null, 1) + '\n');
fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((u, i) => `  <url><loc>${u}</loc><changefreq>weekly</changefreq><priority>${i ? '0.7' : '1.0'}</priority></url>`).join('\n')}\n  <url><loc>https://somosglowapp.com/presentacion/</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>\n</urlset>\n`);
console.log(`${hechas} links de negocios y ${fijas.length} fijos · ${sitemap.length} en el sitemap · directorio: ${DIR.n} negocios, ${DIR.urls.length} páginas`);
