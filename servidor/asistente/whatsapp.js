/* Glow · conectar el WhatsApp de cada negocio en 2 minutos (Embedded Signup de Meta, con "coexistencia").
   El dueño toca "Conectar WhatsApp" en su panel, entra con su Facebook, elige su número y escanea un QR desde la app
   WhatsApp Business del teléfono de recepción: el número sigue funcionando en ese teléfono y además queda conectado a Glow.
   Desde ese momento, sin hacer nada más:
   - los recordatorios y confirmaciones salen desde el número del negocio (envios.js), y
   - el asistente con IA contesta los mensajes que llegan a ese número (worker.js → /webhook), si el plan es Pro o Business.
   Seguridad: solo un miembro del negocio puede conectarlo (verificamos su sesión de Firebase), el token del negocio se guarda
   en privado (lo lee solo el servidor) y el número queda asociado al negocio desde el servidor, nunca desde el navegador. */
import * as DB from './db.js';
import { WA, plantillaWA, nombreWA } from '../../plataforma/js/flujos.js';

const GRAPH = 'https://graph.facebook.com/v21.0';
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...h } });

/** ¿Quién llama? Verifica el token de sesión de Firebase y devuelve su uid (o null). */
export async function usuario(env, req) {
  const tk = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!tk || !env.FIREBASE_API_KEY) return null;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: tk }) });
  const j = await r.json().catch(() => ({})); const u = j.users?.[0]; return u && !u.disabled ? u.localId : null;
}
export const datosValidos = d => /^[\w-]{3,40}$/.test(d.tid || '') && typeof d.code === 'string' && d.code.length > 10 && d.code.length < 2000 && /^\d{5,25}$/.test(String(d.waba_id || '')) && (!d.phone_number_id || /^\d{5,25}$/.test(String(d.phone_number_id)));

/** POST /whatsapp/conectar { tid, code, waba_id, phone_number_id, coexistencia } con Authorization: Bearer <token de Firebase>. */
export async function conectar(req, env, cors) {
  const d = await req.json().catch(() => ({}));
  if (!datosValidos(d)) return json({ error: 'Faltan datos de Meta. Intenta conectar de nuevo.' }, 400, cors);
  if (!env.META_APP_ID || !env.META_APP_SECRET) return json({ error: 'La app de Meta de Glow todavía no está configurada' }, 409, cors);
  const uid = await usuario(env, req); if (!uid) return json({ error: 'Inicia sesión en tu panel para conectar WhatsApp' }, 401, cors);
  const esMiembro = await DB.leer(env, `negocios/${d.tid}/miembros/${uid}`) || await DB.leer(env, `admins/${uid}`);
  if (!esMiembro) return json({ error: 'Solo el negocio puede conectar su WhatsApp' }, 403, cors);
  const n = await DB.leer(env, `negocios/${d.tid}`); if (!n) return json({ error: 'Negocio no encontrado' }, 404, cors);
  // 1) el código de Meta se cambia por el token del negocio (servidor a servidor, con el secreto de la app de Glow)
  const t = await fetch(`${GRAPH}/oauth/access_token?client_id=${env.META_APP_ID}&client_secret=${env.META_APP_SECRET}&code=${encodeURIComponent(d.code)}`).then(r => r.json()).catch(() => ({}));
  if (!t.access_token) return json({ error: 'Meta no aceptó la conexión: ' + (t.error?.message || 'intenta de nuevo') }, 502, cors);
  const auth = { authorization: `Bearer ${t.access_token}`, 'content-type': 'application/json' };
  // con la app WhatsApp Business, Meta puede mandar solo la cuenta: buscamos su número
  if (!d.phone_number_id) { const l = await fetch(`${GRAPH}/${d.waba_id}/phone_numbers?fields=id,is_on_biz_app`, { headers: auth }).then(r => r.json()).catch(() => ({})), ns = l.data || []; d.phone_number_id = (ns.find(x => x.is_on_biz_app) || (ns.length === 1 ? ns[0] : null))?.id; if (!d.phone_number_id) return json({ error: 'No pudimos identificar tu número en Meta. Intenta de nuevo.' }, 502, cors); }
  // 2) suscribimos la app de Glow a la cuenta de WhatsApp del negocio (así nos llegan sus mensajes al webhook)
  const sub = await fetch(`${GRAPH}/${d.waba_id}/subscribed_apps`, { method: 'POST', headers: auth }).then(r => r.json()).catch(() => ({}));
  if (!sub.success) return json({ error: 'No pudimos activar los mensajes: ' + (sub.error?.message || 'intenta de nuevo') }, 502, cors);
  // 3) números nuevos (sin coexistencia) se registran en la nube de WhatsApp; con coexistencia ya están registrados
  if (!d.coexistencia) {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    const reg = await fetch(`${GRAPH}/${d.phone_number_id}/register`, { method: 'POST', headers: auth, body: JSON.stringify({ messaging_product: 'whatsapp', pin }) }).then(r => r.json()).catch(() => ({}));
    if (!reg.success) return json({ error: 'No pudimos registrar el número: ' + (reg.error?.message || 'intenta de nuevo') }, 502, cors);
  }
  const info = await fetch(`${GRAPH}/${d.phone_number_id}?fields=display_phone_number,verified_name`, { headers: auth }).then(r => r.json()).catch(() => ({}));
  // 4) guardar: token en privado (solo servidor) y el número asociado al negocio
  const priv = (await DB.leer(env, `negocios/${d.tid}/privado/canales`)) || {};
  await DB.escribir(env, `negocios/${d.tid}/privado/canales`, { whatsapp: { ...(priv.whatsapp || {}), token: t.access_token, waba: String(d.waba_id), coexistencia: !!d.coexistencia, desde: DB.ahoraPA() } });
  await DB.escribir(env, `negocios/${d.tid}`, { cuentas: { ...(n.cuentas || {}), whatsapp: String(d.phone_number_id) }, whatsapp: { conectado: true, numero: info.display_phone_number || '', nombre: info.verified_name || '', desde: DB.ahoraPA(), coexistencia: !!d.coexistencia } });
  await plantillas(env, d.tid).catch(e => console.error('plantillas', e.message)); // sus avisos necesitan sus propias plantillas aprobadas por Meta
  return json({ ok: true, numero: info.display_phone_number || '' }, 200, cors);
}

/** Crea en la cuenta de WhatsApp del negocio las plantillas que falten y anota cuáles ya aprobó Meta. Devuelve cuántas están aprobadas. */
export async function plantillas(env, tid, { db = DB, f = fetch } = {}) {
  const ruta = `negocios/${tid}/privado/canales`, c = await db.leer(env, ruta), w = c?.whatsapp; if (!w?.token || !w.waba) return 0;
  const h = { authorization: `Bearer ${w.token}`, 'content-type': 'application/json' };
  const l = await f(`${GRAPH}/${w.waba}/message_templates?fields=name,status&limit=200`, { headers: h }).then(r => r.json()); if (!Array.isArray(l.data)) throw new Error('Meta no mostró las plantillas: ' + (l.error?.code || '?'));
  const hay = Object.fromEntries(l.data.map(x => [x.name, x.status])), ks = Object.keys(WA);
  for (const k of ks.filter(k => !hay[nombreWA(k)])) await f(`${GRAPH}/${w.waba}/message_templates`, { method: 'POST', headers: h, body: JSON.stringify(plantillaWA(k)) }).catch(() => {});
  const aprobadas = ks.map(nombreWA).filter(x => hay[x] === 'APPROVED'); await db.escribir(env, ruta, { whatsapp: { ...w, aprobadas } }); return aprobadas.length;
}
/** Cada hora: revisa los negocios con número propio cuyas plantillas todavía no están todas aprobadas. */
export async function revisarPlantillas(env, db = DB) {
  for (const n of (await db.negociosReales(env)).filter(n => n.cuentas?.whatsapp)) try { const w = (await db.leer(env, `negocios/${n.id}/privado/canales`))?.whatsapp; if (w?.token && (w.aprobadas || []).length < Object.keys(WA).length) await plantillas(env, n.id, { db }); } catch (e) { console.error('plantillas', n.id, e.message); }
}
