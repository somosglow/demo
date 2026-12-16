/* Glow · Registro público: un dueño crea su cuenta, arma su app con la guía y el servidor da de alta su negocio a su nombre.
   La app no puede crear negocios directo en la base (solo los admins); por eso pasa por aquí, que verifica la sesión
   de Firebase del dueño, limpia los datos, fija la prueba de 15 días y lo deja como dueño (miembros/{uid}). */
import * as DB from './db.js';

const PROYECTO = env => env.FIREBASE_PROJECT || 'glow-plataforma';
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let llaves = { t: 0, k: {} };
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const json64 = s => JSON.parse(new TextDecoder().decode(b64(s)));

/** Verifica el ID token de Firebase (RS256, emisor y audiencia del proyecto, vigente). Devuelve { uid, email, proveedor }. */
export async function verificarToken(env, token, { fetcher = fetch, ahora = Date.now() } = {}) {
  const [h, p, f] = String(token || '').split('.'); if (!f) throw new Error('Sesión inválida');
  const cab = json64(h), c = json64(p), seg = Math.floor(ahora / 1000);
  if (cab.alg !== 'RS256' || c.aud !== PROYECTO(env) || c.iss !== `https://securetoken.google.com/${PROYECTO(env)}` || !c.sub || c.exp < seg || c.iat > seg + 300) throw new Error('Sesión inválida o vencida');
  if (!llaves.k[cab.kid] || ahora - llaves.t > 3600e3) { const j = await (await fetcher(JWKS)).json(); llaves = { t: ahora, k: Object.fromEntries((j.keys || []).map(k => [k.kid, k])) }; }
  const jwk = llaves.k[cab.kid]; if (!jwk) throw new Error('Sesión inválida');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(f), new TextEncoder().encode(h + '.' + p)))) throw new Error('Sesión inválida');
  const proveedor = c.firebase?.sign_in_provider || '';
  if (proveedor === 'anonymous') throw new Error('Crea tu cuenta con correo para registrar tu negocio');
  return { uid: c.sub, email: c.email || '', proveedor };
}

const ID = /^[\w-]{3,40}$/; const SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/;
const PLANES = ['Personal', 'Básico', 'Pro', 'Business']; const TIPOS = ['barberia', 'unas', 'salon', 'spa', 'estetica'];
const SUBCOLS = { services: 80, staff: 30, products: 60, coupons: 10, packages: 20, clients: 1500 };
const ymd = d => d.toISOString().slice(0, 10);
const masDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const limpio = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'string' ? v.slice(0, k === 'logo' || k === 'portada' ? 400000 : 2000) : v));

/** Arma el negocio a guardar: lo que manda la app, con lo sensible fijado por el servidor. */
export function prepararNegocio(t, { uid, email, hoy, invitacion }) {
  if (!t || !ID.test(t.id || '') || !SLUG.test(t.slug || '') || !(String(t.nombre || '').trim().length >= 2)) throw new Error('Faltan datos del negocio');
  const prueba = masDias(hoy, 15);
  return limpio({ ...t, nombre: String(t.nombre).trim().slice(0, 60), plan: PLANES.includes(t.plan) ? t.plan : 'Básico', tipo: TIPOS.includes(t.tipo) ? t.tipo : 'salon',
    demo: false, prueba: false, publico: true, estado: 'activo', creado: new Date().toISOString(), invitacion, duenoUid: uid, duenoCorreo: email, origen: 'registro',
    ref: String(t.ref || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20),
    cobro: { alta: hoy, inst: 'propia', instPagada: '', proximo: prueba, prueba, mesGratis: false, pagos: 0, auto: false },
    pagos: {} });
}

/** POST /negocios/crear { token, tenant, docs: { services: [...], staff: [...], ... } } → { tid, slug, invitacion } */
export async function crear(req, env, deps = {}) {
  const d = await req.json().catch(() => null); if (!d) return res({ error: 'faltan datos' }, 400);
  let u; try { u = await (deps.verificar || verificarToken)(env, d.token); } catch (e) { return res({ error: e.message }, 401); }
  const reg = await DB.leer(env, `registros/${u.uid}`);
  if ((reg?.negocios || []).length >= 3) return res({ error: 'Ya registraste 3 negocios con esta cuenta. Escríbenos para agregar más.' }, 429);
  const hoy = DB.hoyPA(); const invitacion = Math.random().toString(36).slice(2, 8).toUpperCase();
  let t; try { t = prepararNegocio(d.tenant, { uid: u.uid, email: u.email, hoy, invitacion }); } catch (e) { return res({ error: e.message }, 400); }
  if (await DB.leer(env, `negocios/${t.id}`)) return res({ error: 'Ese negocio ya existe' }, 409);
  // el enlace (slug) tiene que ser único: si está tomado le agregamos números
  let slug = t.slug;
  for (let i = 0; i < 6; i++) {
    const usado = (await DB.consulta(env, '', 'negocios', 'slug', slug)).length > 0;
    if (!usado) { try { await DB.escribir(env, `slugs/${slug}`, { tid: t.id, uid: u.uid, fecha: DB.ahoraPA() }, { soloSiNuevo: true }); break; } catch (e) {} }
    slug = `${t.slug.slice(0, 34)}-${Math.floor(100 + Math.random() * 900)}`; if (i === 5) return res({ error: 'No pudimos reservar tu enlace. Prueba con otro nombre.' }, 409);
  }
  t.slug = slug;
  await DB.escribir(env, `negocios/${t.id}`, t, { soloSiNuevo: true });
  await DB.escribir(env, `negocios/${t.id}/miembros/${u.uid}`, { codigo: invitacion, correo: u.email, rol: 'dueno', desde: new Date().toISOString() });
  const docs = d.docs || {}; const escrituras = [];
  for (const [col, max] of Object.entries(SUBCOLS)) for (const x of (Array.isArray(docs[col]) ? docs[col] : []).slice(0, max)) {
    if (!x || !ID.test(x.id || '')) continue;
    escrituras.push(() => DB.escribir(env, `negocios/${t.id}/${col}/${x.id}`, limpio({ ...x, tid: t.id })));
  }
  for (let i = 0; i < escrituras.length; i += 20) await Promise.all(escrituras.slice(i, i + 20).map(f => f().catch(e => console.warn('registro', e.message))));
  await DB.escribir(env, `registros/${u.uid}`, { correo: u.email, negocios: [...(reg?.negocios || []), t.id], ultimo: DB.ahoraPA() });
  await DB.escribir(env, `negocios/glow/outbox/r${t.id}`, { tid: 'glow', canal: 'Panel', para: 'glow', tipo: 'Nuevo salón', estado: 'entregado', fecha: DB.ahoraPA(),
    texto: `🎉 ${t.nombre} (${t.zona || t.tipo}, plan ${t.plan}) creó su app solo y empezó sus 15 días gratis. Dueño: ${u.email || u.uid}${t.ref ? ' · vino con ' + t.ref : ''}.` }).catch(() => {});
  return res({ tid: t.id, slug, invitacion });
}
const res = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
