/* Glow — asistente que agenda por WhatsApp, Instagram y Facebook (plan Pro).
   En la demo, el cerebro entiende el mensaje con reglas y usa las MISMAS acciones que usará la IA real en el servidor
   (ver servidor/asistente): ver servicios, buscar horas libres, crear, cambiar y cancelar citas, y pasar a una persona.
   Cada conversación se guarda en la colección "chats" del negocio. */
import * as S from './store.js';

export const CANALES = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook' };
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ:$ ]/g, ' ').replace(/\s+/g, ' ').trim();
const nombreCorto = n => String(n || '').split(' ')[0];

export const esPro = t => ['Pro', 'Business', 'Negocio'].includes(t?.plan);
export const config = t => ({ activo: true, nombre: 'Glow', tono: 'cercano', instrucciones: '', ...(t.asistente || {}) });

/* ---------- acciones (las mismas "herramientas" que usa la IA del servidor) ---------- */
export const acciones = {
  servicios: tid => S.agendables(tid).filter(s => s.activo !== false),
  profesionales: tid => S.staff(tid),
  horasLibres: (tid, items, fecha, staffId = null) => S.slots(tid, items, staffId, fecha, 15),
  crearCita: (tid, d) => S.crearCita(tid, d),
  cancelarCita: bid => S.estado(bid, 'cancelada', { nota: 'Cancelada por el cliente (asistente)' }),
  proximaCita: (tid, tel) => { const c = buscarCliente(tid, tel); if (!c) return null; return S.bookings(tid).filter(b => b.cid === c.id && b.estado === 'confirmada' && b.inicio >= S.iso(new Date())).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] || null; },
};
const buscarCliente = (tid, tel) => { const d = String(tel || '').replace(/\D/g, '').slice(-8); return d.length === 8 ? S.clients(tid).find(c => String(c.tel || '').replace(/\D/g, '').slice(-8) === d) : null; };

/* ---------- entender el mensaje ---------- */
function leerServicio(tid, txt) {
  const t = ' ' + norm(txt) + ' '; let mejor = null, pts = 0;
  acciones.servicios(tid).forEach(s => { const pal = norm(s.nombre).split(' ').filter(w => w.length > 2 && !['con', 'para', 'del', 'las', 'los'].includes(w));
    const p = pal.filter(w => t.includes(' ' + w) || t.includes(w.slice(0, 5))).length / (pal.length || 1); if (p > pts) { pts = p; mejor = s; } });
  return pts >= 0.5 ? mejor : null;
}
function leerDia(txt) {
  const t = norm(txt); const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  if (/pasado manana/.test(t)) return S.addDays(hoy, 2);
  if (/\bhoy\b|ahorita|ahora mismo/.test(t)) return hoy;
  if (/\bmanana\b/.test(t) && !/(en|por) la manana/.test(t)) return S.addDays(hoy, 1);
  const f = t.match(/\b(\d{1,2})\s*(de\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/);
  if (f) { const d = new Date(hoy.getFullYear(), MESES.indexOf(f[3]), +f[1]); if (d < hoy) d.setFullYear(d.getFullYear() + 1); return d; }
  const n = t.match(/\bel (\d{1,2})\b/); if (n) { const d = new Date(hoy.getFullYear(), hoy.getMonth(), +n[1]); if (d < hoy) d.setMonth(d.getMonth() + 1); return d; }
  for (let i = 0; i < 7; i++) { if (new RegExp('\\b' + norm(DIAS[i]) + '\\b').test(t)) { let k = (i - hoy.getDay() + 7) % 7; if (k === 0 && !/\bhoy\b/.test(t)) k = 7; return S.addDays(hoy, k); } }
  return null;
}
function leerHora(txt) {
  const t = norm(txt);
  const m = t.match(/\b(?:a las|las|tipo|como a las|despues de las|a la)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|de la tarde|de la manana|de la noche)?\b/);
  if (m && (/(a las|las|tipo|despues|:|am|pm|tarde|manana|noche)/.test(m[0]))) { let h = +m[1]; const ap = m[3] || ''; if (h > 23) return null;
    if (/pm|tarde|noche/.test(ap) && h < 12) h += 12; if (!ap && h >= 1 && h <= 7) h += 12; return { desde: h * 60 + (+m[2] || 0), exacta: true }; }
  if (/en la tarde|por la tarde|\btarde\b/.test(t)) return { desde: 12 * 60, hasta: 18 * 60 };
  if (/en la manana|por la manana|temprano/.test(t)) return { desde: 7 * 60, hasta: 12 * 60 };
  if (/noche/.test(t)) return { desde: 17 * 60 };
  return null;
}
function leerPro(tid, txt) { const t = ' ' + norm(txt) + ' '; return acciones.profesionales(tid).find(m => t.includes(' ' + norm(nombreCorto(m.nombre)) + ' ')) || null; }
function intencion(txt) {
  const t = norm(txt);
  if (/\b(persona|humano|asesor|alguien real|encargad|dueno|hablar con)\b/.test(t)) return 'humano';
  if (/\b(cancel|anul|no voy a poder|no podre)/.test(t)) return 'cancelar';
  if (/\b(cambi|mover|reagend|otra hora|otro dia)/.test(t)) return 'cambiar';
  if (/\b(precio|cuanto|cuesta|vale|cobran|tarifa|servicios|que hacen|lista)\b/.test(t)) return 'precios';
  if (/\b(horario|abren|cierran|hasta que hora|que hora abren)\b/.test(t)) return 'horario';
  if (/\b(donde|ubicacion|direccion|como llego|waze|maps)\b/.test(t)) return 'ubicacion';
  if (/\b(cita|reserv|agend|turno|espacio|disponib|puedo ir|quiero|me puedes|me haces|corte|cortar)\b/.test(t)) return 'reservar';
  if (/^(hola|buenas|buenos|hey|saludos|ola)\b/.test(t)) return 'saludo';
  return null;
}
const SI = /^(si|sii|sip|dale|ok|okay|claro|confirmo|perfecto|listo|de una|va|esta bien|correcto)\b/;
const NO = /^(no|nop|mejor no|nel|otra)\b/;

/* ---------- respuestas ---------- */
const precioL = (tid, s) => S.money(S.precio(s.id, null) ?? s.precio);
function fechaL(d) { const hoy = new Date(); hoy.setHours(0, 0, 0, 0); const k = Math.round((d - hoy) / 864e5); return k === 0 ? 'hoy' : k === 1 ? 'mañana' : `el ${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; }
function horarioTxt(t) { const nom = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']; return [1, 2, 3, 4, 5, 6, 0].map(i => `${nom[i]}: ${(t.horario[i] || []).map(([a, b]) => `${S.hora12(a)} a ${S.hora12(b)}`).join(', ') || 'cerrado'}`).join('\n') + (t.temprano || []).filter(c => c.fecha >= S.ymd(new Date())).map(c => `\nOjo: ${fechaL(S.parse(c.fecha + 'T00:00'))} cerramos a las ${S.hora12(c.hasta)}`).join(''); }
function menu(t) { return `Puedo ayudarte con:\n1️⃣ Agendar una cita\n2️⃣ Ver servicios y precios\n3️⃣ Cambiar o cancelar tu cita\n4️⃣ Hablar con una persona del equipo`; }

/** Mensaje entrante → respuestas. Devuelve { chat, respuestas: [texto] } */
export function responder(tid, canal, contacto, texto) {
  const t = S.tenant(tid); const cfg = config(t);
  const clave = contacto.clave || contacto.tel || contacto.handle;
  let ch = S.chats(tid).find(c => c.canal === canal && c.clave === clave);
  if (!ch) ch = S.saveChat({ id: S.uid('ch'), tid, canal, clave, contacto: { ...contacto }, msgs: [], paso: 'inicio', datos: {}, estado: 'ia', creado: S.iso(new Date()) });
  const add = (de, txt) => { ch.msgs.push({ de, t: txt, fecha: S.iso(new Date()) }); };
  add('cliente', texto);
  const out = []; const di = s => out.push(s);
  const d = ch.datos || {}; /* antes se declaraba después y fin() fallaba cuando el chat ya estaba con una persona */
  if (!esPro(t) || !cfg.activo || ch.estado === 'humano') { if (ch.estado !== 'humano' && !esPro(t)) di(`Gracias por escribir a ${t.nombre} 💛 En un momento te respondemos.`); fin(); return { chat: ch, respuestas: out }; }

  const txt = norm(texto); const it = intencion(texto);
  const nom = nombreCorto(ch.contacto.nombre) || '';
  const conocido = buscarCliente(tid, ch.contacto.tel); if (conocido && !ch.contacto.nombre) ch.contacto.nombre = conocido.nombre;

  // atajos del menú numerado
  if (ch.paso === 'cancelar_ok') return cancelar();
  if (ch.paso === 'menu' && /^[1-4]$/.test(txt)) { const k = ['reservar', 'precios', 'cambiar', 'humano'][+txt - 1]; if (k === 'humano') return pasarHumano(); if (k === 'cambiar') return cambiar(); if (k === 'precios') { di(listaServicios()); di('¿Cuál te gustaría agendar? Respóndeme con el número o el nombre.'); ch.paso = 'elegir_servicio'; return fin(); } return seguir('reservar'); }
  if (it === 'humano') return pasarHumano();
  if (it === 'cancelar' && !['confirmar'].includes(ch.paso)) return cancelar();
  if (it === 'cambiar' && ch.paso !== 'confirmar') return cambiar();
  if (it === 'precios' && leerServicio(tid, texto)) { const s = leerServicio(tid, texto); limpiar(); d.svc = s.id; di(`${s.nombre} cuesta ${precioL(tid, s)} y dura unos ${s.dur} minutos.`); di('¿Te lo agendo? Dime qué día te queda bien 🙂'); ch.paso = 'elegir_dia'; return fin(); }
  if (it === 'precios' && ch.paso !== 'elegir_servicio') { di(listaServicios()); di('¿Cuál te gustaría agendar? Respóndeme con el número o el nombre.'); ch.paso = 'elegir_servicio'; return fin(); }
  if (it === 'horario') { di(`Nuestro horario:\n${horarioTxt(t)}`); di('¿Quieres que te agende una cita?'); return fin(); }
  if (it === 'ubicacion') { di(`Estamos en ${t.zona || t.sucursales?.[0]?.dir || 'Panamá'} 📍\nWaze: https://waze.com/ul?q=${encodeURIComponent(t.nombre + ' ' + (t.zona || ''))}`); return fin(); }
  return seguir(it);

  function seguir(it) {
    // leer todo lo que venga en el mensaje
    const sv = leerServicio(tid, texto); if (sv) d.svc = sv.id;
    if (ch.paso === 'elegir_servicio' && /^\d{1,2}$/.test(txt)) { const s = acciones.servicios(tid)[+txt - 1]; if (s) d.svc = s.id; }
    const dia = leerDia(texto); if (dia) { d.dia = S.ymd(dia); d.opciones = null; }
    const hr = leerHora(texto); if (hr && ch.paso !== 'elegir_hora') d.pref = hr;
    const pro = leerPro(tid, texto); if (pro) d.staffId = pro.id;

    if (ch.paso === 'elegir_hora' && d.opciones) {
      /* «1», «la 1», «la primera», «opción 2», «la de las 9», «a las 9:00» */
      const ORD = { primera: 1, primero: 1, segunda: 2, segundo: 2, tercera: 3, tercero: 3, ultima: 0, ultimo: 0 };
      const tn = norm(txt).replace(/[.!¡¿?,]/g, ' ').trim();
      let op = null; const num = tn.match(/^(?:la|el|opcion|numero|quiero la|dame la|me sirve la)?\s*([1-3])\s*(?:porfa|por favor|gracias|plis|pls)?$/);
      const ord = Object.keys(ORD).find(k => new RegExp('\\b' + k + '\\b').test(tn));
      if (num) op = d.opciones[+num[1] - 1];
      else if (ord) op = ORD[ord] ? d.opciones[ORD[ord] - 1] : d.opciones[d.opciones.length - 1];
      else if (hr?.exacta) op = d.opciones.find(o => S.toMin(o.hora) === hr.desde || S.toMin(o.hora) === hr.desde - 12 * 60) || null;
      if (op) { d.hora = op.hora; d.elegido = op.staffId; return pedirDatos(); }
      /* pidió una hora que no estaba en la lista: buscar las más cercanas a esa hora */
      if (hr && !dia) {
        if (hr.exacta) { const libres = acciones.horasLibres(tid, [d.svc], S.parse(d.dia + 'T00:00'), d.staffId || null); const ex = libres.find(o => S.toMin(o.hora) === hr.desde) || libres.find(o => S.toMin(o.hora) === hr.desde + 12 * 60);
          if (ex) { d.hora = ex.hora; d.elegido = ex.staffId; return pedirDatos(); } }
        d.pref = hr; d.opciones = null; di(hr.exacta ? 'A esa hora no me queda espacio 😕 Te muestro las más cercanas:' : 'Mira lo que tengo en ese horario:'); return ofrecerHoras(); }
      if (!dia && !hr) { di('Respóndeme con el número de la hora que prefieres (1, 2 o 3), o dime otro día 🙂'); return fin(); }
    }
    if (ch.paso === 'nombre' && texto.trim().length > 1 && !it) { ch.contacto.nombre = texto.trim().replace(/^(soy|me llamo|mi nombre es)\s+/i, ''); return pedirDatos(); }
    if (ch.paso === 'telefono') { const tel = texto.replace(/\D/g, ''); if (tel.length >= 7) { ch.contacto.tel = tel; return pedirDatos(); } di('¿Me compartes tu número de WhatsApp? Así te llega la confirmación y el recordatorio 📲'); return fin(); }
    if (ch.paso === 'confirmar') {
      if (SI.test(txt)) return agendar();
      if (NO.test(txt) || it === 'cambiar') { d.hora = null; d.opciones = null; ch.paso = 'elegir_dia'; di('Sin problema. ¿Qué otro día u hora te queda mejor?'); return fin(); }
      /* «cancelar» mientras se confirma = no agendar esta (antes volvía a ofrecer las mismas horas) */
      if (it === 'cancelar') { const mov = !!d.reag; limpiar(); ch.paso = 'menu'; di(mov ? 'Listo, no moví nada: tu cita sigue como estaba 👍 Si lo que quieres es cancelarla, escríbeme «cancelar mi cita».' : 'Listo, no agendé nada 👍 ¿Te ayudo con algo más?'); return fin(); }
      /* otra cosa mientras confirma: si trae un día u hora nueva, se cambia; si no, se vuelve a preguntar (antes reiniciaba la búsqueda) */
      if (!dia && !hr) { di('¿Te la agendo? Respóndeme «sí» o «no» 🙂'); return fin(); }
      d.hora = null; d.opciones = null;
    }
    if (it === 'saludo' && !sv && !dia) { di(`¡Hola${nom ? ' ' + nom : ''}! 👋 Soy ${cfg.nombre}, el asistente de ${t.nombre}.`); di(menu(t)); ch.paso = 'menu'; return fin(); }
    if (!d.svc) {
      if (it === 'reservar' || dia || hr || ch.paso === 'elegir_servicio') { di(`¡Con gusto${nom ? ', ' + nom : ''}! ¿Qué servicio quieres?\n${listaServicios(6)}`); ch.paso = 'elegir_servicio'; return fin(); }
      di(`No te entendí bien 🙈 ${menu(t)}`); ch.paso = 'menu'; return fin();
    }
    if (!d.dia) { di(`Perfecto: ${S.service(d.svc).nombre} (${precioL(tid, S.service(d.svc))}). ¿Para qué día? Puedes decirme «hoy», «mañana» o un día como «sábado».`); ch.paso = 'elegir_dia'; return fin(); }
    return ofrecerHoras();
  }
  function ofrecerHoras() {
    const f = S.parse(d.dia + 'T00:00'); let libres = acciones.horasLibres(tid, [d.svc], f, d.staffId || null);
    if (!libres.length) { // buscar el siguiente día con espacio
      for (let i = 1; i <= 7; i++) { const g = S.addDays(f, i); const l = acciones.horasLibres(tid, [d.svc], g, d.staffId || null); if (l.length) { di(`${fechaL(f)[0].toUpperCase() + fechaL(f).slice(1)} ya está lleno 😔 El siguiente día con espacio es ${fechaL(g)}.`); d.dia = S.ymd(g); return ofrecerHoras(); } }
      di('No veo espacios en los próximos días. Te paso con una persona del equipo para ayudarte.'); return pasarHumano(true);
    }
    // 3 opciones repartidas
    const reparte = l => [l[0], l[Math.floor(l.length / 2)], l[l.length - 1]].filter((x, i, a) => x && a.indexOf(x) === i);
    let pick;
    if (d.pref?.exacta) { const a = d.pref.desde; pick = libres.slice().sort((x, y) => Math.abs(S.toMin(x.hora) - a) - Math.abs(S.toMin(y.hora) - a)).slice(0, 3).sort((x, y) => x.hora.localeCompare(y.hora)); }
    else if (d.pref) { const a = d.pref.desde, b = d.pref.hasta ?? 24 * 60; const r = libres.filter(o => S.toMin(o.hora) >= a && S.toMin(o.hora) < b); pick = reparte(r.length ? r : libres); }
    else pick = reparte(libres);
    d.opciones = pick; ch.paso = 'elegir_hora';
    di(`Para ${fechaL(f)} tengo estos espacios${d.staffId ? ' con ' + nombreCorto(S.member(d.staffId).nombre) : ''}:\n${pick.map((o, i) => `${i + 1}️⃣ ${S.hora12(o.hora)}${d.staffId ? '' : ' con ' + nombreCorto(S.member(o.staffId).nombre)}`).join('\n')}\n¿Cuál te sirve?`);
    return fin();
  }
  function pedirDatos() {
    if (!ch.contacto.nombre) { ch.paso = 'nombre'; di('¿A nombre de quién la dejo?'); return fin(); }
    if (!ch.contacto.tel) { ch.paso = 'telefono'; di('¿Me compartes tu número de WhatsApp? Así te llega la confirmación y el recordatorio 📲'); return fin(); }
    const s = S.service(d.svc); const f = S.parse(d.dia + 'T00:00');
    ch.paso = 'confirmar'; di(`Te confirmo:\n✂️ ${s.nombre} · ${precioL(tid, s)}\n📅 ${fechaL(f)} a las ${S.hora12(d.hora)}\n👤 Con ${nombreCorto(S.member(d.elegido).nombre)}\n🙋 A nombre de ${ch.contacto.nombre}\n\n¿Lo agendo? (sí / no)`);
    return fin();
  }
  function agendar() {
    try {
      const b = acciones.crearCita(tid, { items: [d.svc], staffId: d.elegido, inicio: d.dia + 'T' + d.hora, cliente: { nombre: ch.contacto.nombre, tel: ch.contacto.tel }, origen: CANALES[canal], nota: d.reag ? 'Reagendada por el asistente' : 'Agendada por el asistente', reemplaza: d.reag || null });
      di(`¡Listo${ch.contacto.nombre ? ', ' + nombreCorto(ch.contacto.nombre) : ''}! ✨ Tu cita quedó agendada. Código ${b.codigo}.\nTu pase: ${S.linkNegocio(t)}?cita=${b.codigo}\nTe recordaremos un día antes. ¿Algo más en lo que te ayude?`);
      limpiar(); ch.paso = 'menu'; ch.citas = (ch.citas || 0) + 1; return fin();
    } catch (e) { di('Uy, esa hora se acaba de ocupar 😅 Te muestro otras:'); d.hora = null; d.opciones = null; return ofrecerHoras(); }
  }
  function cancelar() {
    const b = acciones.proximaCita(tid, ch.contacto.tel);
    if (!b) { di('No encuentro una cita próxima con tu número. ¿Quieres agendar una nueva?'); ch.paso = 'menu'; return fin(); }
    if (ch.paso === 'cancelar_ok' && NO.test(txt)) { di('Perfecto, tu cita sigue en pie 🙌'); ch.paso = 'menu'; return fin(); }
    if (ch.paso === 'cancelar_ok' && /cambi/.test(txt)) return cambiar();
    if (!S.puedeCambiar(b)) return ventana(b);
    if (ch.paso === 'cancelar_ok' && SI.test(txt)) { acciones.cancelarCita(b.id); di('Listo, tu cita quedó cancelada. Cuando quieras volver, aquí estoy 💛'); ch.paso = 'menu'; return fin(); }
    ch.paso = 'cancelar_ok'; di(`Tienes cita ${fechaL(S.parse(b.inicio.slice(0, 10) + 'T00:00'))} a las ${S.hora12(b.inicio.slice(11))}. ¿Seguro que la cancelo? (sí / no)\nTambién puedo cambiarla a otro día.`); return fin();
  }
  function cambiar() {
    const b = acciones.proximaCita(tid, ch.contacto.tel);
    if (!b) { di('No encuentro una cita próxima con tu número. ¿Te agendo una nueva?'); ch.paso = 'menu'; return fin(); }
    if (!S.puedeCambiar(b)) return ventana(b);
    limpiar(); Object.assign(d, { svc: b.items[0], staffId: b.staffId, reag: b.id }); ch.paso = 'elegir_dia';
    di(`Claro. Tu cita actual es ${fechaL(S.parse(b.inicio.slice(0, 10) + 'T00:00'))} a las ${S.hora12(b.inicio.slice(11))}. ¿Para qué día la movemos?`); return fin();
  }
  /* dentro de la ventana de cambios (p. ej. menos de 4 h) el asistente no cancela ni mueve: pasa a una persona */
  function ventana(b) {
    di(`Tu cita es ${fechaL(S.parse(b.inicio.slice(0, 10) + 'T00:00'))} a las ${S.hora12(b.inicio.slice(11))} y faltan menos de ${S.horasCambio(t)} h, así que el cambio lo ve una persona del equipo. ${t.politica || ''}`.trim());
    return pasarHumano();
  }
  function pasarHumano(silencio) {
    ch.estado = 'humano'; if (!silencio) di('Te paso con una persona del equipo 🙌 Te responden en breve.');
    S.msg(tid, { canal: 'Panel', estado: 'entregado', tipo: 'Cliente pide una persona', texto: `${ch.contacto.nombre || ch.contacto.handle || ch.contacto.tel || 'Un cliente'} pidió hablar con alguien por ${CANALES[canal]}.` });
    return fin();
  }
  function limpiar() { Object.keys(d).forEach(k => delete d[k]); }
  function listaServicios(max = 10) { return acciones.servicios(tid).slice(0, max).map((s, i) => `${i + 1}. ${s.nombre} · ${precioL(tid, s)}`).join('\n'); }
  function fin() {
    ch.datos = d;
    out.forEach(r => add('ia', r)); ch.actualizado = S.iso(new Date());
    S.saveChat({ ...ch }); return { chat: S.chat(ch.id), respuestas: out };
  }
}

/** Respuesta escrita por una persona del equipo desde el panel. */
export function responderHumano(chId, texto) { const ch = S.chat(chId); if (!ch) return; ch.msgs.push({ de: 'humano', t: texto, fecha: S.iso(new Date()) }); S.saveChat({ id: chId, msgs: ch.msgs, actualizado: S.iso(new Date()) }); }
export function devolverAIA(chId) { S.saveChat({ id: chId, estado: 'ia', paso: 'menu', datos: {} }); }
