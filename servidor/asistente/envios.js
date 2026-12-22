/* Glow · envío real de los avisos de WhatsApp (la cola "outbox" que llenan las automatizaciones de la app).
   Corre cada 5 minutos (Cron Trigger del Worker, ver wrangler.toml). Mientras la variable ENVIO_REAL no sea "1",
   solo cuenta y registra lo que enviaría: no manda nada ni cambia ningún documento (modo ensayo).

   Reglas:
   - Solo negocios reales (demo != true) y solo mensajes con canal WhatsApp y estado "pendiente".
   - Máximo TOPE_DIA mensajes al día por número de cliente (anti-spam, SEGURIDAD.md). Los de más quedan en estado "tope".
   - WhatsApp solo deja mandar texto libre si el cliente escribió en las últimas 24 h (ventana de servicio).
     Fuera de esa ventana se usa la plantilla aprobada en Meta (privado/canales.whatsapp.plantilla, o la variable WA_PLANTILLA)
     con 2 variables: {{1}} = nombre del negocio, {{2}} = el texto del aviso. Si no hay plantilla, queda en "falta_plantilla".
   - ENVIO_NEGOCIOS: lista separada por comas de los negocios (id o slug) que ya pueden enviar de verdad. Vacía = ninguno.
   - Número que envía: el del negocio si tiene WhatsApp conectado (Pro); si no, el número de Glow (GLOW_WA_PHONE_ID + secreto GLOW_WA_TOKEN). */
import * as DB from './db.js';
import { PAISES } from '../../plataforma/js/paises.js';
const codigoTel = n => PAISES[n?.pais]?.tel || '507';

export const TOPE_DIA = 5;
const GRAPH = 'https://graph.facebook.com/v21.0';
export const digitos = t => String(t || '').replace(/\D/g, '');
/** Número para la API de WhatsApp: 8 dígitos panameños → con 507 delante. */
/* Número para WhatsApp con código de país: si viene con "+" se respeta; si no, se le pone el del país del negocio (Panamá por defecto). */
export const paraWA = (t, codigo = '507') => { const d = digitos(t); if (/^\s*\+/.test(String(t || ''))) return d; if (codigo === '507') return d.length === 8 ? '507' + d : d; return d.startsWith(codigo) && d.length > 10 ? d : codigo + d.replace(/^0+/, ''); };

/**
 * Decide qué hacer con cada mensaje pendiente (función pura, se prueba sin red).
 * @param msgs   mensajes pendientes del negocio (outbox con canal WhatsApp)
 * @param ctx    { enviadosHoy: { [digitos]: n }, ventana: Set(digitos con mensaje del cliente en 24 h), plantilla: 'nombre' | '' }
 * @returns [{ m, accion: 'texto' | 'plantilla' | 'tope' | 'falta_plantilla' | 'sin_numero' }]
 */
export function planear(msgs, { enviadosHoy = {}, ventana = new Set(), plantilla = '', codigo = '507' } = {}) {
  const cuenta = { ...enviadosHoy };
  return [...msgs].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).map(m => {
    const d = paraWA(m.tel, codigo); if (d.length < 8) return { m, accion: 'sin_numero' };
    if ((cuenta[d] || 0) >= TOPE_DIA) return { m, accion: 'tope' };
    const accion = ventana.has(d) ? 'texto' : plantilla ? 'plantilla' : 'falta_plantilla';
    if (accion !== 'falta_plantilla') cuenta[d] = (cuenta[d] || 0) + 1;
    return { m, accion };
  });
}

export function cuerpoWA(accion, para, texto, { plantilla, negocio, idioma = 'es' }) {
  if (accion === 'texto') return { messaging_product: 'whatsapp', to: para, type: 'text', text: { body: texto } };
  return { messaging_product: 'whatsapp', to: para, type: 'template', template: { name: plantilla, language: { code: idioma },
    components: [{ type: 'body', parameters: [{ type: 'text', text: String(negocio).slice(0, 60) }, { type: 'text', text: String(texto).replace(/\s*\n+\s*/g, ' ').slice(0, 1000) }] }] } };
}

/* La cola de todos los negocios en una sola consulta (o negocio por negocio si falta el índice de grupo). */
async function pendientes(env, negocios) {
  try { const por = {}; (await DB.grupo(env, 'outbox', 'estado', [['EQUAL', 'pendiente']])).filter(m => (m.canal || 'WhatsApp') === 'WhatsApp').forEach(({ _tid, ...m }) => (por[_tid] ||= []).push(m)); return async n => por[n.id] || []; }
  catch (e) { if (e.status !== 400) throw e; return n => DB.outboxPendiente(env, n.id); }
}

/** ¿Este negocio ya envía WhatsApp de verdad? ENVIO_NEGOCIOS = lista de ids o slugs, o "*" para todos los activos ("*,-slug" = todos menos ese). */
export const permitido = (env, n) => { const l = String(env.ENVIO_NEGOCIOS || '').split(',').map(x => x.trim()).filter(Boolean); return !l.includes('-' + n.slug) && (l.includes(n.id) || l.includes(n.slug) || l.includes('*')); };

/** Lo que llama el Cron Trigger. Devuelve un resumen por negocio (también sale en los logs del Worker). Si un negocio falla, los demás siguen. */
export async function enviarPendientes(env) {
  const real = env.ENVIO_REAL === '1'; const resumen = [], fallos = []; const c = { errores: 0 };
  const negocios = await DB.negociosReales(env); const cola = await pendientes(env, negocios);
  for (const n of negocios) {
    try { const r = await delNegocio(env, n, await cola(n), { real, c }); if (r) resumen.push(r); }
    catch (e) { console.error('envios', n.id, e.message); fallos.push(`${n.id}: ${e.message}`); }
  }
  if (real) await DB.escribir(env, 'sistema/salud', { erroresWhatsApp: c.errores }).catch(() => {});
  console.log('envios', real ? 'REAL' : 'ensayo', JSON.stringify(resumen));
  if (fallos.length) throw new Error(`${fallos.length} negocio(s) sin envíos. ${fallos[0]}`);
  return resumen;
}
async function delNegocio(env, n, pend, { real, c }) {
  if (!pend.length) return null;
  // Avisos viejos (más de 12 h en cola, p. ej. mientras el envío estaba apagado) no se mandan tarde: quedan "vencido".
  const limite = new Date(Date.parse(DB.ahoraEn(DB.tzDe(n)) + ':00Z') - 12 * 3600e3).toISOString().slice(0, 16);
  const viejos = pend.filter(m => m.fecha && String(m.fecha).slice(0, 16) < limite); pend = pend.filter(m => !viejos.includes(m));
  if (real) for (const m of viejos) await DB.marcarEnvio(env, n.id, m.id, { estado: 'vencido' });
  if (!pend.length) return null;
  n.canales = await DB.canales(env, n.id);
  const hoy = DB.hoyEn(DB.tzDe(n)); const topes = await DB.topesDelDia(env, n.id, hoy);
  const ventana = await DB.ventana24h(env, n.id);
  const propio = n.canales?.whatsapp?.token && n.cuentas?.whatsapp;
  const phoneId = propio ? n.cuentas.whatsapp : env.GLOW_WA_PHONE_ID; const token = propio ? n.canales.whatsapp.token : env.GLOW_WA_TOKEN;
  const plantilla = n.canales?.whatsapp?.plantilla || env.WA_PLANTILLA || '';
  const plan = planear(pend, { enviadosHoy: topes, ventana, plantilla, codigo: codigoTel(n) });
  const r = { negocio: n.id, total: plan.length, por: {} }; plan.forEach(p => { r.por[p.accion] = (r.por[p.accion] || 0) + 1; });
  r.real = real && permitido(env, n);
  if (!r.real || !phoneId || !token) return r; // ensayo, o sin número configurado: no se toca nada
  for (const { m, accion } of plan) {
    if (accion !== 'texto' && accion !== 'plantilla') { await DB.marcarEnvio(env, n.id, m.id, { estado: accion }); continue; }
    const para = paraWA(m.tel, codigoTel(n));
    // se aparta antes de enviar: si la base falla, no se manda (así nadie recibe el mismo mensaje cada 5 minutos)
    await DB.marcarEnvio(env, n.id, m.id, { estado: 'enviando' });
    let res, j = {}; try { res = await fetch(`${GRAPH}/${phoneId}/messages`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(cuerpoWA(accion, para, m.texto, { plantilla, negocio: n.nombre })) }); j = await res.json().catch(() => ({})); } catch (e) { j = { error: { message: e.message } }; }
    if (res?.ok) { await DB.marcarEnvio(env, n.id, m.id, { estado: 'enviado', wa: { id: j.messages?.[0]?.id || '', modo: accion, desde: propio ? 'negocio' : 'glow', fecha: DB.ahoraPA() } }); await DB.sumarTope(env, n.id, hoy, para); }
    else { c.errores++; await DB.marcarEnvio(env, n.id, m.id, { estado: 'error', wa: { error: String(j.error?.message || res?.status).slice(0, 200), fecha: DB.ahoraPA() } }); }
  }
  return r;
}
