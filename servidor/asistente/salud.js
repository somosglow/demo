/* Salud del sistema: cada parte deja su "latido" en sistema/salud (solo el servidor puede leerlo).
   /salud responde 200 si todo va bien o 503 con el problema; un workflow de GitHub lo revisa cada hora y te avisa por correo si falla.
   Si algo truena, también se manda un correo a CORREO_GLOW (máximo uno cada 6 horas por tipo de problema). */
import * as DB from './db.js';
import * as CO from './correo.js';

const RUTA = 'sistema/salud';
export const latido = (env, clave, extra = {}) => DB.escribir(env, RUTA, { [clave]: new Date().toISOString(), ...extra }).catch(e => console.error('latido', e.message));

/** Revisa los latidos. Devuelve la lista de problemas (vacía = todo bien). */
export function evaluar(s, ahora = Date.now()) {
  const hace = k => s?.[k] ? (ahora - Date.parse(s[k])) / 6e4 : Infinity; const p = [];
  if (hace('cron') > 20) p.push(`Las tareas automáticas (recordatorios y envíos) no corren desde hace ${isFinite(hace('cron')) ? Math.round(hace('cron')) + ' min' : 'nunca'}.`);
  if (s?.cobros && hace('cobros') > 26 * 60) p.push(`El cobro diario de mensualidades no corre desde hace ${Math.round(hace('cobros') / 60)} h.`);
  // un error deja de contar cuando esa misma tarea vuelve a terminar bien
  for (const [k, txt, ok] of [['errorEnvios', 'el envío de WhatsApp', 'okEnvios'], ['errorCobros', 'los cobros', 'cobros'], ['errorRecordatorios', 'los recordatorios', 'okRecordatorios'], ['errorCampanas', 'las campañas automáticas', 'okCampanas']])
    if (s?.[k] && Date.parse(s[k].fecha) > ahora - 6 * 3600e3 && !(s[ok] && Date.parse(s[ok]) > Date.parse(s[k].fecha))) p.push(`Falló ${txt} (${s[k].fecha}): ${String(s[k].mensaje || '').slice(0, 160)}`);
  if ((s?.erroresWhatsApp || 0) >= 5) p.push(`${s.erroresWhatsApp} mensajes de WhatsApp con error en la última corrida.`);
  return p;
}

export async function falla(env, tipo, e) {
  console.error(tipo, e);
  const s = (await DB.leer(env, RUTA).catch(() => null)) || {}; const k = 'error' + tipo[0].toUpperCase() + tipo.slice(1);
  const antes = s[k]?.avisado && Date.parse(s[k].avisado) > Date.now() - 6 * 3600e3;
  const reg = { fecha: new Date().toISOString(), mensaje: String(e?.message || e).slice(0, 300), avisado: antes ? s[k].avisado : new Date().toISOString() };
  await DB.escribir(env, RUTA, { [k]: reg }).catch(() => {});
  if (!antes && env.CORREO_GLOW) await CO.enviar(env, { para: [env.CORREO_GLOW], asunto: `⚠️ Glow: falló ${tipo}`, html: `<p>Algo falló en el servidor de Glow (${tipo}) a las ${DB.ahoraPA().replace('T', ' ')} (hora de Panamá).</p><p><code>${reg.mensaje.replace(/</g, '&lt;')}</code></p><p>Revisa en <a href="https://somosglowapp.com/salud">el estado del sistema</a> o pídele a Claude que lo revise.</p>` }).catch(x => console.error('correo alerta', x.message));
}

export async function respuesta(env) {
  const s = await DB.leer(env, RUTA).catch(() => null); const p = evaluar(s);
  return new Response(JSON.stringify({ ok: !p.length, problemas: p, ultimoCron: s?.cron || null, ultimosCobros: s?.cobros || null }), { status: p.length ? 503 : 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
}
