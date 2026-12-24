/* Glow · recordatorios automáticos desde el servidor.
   Antes los recordatorios solo se generaban mientras el panel del dueño estaba abierto. Ahora el servidor revisa cada
   5 minutos, las 24 horas, las citas confirmadas de cada negocio real y deja en la cola (outbox) el recordatorio de 24 h
   y el de "un rato antes" (el negocio elige cuántos minutos en Automatizaciones). Después envios.js los manda por WhatsApp.
   Usa el mismo texto que el negocio editó en su panel y marca cada cita para no repetir (la app marca lo mismo). */
import * as DB from './db.js';
import { flujo, rellenar, valoresWA } from '../../plataforma/js/flujos.js';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/* Fechas "de pared" de Panamá (AAAA-MM-DDTHH:MM) a minutos, sin zonas horarias de por medio. */
export const minutos = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13) || 0, +s.slice(14, 16) || 0) / 60000;
export const fechaTxt = s => { const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; };
export const hora12 = h => { let [H, M] = h.split(':').map(Number); const ap = H >= 12 ? 'pm' : 'am'; H = H % 12 || 12; return `${H}:${String(M).padStart(2, '0')} ${ap}`; };
/* Mismo criterio que la app: el flujo está encendido salvo que el negocio lo apague. */
export function activo(t, k) { const legacy = { rec24: 'h24' }[k]; if (legacy && (t.avisos || {})[legacy] === false) return false; return (t.auto || {})[k]?.on !== false; }
export const texto = (t, k) => (t.auto || {})[k]?.texto || flujo(k)?.t || '';

/**
 * Qué recordatorios tocan ahora (función pura, se prueba sin red).
 * @returns [{ b, k: 'rec24' | 'rec_antes' }]
 */
export function porEnviar(t, citas, ahora) {
  const antes = Math.max(30, +(t.avisos?.antes || 120)); const out = [];
  for (const b of citas) {
    if (b.estado !== 'confirmada' || !b.inicio || !b.tel && !b.cid || b.grupoN && citas.some(o => o.grupo === b.grupo && o.estado === 'confirmada' && (o.grupoN || 0) < b.grupoN)) continue; // varios servicios en una visita: un solo recordatorio, el del primero que siga en pie
    const falta = minutos(b.inicio) - minutos(ahora); if (falta <= 0) continue;
    const au = b.auto || {}; const av = b.avisos || {};
    const nueva = b.creado && minutos(String(b.creado).slice(0, 16)) > minutos(ahora) - 60; // reservada hace menos de 1 h: ya le llegó la confirmación
    if (falta <= antes && !au.antes && !av.antes && activo(t, 'rec_antes')) out.push({ b, k: 'rec_antes' });
    else if (falta <= 1440 && falta > antes && !au.rec24 && !av.h24 && !nueva && activo(t, 'rec24')) out.push({ b, k: 'rec24' });
  }
  return out;
}

export function variables(t, b, { cliente, profesional, servicios, link }) {
  const v = { negocio: t.nombre, nombre: (cliente?.nombre || '').split(' ')[0], cliente: cliente?.nombre || '', profesional: (profesional?.nombre || '').split(' ')[0],
    servicio: (b.items || []).map(i => servicios[i]?.nombre).filter(Boolean).join(' + '), fecha: fechaTxt(b.inicio), hora: hora12(b.inicio.slice(11, 16)),
    link, link_cita: `${link}?cita=${b.codigo || ''}&b=${b.id}`, link_confirmar: `${link}?confirmar=${b.codigo || ''}&b=${b.id}`, meta: t.fidelidad?.meta || 12, premio: t.fidelidad?.premio || 'un servicio gratis' };
  return v;
}

/** Suma minutos a una fecha "de pared". */
export const mas = (f, n) => new Date((minutos(f) + n) * 60000).toISOString().slice(0, 16);
const antesDe = t => Math.max(30, +(t.avisos?.antes || 120));
/**
 * Qué rangos de citas hay que leer. En cada corrida (5 min) solo las que acaban de entrar en su ventana de aviso (con 20 min de
 * margen por si una corrida falla); en la revisión completa (cada 3 horas) todas las de las próximas 24 h. Así no se agota la cuota.
 */
export function rangos(negocios, completa, ahoraDe = t => DB.ahoraEn(DB.tzDe(t))) {
  if (!negocios.length) return [];
  const hs = negocios.map(ahoraDe).sort(); const lo = hs[0], hi = hs[hs.length - 1]; const an = negocios.map(antesDe);
  if (completa) return [[lo, mas(hi, 1441)]];
  return [[mas(lo, Math.min(...an) - 20), mas(hi, Math.max(...an) + 1)], [mas(lo, 1420), mas(hi, 1441)]];
}
async function citasPorNegocio(env, negocios, completa) {
  const rs = rangos(negocios, completa); const por = {};
  const poner = (tid, bs) => bs.forEach(b => { ((por[tid] ||= {})[b.id] = b); });
  try { for (const [a, z] of rs) (await DB.grupo(env, 'bookings', 'inicio', [['GREATER_THAN_OR_EQUAL', a], ['LESS_THAN', z]])).forEach(b => poner(b._tid, [b])); }
  catch (e) { if (e.status !== 400) throw e; // falta el índice de grupo: negocio por negocio
    for (const t of negocios) for (const [a, z] of rs) poner(t.id, await DB.rango(env, `negocios/${t.id}`, 'bookings', 'inicio', a, z)); }
  return tid => Object.values(por[tid] || {});
}

/** Lo llama el Cron Trigger cada 5 minutos, antes de enviar la cola.
    Junta los recordatorios de todos los negocios y usa unas 4 peticiones en total (Cloudflare limita las peticiones por corrida).
    El aviso y la marca de la cita se guardan juntos: o quedan los dos o ninguno. Si un negocio falla, los demás siguen. */
export async function generar(env, reloj = new Date()) {
  const fallos = []; const negocios = await DB.negociosReales(env); if (!negocios.length) return 0;
  const citasDe = await citasPorNegocio(env, negocios, reloj.getUTCHours() % 3 === 0 && reloj.getUTCMinutes() < 5);
  const toca = negocios.map(t => { const ahora = DB.ahoraEn(DB.tzDe(t)); return { t, ahora, lista: porEnviar(t, citasDe(t.id), ahora).filter(x => x.b.cid) }; }).filter(x => x.lista.length); if (!toca.length) return 0;
  const P = t => `negocios/${t.id}`;
  const docs = await DB.leerVarios(env, toca.flatMap(({ t, lista }) => lista.flatMap(({ b }) => [`${P(t)}/clients/${b.cid}`, ...(b.staffId ? [`${P(t)}/staff/${b.staffId}`] : []), ...(b.items || []).map(i => `${P(t)}/services/${i}`)])));
  const lotes = [];
  for (const { t, ahora, lista } of toca) try {
    const link = `https://somosglowapp.com/${t.slug}`; const lote = [];
    for (const { b, k } of lista) {
      const cliente = docs[`${P(t)}/clients/${b.cid}`]; if (!cliente?.tel) continue;
      const servicios = Object.fromEntries((b.items || []).map(i => [i, docs[`${P(t)}/services/${i}`]]));
      const v = variables(t, b, { cliente, profesional: docs[`${P(t)}/staff/${b.staffId}`], servicios, link });
      const f = flujo(k); const id = `r${k === 'rec24' ? '24' : 'an'}_${b.id}`.replace(/[^\w-]/g, '').slice(0, 60);
      lote.push([`${P(t)}/outbox/${id}`, { tid: t.id, flujo: k, tipo: f?.n || 'Recordatorio', canal: 'WhatsApp', para: 'cliente', grupo: f?.g || 'Citas', cid: cliente.id, bid: b.id, tel: cliente.tel, texto: rellenar(texto(t, k), v), ...(valoresWA(k, v) ? { wv: valoresWA(k, v) } : {}), estado: 'pendiente', fecha: ahora, origen: 'servidor' }],
        [`${P(t)}/bookings/${b.id}`, { auto: { ...(b.auto || {}), [k === 'rec24' ? 'rec24' : 'antes']: 1 } }]);
    }
    if (lote.length) lotes.push([t.id, lote]);
  } catch (e) { console.error('recordatorios', t.id, e.message); fallos.push(`${t.id}: ${e.message}`); }
  let total = lotes.reduce((a, [, l]) => a + l.length / 2, 0);
  if (total) try { await DB.escribirLote(env, lotes.flatMap(([, l]) => l)); }
  catch (e) { // algo no se pudo guardar: negocio por negocio, para que uno solo no frene a todos
    for (const [id, l] of lotes) try { await DB.escribirLote(env, l); } catch (x) { total -= l.length / 2; fallos.push(`${id}: ${x.message}`); } }
  if (total) console.log('recordatorios', total);
  if (fallos.length) throw new Error(`${fallos.length} negocio(s) sin recordatorios. ${fallos[0]}`);
  return total;
}
