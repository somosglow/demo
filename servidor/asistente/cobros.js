/* Glow · Mensualidades de los negocios con Tilopay.
   1) El negocio paga su primer mes (o la instalación) en la página segura de Tilopay (pagos.js → /cobros/enlace).
   2) Al volver (/pagos/retorno) o por el aviso de Tilopay (/cobros/aviso) NO confiamos en lo que llega: consultamos la orden
      en Tilopay y, si está aprobada y el monto cuadra, registramos el pago una sola vez y mandamos el comprobante por WhatsApp.
      Glow nunca ve ni guarda el número de la tarjeta.
   3) Cada día a las 8 a. m. (Panamá) cobramos la mensualidad a la tarjeta guardada (Tilopay processRecurrentPayment) de los
      negocios a los que les toca. Si falla: aviso al dueño, reintento a los 3 y 5 días y pausa al tercer fallo.
   Mientras COBRO_REAL no sea "1" todo es un ensayo: calcula y registra en el log, pero no cobra. */
import * as DB from './db.js';
import * as PF from './pagos.js';
import * as TP from './tilopay.js';
import * as CO from './correo.js';
import * as VEN from './ventas.js';

/* ---------- Lógica pura (probada en cobros.test.mjs) ---------- */
export const PRECIOS = { Personal: 25, 'Básico': 49, Pro: 79, Business: 119 };
export const INSTALACION = { propia: 0, express: 99, completa: 249 };
/** Instalación que le falta pagar a un negocio (0 si ya la pagó o si no pidió instalación). */
export const cuotaInstalacion = n => n.cobro?.instPagada ? 0 : (INSTALACION[n.cobro?.inst || 'propia'] ?? 0); // Glow ya no cobra instalación: solo la de salones antiguos que la pidieron
/** Lo que se espera cobrar por concepto (para verificar el monto que aprobó Tilopay). */
export const esperado = (n, concepto) => concepto === 'instalacion' ? cuotaInstalacion(n) : concepto === 'verificacion' ? VERIFICACION : montoMensual(n);
/** Para empezar los 15 días se verifica la tarjeta con $1, que se descuenta del primer mes (día 15). */
export const VERIFICACION = 1;
/** ¿Al negocio le falta dejar su tarjeta para empezar la prueba? (registros nuevos; pagar un mes también lo activa) */
export const faltaTarjeta = n => !!(n?.cobro?.requiereTarjeta && !n.cobro.verificada && !n.cobro.pagos);
export const nombreConcepto = (c, plan) => c === 'instalacion' ? 'Instalación' : c === 'verificacion' ? 'Verificación de tarjeta (se descuenta de tu primer mes)' : 'Mensualidad plan ' + plan;
export const DIAS_REINTENTO = [3, 2]; // primer reintento a los 3 días, segundo 2 días después (día 5)

export const sumarDias = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Mensualidad que toca: precio del plan; el primer mes va a mitad de precio si Glow le dio esa oferta de cierre. */
export function montoMensual(n) {
  const c = n.cobro || {}; const especial = Number(c.precioEspecial) > 0; const base = especial ? Number(c.precioEspecial) : (PRECIOS[n.plan] ?? 49); // precio especial fijado por Glow (todo incluido)
  let m = !c.pagos && c.mitad && !especial ? Math.round(base * 50) / 100 : base; // oferta de cierre: primer mes a mitad de precio
  if (!c.pagos && Number(c.credito) > 0) m = Math.max(1, Math.round((m - Number(c.credito)) * 100) / 100); // el $1 de la verificación
  return m;
}
/** ¿Hoy toca cobrarle a este negocio? */
export function tocaCobrar(n, hoy) {
  const c = n.cobro || {};
  if (!c.auto || !c.token || !c.proximo || n.demo) return false;
  if (n.estado === 'pausado' && !c.fallos) return false;
  if (c.reintento) return c.reintento <= hoy;
  return c.proximo <= hoy;
}
/** ¿Hoy termina el mes pagado de un negocio que canceló su suscripción? */
export function terminaSuscripcion(n, hoy) {
  const c = n.cobro || {};
  return !!(c.cancelada && !c.terminada && !c.auto && c.proximo && c.proximo <= hoy && !n.demo && n.estado !== 'pausado');
}
/** Cambios al cobro después de un pago aprobado. La fecha sigue desde la fecha que tocaba, no desde hoy. */
export function trasPago(c, hoy) {
  const base = c.proximo && c.proximo > hoy ? c.proximo : (c.proximo || hoy);
  let proximo = sumarDias(base, 30); if (proximo <= hoy) proximo = sumarDias(hoy, 30); // pagó tarde (estuvo en pausa): el mes corre desde hoy y no se cobra dos veces seguidas
  return { ...c, pagos: (c.pagos || 0) + 1, proximo, fallos: 0, reintento: null, ultimoPago: hoy, credito: 0 };
}
/** Cambios después de un cobro rechazado: reintento o pausa al tercer fallo. */
export function trasFallo(c, hoy) {
  const fallos = (c.fallos || 0) + 1;
  if (fallos > DIAS_REINTENTO.length) return { cobro: { ...c, fallos, reintento: null }, pausar: true, fallos };
  return { cobro: { ...c, fallos, reintento: sumarDias(hoy, DIAS_REINTENTO[fallos - 1]) }, pausar: false, fallos };
}
const plata = n => '$' + Number(n).toFixed(2).replace(/\.00$/, '');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dia = f => `${+f.slice(8, 10)} de ${MESES[+f.slice(5, 7) - 1]}`;
/** Link para pagar la mensualidad sin iniciar sesión: tarjeta nueva o la misma, y la app se activa al instante. */
export const linkPago = n => `https://somosglowapp.com/plataforma/?nube=1#/pagar/${n.slug}?c=mensualidad`;
/** Aviso de la mensualidad. faltan = días para la fecha de cobro (negativo = atraso). null = hoy no toca avisar. */
export function mensajeMensual(n, faltan) {
  const c = n.cobro || {}, m = plata(montoMensual(n)), f = c.proximo ? dia(c.proximo) : ''; if (!f || c.cancelada || c.fallos) return null; // con un cobro rechazado ya va su propio aviso
  if (c.auto && c.token) return faltan === 3 ? { clave: 'd3', asunto: `El ${f} se cobra tu plan de Glow`, texto: `Hola, ${n.nombre}. El ${f} se cobra ${m} a tu ${(c.tarjeta || 'tarjeta guardada').replace(/^Tarjeta/, 'tarjeta')}. No tienes que hacer nada.\n\nSi cambiaste de tarjeta o quieres cancelar, entra antes a Mi plan Glow.`, boton: 'Ver mi plan', link: `https://somosglowapp.com/plataforma/?nube=1#/s/${n.slug}/panel/plan` } : null;
  const t = { 3: ['d3', `Tu plan de Glow vence el ${f}`, `Tu mensualidad de ${m} vence el ${f}. Puedes pagarla desde ya con el botón, sin iniciar sesión.`], 0: ['d0', 'Hoy vence tu plan de Glow', `Hoy vence tu mensualidad de ${m}. Págala con el botón y sigues sin interrupción.`],
    '-3': ['a3', 'Tu plan de Glow está vencido', `Tu mensualidad de ${m} venció el ${f}. Ponte al día para que tus clientes sigan reservando.`], '-7': ['a7', 'Tu mensualidad de Glow sigue pendiente', `Tu mensualidad de ${m} venció hace una semana. Si tuviste un problema para pagar, responde este correo y lo resolvemos.`] }[faltan];
  return t ? { clave: t[0], asunto: t[1], texto: `Hola, ${n.nombre}. ${t[2]}\n\nSi guardas tu tarjeta al pagar, los próximos meses se cobran solos.`, boton: `Pagar ${m}`, link: linkPago(n) } : null;
}
async function avisosMes(env, negocios, hoy) {
  for (const n of negocios.filter(x => !x.demo && x.cobro?.proximo && !faltaTarjeta(x) && x.estado !== 'pausado' && !(x.cobro.prueba && !x.cobro.pagos))) try { // en la prueba gratis avisan los mensajes de la prueba
    const m = mensajeMensual(n, diasEntre(hoy, n.cobro.proximo)); if (!m || n.cobro.avisosMes?.[m.clave] === n.cobro.proximo) continue;
    if (env.COBRO_REAL !== '1') { console.log(`[ensayo aviso] ${n.nombre}: ${m.asunto}`); continue; }
    n.cobro = { ...n.cobro, avisosMes: { ...(n.cobro.avisosMes || {}), [m.clave]: n.cobro.proximo } }; await DB.escribir(env, `negocios/${n.id}`, { cobro: n.cobro }); // se anota antes: mejor perder uno que repetirlo
    await CO.enviar(env, { para: await CO.delDueno(env, n), asunto: m.asunto, html: CO.avisoHTML({ titulo: m.asunto, texto: m.texto, boton: m.boton, link: m.link }) }).catch(e => console.error('correo', e.message));
    if (n.tel) await outbox(env, `negocios/${n.id}/outbox`, { tid: n.id, canal: 'WhatsApp', para: 'dueno', tipo: 'Cobro Glow', tel: n.tel, texto: `${m.texto}\n${m.link}`, estado: 'pendiente', fecha: DB.ahoraPA() });
  } catch (e) { console.error('aviso mes', n.id, e.message); }
}
export function textoComprobante(n, p) {
  return `✅ Comprobante de pago Glow\nNegocio: ${n.nombre}\nConcepto: ${nombreConcepto(p.concepto, n.plan)}\nMonto: ${plata(p.monto)}\nMétodo: ${p.metodo}\nFecha: ${CO.fechaLarga(p.fecha)}\nN.º ${p.id.toUpperCase()}\nPróximo cobro: ${CO.fechaLarga(n.cobro?.proximo)}\n(Este comprobante no es una factura fiscal.)`;
}
export function textoFallo(n, monto, r) {
  return r.pausar
    ? `⚠️ No pudimos cobrar la mensualidad de Glow (${plata(monto)}) por tercera vez. Tu app quedó en pausa: tus clientes no pueden reservar en línea. Tus datos están guardados. Paga aquí y se activa al instante, sin iniciar sesión: ${linkPago(n)}`
    : `⚠️ No pudimos cobrar la mensualidad de Glow (${plata(monto)}) a tu tarjeta. Lo intentamos de nuevo el ${dia(r.cobro.reintento)}. Si cambiaste de tarjeta o prefieres pagar ya, hazlo aquí: ${linkPago(n)}`;
}

/* ---------- Tilopay ---------- */
/** Cobro automático de la mensualidad a la tarjeta guardada (Tilopay processRecurrentPayment + consult).
    La tarjeta (token) vive en negocios/{tid}/privado/cobro, nunca en el documento público. */
export async function pfRecurrente(env, { tid, monto, email = '' }) {
  const cred = PF.credGlow(env); if (!cred) return { ok: false, sinSoporte: true, mensaje: 'Glow sin Tilopay' };
  const g = await DB.leer(env, `negocios/${tid}/privado/cobro`); if (!g?.token) return { ok: false, mensaje: 'Sin tarjeta guardada' };
  const orden = TP.nuevaOrden('rc', tid);
  try { const r = await TP.cobrarGuardada(cred, { monto, orden, email: g.correo || TP.correoTarjeta(tid, email), token: g.token }); return { ok: r.ok, codOper: r.id || orden, mensaje: r.mensaje }; }
  catch (e) { // sin respuesta de Tilopay: antes de darlo por rechazado, preguntamos si el cobro sí pasó
    const v = await pfConsultar(env, orden).catch(() => null);
    return v?.aprobada && TP.montoCuadra(v.monto, monto) ? { ok: true, codOper: v.id || orden, mensaje: '' } : { ok: false, codOper: orden, mensaje: e.message }; }
}
/** Consulta una orden en Tilopay para no confiar en lo que llega al aviso. Devuelve { aprobada, monto, orden }. */
export const pfConsultar = async (env, orden) => { const c = PF.credGlow(env); return c ? TP.asegurarCaptura(c, await TP.consultar(c, orden)) : { aprobada: false, monto: 0, orden }; };

/* ---------- Escritura en Firestore ---------- */
const uid = p => p + Math.random().toString(36).slice(2, 10);
const outbox = (env, ruta, m) => { const id = uid('o'); return DB.escribir(env, `${ruta}/${id}`, { ...m, id }); };
export async function registrar(env, n, { concepto, monto, metodo, codOper, guardar, ultimos = '', acepto = null }) {
  const hoy = DB.hoyPA(); const fecha = DB.ahoraPA();
  const p = { id: uid('pg'), tid: n.id, concepto, monto, metodo, nota: codOper ? `${metodo === 'Yappy' ? 'Yappy' : 'Tilopay'} ${codOper}` : '', fecha };
  let c = n.cobro || {};
  if (concepto === 'instalacion') c = { ...c, instPagada: c.instPagada || fecha };
  else if (concepto === 'verificacion') c = { ...c, verificada: fecha, credito: VERIFICACION }; // la prueba sigue; el día 15 se cobra el primer mes menos $1
  else c = trasPago(c, hoy);
  if (guardar) c = { ...c, auto: true, cancelada: null, token: 'tilopay', tarjeta: ultimos ? 'Tarjeta •••• ' + String(ultimos).slice(-4) : 'Tarjeta guardada' }; // token: solo indica que hay tarjeta; la real está en privado/cobro
  await DB.escribir(env, `negocios/glow/pagos/${p.id}`, p);
  await DB.escribir(env, `negocios/${n.id}`, { cobro: c, ...(n.estado === 'pausado' && concepto === 'mensualidad' ? { estado: 'activo' } : {}) });
  await VEN.pago(env, n, p);
  await CO.enviar(env, { para: [await CO.delDueno(env, n), env.CORREO_GLOW].filter(Boolean), ...CO.pagoGlow({ ...n, cobro: c }, p, acepto) }).catch(e => console.error('correo', e.message));
  if (n.tel) await outbox(env, `negocios/${n.id}/outbox`, { tid: n.id, canal: 'WhatsApp', para: 'dueno', tipo: 'Comprobante Glow', tel: n.tel, texto: textoComprobante({ ...n, cobro: c }, p), estado: 'pendiente', fecha });
  return p;
}

/** Aviso (webhook) de Tilopay al terminar un pago de un negocio a Glow: /cobros/aviso?tid=... */
export async function aviso(req, env) {
  const url = new URL(req.url); const cuerpo = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const tid = url.searchParams.get('tid') || cuerpo.tid || '';
  if (!/^[\w-]{3,40}$/.test(tid)) return new Response('faltan datos', { status: 400 });
  const [n, todas] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.leer(env, `negocios/${tid}/privado/cobroPendiente`)]);
  if (!n || !todas?.orden) return new Response('sin orden', { status: 404 });
  let v = null, pend = null; // la última orden y, si no está pagada, las anteriores que quedaron abiertas
  for (const o of PF.conPrevias(todas).filter(o => o.via !== 'yappy')) { const x = await pfConsultar(env, o.orden); if (x.aprobada && (TP.montoCuadra(x.monto, esperado(n, o.concepto)) || TP.montoCuadra(x.monto, o.monto))) { v = x; pend = o; break; } }
  if (!v) return new Response('no aprobada', { status: 402 });
  if (await DB.yaProcesado(env, 'tp_' + pend.orden)) return new Response('ok'); // el mismo pago dos veces no registra dos pagos
  const p = await registrar(env, n, { concepto: pend.concepto, monto: v.monto, metodo: 'Tilopay', codOper: v.id || pend.orden, guardar: false, acepto: pend.acepto || null }); // la tarjeta guardada (crd) solo llega con el regreso del cliente: ahí se activa el cobro automático
  return new Response(JSON.stringify({ ok: true, pago: p.id }), { headers: { 'content-type': 'application/json' } });
}

/** Días entre dos fechas AAAA-MM-DD. */
export const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
/** Mensajes de la prueba gratis de 15 días: día 3 (¿compartiste tu link?), día 12 (tus números) y día 14 (termina mañana). */
export function mensajePrueba(n, faltan, numeros = {}) {
  const link = `https://somosglowapp.com/${n.slug}`; const P = PRECIOS[n.plan] ?? 49;
  if (faltan === 12) return { clave: 'p3', texto: `Hola 👋 ¿Ya compartiste tu link de citas? Ponlo en tu Instagram, en tu estado de WhatsApp y mándaselo a tus clientes: ${link}
Entre más lo compartas, más citas te llegan solas. Si necesitas ayuda, responde aquí.` };
  if (faltan === 3) return { clave: 'p12', texto: `📊 Tu prueba de Glow en números:
• ${numeros.citas || 0} citas reservadas solas
• ${numeros.app || 0} desde tu link, sin que tuvieras que contestar
• ${numeros.abonos ? '$' + numeros.abonos.toFixed(2) + ' en abonos cobrados' : 'Recordatorios enviados antes de cada cita'}
${n.cobro?.auto ? `Tu prueba termina en 3 días. Ese día se cobra tu primer mes ($${montoMensual(n)}) a tu tarjeta guardada. Si no quieres seguir, cancela antes en tu panel → Mi plan Glow y no se te cobra.` : `Tu prueba termina en 3 días. Para seguir sin interrupción, deja tu tarjeta en tu panel → Mi plan Glow ($${P}/mes, sin permanencia).`}` };
  if (faltan === 1) return { clave: 'p14', texto: `⏰ Tu prueba gratis de Glow termina mañana. ${n.cobro?.auto ? `Mañana se cobra tu primer mes ($${montoMensual(n)}) a tu tarjeta guardada; no tienes que hacer nada. Si no quieres seguir, cancela hoy en Mi plan Glow.` : `Deja tu tarjeta en tu panel → Mi plan Glow para que tus clientes sigan reservando sin parar.`}` };
  return null;
}
/** Creó su app pero no activó la prueba: día 1, 3 y 7. Después no se insiste más. */
export function mensajeActivar(n, faltan) {
  const base = { 14: ['a1', `Tu app de ${n.nombre} está lista. Falta un paso`, 'Tus servicios y tu página ya están creados. Para que tus clientes puedan reservar, falta verificar tu tarjeta con $1, que se descuenta de tu primer mes.\n\nHoy no se cobra tu plan y cancelas cuando quieras.'],
    12: ['a3', `¿Te ayudamos a terminar tu app de ${n.nombre}?`, 'Vimos que creaste tu app y todavía no recibe reservas. Si te trabaste en algo o tienes una duda, responde este correo y te ayudamos gratis.\n\nSi solo falta activarla, es verificar tu tarjeta con $1 en Mi plan Glow.'],
    8: ['a7', `Tu app de ${n.nombre} sigue guardada`, 'No perdiste nada: tus servicios, tu equipo y tu página siguen listos. Cuando quieras abrirla a tus clientes, la activas en un minuto.\n\nEste es nuestro último recordatorio.'] }[faltan];
  return base ? { clave: base[0], asunto: base[1], texto: base[2] } : null;
}
async function avisosPrueba(env, negocios, hoy) {
  // sin activar: solo por correo, y solo cuando Wander lo encienda (AVISO_ACTIVACION = "1")
  if (env.AVISO_ACTIVACION === '1') for (const n of negocios.filter(x => !x.demo && x.cobro?.prueba && faltaTarjeta(x) && x.estado !== 'pausado')) {
    const m = mensajeActivar(n, diasEntre(hoy, n.cobro.prueba)); if (!m || n.cobro.avisosPrueba?.[m.clave]) continue;
    if (await CO.enviar(env, { para: await CO.delDueno(env, n), asunto: m.asunto, html: CO.avisoHTML({ titulo: m.asunto, texto: m.texto, boton: 'Activar mi app', link: `https://somosglowapp.com/plataforma/?nube=1#/s/${n.slug}/panel/plan` }) }).catch(() => false))
      await DB.escribir(env, `negocios/${n.id}`, { cobro: { ...n.cobro, avisosPrueba: { ...(n.cobro.avisosPrueba || {}), [m.clave]: hoy } } });
  }
  for (const n of negocios.filter(x => !x.demo && x.cobro?.prueba && !x.cobro?.pagos && !faltaTarjeta(x) && !x.cobro?.cancelada && x.estado !== 'pausado')) {
    const faltan = diasEntre(hoy, n.cobro.prueba); if (![12, 3, 1].includes(faltan)) continue;
    let numeros = {};
    if (faltan === 3) { const bs = await DB.lista(env, `negocios/${n.id}/bookings`).catch(() => []); numeros = { citas: bs.length, app: bs.filter(b => b.origen === 'app').length, abonos: bs.reduce((a, b) => a + (b.pago?.enLinea ? Number(b.pago?.pagado || 0) : 0), 0) }; }
    const m = mensajePrueba(n, faltan, numeros); if (!m || n.cobro?.avisosPrueba?.[m.clave]) continue;
    // también por correo: el dueño tiene que enterarse antes de que se le cobre, aunque WhatsApp no esté conectado
    await CO.enviar(env, { para: await CO.delDueno(env, n), asunto: { p3: '¿Ya compartiste tu link de citas?', p12: 'Tu prueba de Glow termina en 3 días', p14: 'Tu prueba de Glow termina mañana' }[m.clave], html: CO.avisoHTML({ titulo: n.nombre, texto: m.texto, link: `https://somosglowapp.com/plataforma/?nube=1#/s/${n.slug}/panel/plan` }) }).catch(e => console.error('correo', e.message));
    if (n.tel) await outbox(env, `negocios/${n.id}/outbox`, { tid: n.id, canal: 'WhatsApp', para: 'dueno', tipo: 'Prueba Glow', tel: n.tel, texto: m.texto, estado: 'pendiente', fecha: DB.ahoraPA() });
    await DB.escribir(env, `negocios/${n.id}`, { cobro: { ...n.cobro, avisosPrueba: { ...(n.cobro.avisosPrueba || {}), [m.clave]: hoy } } });
  }
}

/** Llave única de un cobro automático: cambia cuando se paga (avanza la fecha) o cuando se rechaza (sube el intento). */
export const claveCobro = n => `cobro_${n.id}_${n.cobro?.proximo || ''}_${n.cobro?.fallos || 0}`;
/** Corre cada día a las 8 a. m. de Panamá. */
export async function cobrosDelDia(env) {
  const hoy = DB.hoyPA(); const real = env.COBRO_REAL === '1'; const negocios = await DB.lista(env, 'negocios');
  const fallos = [];
  await avisosPrueba(env, negocios, hoy).catch(e => console.error('prueba', e.message));
  await avisosMes(env, negocios, hoy).catch(e => console.error('avisos mes', e.message));
  // Suscripción cancelada: al terminar el mes pagado se pausa la reserva en línea (sin cobrar) y se le avisa al dueño una vez.
  for (const n of negocios.filter(x => terminaSuscripcion(x, hoy))) {
    if (!real) { console.log(`[ensayo] ${n.nombre}: terminaría su suscripción cancelada`); continue; }
    await DB.escribir(env, `negocios/${n.id}`, { estado: 'pausado', cobro: { ...n.cobro, terminada: hoy } });
    if (n.tel) await outbox(env, `negocios/${n.id}/outbox`, { tid: n.id, canal: 'WhatsApp', para: 'dueno', tipo: 'Suscripción terminada', tel: n.tel, texto: `Hola, ${n.nombre}. Tu suscripción a Glow terminó hoy y pausamos tu reserva en línea. Tus clientes, citas y ventas quedan guardados 90 días: para volver, entra a Mi plan Glow y suscríbete de nuevo. ¡Gracias por usar Glow! 🧡`, estado: 'pendiente', fecha: DB.ahoraPA() });
    await outbox(env, 'negocios/glow/outbox', { canal: 'Panel', estado: 'entregado', tipo: 'Suscripción terminada', texto: `${n.nombre} canceló y su mes pagado terminó hoy: app en pausa.`, fecha: DB.ahoraPA() });
  }
  for (const n of negocios.filter(x => tocaCobrar(x, hoy))) {
    const monto = montoMensual(n);
    if (!real) { console.log(`[ensayo cobro] ${n.nombre}: cobraría ${monto} a su tarjeta guardada`); continue; }
    try {
    // Candado: este cobro (negocio + fecha que toca + intento) se hace UNA sola vez. Si una corrida anterior cobró y no pudo guardar el pago,
    // no se vuelve a cobrar: se avisa para revisarlo a mano en Tilopay.
    if (await DB.yaProcesado(env, claveCobro(n))) { await outbox(env, 'negocios/glow/outbox', { canal: 'Panel', estado: 'entregado', tipo: 'Revisar cobro', texto: `${n.nombre}: el cobro de $${monto} del ${dia(n.cobro.proximo)} quedó sin confirmar. Revisa en Tilopay si pasó antes de cobrar de nuevo.`, fecha: DB.ahoraPA() }); fallos.push(`${n.nombre}: cobro sin confirmar, revísalo en Tilopay`); continue; }
    const r = await pfRecurrente(env, { tid: n.id, monto, email: n.email || '' });
    if (r.sinSoporte) { console.log(`[cobro] ${n.nombre}: cobro automático no activado; recibe su link de pago`); await DB.borrarDoc(env, 'procesados/' + encodeURIComponent(claveCobro(n))); continue; }
    if (r.ok) { await registrar(env, n, { concepto: 'mensualidad', monto, metodo: 'Tarjeta (automático)', codOper: r.codOper, guardar: true }); continue; }
    const f = trasFallo(n.cobro, hoy);
    await DB.escribir(env, `negocios/${n.id}`, { cobro: f.cobro, ...(f.pausar ? { estado: 'pausado' } : {}) });
    if (n.tel) await outbox(env, `negocios/${n.id}/outbox`, { tid: n.id, canal: 'WhatsApp', para: 'dueno', tipo: 'Cobro rechazado', tel: n.tel, texto: textoFallo(n, monto, f), estado: 'pendiente', fecha: DB.ahoraPA() });
    await CO.enviar(env, { para: await CO.delDueno(env, n), asunto: 'No pudimos cobrar tu plan de Glow', html: CO.avisoHTML({ titulo: f.pausar ? 'Tu app está en pausa' : 'Tu tarjeta no pasó', texto: textoFallo(n, monto, f).replace(/^⚠️ /, '').replace(/( hazlo aquí:| aquí y se activa al instante, sin iniciar sesión:) https:\S+/, (x, y) => /hazlo/.test(y) ? ' usa el botón. No tienes que iniciar sesión.' : ' con el botón y se activa al instante, sin iniciar sesión.'), boton: `Pagar ${plata(monto)} ahora`, link: linkPago(n) }) }).catch(e => console.error('correo', e.message));
    await outbox(env, 'negocios/glow/outbox', { canal: 'Panel', estado: 'entregado', tipo: 'Cobro rechazado', texto: `${n.nombre}: tarjeta rechazada (${r.mensaje}). Intento ${f.fallos}${f.pausar ? ' · cuenta en pausa' : ''}.`, fecha: DB.ahoraPA() });
    } catch (e) { console.error('cobro', n.id, e.message); fallos.push(`${n.nombre}: ${e.message}`); } // un negocio con problema no frena a los demás
  }
  if (fallos.length) throw new Error(fallos.join(' · ').slice(0, 280));
}
