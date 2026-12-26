/* Glow · Registro público: un dueño crea su cuenta, arma su app con la guía y el servidor da de alta su negocio a su nombre.
   La app no puede crear negocios directo en la base (solo los admins); por eso pasa por aquí, que verifica la sesión
   de Firebase del dueño, limpia los datos, fija la prueba de 15 días y lo deja como dueño (miembros/{uid}). */
import * as DB from './db.js';
import * as VEN from './ventas.js';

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

// Rutas propias de Glow: ningún negocio puede quedarse con ellas (iguales a las de servidor/links/generar.mjs)
const RESERVADOS = new Set(['app', 'asistente', 'glow-demo', 'onboarding', 'plataforma', 'presentacion', 'propuesta', 'ventas', 'servidor', 'glow', 'crear', 'negocios', 'aliado', 'salud', 'assets', 'img', 'privacidad', 'terminos', 'eliminar-datos', 'panel', 'equipo', 'recepcion', 'admin', 'login', 'api', 'www']);
const ID = /^[\w-]{3,40}$/; const SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/;
const PLANES = ['Personal', 'Básico', 'Pro', 'Business']; const TIPOS = ['barberia', 'salon', 'unas', 'pestanas', 'maquillaje', 'estetica', 'facial', 'depilacion', 'tatuajes', 'spa', 'yoga', 'gimnasio', 'entrenador', 'dental', 'medico', 'fisio', 'psicologia', 'nutricion', 'podologia', 'optica', 'cafeteria', 'heladeria', 'panaderia', 'jugos', 'restaurante', 'comidarapida', 'tienda', 'lavanderia', 'mascotas', 'veterinaria', 'autolavado', 'taller', 'clases', 'fotografia', 'asesoria', 'otro', 'otrofid']; // los mismos de store.js → TIPOS
export const PRIVADO_EQUIPO = ['pin', 'comision', 'tel', 'email'];
const SUBCOLS = { services: 80, staff: 30, products: 60, coupons: 10, packages: 20, clients: 1500 };
const ymd = d => d.toISOString().slice(0, 10);
const masDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const limpio = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'string' ? v.slice(0, k === 'logo' || k === 'portada' ? 400000 : 2000) : v));

/** Código al azar imposible de adivinar (criptográfico, sin letras que se confunden). */
export const codigoSeguro = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
/* Imágenes y colores: solo formatos conocidos (nada que pueda meter código en la página). */
const IMG = /^(data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s"'()<>\\]+)$/, COLOR = /^#[0-9a-f]{3,8}$/i;
/** Arma el negocio a guardar: lo que manda la app, con lo sensible fijado por el servidor. */
export function prepararNegocio(t, { uid, email, hoy, invitacion }) {
  if (!t || !ID.test(t.id || '') || !SLUG.test(t.slug || '') || !(String(t.nombre || '').trim().length >= 2)) throw new Error('Faltan datos del negocio');
  const prueba = masDias(hoy, 15);
  const { invitacion: _i, duenoCorreo: _c, ...resto } = t;
  for (const k of ['logo', 'portada']) if (resto[k] && !IMG.test(resto[k])) resto[k] = '';
  if (resto.color && !COLOR.test(resto.color)) resto.color = '#FF7A59'; if (resto.color2 && !COLOR.test(resto.color2)) resto.color2 = '#FFB547';
  return limpio({ ...resto, nombre: String(t.nombre).trim().slice(0, 60), plan: PLANES.includes(t.plan) ? t.plan : 'Básico', tipo: TIPOS.includes(t.tipo) ? t.tipo : 'salon',
    demo: false, prueba: false, publico: true, estado: 'activo', creado: new Date().toISOString(), duenoUid: uid, origen: 'registro', avisosCorreo: true,
    ref: String(t.ref || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20),
    cobro: { alta: hoy, inst: 'propia', instPagada: '', proximo: prueba, prueba, mesGratis: false, pagos: 0, auto: false, requiereTarjeta: true },
    pagos: {} });
}

/** POST /negocios/crear { token, tenant, docs: { services: [...], staff: [...], ... } } → { tid, slug, invitacion } */
export async function crear(req, env, deps = {}) {
  const d = await req.json().catch(() => null); if (!d) return res({ error: 'faltan datos' }, 400);
  if (!d.acepto?.version) return res({ error: 'Acepta los Términos del servicio para crear tu app' }, 400);
  let u; try { u = await (deps.verificar || verificarToken)(env, d.token); } catch (e) { return res({ error: e.message }, 401); }
  const reg = await DB.leer(env, `registros/${u.uid}`);
  if ((reg?.negocios || []).length >= 3) return res({ error: 'Ya registraste 3 negocios con esta cuenta. Escríbenos para agregar más.' }, 429);
  const hoy = DB.hoyPA(); const invitacion = codigoSeguro(6);
  let t; try { t = prepararNegocio(d.tenant, { uid: u.uid, email: u.email, hoy, invitacion }); } catch (e) { return res({ error: e.message }, 400); }
  t.terminos = { version: String(d.acepto.version).slice(0, 20), fecha: new Date().toISOString() };
  // de dónde vino (reel, comentario, anuncio): utm guardados por la página al entrar
  const f = d.fuente && typeof d.fuente === 'object' ? d.fuente : null; const c = v => String(v || '').replace(/[^\w.\-]/g, '').slice(0, 60);
  if (f && (f.source || f.medium || f.content)) t.fuente = { source: c(f.source), medium: c(f.medium), content: c(f.content), campaign: c(f.campaign), fecha: c(f.fecha) };
  if (await DB.leer(env, `negocios/${t.id}`)) return res({ error: 'Ese negocio ya existe' }, 409);
  // el enlace (slug) tiene que ser único: si está tomado le agregamos números
  let slug = t.slug;
  for (let i = 0; i < 6; i++) {
    const usado = RESERVADOS.has(slug) || (await DB.consulta(env, '', 'negocios', 'slug', slug)).length > 0;
    if (!usado) { try { await DB.escribir(env, `slugs/${slug}`, { tid: t.id, uid: u.uid, fecha: DB.ahoraPA() }, { soloSiNuevo: true }); break; } catch (e) {} }
    slug = `${t.slug.slice(0, 34)}-${Math.floor(100 + Math.random() * 900)}`; if (i === 5) return res({ error: 'No pudimos reservar tu enlace. Prueba con otro nombre.' }, 409);
  }
  t.slug = slug;
  await DB.escribir(env, `negocios/${t.id}`, t, { soloSiNuevo: true });
  // código de invitación y datos del dueño: fuera de la ficha pública
  await DB.escribir(env, `negocios/${t.id}/privado/acceso`, { invitacion, duenoCorreo: u.email || '', terminos: { ...t.terminos, correo: u.email || '' } });
  await DB.escribir(env, `negocios/${t.id}/miembros/${u.uid}`, { codigo: invitacion, correo: u.email, rol: 'dueno', desde: new Date().toISOString() });
  const docs = d.docs || {}; const escrituras = [], equipo = {}, pins = {}; // PIN, comisión y teléfono del equipo: solo en privado
  for (const [col, max] of Object.entries(SUBCOLS)) for (const x of (Array.isArray(docs[col]) ? docs[col] : []).slice(0, max)) {
    if (!x || !ID.test(x.id || '')) continue;
    const y = limpio({ ...x, tid: t.id });
    if (col === 'staff') { const { pin, ...priv } = Object.fromEntries(PRIVADO_EQUIPO.filter(k => y[k] != null).map(k => [k, y[k]])); PRIVADO_EQUIPO.forEach(k => delete y[k]); equipo[x.id] = priv; if (pin != null) pins[x.id] = String(pin); }
    escrituras.push([`negocios/${t.id}/${col}/${x.id}`, y]);
  }
  if (Object.keys(equipo).length) escrituras.push([`negocios/${t.id}/privado/equipo`, equipo]); if (Object.keys(pins).length) escrituras.push([`negocios/${t.id}/privado/pins`, pins]);
  if (escrituras.length) await DB.escribirLote(env, escrituras);
  await DB.escribir(env, `registros/${u.uid}`, { correo: u.email, negocios: [...(reg?.negocios || []), t.id], ultimo: DB.ahoraPA() });
  await DB.escribir(env, `negocios/glow/outbox/r${t.id}`, { tid: 'glow', canal: 'Panel', para: 'glow', tipo: 'Nuevo salón', estado: 'entregado', fecha: DB.ahoraPA(),
    texto: `🎉 ${t.nombre} (${t.zona || t.tipo}, plan ${t.plan}) creó su app solo y empezó sus 15 días gratis. Dueño: ${u.email || u.uid}${t.ref ? ' · vino con ' + t.ref : ''}${t.fuente ? ' · fuente: ' + [t.fuente.source, t.fuente.medium, t.fuente.content].filter(Boolean).join('/') : ''}.` }).catch(() => {});
  await VEN.registro(env, { ...t, email: u.email || '' }, t.fuente ? { origen: t.fuente.source + (t.fuente.medium ? '/' + t.fuente.medium : ''), fuente: [t.fuente.source, t.fuente.medium, t.fuente.content, t.fuente.campaign].filter(Boolean).join(' · ') } : {});
  return res({ tid: t.id, slug, invitacion });
}
const res = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

/* ---------- Leer la lista de precios de una foto (IA con visión) ----------
   POST /negocios/leer-precios { imagen: dataURL jpeg, tipo } → { servicios: [{ cat, nombre, dur, precio }] }
   La foto no se guarda: solo se lee y se devuelve la lista para que el dueño la revise. */
export const PROMPT_PRECIOS = tipo => `Esta es la foto de la lista de precios de un negocio de belleza en Panamá (tipo: ${tipo || 'salón'}).
Extrae TODOS los servicios con su precio. Responde SOLO con JSON válido, sin texto extra, con esta forma:
{"servicios":[{"cat":"Categoría","nombre":"Servicio","dur":30,"precio":12}]}
Reglas: precio en dólares como número (si dice "desde $20" usa 20; si no tiene precio, omítelo). "cat" es la sección de la lista (Cortes, Barba, Uñas, Color, Tratamientos…); si no hay secciones, inventa una corta y lógica.
"dur" son minutos: si la lista no los dice, estima lo normal en un salón (corte 30, fade 40, barba 20, uñas acrílicas 90, tinte 120, manicure 45, pedicure 60). Nombres con mayúscula inicial, sin precios ni símbolos. Máximo 80 servicios.`;
export function limpiarServicios(j) {
  const arr = Array.isArray(j?.servicios) ? j.servicios : [];
  const vistos = new Set();
  return arr.map(x => ({ cat: String(x.cat || 'Servicios').trim().slice(0, 40) || 'Servicios', nombre: String(x.nombre || '').trim().slice(0, 60), dur: Math.min(480, Math.max(5, Math.round((+x.dur || 30) / 5) * 5)), precio: Math.round(Math.max(0, +x.precio || 0) * 100) / 100 }))
    .filter(x => x.nombre.length >= 2 && x.precio > 0 && !vistos.has(x.nombre.toLowerCase() + '|' + x.precio) && vistos.add(x.nombre.toLowerCase() + '|' + x.precio)).slice(0, 80);
}
export const PROMPT_CLIENTES = `Esta es la foto de una libreta o lista de clientes de un salón en Panamá. Extrae cada persona con su teléfono.
Responde SOLO con JSON válido: {"clientes":[{"nombre":"María Pérez","tel":"6123-4567"}]}
Reglas: nombre con mayúscula inicial; teléfono tal como aparece (8 dígitos en celulares de Panamá). Si una persona no tiene teléfono, igual inclúyela con "tel":"". No inventes datos. Máximo 500 personas.`;
export function limpiarClientes(j) {
  const vistos = new Set();
  return (Array.isArray(j?.clientes) ? j.clientes : []).map(x => { const d = String(x.tel || '').replace(/\D/g, '').replace(/^507/, '').slice(-8); return { nombre: String(x.nombre || '').trim().slice(0, 60), tel: d.length === 8 ? d.slice(0, 4) + '-' + d.slice(4) : d.length === 7 ? d.slice(0, 3) + '-' + d.slice(3) : '' }; })
    .filter(x => x.nombre.length >= 2 && !vistos.has(x.nombre.toLowerCase() + x.tel) && vistos.add(x.nombre.toLowerCase() + x.tel)).slice(0, 500);
}
export const leerClientes = (req, env, fetcher = fetch) => leerPrecios(req, env, fetcher, 'clientes');
export async function leerPrecios(req, env, fetcher = fetch, modo = 'precios') {
  const d = await req.json().catch(() => ({}));
  const fotos = (Array.isArray(d.imagenes) ? d.imagenes : [d.imagen]).filter(Boolean).slice(0, 6) // varias páginas de la misma lista
    .map(x => /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(x)));
  if (!fotos.length || fotos.some(m => !m)) return res({ error: 'Foto inválida' }, 400);
  if (fotos.reduce((a, m) => a + m[2].length, 0) > 12_000_000) return res({ error: 'Las fotos son muy pesadas' }, 413);
  if (!env.ANTHROPIC_API_KEY) return res({ error: 'sin-ia' }, 503);
  if (env.FIREBASE_SERVICE_ACCOUNT) try { await verificarToken(env, d.token); } catch (e) { return res({ error: 'Inicia sesión para leer fotos con IA' }, 401); } // solo dueños con cuenta: la IA cuesta
  const r = await fetcher('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ inference_geo: 'us', model: env.MODELO_VISION || env.MODELO || 'claude-sonnet-5-5', max_tokens: modo === 'clientes' ? 8000 : 4000, messages: [{ role: 'user', content: [
      ...fotos.map(m => ({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } })),
      { type: 'text', text: (fotos.length > 1 ? `Son ${fotos.length} fotos de páginas de la MISMA lista: junta todo en una sola lista y no repitas.\n` : '') + (modo === 'clientes' ? PROMPT_CLIENTES : PROMPT_PRECIOS(String(d.tipo || '').slice(0, 20))) }] }] }) });
  if (!r.ok) { console.error('leer precios', r.status, (await r.text()).slice(0, 300)); return res({ error: 'No pudimos leer la foto. Intenta con otra o escríbelos a mano.' }, 502); }
  const txt = ((await r.json()).content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  let j = null; try { j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch (e) {}
  if (modo === 'clientes') { const clientes = limpiarClientes(j); return clientes.length ? res({ clientes }) : res({ error: 'No encontramos nombres en la foto. Prueba con una foto más cerca y con buena luz.' }, 422); }
  const servicios = limpiarServicios(j);
  if (!servicios.length) return res({ error: 'No encontramos precios en la foto. Prueba con una foto más cerca y con buena luz.' }, 422);
  return res({ servicios });
}
