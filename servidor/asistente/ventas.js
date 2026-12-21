// Puente con Glow Ventas activo (VENTAS_CLAVE). Meta conectada 21 dic.
/* Puente con Glow Ventas (Google Apps Script en somosglowapp@gmail.com).
   - evento(): avisa al CRM cuando alguien crea su app, paga o agenda su capacitación, para que el lead cambie de etapa,
     le llegue el correo al cliente y el aviso a Wander.
   - correo(): plan B para los correos del servidor (recibos) mientras no exista RESEND_API_KEY: salen desde Gmail de Glow.
   Necesita VENTAS_URL (var pública en wrangler.toml) y el secreto VENTAS_CLAVE (igual a SERVIDOR_CLAVE en el Apps Script).
   Sin ellos no hace nada. Nunca lanza errores: ventas no puede tumbar un pago ni un registro. */
import * as DB from './db.js';

export const activo = env => !!(env.VENTAS_URL && env.VENTAS_CLAVE);

async function post(env, body, fetcher = fetch) {
  if (!activo(env)) return false;
  try {
    // Apps Script responde con 302 a googleusercontent; la acción ya corrió, así que no seguimos la redirección.
    const r = await fetcher(env.VENTAS_URL, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ ...body, key: env.VENTAS_CLAVE }) });
    return r.status < 400;
  } catch (e) { console.error('ventas', e.message); return false; }
}

const base = (n = {}) => ({ tid: n.id || '', negocio: String(n.nombre || '').slice(0, 80), nombre: String(n.dueno || n.duenoNombre || '').slice(0, 80),
  email: String(n.email || n.duenoCorreo || '').slice(0, 120), whatsapp: String(n.tel || '').slice(0, 20), plan: n.plan || '', zona: n.zona || '', tipoNegocio: n.tipo || '' });

export const registro = (env, n, extra = {}, f) => post(env, { action: 'evento', tipo: 'registro', ...base(n), ...extra }, f);
export const pago = (env, n, p, f) => post(env, { action: 'evento', tipo: 'pago', ...base(n), monto: p.monto, concepto: p.concepto === 'instalacion' ? 'Instalación' : p.concepto === 'verificacion' ? 'Tarjeta verificada para la prueba' : 'Mensualidad', metodo: p.metodo }, f);
export const capacitacion = (env, n, c, f) => post(env, { action: 'evento', tipo: 'capacitacion', ...base(n), fecha: c.fecha, hora: c.hora, modo: c.modo || '' }, f);
export const correo = (env, { para, asunto, html }, f) => post(env, { action: 'correo', para: [].concat(para).filter(Boolean).slice(0, 5), asunto, html }, f);

/** POST /negocios/capacitacion {tid}: la app avisa que el dueño agendó. Leemos la ficha (no confiamos en el cuerpo) y avisamos una sola vez. */
export async function avisoCapacitacion(req, env) {
  const r = o => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
  let tid = ''; try { tid = String((await req.json()).tid || ''); } catch (e) {}
  if (!/^[\w-]{3,60}$/.test(tid)) return r({ ok: false });
  const n = await DB.leer(env, `negocios/${tid}`); const c = n?.capacitacion;
  if (!c?.fecha || !c?.hora) return r({ ok: false });
  const marca = `${c.fecha}T${c.hora}`; const ya = await DB.leer(env, `negocios/${tid}/privado/ventas`).catch(() => null);
  if (ya?.cap === marca) return r({ ok: true, repetido: true });
  const acc = await DB.leer(env, `negocios/${tid}/privado/acceso`).catch(() => null);
  const ok = await capacitacion(env, { ...n, id: tid, email: n.email || acc?.duenoCorreo || '' }, c);
  if (ok) await DB.escribir(env, `negocios/${tid}/privado/ventas`, { cap: marca, fecha: DB.ahoraPA() });
  return r({ ok });
}
