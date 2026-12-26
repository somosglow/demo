/* Glow · correos al negocio: cita nueva y abono pagado.
   Cada 5 minutos se revisan los negocios que activaron «Avisos por correo» (ficha.avisosCorreo) y se manda un correo por cada cita que
   agendó un cliente. Las que anota la recepción no se avisan (ya las conocen) y las que esperan un abono se avisan al pagarse. */
import * as DB from './db.js'; import * as CO from './correo.js';
import { fechaTxt, hora12 } from './recordatorios.js';
const DE_ADENTRO = ['recepción', 'recepcion', 'panel', 'sin cita', 'app anterior', 'importado'], VIA = { app: 'Página de Glow', whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', messenger: 'Facebook' };
/** Correos del negocio (hasta 3, separados por coma): los que puso en Ajustes o, si no, el de su cuenta. */
export async function destinos(env, n, db = DB) {
  const p = await db.leer(env, `negocios/${n.id}/privado/correos`).catch(() => null);
  const l = String(p?.para || '').split(/[,;\s]+/).filter(CO.correoValido).slice(0, 3); return l.length ? l : [await CO.delDueno(env, n)].filter(CO.correoValido);
}
export const panelUrl = n => `https://somosglowapp.com/plataforma/?nube=1#/s/${n.slug}/panel/agenda`;
export const correoCita = (n, b, { cliente = '', tel = '', servicios = '', pro = '', monto = 0, ref = '' } = {}) => ({
  asunto: `${monto ? 'Cita nueva y abono pagado' : 'Cita nueva'}: ${cliente || 'Cliente'} · ${fechaTxt(b.inicio.slice(0, 10))}, ${hora12(b.inicio.slice(11, 16))}`,
  html: CO.comprobanteHTML({ titulo: monto ? `Cita confirmada y ${CO.plata(monto)} de abono pagado` : 'Tienes una cita nueva', negocio: n.nombre, nota: 'Glow · Puedes apagar estos correos en Ajustes de tu panel.', boton: 'Ver mi agenda', link: panelUrl(n),
    filas: [['Cliente', cliente || '—'], ['WhatsApp', tel || '—'], ['Cuándo', `${fechaTxt(b.inicio.slice(0, 10))}, ${hora12(b.inicio.slice(11, 16))}`], ['Servicio', servicios || '—'], ['Con', pro || '—'], ...(b.total != null ? [['Total', CO.plata(b.total)]] : []),
      ...(monto ? [['Abono pagado', CO.plata(monto)], ['Falta en el local', CO.plata(Math.max(0, Number(b.total || 0) - Number(b.pago?.pagado || monto)))], ['Referencia', ref]] : []), ['Código', b.codigo || ''], ...(b.origen && !monto ? [['Llegó por', VIA[b.origen] || 'Glow']] : [])] }) });
async function detalles(env, n, b, db) {
  const base = `negocios/${n.id}`, d = await db.leerVarios(env, [b.cid && `${base}/clients/${b.cid}`, b.staffId && `${base}/staff/${b.staffId}`, ...(b.items || []).map(i => `${base}/services/${i}`)].filter(Boolean)), c = d[`${base}/clients/${b.cid}`];
  return { cliente: c?.nombre || '', tel: c?.tel || '', pro: d[`${base}/staff/${b.staffId}`]?.nombre || '', servicios: (b.items || []).map(i => d[`${base}/services/${i}`]?.nombre).filter(Boolean).join(' + ') };
}
/** ¿Esta cita se avisa ahora? */
export const seAvisa = (b, vistos = []) => !vistos.includes(b.id) && !DE_ADENTRO.includes(b.origen) && !!b.inicio && b.estado === 'confirmada' && !(b.pago?.enLinea && Number(b.pago?.pagado || 0) > 0);
/** Al aprobarse un abono: un solo correo con la cita y el pago. */
export async function pagado(env, n, b, monto, ref, { db = DB, enviar = CO.enviar } = {}) { const para = await destinos(env, n, db); if (!para.length) return false; return enviar(env, { para, ...correoCita(n, b, { ...await detalles(env, n, b, db), monto, ref }) }); }
export async function repasar(env, { db = DB, enviar = CO.enviar } = {}) {
  let t = 0; for (const n of (await db.negociosReales(env)).filter(n => n.avisosCorreo === true)) try {
    const doc = `negocios/${n.id}/privado/correos`, p = (await db.leer(env, doc)) || {}, ahora = db.ahoraEn(db.tzDe(n)), hace = m => new Date(Date.parse(ahora + ':00Z') - m * 60e3).toISOString().slice(0, 16);
    if (!p.desde) { await db.escribir(env, doc, { desde: ahora }); continue; } // al activarlo empieza de ahí en adelante: nada de citas viejas
    const desde = [p.desde, hace(60)].sort().at(-1), van = (await db.rango(env, `negocios/${n.id}`, 'bookings', 'creado', desde, '~')).filter(b => seAvisa(b, p.vistos)).slice(0, 20); if (!van.length) continue;
    const para = await destinos(env, n, db); if (!para.length) continue;
    await db.escribir(env, doc, { vistos: [...(p.vistos || []), ...van.map(b => b.id)].slice(-150) }); // se anota antes: mejor perder uno que repetirlo
    for (const b of van) if (await enviar(env, { para, ...correoCita(n, b, await detalles(env, n, b, db)) }).catch(e => (console.error('correo cita', e.message), false))) t++;
  } catch (e) { console.error('correos', n.id, e.message); } return t;
}
