// Avisos al celular del equipo y del dueño con la app cerrada (Firebase Cloud Messaging). Usa la misma cuenta de servicio de la base: no hay llaves nuevas.
// Lee la cola del negocio (outbox, canal Equipo o Panel) desde el último aviso mandado y le suena al celular de quien corresponde.
import * as DB from './db.js';

const ALCANCE = 'https://www.googleapis.com/auth/firebase.messaging';
const URL_APP = 'https://somosglowapp.com/';
const vale = x => typeof x === 'string' && /^[\w-]{3,60}$/.test(x);

/** Lo que es solo para el dueño (dinero, reportes, inventario): no le suena a recepción. */
const SOLO_DUENO = m => ['resumen_dia', 'informe_referidos', 'referido_dueno', 'stock_bajo'].includes(m.flujo) || /reporte|semana|resumen|informe|inventario/i.test(m.tipo || '');
/** Qué avisos van a qué celulares (función pura). Un aviso de Equipo suena solo a ese profesional; uno de Panel, a los celulares del panel. */
export function repartir(msgs, disp, vistos = []) {
  const ya = new Set(vistos), out = [];
  for (const m of msgs) { if (ya.has(m.id) || !m.texto || !['Equipo', 'Panel'].includes(m.canal)) continue;
    for (const [id, d] of Object.entries(disp || {})) if (d?.token && (m.canal === 'Equipo' ? m.staffId && d.quien === m.staffId : d.quien === 'panel' || (d.quien === 'recepcion' && !SOLO_DUENO(m)))) out.push({ id, d, m }); }
  return out;
}
export const cuerpo = (n, d, m) => ({ message: { token: d.token, webpush: { headers: { Urgency: 'high', TTL: '86400' } },
  data: { titulo: `${m.tipo || 'Aviso'} · ${n.nombre || 'Glow'}`.slice(0, 80), texto: String(m.texto).slice(0, 240), url: `${URL_APP}plataforma/?nube=1#/s/${n.slug}/${['panel', 'recepcion'].includes(d.quien) ? d.quien : 'equipo'}`, tag: String(m.id || '').slice(0, 60) } } });

async function mandar(env, n, d, m, f) {
  const r = await f(`https://fcm.googleapis.com/v1/projects/${env.FIREBASE_PROJECT || 'glow-plataforma'}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + await DB.token(env, ALCANCE), 'content-type': 'application/json' }, body: JSON.stringify(cuerpo(n, d, m)) });
  if (r.ok) return 'ok'; const j = await r.json().catch(() => ({})); const c = j.error?.details?.find(x => x.errorCode)?.errorCode || j.error?.status || r.status;
  if (c === 'UNREGISTERED' || r.status === 404) return 'fuera'; console.error('avisos', n.id, r.status, c, String(j.error?.message || '').slice(0, 160)); return 'error';
}
/** Manda lo nuevo de un negocio. Se puede llamar muchas veces: lo ya mandado queda anotado y no se repite. */
export async function avisar(env, tid, { db = DB, f = fetch } = {}) {
  if (!vale(tid)) return 0; const [n, a] = await Promise.all([db.leer(env, `negocios/${tid}`), db.leer(env, `negocios/${tid}/privado/avisos`)]);
  if (!n || !a || !Object.keys(a.disp || {}).length) return 0; const ahora = db.ahoraEn(db.tzDe(n)), piso = new Date(Date.parse(ahora + ':00Z') - 3600e3).toISOString().slice(0, 16); // nada de hace más de una hora
  const desde = a.ultimo > piso ? a.ultimo : piso, msgs = (await db.rango(env, `negocios/${tid}`, 'outbox', 'fecha', desde, '~')).sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))).slice(-40);
  const vistos = a.vistos || [], van = repartir(msgs, a.disp, vistos), nuevos = msgs.filter(m => !vistos.includes(m.id) && ['Equipo', 'Panel'].includes(m.canal)); if (!nuevos.length) return 0;
  await db.escribir(env, `negocios/${tid}/privado/avisos`, { ultimo: ahora, vistos: [...vistos, ...nuevos.map(m => m.id)].slice(-80) }); // se anota antes de mandar: mejor perder uno que repetirlo
  const fuera = new Set(); let ok = 0; for (const x of van) { const r = await mandar(env, n, x.d, x.m, f).catch(e => { console.error('avisos', e.message); return 'error'; }); if (r === 'ok') ok++; if (r === 'fuera') fuera.add(x.id); }
  if (fuera.size) await db.escribir(env, `negocios/${tid}/privado/avisos`, { disp: Object.fromEntries(Object.entries(a.disp).filter(([id]) => !fuera.has(id))) });
  return ok;
}
/** Aviso de prueba al celular que se acaba de activar (solo a ese, con su id de 20 letras que nadie más conoce). */
export async function prueba(env, { tid, id }, { db = DB, f = fetch } = {}) {
  if (!vale(tid) || !/^[0-9a-f]{20}$/.test(id || '')) return 'no'; const [n, a] = await Promise.all([db.leer(env, `negocios/${tid}`), db.leer(env, `negocios/${tid}/privado/avisos`)]); const d = a?.disp?.[id]; if (!n || !d) return 'no';
  return mandar(env, n, d, { id: 'prueba', tipo: 'Avisos activados', texto: 'Así te llegará cada cita nueva, aunque Glow esté cerrado.' }, f);
}
/** «Tu próximo cliente en 15 min»: suena una vez al profesional que tiene su celular anotado. */
export async function proximos(env, ns, as, { db = DB, f = fetch } = {}) {
  const con = ns.filter(n => Object.values(as[`negocios/${n.id}/privado/avisos`]?.disp || {}).some(d => !['panel', 'recepcion'].includes(d.quien))); if (!con.length) return 0; let t = 0;
  for (const n of con) { const a = as[`negocios/${n.id}/privado/avisos`], ahora = db.ahoraEn(db.tzDe(n)), en = m => new Date(Date.parse(ahora + ':00Z') + m * 60e3).toISOString().slice(0, 16);
    const van = (await db.rango(env, `negocios/${n.id}`, 'bookings', 'inicio', en(5), en(17))).filter(b => b.estado === 'confirmada' && b.staffId && !(a.prox || []).includes(b.id) && Object.values(a.disp).some(d => d.quien === b.staffId)); if (!van.length) continue;
    await db.escribir(env, `negocios/${n.id}/privado/avisos`, { prox: [...(a.prox || []), ...van.map(b => b.id)].slice(-60) }); const nom = await db.leerVarios(env, van.flatMap(b => [`negocios/${n.id}/clients/${b.cid}`, `negocios/${n.id}/services/${b.items?.[0]}`]));
    for (const b of van) { const fal = Math.max(1, Math.round((Date.parse(b.inicio.slice(0, 16) + ':00Z') - Date.parse(ahora + ':00Z')) / 60e3)), m = { id: 'px' + b.id, tipo: `Tu próximo cliente en ${fal} min`, canal: 'Equipo', texto: `${nom[`negocios/${n.id}/clients/${b.cid}`]?.nombre || 'Cliente'} · ${nom[`negocios/${n.id}/services/${b.items?.[0]}`]?.nombre || 'Cita'}` };
      for (const d of Object.values(a.disp).filter(d => d.quien === b.staffId)) if (await mandar(env, n, d, m, f).catch(() => 'error') === 'ok') t++; } } return t;
}
/** Cada 5 minutos: recoge lo que no se avisó al instante, solo en negocios con celulares anotados. */
export async function repasar(env, { db = DB } = {}) {
  const ns = await db.negociosReales(env), as = await db.leerVarios(env, ns.map(n => `negocios/${n.id}/privado/avisos`)); let t = 0;
  for (const n of ns) if (Object.keys(as[`negocios/${n.id}/privado/avisos`]?.disp || {}).length) t += await avisar(env, n.id, { db }).catch(e => (console.error('avisos', n.id, e.message), 0)); return t + await proximos(env, ns, as, { db }).catch(e => (console.error('próximos', e.message), 0));
}
