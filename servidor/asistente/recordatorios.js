/* Glow · recordatorios automáticos desde el servidor.
   Antes los recordatorios solo se generaban mientras el panel del dueño estaba abierto. Ahora el servidor revisa cada
   5 minutos, las 24 horas, las citas confirmadas de cada negocio real y deja en la cola (outbox) el recordatorio de 24 h
   y el de "un rato antes" (el negocio elige cuántos minutos en Automatizaciones). Después envios.js los manda por WhatsApp.
   Usa el mismo texto que el negocio editó en su panel y marca cada cita para no repetir (la app marca lo mismo). */
import * as DB from './db.js';
import { flujo, rellenar } from '../../plataforma/js/flujos.js';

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
    if (b.estado !== 'confirmada' || !b.inicio || !b.tel && !b.cid) continue;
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
    link, link_cita: `${link}?cita=${b.codigo || ''}`, link_confirmar: `${link}?confirmar=${b.codigo || ''}`, meta: t.fidelidad?.meta || 12, premio: t.fidelidad?.premio || 'un servicio gratis' };
  return v;
}

/** Lo llama el Cron Trigger cada 5 minutos, antes de enviar la cola. */
export async function generar(env) {
  const app = env.APP_URL || 'https://somosglowapp.com/plataforma/?nube=1'; let total = 0;
  for (const t of await DB.negociosReales(env)) {
    // cada negocio en su propia hora local (multipaís)
    const ahora = DB.ahoraEn(DB.tzDe(t)); const hoy = ahora.slice(0, 10); const manana = new Date(Date.parse(hoy + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    const pasado = new Date(Date.parse(manana + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    // solo las citas de hoy y mañana (antes se leía toda la colección cada 5 minutos y se agotaba la cuota gratis)
    const citas = (await DB.rango(env, `negocios/${t.id}`, 'bookings', 'inicio', hoy, pasado)).filter(b => b.estado === 'confirmada' && [hoy, manana].includes(String(b.inicio).slice(0, 10)));
    const toca = porEnviar(t, citas, ahora); if (!toca.length) continue;
    const [svs, eq] = await Promise.all([DB.lista(env, `negocios/${t.id}/services`), DB.lista(env, `negocios/${t.id}/staff`)]);
    const servicios = Object.fromEntries(svs.map(s => [s.id, s])); const link = `https://somosglowapp.com/${t.slug}`;
    for (const { b, k } of toca) {
      const cliente = b.cid ? await DB.leer(env, `negocios/${t.id}/clients/${b.cid}`) : null; if (!cliente?.tel) continue;
      const v = variables(t, b, { cliente, profesional: eq.find(m => m.id === b.staffId), servicios, link });
      const f = flujo(k); const id = `r${k === 'rec24' ? '24' : 'an'}_${b.id}`.replace(/[^\w-]/g, '').slice(0, 60);
      await DB.escribir(env, `negocios/${t.id}/bookings/${b.id}`, { auto: { ...(b.auto || {}), [k === 'rec24' ? 'rec24' : 'antes']: 1 } });
      await DB.escribir(env, `negocios/${t.id}/outbox/${id}`, { tid: t.id, flujo: k, tipo: f?.n || 'Recordatorio', canal: 'WhatsApp', para: 'cliente', grupo: f?.g || 'Citas', cid: cliente.id, bid: b.id, tel: cliente.tel,
        texto: rellenar(texto(t, k), v), estado: 'pendiente', fecha: ahora, origen: 'servidor' }, { soloSiNuevo: true }).catch(() => {}); // el id fijo evita duplicados
      total++;
    }
  }
  if (total) console.log('recordatorios', total);
  return total;
}
