/* Glow · Cobro automático de mensualidades con PagueloFacil.
   1) El negocio paga su primer mes (o la instalación) en la página segura de PagueloFacil y marca "guardar mi tarjeta".
   2) PagueloFacil avisa a /cobros/aviso. No confiamos en el aviso: consultamos la operación en PagueloFacil y,
      si está aprobada, registramos el pago, guardamos el código de operación (codOper) para cobrar los meses siguientes
      y mandamos el comprobante por WhatsApp. Glow nunca ve ni guarda el número de la tarjeta.
   3) Cada día a las 8 a. m. (Panamá) cobramos a los negocios con cobro automático cuya fecha ya llegó.
      Si la tarjeta falla: aviso al dueño y reintento a los 3 días y a los 5 días; al tercer fallo la cuenta se pausa
      (las reservas en línea se detienen, los datos se guardan) hasta que pague.
   Mientras COBRO_REAL no sea "1" todo es un ensayo: calcula y registra en el log, pero no cobra.

   El primer pago se hace con el Enlace de Pago (pagos.js → /cobros/enlace). Credenciales: CCLW y Access Token API,
   distintas para pruebas (sandbox) y producción. Antes de COBRO_REAL=1: probar pfRecurrente en el sandbox. */
import * as DB from './db.js';
import * as PF from './pagos.js';

/* ---------- Lógica pura (probada en cobros.test.mjs) ---------- */
export const PRECIOS = { Personal: 25, 'Básico': 49, Pro: 79, Business: 119 };
export const PROMO = { pct: 25, planes: ['Pro', 'Business'], hasta: '2027-02-28' };
export const INSTALACION = { propia: 0, express: 99, completa: 249 };
/** Instalación que le falta pagar a un negocio (0 si ya la pagó o si no pidió instalación). */
export const cuotaInstalacion = n => n.cobro?.instPagada ? 0 : (INSTALACION[n.cobro?.inst || 'completa'] ?? INSTALACION.completa);
/** Lo que se espera cobrar por concepto (para verificar el monto que aprobó PagueloFacil). */
export const esperado = (n, concepto) => concepto === 'instalacion' ? cuotaInstalacion(n) : montoMensual(n);
export const DIAS_REINTENTO = [3, 2]; // primer reintento a los 3 días, segundo 2 días después (día 5)

export const sumarDias = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Mensualidad que toca: el primer mes pagado de Pro y Business lleva el descuento de lanzamiento. */
export function montoMensual(n) {
  const c = n.cobro || {}; const base = PRECIOS[n.plan] ?? 49;
  if (!c.pagos && PROMO.planes.includes(n.plan) && String(n.creado || '').slice(0, 10) <= PROMO.hasta) return Math.round(base * (100 - PROMO.pct) / 100);
  return base;
}
/** ¿Hoy toca cobrarle a este negocio? */
export function tocaCobrar(n, hoy) {
  const c = n.cobro || {};
  if (!c.auto || !c.token || !c.proximo || n.demo) return false;
  if (n.estado === 'pausado' && !c.fallos) return false;
  if (c.reintento) return c.reintento <= hoy;
  return c.proximo <= hoy;
}
/** Cambios al cobro después de un pago aprobado. La fecha sigue desde la fecha que tocaba, no desde hoy. */
export function trasPago(c, hoy) {
  const base = c.proximo && c.proximo > hoy ? c.proximo : (c.proximo || hoy);
  return { ...c, pagos: (c.pagos || 0) + 1, proximo: sumarDias(base, 30), fallos: 0, reintento: null, ultimoPago: hoy };
}
/** Cambios después de un cobro rechazado: reintento o pausa al tercer fallo. */
export function trasFallo(c, hoy) {
  const fallos = (c.fallos || 0) + 1;
  if (fallos > DIAS_REINTENTO.length) return { cobro: { ...c, fallos, reintento: null }, pausar: true, fallos };
  return { cobro: { ...c, fallos, reintento: sumarDias(hoy, DIAS_REINTENTO[fallos - 1]) }, pausar: false, fallos };
}
const plata = n => '$' + Number(n).toFixed(2).replace(/\.00$/, '');
export function textoComprobante(n, p) {
  return `✅ Comprobante de pago Glow\nNegocio: ${n.nombre}\nConcepto: ${p.concepto === 'instalacion' ? 'Instalación' : 'Mensualidad plan ' + n.plan}\nMonto: ${plata(p.monto)}\nMétodo: ${p.metodo}\nFecha: ${p.fecha.slice(0, 10)}\nN.º ${p.id.toUpperCase()}\nPróximo cobro: ${n.cobro?.proximo || '-'}\n(Este comprobante no es una factura fiscal.)`;
}
export function textoFallo(n, monto, r) {
  return r.pausar
    ? `⚠️ No pudimos cobrar la mensualidad de Glow (${plata(monto)}) por tercera vez. Tu app quedó en pausa: tus clientes no pueden reservar en línea. Tus datos están guardados. Paga desde tu panel (Mi plan Glow) y se activa al instante.`
    : `⚠️ No pudimos cobrar la mensualidad de Glow (${plata(monto)}) a tu tarjeta. Lo intentamos de nuevo el ${r.cobro.reintento}. Si cambiaste de tarjeta, actualízala en tu panel, en Mi plan Glow.`;
}

/* ---------- PagueloFacil ---------- */
const credGlow = env => ({ cclw: env.PF_CCLW, token: env.PF_TOKEN, entorno: env.PF_ENTORNO === 'produccion' ? 'produccion' : 'sandbox' });
/** Cobra de nuevo a la tarjeta de una operación anterior (codOper). Devuelve { ok, codOper, mensaje }.
    Ruta según API-Transacciones de PagueloFacil (Tokenización: /rest/processTx/RECURRENT). Confirmar en el sandbox antes de COBRO_REAL=1. */
export async function pfRecurrente(env, { codOper, monto, concepto, descripcion, email = '', telefono = '' }) {
  const r = await fetch(`${PF.base(credGlow(env).entorno).api}/rest/processTx/RECURRENT`, { method: 'POST', headers: { authorization: env.PF_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({ cclw: env.PF_CCLW, amount: Number(PF.dinero(monto)), taxAmount: 0, email, phone: telefono, concept: concepto, description: descripcion, codOper }) });
  const j = await r.json().catch(() => ({}));
  const ok = r.ok && (j.success === true || j.data?.status === 1 || j.headerStatus?.code === 200);
  return { ok, codOper: j.data?.codOper || codOper, mensaje: j.data?.messageSys || j.message || String(r.status) };
}
/** Consulta una operación para no confiar en lo que llega al aviso. Devuelve { aprobada, monto, codOper }. */
export const pfConsultar = (env, codOper) => PF.consultar(credGlow(env), codOper);

/* ---------- Escritura en Firestore ---------- */
const uid = p => p + Math.random().toString(36).slice(2, 10);
const outbox = (env, ruta, m) => { const id = uid('o'); return DB.escribir(env, `${ruta}/${id}`, { ...m, id }); };
export async function registrar(env, n, { concepto, monto, metodo, codOper, guardar }) {
  const hoy = DB.hoyPA(); const fecha = DB.ahoraPA();
  const p = { id: uid('pg'), tid: n.id, concepto, monto, metodo, nota: codOper ? 'PagueloFacil ' + codOper : '', fecha };
  let c = n.cobro || {};
  if (concepto === 'instalacion') c = { ...c, instPagada: c.instPagada || fecha };
  else c = trasPago(c, hoy);
  if (guardar && codOper) c = { ...c, auto: true, token: codOper };
  await DB.escribir(env, `negocios/glow/pagos/${p.id}`, p);
  await DB.escribir(env, `negocios/${n.id}`, { cobro: c, ...(n.estado === 'pausado' && concepto === 'mensualidad' ? { estado: 'activo' } : {}) });
  if (n.tel) await outbox(env, `negocios/${n.id}/outbox`, { tid: n.id, canal: 'WhatsApp', para: 'dueno', tipo: 'Comprobante Glow', tel: n.tel, texto: textoComprobante({ ...n, cobro: c }, p), estado: 'pendiente', fecha });
  return p;
}

/** Aviso de PagueloFacil al terminar un pago: /cobros/aviso?tid=...&c=instalacion|mensualidad&guardar=1&codOper=... */
export async function aviso(req, env) {
  const url = new URL(req.url); const cuerpo = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const tid = url.searchParams.get('tid') || cuerpo.tid; const codOper = url.searchParams.get('codOper') || cuerpo.codOper || cuerpo.CodOper;
  if (!tid || !codOper || !/^[\w-]{4,80}$/.test(codOper)) return new Response('faltan datos', { status: 400 });
  const n = await DB.leer(env, `negocios/${tid}`); if (!n) return new Response('negocio', { status: 404 });
  const v = await pfConsultar(env, codOper); if (!v.aprobada) return new Response('no aprobada', { status: 402 });
  if (await DB.yaProcesado(env, 'pf_' + codOper)) return new Response('ok'); // el mismo aviso dos veces no registra dos pagos
  const concepto = url.searchParams.get('c') === 'instalacion' ? 'instalacion' : 'mensualidad';
  const p = await registrar(env, n, { concepto, monto: v.monto, metodo: 'Tarjeta', codOper, guardar: url.searchParams.get('guardar') === '1' });
  return new Response(JSON.stringify({ ok: true, pago: p.id }), { headers: { 'content-type': 'application/json' } });
}

/** Corre cada día a las 8 a. m. de Panamá. */
export async function cobrosDelDia(env) {
  const hoy = DB.hoyPA(); const real = env.COBRO_REAL === '1'; const negocios = await DB.lista(env, 'negocios');
  for (const n of negocios.filter(x => tocaCobrar(x, hoy))) {
    const monto = montoMensual(n);
    if (!real) { console.log(`[ensayo cobro] ${n.nombre}: cobraría ${monto} a la operación ${n.cobro.token}`); continue; }
    const r = await pfRecurrente(env, { codOper: n.cobro.token, monto, concepto: 'Mensualidad Glow', descripcion: `Plan ${n.plan} · ${n.nombre}`, email: n.email || '', telefono: n.tel || '' });
    if (r.ok) { await registrar(env, n, { concepto: 'mensualidad', monto, metodo: 'Tarjeta (automático)', codOper: r.codOper, guardar: true }); continue; }
    const f = trasFallo(n.cobro, hoy);
    await DB.escribir(env, `negocios/${n.id}`, { cobro: f.cobro, ...(f.pausar ? { estado: 'pausado' } : {}) });
    if (n.tel) await outbox(env, `negocios/${n.id}/outbox`, { tid: n.id, canal: 'WhatsApp', para: 'dueno', tipo: 'Cobro rechazado', tel: n.tel, texto: textoFallo(n, monto, f), estado: 'pendiente', fecha: DB.ahoraPA() });
    await outbox(env, 'negocios/glow/outbox', { canal: 'Panel', estado: 'entregado', tipo: 'Cobro rechazado', texto: `${n.nombre}: tarjeta rechazada (${r.mensaje}). Intento ${f.fallos}${f.pausar ? ' · cuenta en pausa' : ''}.`, fecha: DB.ahoraPA() });
  }
}
