// Copia a Glow los clientes y las citas de las apps viejas de King y Wanda (las apps viejas solo se LEEN; no se cambia nada allá).
// Se puede correr varias veces: los ids son fijos, así que la segunda corrida actualiza y agrega lo nuevo sin duplicar.
// No imprime datos personales (el repositorio y sus logs son públicos): solo cantidades.
import { createHash } from 'node:crypto';
import * as DB from '../asistente/db.js';

const GLOW = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' };
const h = (s, n = 9) => createHash('md5').update(s).digest('hex').slice(0, n);
const sid = (tid, x) => 's' + h(tid + x); // mismos ids que el alta (subir.mjs / negocios.json)
const mid = (tid, x) => 'm' + h(tid + '/' + x);
const PARES = [ // [secreto, salón viejo, negocio en Glow]
  ['KING_FIREBASE_SA', 'king', 'kingbarbershop'],
  ['KING_FIREBASE_SA', 'via', 'kingviaespana'],
  ['WANDA_FIREBASE_SA', 'wanda', 'wandacoronado'],
  ['WANDA_FIREBASE_SA', 'va', 'wandavistaalegre'],
];
/** ¿La cita ya avanzó en Glow y la app vieja no lo sabe? Entonces no se pisa. */
const respetar = (ya, viejo) => !!ya && ['confirmada', 'pendiente'].includes(viejo) && (!['confirmada', 'pendiente'].includes(ya.estado) || Number(ya.pago?.pagado || 0) > 0);
/** Lo que traía la app vieja en la última copia (huella, sin datos personales). Si no cambió allá, no se toca nada en Glow: así no se pierden horas movidas, notas ni sellos que el salón ya puso en Glow. */
const huella = o => h(JSON.stringify(o), 12);
const ESTADO = { confirmada: 'confirmada', pendiente: 'pendiente', atendida: 'completada', cancelada: 'cancelada', noshow: 'no-show', 'no-show': 'no-show' };
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const iso = ms => { const d = new Date(Number(ms) - 5 * 3600e3); return isNaN(d) ? '' : d.toISOString().slice(0, 16); }; // hora de Panamá

async function token(sa) {
  const now = Math.floor(Date.now() / 1000); const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const cuerpo = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const key = await crypto.subtle.importKey('pkcs8', Buffer.from(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''), 'base64'), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const firma = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(cuerpo))).toString('base64url');
  const j = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + cuerpo + '.' + firma })).json();
  if (!j.access_token) throw new Error('token: ' + (j.error || '?')); return j.access_token;
}
const deFS = v => 'nullValue' in v ? null : 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'stringValue' in v ? v.stringValue
  : 'timestampValue' in v ? v.timestampValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(deFS) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, deFS(x)])) : null;
async function leerTodo(sa, tk, ruta) {
  const base = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`; let out = [], pt = '';
  do { const j = await (await fetch(`${base}/${ruta}?pageSize=300${pt ? '&pageToken=' + pt : ''}`, { headers: { authorization: 'Bearer ' + tk } })).json();
    out = out.concat((j.documents || []).map(d => ({ _id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, deFS(x)])) }))); pt = j.nextPageToken || ''; } while (pt);
  return out;
}

const claves = {};
for (const [secreto, viejo, tid] of PARES) {
  if (!process.env[secreto]) { console.log(`${tid}: falta ${secreto}`); continue; }
  const sa = JSON.parse(process.env[secreto]); const tk = claves[secreto] ||= await token(sa);
  const [clientes, citas, t, svcs, staff] = await Promise.all([leerTodo(sa, tk, `salons/${viejo}/clients`), leerTodo(sa, tk, `salons/${viejo}/appts`),
    DB.leer(GLOW, `negocios/${tid}`), DB.lista(GLOW, `negocios/${tid}/services`), DB.lista(GLOW, `negocios/${tid}/staff`)]);
  if (!t) { console.log(`${tid}: no existe en Glow`); continue; }
  const svc = new Map(svcs.map(s => [s.id, s])); const equipo = new Set(staff.map(m => m.id)); const meta = t.fidelidad?.meta || 12;
  // clientes
  const porUid = {}, porNombre = {}; let nc = 0, igualC = 0; const cliGlow = new Map((await DB.lista(GLOW, `negocios/${tid}/clients`)).map(c => [c.id, c]));
  for (const c of clientes) {
    if (!c.name && !c.phone) continue;
    const id = 'c' + h(tid + '/' + c._id, 10); const tel = String(c.phone || '').replace(/\D/g, '').slice(-8);
    const notas = [c.allergies ? 'Alergias: ' + c.allergies : '', c.guest ? 'Cliente sin cuenta en la app anterior' : ''].filter(Boolean).join(' · ');
    porUid[c._id] = id; if (c.name) porNombre[String(c.name).trim().toLowerCase()] = id; nc++;
    const hv = huella([c.name, c.phone, c.email, c.stickers, c.visits, c.birth, c.allergies, c.optPromo]); if (cliGlow.get(id)?.huellaVieja === hv) { igualC++; continue; }
    await DB.escribir(GLOW, `negocios/${tid}/clients/${id}`, { huellaVieja: hv, id, tid, nombre: String(c.name || 'Cliente').trim(), tel, email: c.email || '', creado: iso(c.createdAt) || '2026-12-01T00:00',
      sellos: Math.max(0, Number(c.stickers || 0)) % meta, visitas: Number(c.visits || 0), cumple: c.birth || '', notas, promos: c.optPromo !== false, origen: 'app anterior', migrado: true });
  }
  // citas (cada servicio de la app vieja era una cita aparte; aquí igual)
  /* Prueba en paralelo (26–31 dic): la app vieja manda, menos en lo que el salón ya marcó en Glow (llegó, atendida, cobrada…) y la vieja todavía tiene pendiente. */
  const enGlow = new Map((await DB.lista(GLOW, `negocios/${tid}/bookings`)).map(b => [b.id, b])); let respetadas = 0;
  let nb = 0, igualB = 0, sinCliente = 0, saltadas = 0, sinSvc = 0, sinPro = 0, futuras = 0;
  for (const a of citas) {
    const estado = ESTADO[a.status]; if (!estado || !a.date || a.start == null) { saltadas++; continue; } // bloqueos y almuerzos no se copian
    let cid = porUid[a.clientUid] || porNombre[String(a.client || '').trim().toLowerCase()];
    if (!cid) { cid = 'c' + h(tid + '/n/' + String(a.client || '?').toLowerCase(), 10); sinCliente++;
      if (!cliGlow.has(cid)) await DB.escribir(GLOW, `negocios/${tid}/clients/${cid}`, { id: cid, tid, nombre: String(a.client || 'Cliente').trim(), tel: '', email: '', creado: a.date + 'T00:00', sellos: 0, notas: 'Creado desde una cita de la app anterior', origen: 'app anterior', migrado: true });
      porNombre[String(a.client || '?').trim().toLowerCase()] = cid; }
    const s = svc.get(sid(tid, String(a.svc || ''))); const m = mid(tid, 'principal' + a.stylist);
    const id = 'b' + h(tid + '/' + a._id, 10); const precio = Number(s?.precio || 0);
    const hv = huella([a.status, a.date, a.start, a.dur, a.svc, a.stylist, cid]), ya = enGlow.get(id); if (ya?.huellaVieja === hv) { igualB++; nb++; if (a.date >= new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10) && ya.estado === 'confirmada') futuras++; continue; }
    if (respetar(ya, estado)) { respetadas++; nb++; continue; }
    await DB.escribir(GLOW, `negocios/${tid}/bookings/${id}`, { huellaVieja: hv, id, tid, cid, items: s ? [s.id] : [], extras: [], staffId: equipo.has(m) ? m : '', inicio: `${a.date}T${hm(Number(a.start))}`, dur: Number(a.dur || s?.dur || 30),
      total: precio, bruto: precio, descuento: 0, cupon: '', estado, origen: 'app anterior', nota: [s ? '' : 'Servicio: ' + (a.svc || '?'), equipo.has(m) ? '' : 'Profesional: ' + (a.stylist || '?')].filter(Boolean).join(' · '),
      sucursal: 'principal', pago: { deposito: 0, pagado: 0, metodo: '' }, creado: iso(a.updatedAt) || a.date + 'T00:00', codigo: 'M' + h(a._id, 5).toUpperCase(), avisos: { migrado: true }, migrado: true,
      ...(a.date < '2027-01-01' ? { auto: { rec24: 1, antes: 1 } } : {}) }); // hasta el 31 de dic los recordatorios los manda la app vieja
    nb++; if (!s) sinSvc++; if (!equipo.has(m)) sinPro++; if (a.date >= new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10) && estado === 'confirmada') futuras++;
  }
  console.log(`${t.nombre}: ${nc} clientes, ${nb} citas copiadas (${sinCliente} clientes creados desde citas, ${saltadas} bloqueos o almuerzos sin copiar) · próximas confirmadas: ${futuras} · sin cambios en la app vieja: ${igualC} clientes y ${igualB} citas · marcadas en Glow y respetadas: ${respetadas} · sin servicio reconocido: ${sinSvc} · con profesional que ya no está: ${sinPro}`);
}
