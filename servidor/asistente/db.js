/* Adaptador a la base de datos de Glow en Firebase (proyecto glow-plataforma), por la API REST de Firestore.
   Usa una cuenta de servicio (secreto FIREBASE_SERVICE_ACCOUNT, el JSON completo) y la misma forma de datos que la app:
   negocios/{tid} · negocios/{tid}/{services|staff|bookings|clients|chats|outbox|ocupado}/{id} · negocios/{tid}/privado/canales
   En el negocio (público) solo van los ids de sus cuentas: cuentas = { whatsapp: '<phone_number_id>', instagram: '<ig id>', facebook: '<page id>' }.
   Los tokens de Meta van en negocios/{tid}/privado/canales = { whatsapp: { token }, instagram: { token }, facebook: { token } }. */

import { confPais, formatear } from '../../plataforma/js/paises.js';
const ahora = () => new Date().toISOString();
/* Hora de Panamá (UTC-5, sin horario de verano) en el mismo formato que usa la app: AAAA-MM-DDTHH:MM */
export const ahoraPA = (d = new Date()) => new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 16);
export const hoyPA = () => ahoraPA().slice(0, 10);
/* Hora local de cada negocio (multipaís): t.tz es una zona IANA, p. ej. America/Bogota. Sin tz = Panamá. */
export const tzDe = t => (t && typeof t.tz === 'string' && t.tz) || 'America/Panama';
export function ahoraEn(tz, d = new Date()) {
  try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; } catch (e) { return ahoraPA(d); } }
export const hoyEn = tz => ahoraEn(tz).slice(0, 10);
/* Fechas guardadas: las del servidor llevan Z (UTC); las de la app son hora de Panamá sin zona. */
const ms = f => { const s = String(f || ''); return Date.parse(/Z$|[+-]\d\d:\d\d$/.test(s) ? s : s + '-05:00'); };
const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const hhmm = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const dig = t => String(t || '').replace(/\D/g, '').slice(-8);
const uid = p => p + Math.random().toString(36).slice(2, 10);

/* ---------- acceso con la cuenta de servicio ---------- */
const toks = new Map(); // una llave temporal por cada permiso (base de datos, avisos)
export async function token(env, scope = 'https://www.googleapis.com/auth/datastore') {
  const ya = toks.get(scope); if (ya && Date.now() < ya.hasta) return ya.t;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT); const now = Math.floor(Date.now() / 1000);
  const b64 = o => btoa(typeof o === 'string' ? o : JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const cuerpo = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''); const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const firma = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(cuerpo)));
  const jwt = cuerpo + '.' + btoa(String.fromCharCode(...firma)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt });
  const j = await r.json(); if (!j.access_token) throw new Error('token: ' + JSON.stringify(j));
  toks.set(scope, { t: j.access_token, hasta: Date.now() + 50 * 60 * 1000 }); return j.access_token;
}

/* ---------- valores de Firestore ⇄ JS (con el mismo empaque de listas anidadas que usa la app) ---------- */
const empacar = v => Array.isArray(v) ? (v.some(Array.isArray) ? { _na: JSON.stringify(v) } : v.map(empacar)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, empacar(x)])) : v;
const desempacar = v => Array.isArray(v) ? v.map(desempacar) : v && typeof v === 'object' ? (typeof v._na === 'string' && Object.keys(v).length === 1 ? JSON.parse(v._na) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, desempacar(x)]))) : v;
const aFS = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(aFS) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aFS(x)])) } };
const deFS = v => 'nullValue' in v ? null : 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'stringValue' in v ? v.stringValue
  : 'timestampValue' in v ? v.timestampValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(deFS) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, deFS(x)])) : null;
const doc = d => d && d.fields ? desempacar({ ...Object.fromEntries(Object.entries(d.fields).map(([k, x]) => [k, deFS(x)])), id: d.fields.id ? deFS(d.fields.id) : d.name.split('/').pop() }) : null;

const base = env => `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT || 'glow-plataforma'}/databases/(default)/documents`;
async function api(env, url, op = {}) {
  const r = await fetch(url, { ...op, headers: { authorization: 'Bearer ' + await token(env), 'content-type': 'application/json' } });
  if (r.status === 404) return null; const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error?.message || r.status), { status: r.status }); return j;
}
const leer = async (env, ruta) => doc(await api(env, `${base(env)}/${ruta}`));
async function lista(env, ruta) { let out = [], pt = ''; do { const j = await api(env, `${base(env)}/${ruta}?pageSize=300${pt ? '&pageToken=' + pt : ''}`); out = out.concat((j?.documents || []).map(doc)); pt = j?.nextPageToken || ''; } while (pt); return out; }
async function consulta(env, padre, col, campo, valor) {
  const j = await api(env, `${base(env)}${padre ? '/' + padre : ''}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: campo }, op: 'EQUAL', value: aFS(valor) } } } }) });
  return (j || []).filter(x => x.document).map(x => doc(x.document));
}
/** Escribe (une) campos en un documento. soloSiNuevo: falla si ya existe. */
async function escribir(env, ruta, datos, { soloSiNuevo = false } = {}) {
  const d = empacar(JSON.parse(JSON.stringify(datos))); const mask = Object.keys(d).map(k => 'updateMask.fieldPaths=' + encodeURIComponent('`' + k + '`')).join('&');
  return api(env, `${base(env)}/${ruta}?${mask}${soloSiNuevo ? '&currentDocument.exists=false' : ''}`, { method: 'PATCH', body: JSON.stringify({ fields: Object.fromEntries(Object.entries(d).map(([k, x]) => [k, aFS(x)])) }) });
}

/* ---------- lo que usa el asistente ---------- */
export async function negocioPorCuenta(env, canal, cuenta) {
  const [n] = await consulta(env, '', 'negocios', `cuentas.${canal}`, String(cuenta)); if (!n) return null;
  const priv = await leer(env, `negocios/${n.id}/privado/canales`); return { ...n, canales: priv || {} };
}
export async function yaProcesado(env, id) { try { await escribir(env, `procesados/${encodeURIComponent(id)}`, { fecha: ahora() }, { soloSiNuevo: true }); return false; } catch (e) { return true; } }

export async function chat(env, tid, canal, clave, nombre) {
  const [c] = (await consulta(env, `negocios/${tid}`, 'chats', 'clave', clave)).filter(x => x.canal === canal);
  if (c) return c;
  const n = { id: uid('ch'), tid, canal, clave, contacto: { nombre: nombre || '', tel: canal === 'whatsapp' ? clave : '', handle: canal === 'whatsapp' ? '' : clave }, msgs: [], paso: 'ia', datos: {}, estado: 'ia', creado: ahora(), actualizado: ahora() };
  await escribir(env, `negocios/${tid}/chats/${n.id}`, n); return n;
}
export async function guardarMensaje(env, ch, de, t) {
  const c = await leer(env, `negocios/${ch.tid}/chats/${ch.id}`); const msgs = (c?.msgs || []).concat([{ de, t, fecha: ahora() }]).slice(-80);
  await escribir(env, `negocios/${ch.tid}/chats/${ch.id}`, { msgs, actualizado: ahora() });
}
export const ultimosMensajes = async (env, ch, n) => ((await leer(env, `negocios/${ch.tid}/chats/${ch.id}`))?.msgs || []).slice(-n);

export const servicios = async (env, tid, n = null) => (await lista(env, `negocios/${tid}/services`)).filter(s => s.activo !== false && !s.borrado && !s.clase?.cupo && !s.opciones).map(s => ({ id: s.id, nombre: s.nombre, precio: formatear(s.precio, confPais(n)), minutos: s.dur }));

/* Horas libres: horario del negocio (o del profesional) menos las citas ocupadas, cada 15 minutos, hora de Panamá. */
/* el día que el local cierra temprano (31 de diciembre, por ejemplo) nadie atiende después de esa hora */
export const recorta = (n, fecha, tramos) => { const x = (n.temprano || []).find(c => c.fecha === fecha)?.hasta; return x ? tramos.filter(([a]) => a < x).map(([a, b]) => [a, b > x ? x : b]) : tramos; };
export async function horasLibres(env, tid, sid, fecha, staffId, { dur = 0, excl = '' } = {}) {
  const [n, s, equipo, ocup, svcs] = await Promise.all([leer(env, `negocios/${tid}`), leer(env, `negocios/${tid}/services/${sid}`), lista(env, `negocios/${tid}/staff`), rango(env, `negocios/${tid}`, 'ocupado', 'inicio', fecha, fecha + '~'), lista(env, `negocios/${tid}/services`)]);
  if (!s) throw new Error('Ese servicio no existe');
  const D = dur || s.dur; if ((n.cierres || []).some(c => c.fecha === fecha)) return []; // dur y excl: al cambiar una cita cuenta su duración completa y no choca consigo misma
  if (s.clase?.cupo) throw new Error('Las clases con cupos se reservan desde el link del negocio');
  const sv = id => svcs.find(x => x.id === id); const deDia = ocup.filter(o => (o.inicio || '').startsWith(fecha) && o.id !== excl && !['cancelada', 'no-show'].includes(o.estado));
  // salas y equipos que pide el servicio: no puede haber más usos a la vez que la cantidad (una clase cuenta una vez)
  const pausa = its => (its || []).reduce((a, i) => Math.max(a, +sv(i)?.pausa || 0), 0), P0 = pausa([sid]); // minutos que el profesional necesita después del servicio
  const recursoOk = t => (s.recursos || []).every(rid => { const r = (n.recursos || []).find(z => z.id === rid); if (!r) return true;
    const usos = new Set(deDia.filter(o => { const a = toMin(o.inicio.slice(11, 16)); return a < t + D && a + (o.dur || 30) > t && (o.items || []).some(i => (sv(i)?.recursos || []).includes(rid)); }).map(o => sv(o.items?.[0])?.clase ? 'c' + o.items[0] + o.inicio : o.inicio + Math.random()));
    return usos.size < +r.cantidad; });
  const dia = new Date(fecha + 'T12:00:00').getDay();
  const ahoraN = ahoraEn(tzDe(n)); const pa = new Date(ahoraN + ':00');
  const esHoy = `${pa.getFullYear()}-${String(pa.getMonth() + 1).padStart(2, '0')}-${String(pa.getDate()).padStart(2, '0')}` === fecha; const minAhora = pa.getHours() * 60 + pa.getMinutes() + 30;
  const out = [];
  for (const m of equipo.filter(m => m.activo !== false && (!staffId || m.id === staffId) && (!m.servicios || !m.servicios.length || m.servicios.includes(sid) || (s.de && m.servicios.includes(s.de))))) {
    if ((m.libres || []).includes(fecha)) continue;
    const tramos = recorta(n, fecha, (m.horario || n.horario || {})[dia] || []);
    const ocupado = deDia.filter(o => o.staffId === m.id).map(o => [toMin(o.inicio.slice(11, 16)), toMin(o.inicio.slice(11, 16)) + (o.dur || 30) + pausa(o.items)])
      .concat(svcs.filter(x => x.clase?.cupo && !x.borrado).flatMap(x => (x.clase.horarios || []).filter(h => +h[0] === dia && h[2] === m.id).map(h => [toMin(h[1]), toMin(h[1]) + (x.dur || 60)])));
    ocupado.push(...(m.bloqueos || []).filter(x => x.fecha === fecha).map(x => [toMin(x.desde), toMin(x.hasta)])); // almuerzo, permiso o cierre temprano que puso el equipo
    for (const [a, b] of tramos) for (let t = toMin(a); t + D <= toMin(b); t += 15) {
      if (esHoy && t < minAhora) continue; if (ocupado.some(([x, y]) => t < y && t + D + P0 > x) || !recursoOk(t)) continue;
      out.push({ hora: hhmm(t), profesional_id: m.id, profesional: String(m.nombre).split(' ')[0] });
    }
  }
  return out.sort((x, y) => x.hora.localeCompare(y.hora));
}

/* Busca un cliente por su teléfono sin leer toda la lista (un salón puede tener miles de clientes y cada lectura cuenta).
   En Panamá se prueban las formas en que se guarda un número de 8 dígitos; en otros países, si no aparece, se revisa la lista. */
export function formasTel(tel) {
  const d = dig(tel); if (d.length < 8) return [];
  const g = d.slice(0, 4) + '-' + d.slice(4), e = d.slice(0, 4) + ' ' + d.slice(4);
  return [d, g, e].flatMap(x => [x, '507' + x, '+507' + x, '507 ' + x, '+507 ' + x, '(507) ' + x, '+507-' + x]);
}
export async function clientePorTel(env, n, tel) {
  if (dig(tel).length < 7) return null;
  const formas = [...new Set([String(tel).trim(), ...formasTel(tel)])].slice(0, 30);
  const j = await api(env, `${base(env)}/negocios/${n.id}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'clients' }],
    where: { fieldFilter: { field: { fieldPath: 'tel' }, op: 'IN', value: aFS(formas) } }, limit: 5 } }) });
  const cs = (j || []).filter(x => x.document).map(x => doc(x.document)), c = cs.find(x => !x.unidoA); if (c) return cs.some(x => x.vetado && !x.unidoA) ? { ...c, vetado: true } : c; // unidoA: ficha repetida que ya se unió a otra
  if (!n.pais || n.pais === 'PA') return null;
  return (await lista(env, `negocios/${n.id}/clients`)).find(x => !x.unidoA && dig(x.tel) === dig(tel)) || null;
}

/* Candado de horas: evita que dos personas tomen la misma hora en el mismo segundo.
   Un documento por profesional y día (candados/{tid}_{staff}_{dia}) guarda quién está confirmando qué hora durante 60 s. Se escribe solo si nadie
   lo cambió mientras tanto (updateTime) y después se revisan las horas ya ocupadas. true = la hora es tuya; false = alguien la tomó. */
const activaOc = o => !['cancelada', 'no-show'].includes(o.estado);
export async function apartarHora(env, tid, { id, staffId, inicio, dur, excl = '' }) {
  const dia = inicio.slice(0, 10), a = toMin(inicio.slice(11, 16)), b = a + dur; const url = `${base(env)}/candados/${tid}_${staffId}_${dia}`; let mio = false;
  for (let i = 0; i < 5 && !mio; i++) {
    const crudo = await api(env, url); const l = (doc(crudo)?.l || []).filter(x => x.hasta > Date.now() && x.id !== id);
    if (l.some(x => a < x.b && b > x.a)) return false;
    const cond = crudo ? 'currentDocument.updateTime=' + encodeURIComponent(crudo.updateTime) : 'currentDocument.exists=false';
    try { await api(env, `${url}?updateMask.fieldPaths=l&${cond}`, { method: 'PATCH', body: JSON.stringify({ fields: { l: aFS([...l, { id, a, b, hasta: Date.now() + 60e3 }]) } }) }); mio = true; }
    catch (e) { if (![400, 409, 412].includes(e.status)) throw e; } // otra persona escribió primero: se vuelve a mirar
  }
  if (!mio) return false;
  return !(await rango(env, `negocios/${tid}`, 'ocupado', 'inicio', dia, dia + '~')).some(o => o.staffId === staffId && o.id !== excl && o.id !== id && activaOc(o) && a < toMin(o.inicio.slice(11, 16)) + (o.dur || 30) && b > toMin(o.inicio.slice(11, 16)));
}

export async function crearCita(env, n, { servicio_id, profesional_id, inicio, nombre, telefono, origen, nota }) {
  if ((await clientePorTel(env, n, telefono).catch(() => null))?.vetado) return { error: 'Este cliente no puede agendar por este medio. Dile con amabilidad que el equipo del negocio le ayuda con su cita y pásale la conversación a una persona.' };
  const libres = await horasLibres(env, n.id, servicio_id, inicio.slice(0, 10), profesional_id);
  if (!libres.some(h => h.hora === inicio.slice(11, 16))) return { error: 'Esa hora ya no está libre. Ofrece otras.' };
  const s = await leer(env, `negocios/${n.id}/services/${servicio_id}`);
  if (!(await apartarHora(env, n.id, { id: uid('ia'), staffId: profesional_id, inicio: inicio.slice(0, 16), dur: s.dur || 30 }))) return { error: 'Esa hora se acaba de ocupar. Ofrece otras.' };
  let c = await clientePorTel(env, n, telefono);
  if (!c) { c = { id: uid('c'), tid: n.id, nombre, tel: telefono, email: '', creado: ahoraEn(tzDe(n)), sellos: 0, notas: '', cumple: '', origen }; await escribir(env, `negocios/${n.id}/clients/${c.id}`, c); }
  const codigo = String(n.slug || 'GL').slice(0, 2).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const b = { id: uid('b'), tid: n.id, cid: c.id, items: [servicio_id], extras: [], staffId: profesional_id, inicio, dur: s.dur, total: s.precio, estado: 'confirmada', origen, nota, codigo, creado: ahoraEn(tzDe(n)), sucursal: 'principal' };
  await escribir(env, `negocios/${n.id}/bookings/${b.id}`, b);
  await escribir(env, `negocios/${n.id}/ocupado/${b.id}`, { staffId: b.staffId, inicio, dur: b.dur, items: b.items || [], estado: 'confirmada', sucursal: 'principal' });
  await escribir(env, `negocios/${n.id}/outbox/${uid('m')}`, { tid: n.id, canal: 'Panel', estado: 'entregado', tipo: 'Nueva cita por el asistente', texto: `${nombre} agendó ${s.nombre} el ${inicio.replace('T', ' a las ')} por ${origen}.`, fecha: ahoraEn(tzDe(n)), para: 'dueno' });
  return { ok: true, codigo, pase: `https://somosglowapp.com/plataforma/?nube=1#/s/${n.slug}?cita=${codigo}&b=${b.id}`, cita_id: b.id };
}
export async function proximaCita(env, tid, tel) {
  const neg = await leer(env, `negocios/${tid}`).catch(() => null);
  const c = await clientePorTel(env, neg || { id: tid }, tel); if (!c) return { encontrada: false };
  const b = (await consulta(env, `negocios/${tid}`, 'bookings', 'cid', c.id)).filter(x => x.estado === 'confirmada' && x.inicio >= ahoraEn(tzDe(neg))).sort((x, y) => x.inicio.localeCompare(y.inicio))[0];
  return b ? { encontrada: true, cita_id: b.id, inicio: b.inicio, servicio_id: b.items[0], profesional_id: b.staffId, codigo: b.codigo } : { encontrada: false };
}
/** true si faltan menos de `cancelHoras` (4 por defecto, 0 = siempre) para la cita: el cliente ya no cambia ni cancela solo. Ambas horas son de Panamá. */
export function dentroDeVentana(n, inicio, ya = ahoraPA()) {
  const h = n?.cancelHoras ?? 4; if (!h) return false;
  const m = s => Date.parse(String(s).slice(0, 16) + ':00Z');
  return m(inicio) - m(ya) < h * 3600e3;
}
export async function cancelarCita(env, tid, id) {
  await escribir(env, `negocios/${tid}/bookings/${id}`, { estado: 'cancelada', nota: 'Cancelada por el cliente (asistente)' });
  await escribir(env, `negocios/${tid}/ocupado/${id}`, { estado: 'cancelada' }); return { ok: true };
}
export async function pasarAPersona(env, tid, ch, motivo) {
  await escribir(env, `negocios/${tid}/chats/${ch.id}`, { estado: 'humano', actualizado: ahora() });
  await escribir(env, `negocios/${tid}/outbox/${uid('m')}`, { tid, canal: 'Panel', estado: 'entregado', tipo: 'Cliente pide una persona', texto: motivo, fecha: ahoraPA(), para: 'dueno' });
}

/* ---------- envío real de avisos (envios.js) ---------- */
/* Negocios reales. Ahorro de lecturas (plan gratis de Firestore: 50 mil al día): la lista se reutiliza 60 s dentro del
   mismo cron (recordatorios + envíos) y los canales (tokens) se leen solo cuando hacen falta, con canales(). */
let memoNeg = null;
export async function negociosReales(env) {
  if (memoNeg && Date.now() - memoNeg.t < 60e3) return memoNeg.v;
  const v = (await lista(env, 'negocios')).filter(n => n.id !== 'glow' && n.demo !== true && n.activo !== false);
  memoNeg = { t: Date.now(), v }; return v;
}
export const canales = async (env, tid) => (await leer(env, `negocios/${tid}/privado/canales`)) || {};
/** Documentos de una colección con campo entre desde (incluido) y hasta (excluido). Un solo campo: no necesita índice. */
export async function rango(env, padre, col, campo, desde, hasta) {
  const f = (op, v) => ({ fieldFilter: { field: { fieldPath: campo }, op, value: aFS(v) } });
  const j = await api(env, `${base(env)}${padre ? '/' + padre : ''}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }],
    where: { compositeFilter: { op: 'AND', filters: [f('GREATER_THAN_OR_EQUAL', desde), f('LESS_THAN', hasta)] } } } }) });
  return (j || []).filter(x => x.document).map(x => doc(x.document));
}
/** Igual que rango/consulta pero en TODOS los negocios de una vez (una sola petición aunque haya 100 salones). Necesita el índice
    de grupo (servidor/seguridad/indices.mjs). Cada documento trae `_tid`, el negocio al que pertenece. */
export async function grupo(env, col, campo, filtros) {
  const fs = filtros.map(([op, v]) => ({ fieldFilter: { field: { fieldPath: campo }, op, value: aFS(v) } }));
  const j = await api(env, `${base(env)}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col, allDescendants: true }], where: fs.length === 1 ? fs[0] : { compositeFilter: { op: 'AND', filters: fs } } } }) });
  return (j || []).filter(x => x.document).map(x => ({ ...doc(x.document), _tid: (x.document.name.match(/\/negocios\/([^/]+)\//) || [])[1] || '' }));
}
/** Documentos cuyo campo está en una lista de valores (de 30 en 30, el máximo de Firestore). */
export async function enLista(env, padre, col, campo, valores) {
  const out = []; for (let i = 0; i < valores.length; i += 30) { const j = await api(env, `${base(env)}/${padre}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: campo }, op: 'IN', value: aFS(valores.slice(i, i + 30)) } } } }) });
    out.push(...(j || []).filter(x => x.document).map(x => doc(x.document))); }
  return out;
}
/** Lee muchos documentos por su ruta en una sola petición. Devuelve { ruta: documento }. */
export async function leerVarios(env, rutas) {
  const raiz = base(env).replace('https://firestore.googleapis.com/v1/', ''), out = {}; const unicas = [...new Set(rutas)];
  for (let i = 0; i < unicas.length; i += 300) { const j = await api(env, `${base(env)}:batchGet`, { method: 'POST', body: JSON.stringify({ documents: unicas.slice(i, i + 300).map(r => `${raiz}/${r}`) }) });
    (j || []).filter(x => x.found).forEach(x => { out[x.found.name.slice(raiz.length + 1)] = doc(x.found); }); }
  return out;
}
/** Escribe muchos documentos en pocas peticiones (Cloudflare limita las peticiones por visita y antes se podían perder servicios o clientes). */
export async function escribirLote(env, docs) {
  const raiz = base(env).replace('https://firestore.googleapis.com/v1/', '');
  for (let i = 0; i < docs.length; i += 200) {
    const writes = docs.slice(i, i + 200).map(([ruta, datos]) => { const d = empacar(JSON.parse(JSON.stringify(datos)));
      return { update: { name: `${raiz}/${ruta}`, fields: Object.fromEntries(Object.entries(d).map(([k, x]) => [k, aFS(x)])) }, updateMask: { fieldPaths: Object.keys(d).map(k => '`' + k + '`') } }; });
    await api(env, `${base(env)}:commit`, { method: 'POST', body: JSON.stringify({ writes }) });
  }
}
/** Suma 1 a un contador sin leerlo. `campos` usa rutas simples: ['m202612', 'qr']. */
export async function sumar(env, ruta, campos) {
  const raiz = base(env).replace('https://firestore.googleapis.com/v1/', '');
  await api(env, `${base(env)}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{ transform: { document: `${raiz}/${ruta}`, fieldTransforms: [{ fieldPath: campos.join('.'), increment: { integerValue: '1' } }] } }] }) });
}
export const outboxPendiente = async (env, tid) => (await consulta(env, `negocios/${tid}`, 'outbox', 'estado', 'pendiente')).filter(m => (m.canal || 'WhatsApp') === 'WhatsApp');
export const marcarEnvio = (env, tid, id, datos) => escribir(env, `negocios/${tid}/outbox/${id}`, datos);
/* Conteo de avisos enviados por número y día: topes/{tid}_{AAAA-MM-DD} = { t<digitos>: n } (solo lo usa el servidor). */
export async function topesDelDia(env, tid, dia) { const d = await leer(env, `topes/${tid}_${dia}`); return Object.fromEntries(Object.entries(d || {}).filter(([k]) => /^t\d+$/.test(k)).map(([k, v]) => [k.slice(1), +v || 0])); }
export async function sumarTope(env, tid, dia, digitos) { const t = await topesDelDia(env, tid, dia); await escribir(env, `topes/${tid}_${dia}`, { ['t' + digitos]: (t[digitos] || 0) + 1, tid, dia }); }
/* Números que escribieron por WhatsApp en las últimas 24 h (ventana en la que Meta deja mandar texto libre). */
export async function ventana24h(env, tid) {
  const desde = Date.now() - 24 * 3600e3; const out = new Set();
  for (const c of await consulta(env, `negocios/${tid}`, 'chats', 'canal', 'whatsapp')) {
    const ult = [...(c.msgs || [])].reverse().find(m => m.de === 'cliente');
    if (ult && ms(ult.fecha) >= desde) out.add(String(c.clave || '').replace(/\D/g, ''));
  }
  return out;
}

/* Para cobros.js */
/** Borra campos de un documento (sin tocar los demás). */
export const borrarCampos = (env, ruta, campos) => api(env, `${base(env)}/${ruta}?${campos.map(k => 'updateMask.fieldPaths=' + encodeURIComponent('`' + k + '`')).join('&')}`, { method: 'PATCH', body: JSON.stringify({ fields: {} }) });
export { leer, escribir, lista, consulta };
/** Borra un documento (solo lo usan los scripts de mantenimiento del servidor). */
export const borrarDoc = (env, ruta) => api(env, `${base(env)}/${ruta}`, { method: 'DELETE' });
