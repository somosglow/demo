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
import { WA, nombreWA, camposWA, rellenar } from '../../plataforma/js/flujos.js';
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
export function planear(msgs, { enviadosHoy = {}, ventana = new Set(), plantilla = '', aprobadas = new Set(), codigo = '507' } = {}) {
  const cuenta = { ...enviadosHoy };
  return [...msgs].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).map(m => {
    const d = paraWA(m.tel, codigo); if (d.length < 8) return { m, accion: 'sin_numero' };
    if ((cuenta[d] || 0) >= TOPE_DIA) return { m, accion: 'tope' };
    const propia = aprobadas.has(nombreWA(m.flujo)) && Array.isArray(m.wv) && m.wv.length < 9 && m.wv.every(x => typeof x === 'string' && x); // plantilla de ese aviso, aprobada por Meta
    const accion = ventana.has(d) ? 'texto' : propia ? 'propia' : plantilla ? 'plantilla' : 'falta_plantilla';
    if (accion !== 'falta_plantilla') cuenta[d] = (cuenta[d] || 0) + 1;
    return { m, accion };
  });
}

export function cuerpoWA(accion, para, texto, { plantilla, negocio, idioma = 'es', flujo, valores }) {
  if (accion === 'propia') return { messaging_product: 'whatsapp', to: para, type: 'template', template: { name: nombreWA(flujo), language: { code: idioma }, components: [{ type: 'body', parameters: (WA[flujo] ? valores.slice(0, camposWA(flujo).length) : valores).map(x => ({ type: 'text', text: x.replace(/\s+/g, ' ').slice(0, 200) })) }] } };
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

/** Dónde se anota cada WhatsApp enviado, para saber después si Meta lo entregó o lo rechazó. */
export const rutaEnvio = id => 'wa_envios/' + String(id).replace(/[^\w-]/g, '_').slice(0, 200);
/** Estados que Meta manda después de aceptar un mensaje (entregado, leído o fallido, con su motivo). Aceptado no es lo mismo que entregado. */
export async function estados(env, data, { db = DB, espera = 5000 } = {}) {
  let n = 0;
  for (const e of data.entry || []) for (const c of e.changes || []) for (const s of c.value?.statuses || []) {
    if (!s.id || !['delivered', 'read', 'failed'].includes(s.status)) continue;
    const leer = () => db.leer(env, rutaEnvio(s.id)).catch(() => null); let d = await leer(); if (!d && espera) { await new Promise(ok => setTimeout(ok, espera)); d = await leer(); } // el aviso puede llegar antes de que terminemos de anotar el envío
    if (!d?.ruta) continue; const er = s.errors?.[0], entrega = { estado: { delivered: 'entregado', read: 'leido', failed: 'fallo' }[s.status], fecha: DB.ahoraPA() };
    if (er) Object.assign(entrega, { codigo: er.code || 0, motivo: String(er.error_data?.details || er.title || er.message || '').slice(0, 200) });
    await db.escribir(env, d.ruta, { entrega, ...(er || s.status === 'failed' ? { estado: 'error' } : {}) }); n++;
  }
  return n;
}

/** Promociones: se encienden aparte de los avisos de citas (CAMPANAS_NEGOCIOS), porque van a gente que no acaba de reservar. */
export const PROMOS = ['resena_2', 'tetoca', 'extranamos', 'cumple', 'cupon_vence', 'premio_vence'];
/** También cuenta como promoción lo que Meta cobra como tal (gracias + reseña, premio): sale solo donde el negocio dio su sí. */
export const esPromo = k => PROMOS.includes(k) || WA[k]?.[0] === 'MARKETING';
export const conPromos = (env, n) => permitido({ ENVIO_NEGOCIOS: env.CAMPANAS_NEGOCIOS }, n);

/** Si el aviso salió del número de Glow, anota de qué negocio era: así, cuando el cliente conteste, la IA sabe que es cliente de ese negocio y no le vende Glow (glow.js, clienteDe). */
export function avisoCliente({ n, m, para, propio, accion }) {
  if (propio || m.para !== 'cliente' || !para) return null;
  // lo que de verdad leyó el cliente: si salió con plantilla, su texto con los valores puestos (ahí va el link de SU cita)
  const texto = accion === 'propia' && WA[m.flujo] ? rellenar(WA[m.flujo][1], Object.fromEntries(camposWA(m.flujo).map((c, i) => [c, m.wv?.[i] || '']))) : String(m.texto || '');
  const urls = [...texto.matchAll(/https?:\/\/\S+/g), ...(m.wv || []).join(' ').matchAll(/https?:\/\/\S+/g)].map(x => x[0]), link = urls.find(u => /[?&](cita|confirmar)=./.test(u)) || urls[0] || (n.slug ? `https://somosglowapp.com/${n.slug}` : '');
  return ['glow_clientes/' + para, { tid: n.id, negocio: n.nombre || '', telNegocio: n.tel ? '+' + paraWA(n.tel, codigoTel(n)) : '', reserva: n.slug ? `https://somosglowapp.com/${n.slug}` : '', link: link.replace(/[.,)]+$/, ''), texto: texto.slice(0, 500), flujo: m.flujo || '', f: Date.now() }];
}

/** Lo que llama el Cron Trigger. Devuelve un resumen por negocio (también sale en los logs del Worker).
    Junta la cola de todos los negocios: lee todo en un par de peticiones, aparta los mensajes, los manda y guarda el resultado de una vez. */
export async function enviarPendientes(env) {
  const real = env.ENVIO_REAL === '1'; const resumen = [], fallos = []; let quedan = +(env.TOPE_ENVIOS || 30); // mensajes por corrida; el resto sale 5 minutos después
  const negocios = await DB.negociosReales(env); const cola = await pendientes(env, negocios); const activos = [], cambios = [];
  for (const n of negocios) {
    try {
      let pend = await cola(n); if (!pend.length) continue;
      // Avisos viejos (más de 12 h en cola, p. ej. mientras el envío estaba apagado) no se mandan tarde: quedan "vencido".
      const limite = new Date(Date.parse(DB.ahoraEn(DB.tzDe(n)) + ':00Z') - 12 * 3600e3).toISOString().slice(0, 16); const viejo = m => m.fecha && String(m.fecha).slice(0, 16) < limite;
      if (real) pend.filter(viejo).forEach(m => cambios.push([`negocios/${n.id}/outbox/${m.id}`, { estado: 'vencido' }]));
      pend = pend.filter(m => !viejo(m)); if (!pend.length) continue;
      if (real && permitido(env, n) && !conPromos(env, n)) { pend.filter(m => esPromo(m.flujo)).forEach(m => cambios.push([`negocios/${n.id}/outbox/${m.id}`, { estado: 'promo_apagada' }])); pend = pend.filter(m => !esPromo(m.flujo)); if (!pend.length) continue; }
      if (real && permitido(env, n)) activos.push({ n, pend, hoy: DB.hoyEn(DB.tzDe(n)) }); else resumen.push({ negocio: n.id, total: pend.length, real: false, por: {} }); // ensayo: no se toca nada
    } catch (e) { console.error('envios', n.id, e.message); fallos.push(`${n.id}: ${e.message}`); }
  }
  const docs = activos.length ? await DB.leerVarios(env, activos.flatMap(({ n, hoy }) => [`negocios/${n.id}/privado/canales`, `topes/${n.id}_${hoy}`])) : {}; const van = [];
  for (const { n, pend, hoy } of activos) {
    try {
      const canales = docs[`negocios/${n.id}/privado/canales`] || {}, topes = Object.fromEntries(Object.entries(docs[`topes/${n.id}_${hoy}`] || {}).filter(([k]) => /^t\d+$/.test(k)).map(([k, v]) => [k.slice(1), +v || 0]));
      const propio = canales.whatsapp?.token && n.cuentas?.whatsapp && (canales.whatsapp.aprobadas?.length || canales.whatsapp.plantilla); /* mientras Meta aprueba sus plantillas, los avisos siguen saliendo del número de Glow */ const phoneId = propio ? n.cuentas.whatsapp : env.GLOW_WA_PHONE_ID, token = propio ? canales.whatsapp.token : env.GLOW_WA_TOKEN;
      const plantilla = canales.whatsapp?.plantilla || env.WA_PLANTILLA || ''; const aprobadas = new Set(propio ? canales.whatsapp.aprobadas || [] : String(env.WA_APROBADAS || '').split(',').map(x => x.trim()).filter(Boolean));
      const ventana = plantilla ? new Set() : await DB.ventana24h(env, n.id); // con plantilla aprobada no hace falta: sirve dentro y fuera de las 24 h
      const plan = planear(pend, { enviadosHoy: topes, ventana, plantilla, aprobadas, codigo: codigoTel(n) });
      const r = { negocio: n.id, total: plan.length, real: true, por: {} }; plan.forEach(p => { r.por[p.accion] = (r.por[p.accion] || 0) + 1; }); resumen.push(r);
      if (!phoneId || !token) { r.sinNumero = true; continue; } // sin número configurado: no se toca nada
      for (const { m, accion } of plan) { const ruta = `negocios/${n.id}/outbox/${m.id}`;
        if (!['texto', 'plantilla', 'propia'].includes(accion)) cambios.push([ruta, { estado: accion }]);
        else if (quedan-- > 0) { van.push({ n, m, accion, ruta, phoneId, token, plantilla, propio, topes, hoy, para: paraWA(m.tel, codigoTel(n)) }); cambios.push([ruta, { estado: 'enviando' }]); } }
    } catch (e) { console.error('envios', n.id, e.message); fallos.push(`${n.id}: ${e.message}`); }
  }
  // se apartan todos antes de enviar: si la base falla, no se manda (así nadie recibe el mismo mensaje cada 5 minutos)
  if (cambios.length) await DB.escribirLote(env, cambios);
  const fin = [], cuentas = {}, avisados = {}; let errores = 0;
  for (const x of van) {
    let res, j = {};
    try { res = await fetch(`${GRAPH}/${x.phoneId}/messages`, { method: 'POST', headers: { authorization: `Bearer ${x.token}`, 'content-type': 'application/json' }, body: JSON.stringify(cuerpoWA(x.accion, x.para, x.m.texto, { plantilla: x.plantilla, negocio: x.n.nombre, flujo: x.m.flujo, valores: x.m.wv })) }); j = await res.json().catch(() => ({})); } catch (e) { j = { error: { message: e.message } }; }
    if (res?.ok) { const a = avisoCliente(x); if (a) avisados[a[0]] = a[1]; const wid = j.messages?.[0]?.id; if (wid) fin.push([rutaEnvio(wid), { ruta: x.ruta, f: Date.now() }]); fin.push([x.ruta, { estado: 'enviado', wa: { id: j.messages?.[0]?.id || '', modo: x.accion, desde: x.propio ? 'negocio' : 'glow', fecha: DB.ahoraPA() } }]);
      const c = (cuentas[`topes/${x.n.id}_${x.hoy}`] ||= { tid: x.n.id, dia: x.hoy }); c['t' + x.para] = (c['t' + x.para] ?? (x.topes[x.para] || 0)) + 1; }
    else { errores++; fin.push([x.ruta, { estado: 'error', wa: { error: String(j.error?.message || res?.status).slice(0, 200), fecha: DB.ahoraPA() } }]); }
  }
  fin.push(...Object.entries(avisados));
  if (real) fin.push(['sistema/salud', { erroresWhatsApp: errores }]);
  if (fin.length) await DB.escribirLote(env, fin);
  console.log('envios', real ? 'REAL' : 'ensayo', JSON.stringify(resumen));
  if (fallos.length) throw new Error(`${fallos.length} negocio(s) sin envíos. ${fallos[0]}`);
  return resumen;
}
