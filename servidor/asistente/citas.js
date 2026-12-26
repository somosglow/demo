/* Glow · la cita de una persona, desde fuera de su celular.
   Lo usan dos puertas: el chat de WhatsApp (se identifica por el número que escribe) y el link de los avisos
   (se identifica con el id y el código de la cita). Aquí viven las reglas para que las dos hagan exactamente lo mismo. */
import * as DB from './db.js';
import { activo, texto, variables, fechaTxt, hora12 } from './recordatorios.js';
import { flujo, rellenar, valoresWA } from '../../plataforma/js/flujos.js';

const uid = p => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const VIVAS = ['confirmada', 'pendiente'], P = n => `negocios/${n.id}`, ahoraN = n => DB.ahoraEn(DB.tzDe(n));
const linkDe = n => `https://somosglowapp.com/${n.slug}`;
export const cuandoTxt = i => `${fechaTxt(i)} a las ${hora12(i.slice(11, 16))}`;
/** El link de SU cita: lleva el id para encontrarla y el código como llave. */
export const linkCita = (n, b) => `${linkDe(n)}?cita=${encodeURIComponent(b.codigo || '')}&b=${b.id}`;

async function contexto(env, n, b, db = DB) {
  const d = await db.leerVarios(env, [`${P(n)}/clients/${b.cid}`, ...(b.staffId ? [`${P(n)}/staff/${b.staffId}`] : []), ...(b.items || []).map(i => `${P(n)}/services/${i}`)]);
  const servicios = Object.fromEntries((b.items || []).map(i => [i, d[`${P(n)}/services/${i}`]]));
  return { cliente: d[`${P(n)}/clients/${b.cid}`], profesional: d[`${P(n)}/staff/${b.staffId}`], servicios };
}
/** Próximas citas de quien escribe, buscadas por su número (aunque el salón la haya anotado o esté repetido como cliente). */
export async function misCitas(env, n, tel, db = DB) {
  const formas = [...new Set([String(tel), '+' + tel, ...DB.formasTel(tel)])].slice(0, 30);
  let cs = await db.enLista(env, P(n), 'clients', 'tel', formas); if (!cs.length) { const c = await db.clientePorTel(env, n, tel); if (c) cs = [c]; } if (!cs.length) return [];
  const ya = ahoraN(n); const bs = (await db.enLista(env, P(n), 'bookings', 'cid', cs.map(c => c.id))).filter(b => VIVAS.includes(b.estado) && b.inicio >= ya).sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 5);
  return Promise.all(bs.map(async b => { const x = await contexto(env, n, b, db); return { b, vista: { cita_id: b.id, cuando: cuandoTxt(b.inicio), inicio: b.inicio, servicio: Object.values(x.servicios).map(s => s?.nombre).filter(Boolean).join(' + '), servicio_id: b.items?.[0], profesional: x.profesional?.nombre || '', profesional_id: b.staffId, estado: b.estado, ya_confirmo: !!b.confirmo, link: linkCita(n, b) } }; }));
}
const panel = (n, b, tipo, t) => [`${P(n)}/outbox/${uid('p')}`, { tid: n.id, canal: 'Panel', estado: 'entregado', para: 'dueno', tipo, cid: b.cid || null, bid: b.id, texto: t, fecha: ahoraN(n) }];
function equipo(n, b, x, k, t) { const v = variables(n, b, { ...x, link: linkDe(n) }), txt = t || (activo(n, k) ? rellenar(texto(n, k), v) : ''); return b.staffId && txt ? [[`${P(n)}/outbox/${uid('e')}`, { tid: n.id, flujo: k, canal: 'Equipo', estado: 'enviado', para: 'equipo', tipo: flujo(k)?.n || 'Cita', staffId: b.staffId, cid: b.cid || null, bid: b.id, texto: txt, fecha: ahoraN(n) }]] : []; }
/** Se liberó un espacio: avisa a las primeras 3 personas en lista de espera de ese día (igual que la app). */
async function espera(env, n, fecha, db) {
  if (!activo(n, 'espera_libre')) return [];
  const ws = (await db.consulta(env, P(n), 'waitlist', 'fecha', fecha).catch(() => [])).filter(w => !w.avisado && w.tel && w.estado !== 'cancelado').slice(0, 3);
  return ws.flatMap(w => { const v = { negocio: n.nombre, nombre: String(w.nombre || '').split(' ')[0], fecha: fechaTxt(fecha), link: linkDe(n) }, wv = valoresWA('espera_libre', v);
    return [[`${P(n)}/outbox/${uid('w')}`, { tid: n.id, flujo: 'espera_libre', tipo: 'Se liberó un espacio', canal: 'WhatsApp', para: 'espera', tel: w.tel, texto: rellenar(texto(n, 'espera_libre'), v), ...(wv ? { wv } : {}), estado: 'pendiente', fecha: ahoraN(n), origen: 'servidor' }], [`${P(n)}/waitlist/${w.id}`, { avisado: ahoraN(n) }]]; });
}
const tarde = n => `Faltan menos de ${n.cancelHoras ?? 4} horas para la cita: ya no se puede cambiar ni cancelar por aquí. Hay que hablar con el negocio.`;
const cerrada = (n, b) => !VIVAS.includes(b.estado) ? `Esa cita ya está ${b.estado}.` : b.inicio < ahoraN(n) ? 'Esa cita ya pasó.' : '';

export async function confirmar(env, n, b, via, db = DB) {
  const no = cerrada(n, b); if (no) return { error: no }; if (b.estado === 'pendiente') return { error: 'La cita espera su abono. Se confirma cuando se pague desde el link.' };
  if (!b.confirmo) { const x = await contexto(env, n, b, db); await db.escribirLote(env, [[`${P(n)}/bookings/${b.id}`, { confirmo: ahoraN(n) }], panel(n, b, 'Confirmó', `✅ ${x.cliente?.nombre || 'Un cliente'} confirmó su cita del ${cuandoTxt(b.inicio)} (${via}).`)]); }
  return { ok: true, cuando: cuandoTxt(b.inicio) };
}
export async function cancelar(env, n, b, via, db = DB) {
  if (b.estado === 'cancelada') return { ok: true, ya: true }; const no = cerrada(n, b); if (no) return { error: no }; if (DB.dentroDeVentana(n, b.inicio, ahoraN(n))) return { error: tarde(n), tarde: true };
  const x = await contexto(env, n, b, db);
  if (b.grupo) for (const o of (await db.consulta(env, P(n), 'bookings', 'grupo', b.grupo)).filter(o => o.id !== b.id && VIVAS.includes(o.estado))) await db.escribirLote(env, [[`${P(n)}/bookings/${o.id}`, { estado: 'cancelada', nota: 'Cancelada por el cliente', t_cancelada: ahoraN(n) }], [`${P(n)}/ocupado/${o.id}`, { estado: 'cancelada' }], ...equipo(n, o, await contexto(env, n, o, db), 'cancelacion_equipo')]); // la visita completa
  await db.escribirLote(env, [[`${P(n)}/bookings/${b.id}`, { estado: 'cancelada', nota: 'Cancelada por el cliente', t_cancelada: ahoraN(n) }], [`${P(n)}/ocupado/${b.id}`, { estado: 'cancelada' }],
    panel(n, b, 'Canceló', `❌ ${x.cliente?.nombre || 'Un cliente'} canceló su cita del ${cuandoTxt(b.inicio)} (${via}).`), ...equipo(n, b, x, 'cancelacion_equipo'), ...(await espera(env, n, b.inicio.slice(0, 10), db))]);
  return { ok: true, cancelada: cuandoTxt(b.inicio) };
}
/** Cambia la hora conservando todo lo demás (servicios, abono, notas). Los recordatorios se vuelven a programar para la hora nueva. */
export async function mover(env, n, b, { inicio, staffId }, via, db = DB) {
  const no = cerrada(n, b); if (no) return { error: no }; if (DB.dentroDeVentana(n, b.inicio, ahoraN(n))) return { error: tarde(n), tarde: true };
  if (b.grupo) return { error: 'Esa visita tiene varios servicios con distintas personas. Para cambiar la hora hay que hablar con el negocio.' };
  inicio = String(inicio || '').slice(0, 16); if (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(inicio)) return { error: 'Falta el día o la hora.' };
  const libres = (await db.horasLibres(env, n.id, b.items?.[0], inicio.slice(0, 10), staffId || undefined, { dur: b.dur, excl: b.id })).filter(h => h.hora === inicio.slice(11));
  const h = libres.find(h => h.profesional_id === (staffId || b.staffId)) || (staffId ? null : libres[0]); if (!h) return { error: 'Esa hora ya no está libre. Ofrece otras.' };
  if (!(await db.apartarHora(env, n.id, { id: b.id, staffId: h.profesional_id, inicio, dur: b.dur || 30, excl: b.id }))) return { error: 'Esa hora se acaba de ocupar. Ofrece otras.' };
  const nb = { ...b, inicio, staffId: h.profesional_id }, x = await contexto(env, n, nb, db), quien = x.cliente?.nombre || 'Un cliente', t = `🔁 ${quien} cambió su cita: del ${cuandoTxt(b.inicio)} al ${cuandoTxt(inicio)} con ${x.profesional?.nombre || 'su profesional'}`;
  await db.escribirLote(env, [[`${P(n)}/bookings/${b.id}`, { inicio, staffId: nb.staffId, auto: {}, avisos: {}, confirmo: '', cambios: [...(b.cambios || []), { de: b.inicio, a: inicio, via, fecha: ahoraN(n) }].slice(-10) }], [`${P(n)}/ocupado/${b.id}`, { inicio, staffId: nb.staffId, estado: b.estado }],
    panel(n, b, 'Cambió su hora', `${t} (${via}).`), ...equipo(n, nb, x, 'nueva_cita_equipo', t + '.'), ...(b.staffId && b.staffId !== nb.staffId ? equipo(n, b, x, 'cancelacion_equipo') : []), ...(b.inicio.slice(0, 10) !== inicio.slice(0, 10) ? await espera(env, n, b.inicio.slice(0, 10), db) : [])]);
  return { ok: true, cuando: cuandoTxt(inicio), profesional: x.profesional?.nombre || '', cita: nb };
}

/** POST /citas/mia { tid, bid, codigo, accion: ver|confirmar|cancelar|mover|llegue, inicio, staffId }: abre la cita del link en cualquier celular. Nunca devuelve el teléfono ni el apellido. */
export async function mia(req, env, db = DB) {
  const r = (o, st = 200) => ({ o, st, tid: o.ok ? d.tid : '' }); const d = await req.json().catch(() => ({})), ID = /^[\w-]{2,60}$/;
  if (!ID.test(d.tid || '') || !ID.test(d.bid || '') || !/^[\w-]{4,20}$/.test(d.codigo || '')) return r({ error: 'faltan datos' }, 400);
  const [n, b] = await Promise.all([db.leer(env, `negocios/${d.tid}`), db.leer(env, `negocios/${d.tid}/bookings/${d.bid}`)]);
  if (!n || !b || String(b.codigo || '').toUpperCase() !== d.codigo.toUpperCase()) return r({ error: 'No encontramos esa cita.' }, 404);
  n.id = d.tid; b.id = d.bid; let s = {};
  if (d.accion === 'confirmar') s = await confirmar(env, n, b, 'desde el link', db); else if (d.accion === 'cancelar') s = await cancelar(env, n, b, 'desde el link', db); else if (d.accion === 'mover') s = await mover(env, n, b, d, 'desde el link', db);
  else if (d.accion === 'llegue') { if (b.estado !== 'confirmada' || b.inicio.slice(0, 10) !== ahoraN(n).slice(0, 10)) s = { error: 'Eso se marca el día de tu cita.' }; else { const x = await contexto(env, n, b, db); await db.escribirLote(env, [[`${P(n)}/bookings/${b.id}`, { estado: 'llegó', 't_llegó': ahoraN(n) }], [`${P(n)}/ocupado/${b.id}`, { estado: 'llegó' }], panel(n, b, 'Llegada', `👋 ${x.cliente?.nombre || 'Un cliente'} llegó a su cita (${hora12(b.inicio.slice(11, 16))}).`)]); } }
  if (s.error) return r({ error: s.error, tarde: !!s.tarde }, 409);
  const v = s.cita || (await db.leer(env, `negocios/${d.tid}/bookings/${d.bid}`)) || b, c = await db.leer(env, `negocios/${d.tid}/clients/${b.cid}`).catch(() => null);
  return r({ ok: true, nombre: String(c?.nombre || '').split(' ')[0], cita: { id: b.id, tid: d.tid, cid: v.cid || 'x', codigo: v.codigo, inicio: v.inicio, dur: v.dur || 30, estado: v.estado, staffId: v.staffId || null, items: v.items || [], extras: (v.extras || []).filter(e => typeof e === 'string'), sucursal: v.sucursal || 'principal', confirmo: v.confirmo || '', pago: { deposito: +v.pago?.deposito || 0, pagado: +v.pago?.pagado || 0, pendiente: !!v.pago?.pendiente } } });
}

/* ---------- lo que la IA puede hacer por el chat ---------- */
const T = (name, description, properties = {}, required = []) => ({ name, description, input_schema: { type: 'object', properties, required } }), txt = d => ({ type: 'string', ...(d ? { description: d } : {}) });
export const HERR_CITAS = [
  T('mis_citas', 'Próximas citas de la persona que escribe, con su cita_id. Úsala siempre antes de confirmar, cambiar o cancelar.'),
  T('confirmar_cita', 'Marca que la persona sí va a asistir.', { cita_id: txt() }, ['cita_id']),
  T('horas_libres', 'Horas disponibles un día. Para cambiar una cita pasa cita_id; para una nueva, servicio_id. Si la persona pidió una hora exacta, pasa también hora: dice si está libre u ocupada y las más cercanas.', { fecha: txt('AAAA-MM-DD'), hora: txt('HH:MM en 24 horas, si pidió una hora exacta'), servicio_id: txt(), cita_id: txt(), profesional_id: txt('Solo si pide a alguien en particular') }, ['fecha']),
  T('cambiar_cita', 'Mueve la cita a otra hora. Solo después de que la persona escogió día y hora.', { cita_id: txt(), inicio: txt('AAAA-MM-DDTHH:MM'), profesional_id: txt() }, ['cita_id', 'inicio']),
  T('cancelar_cita', 'Cancela la cita. Solo si la persona confirmó que quiere cancelarla (no basta con "no puedo ir": puede querer otra hora).', { cita_id: txt() }, ['cita_id']),
  T('ver_servicios', 'Servicios del negocio con precio y duración.'),
  T('agendar_cita', 'Agenda una cita nueva. Solo después de resumir servicio, día, hora y profesional y recibir un sí.', { servicio_id: txt(), profesional_id: txt(), inicio: txt('AAAA-MM-DDTHH:MM'), nombre: txt() }, ['servicio_id', 'profesional_id', 'inicio', 'nombre']),
  T('avisar_negocio', 'Deja un recado en el panel del negocio: llega tarde, una pregunta, una queja o quiere hablar con alguien.', { recado: txt('Corto y fiel a lo que dijo') }, ['recado']),
];
const CON_IA = ['Pro', 'Business', 'Negocio'];
/** Agendar por chat es parte del plan Pro; confirmar, cambiar y cancelar lo tienen todos. Con abono obligatorio se reserva desde el link, donde se paga. */
export const agendaPorChat = n => CON_IA.includes(n.plan) && n.asistente?.activo !== false && !(n.deposito?.activo && n.deposito?.modo === 'obligatorio');
export async function usarCitas(env, n, tel, nombre, inp, { quien = '', db = DB } = {}) {
  const una = async () => (await misCitas(env, n, tel, db)).find(x => x.b.id === inp.cita_id)?.b, ajena = { error: 'No encuentro esa cita de esta persona. Llama mis_citas primero.' }, via = 'por WhatsApp';
  if (nombre === 'mis_citas') { const l = (await misCitas(env, n, tel, db)).map(x => x.vista); return l.length ? l : { nota: 'No tiene citas próximas con este número.' }; }
  if (nombre === 'confirmar_cita') { const b = await una(); return b ? confirmar(env, n, b, via, db) : ajena; }
  if (nombre === 'cancelar_cita') { const b = await una(); return b ? cancelar(env, n, b, via, db) : ajena; }
  if (nombre === 'cambiar_cita') { const b = await una(); if (!b) return ajena; const { cita, ...r } = await mover(env, n, b, { inicio: inp.inicio, staffId: inp.profesional_id }, via, db); return r; }
  if (nombre === 'horas_libres') {
    if (!/^20\d\d-\d\d-\d\d$/.test(inp.fecha || '')) return { error: 'La fecha va como AAAA-MM-DD.' }; 
    const cierre = (n.cierres || []).find(c => c.fecha === inp.fecha); if (cierre) return { fecha: fechaTxt(inp.fecha), cerrado: true, nota: `Ese día el negocio está cerrado${cierre.motivo ? ` (${String(cierre.motivo).slice(0, 40)})` : ''}. Díselo y ofrece otro día.` }; let l;
    if (inp.cita_id) { const b = await una(); if (!b) return ajena; l = await db.horasLibres(env, n.id, b.items?.[0], inp.fecha, inp.profesional_id, { dur: b.dur, excl: b.id }); const suyas = l.filter(h => h.profesional_id === b.staffId); if (suyas.length) l = suyas; }
    else l = await db.horasLibres(env, n.id, inp.servicio_id, inp.fecha, inp.profesional_id);
    /* cada hora una sola vez, con todos los que la tienen libre: así la IA puede decir con quién o preguntar a quién prefiere */
    const por = new Map(); for (const h of l) { if (!por.has(h.hora)) por.set(h.hora, { hora: h.hora, se_dice: hora12(h.hora), con: [] }); por.get(h.hora).con.push({ profesional_id: h.profesional_id, profesional: h.profesional }); }
    const hs = [...por.values()].sort((a, b) => a.hora.localeCompare(b.hora)), dia = fechaTxt(inp.fecha);
    if (/^\d{1,2}:\d\d$/.test(inp.hora || '')) {
      const pide = inp.hora.padStart(5, '0'), min = x => +x.slice(0, 2) * 60 + +x.slice(3); if (por.has(pide)) return { fecha: dia, disponible: true, ...por.get(pide) };
      const cerca = [...hs].sort((a, b) => Math.abs(min(a.hora) - min(pide)) - Math.abs(min(b.hora) - min(pide))).slice(0, 3).sort((a, b) => a.hora.localeCompare(b.hora));
      return { fecha: dia, hora: hora12(pide), disponible: false, nota: cerca.length ? 'Dile claro que a esa hora no hay disponibilidad y ofrécele las más cercanas.' : 'Dile claro que ese día no hay espacio y pregúntale por otro día.', mas_cercanas: cerca };
    }
    const paso = Math.max(1, Math.ceil(hs.length / 24)); return hs.length ? { fecha: dia, horas: hs.filter((_, i) => i % paso === 0) } : { fecha: dia, nota: 'Ese día no hay espacio. Prueba otro.' };
  }
  if (nombre === 'ver_servicios') return db.servicios(env, n.id, n);
  if (nombre === 'agendar_cita') {
    if (!agendaPorChat(n)) return { error: `Aquí las citas nuevas se reservan desde el link: ${linkDe(n)}` };
    const r = await db.crearCita(env, n, { servicio_id: inp.servicio_id, profesional_id: inp.profesional_id, inicio: String(inp.inicio || '').slice(0, 16), nombre: String(inp.nombre || quien).slice(0, 60), telefono: '+' + tel, origen: 'whatsapp', nota: 'Agendada por WhatsApp' });
    return r.ok ? { ok: true, cuando: cuandoTxt(inp.inicio), codigo: r.codigo, link: linkCita(n, { codigo: r.codigo, id: r.cita_id }) } : r;
  }
  if (nombre === 'avisar_negocio') { await db.escribirLote(env, [[`${P(n)}/outbox/${uid('r')}`, { tid: n.id, canal: 'Panel', estado: 'entregado', para: 'dueno', tipo: 'Recado de un cliente', texto: `💬 ${quien || 'Un cliente'} (+${tel}) escribió por WhatsApp: ${String(inp.recado || '').slice(0, 300)}`, fecha: ahoraN(n) }]]); return { ok: true, nota: 'El recado quedó en el panel del negocio.' }; }
  return { error: 'herramienta desconocida' };
}
/** Próximos días con su fecha exacta, para que la IA no se equivoque con "el sábado" o "mañana". */
/** Días próximos en que el local cierra temprano o no abre, para que el asistente no prometa de más. */
export const temprano = n => { const h = ahoraN(n).slice(0, 10), v = l => (l || []).filter(c => c.fecha >= h).slice(0, 5); return [...v(n.temprano).map(c => ` El ${fechaTxt(c.fecha)} cierra a las ${hora12(c.hasta)}.`), ...v(n.cierres).map(c => ` El ${fechaTxt(c.fecha)} no abre.`)].join(''); };
export const calendario = n => { const h = ahoraN(n).slice(0, 10); return Array.from({ length: 10 }, (_, i) => { const d = new Date(Date.parse(h + 'T12:00Z') + i * 864e5).toISOString().slice(0, 10); return `${i === 0 ? 'hoy ' : i === 1 ? 'mañana ' : ''}${fechaTxt(d)} = ${d}`; }).join('; '); };
