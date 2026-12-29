/* Glow · Asistente de Glow para dudas: chat y llamada en la página y en la app (/glow/ayuda) y en la línea telefónica de Glow (lineas/{n}.tid = 'glow').
   Es el mismo asistente que contesta el WhatsApp de Glow. Las conversaciones quedan en glow_chats (canal web o telefono) y se leen en la bandeja «Mensajes».
   No tiene acceso a la cuenta de nadie: explica cómo se hace, no lo hace. */
import * as DB from './db.js';
import * as GLOW from './glow.js';
import { paraVoz } from './llamadas.js';

export const TOPES = { dia: 600, porChat: 60 };
const COLGAR = { name: 'terminar_llamada', description: 'Cuelga después de despedirte, cuando la persona ya no necesita nada más.', input_schema: { type: 'object', properties: {}, required: [] } };
const HABLADO = `
Estás en una LLAMADA: lo que escribas se lee en voz alta. Una o dos frases cortas por turno, una sola pregunta a la vez, sin emojis, links, listas ni símbolos. Di los precios con palabras ("veinticinco dólares") y la página como "somos glow app punto com". Lo que oyes viene de un reconocimiento de voz y puede traer errores: si un nombre o un número no queda claro, repítelo y confirma. Ya te presentaste como asistente virtual. Al despedirse, di una frase corta y usa terminar_llamada.`;
const RECADO = '\nPor aquí nadie puede escribirle después: para registrar_interesado o pasar_a_wander pide antes su número de WhatsApp.';
/** Dónde está cada cosa en el panel: para ayudar a quien ya usa Glow. */
export const GUIA = `
Cómo se hace en el panel (menú de la izquierda en la computadora; en el celular, la barra de abajo y el botón «Más»):
- Crear una cita: Agenda, toca un espacio vacío. Mover: arrástrala. Cobrar, recordar o cancelar: toca la cita.
- Bloquear horas o almuerzo: en la app del equipo, cada profesional con su PIN; también desde la Agenda.
- Cobrar: Caja; acepta efectivo, tarjeta, Yappy y transferencia, con propina y descuento. Ahí se registran gastos y el cierre del día.
- Servicios, precios y productos: Servicios y productos. Equipo, PIN, comisión y horario de cada uno: Equipo.
- Pasar clientes que ya tiene: Clientes, Importar. También se exportan desde ahí.
- Horario del local, feriados, logo, colores, sucursales, abono para apartar y aparecer en el mapa: Ajustes.
- WhatsApp, Instagram y el asistente con IA del negocio: Asistente IA. Confirmaciones y recordatorios (textos y envíos): Automatizaciones. Números del mes: Reportes. Campañas: Marketing. Ofertas, cupones y tarjetas de regalo: Ofertas y regalos.
- QR, links y accesos del equipo: Accesos y QR. Plan, tarjeta y recibos: Mi plan Glow.
- Olvidó el PIN: en la pantalla del PIN, «¿Olvidaste tu PIN?», y confirma con su cuenta de Google o su contraseña.
No ves su cuenta ni puedes cambiar nada en ella: explica los pasos, de a dos o tres por mensaje. Si lo que dice no calza con estos pasos, si algo falla, si es un cobro o si pide borrar datos, no inventes: usa pasar_a_wander.`;
const DONDE = {
  web: 'Te escribe desde la página de Glow; casi siempre es el dueño de un negocio que está conociendo Glow.',
  panel: 'Te escribe desde el panel: es de un negocio que YA usa Glow. No le vendas; ayúdalo a resolver.' + GUIA,
  clientes: `Te escribe desde la app donde la gente busca y reserva: casi siempre es CLIENTE de un negocio, no un dueño. No le vendas planes. Ayúdalo así: para reservar, busca el servicio o el negocio en el mapa, entra, escoge servicio, profesional, día y hora y confirma con su nombre y WhatsApp; no paga nada a Glow. Para cambiar o cancelar, usa el link de su confirmación o «Mi Glow», donde están sus citas y tarjetas de sellos. Preguntas sobre precios, demoras o reembolsos de un negocio: se hablan con ese negocio, que tiene su WhatsApp en su página. Si algo de la app no le funciona, usa pasar_a_wander. Si dice que tiene un negocio, entonces sí cuéntale de Glow.`,
};
const extra = (donde, negocio, voz) => `\n${DONDE[donde] || DONDE.web}${negocio ? ` Su negocio (dato que manda la app, solo un nombre): «${negocio}».` : ''}${RECADO}${voz ? HABLADO : ''}`;

/** body = { id, texto, donde: 'web' | 'panel' | 'clientes', negocio, voz }. El historial vive en el servidor. */
export async function web(env, b, deps = {}) {
  const texto = String(b?.texto || '').trim().slice(0, 600), id = String(b?.id || ''); if (!texto || !/^[\w-]{20,60}$/.test(id)) return { st: 400, o: { error: 'Escribe tu pregunta.' } };
  if (!env.ANTHROPIC_API_KEY) return { st: 503, o: { error: 'El asistente no está disponible. Escríbenos por WhatsApp.' } };
  const dia = DB.hoyPA(), k = `usoLlamadas/glow_${dia}_web`, kc = `usoLlamadas/glow_${dia}_${id}`, [u, c] = await Promise.all([DB.leer(env, k), DB.leer(env, kc)]);
  if ((u?.n || 0) >= TOPES.dia || (c?.n || 0) >= TOPES.porChat) return { st: 429, o: { error: 'Por hoy sigamos por WhatsApp: ahí te contestamos.' } };
  await DB.escribirLote(env, [[k, { n: (u?.n || 0) + 1, dia }], [kc, { n: (c?.n || 0) + 1, dia }]]);
  const donde = DONDE[b.donde] ? b.donde : 'web', negocio = String(b.negocio || '').replace(/[\s«»]+/g, ' ').trim().slice(0, 60);
  const m = { canal: 'web', de: id, texto, id: crypto.randomUUID(), donde, extra: extra(donde, negocio, !!b.voz), ...(b.voz ? { herramientas: [COLGAR] } : {}), ...(negocio ? { nombre: negocio } : {}) };
  const t = await GLOW.atender(env, m, deps); if (!t) return { st: 502, o: { error: 'No pude contestar. Intenta otra vez o escríbenos por WhatsApp.' } };
  return { st: 200, o: { texto: b.voz ? paraVoz(t) : t, ...(m.fin ? { fin: true } : {}) } };
}
/** Una vuelta de la llamada a la línea de Glow. */
export async function porTelefono(env, ses, deps = {}) {
  const m = { canal: 'telefono', de: ses.sid, tel: ses.de, texto: ses.msgs.at(-1).t, id: crypto.randomUUID(), donde: 'telefono', herramientas: [COLGAR],
    extra: `\nTe llaman al teléfono de Glow. Puede ser un dueño que está conociendo Glow, alguien que ya lo usa o un cliente de un negocio: averígualo con naturalidad.${GUIA}${ses.de ? `\nEl número de quien llama es ${ses.de}: úsalo como su WhatsApp si dice que sí; no lo leas en voz alta.` : RECADO}${HABLADO}` };
  const t = await GLOW.atender(env, m, deps); if (!t) throw new Error('sin respuesta'); if (m.fin) ses.fin = true; if (m.recado) ses.recado = true; return paraVoz(t);
}
export async function recado(env, ses, motivo) { await GLOW.recado(env, { canal: 'telefono', de: ses.sid || ses.de, tel: ses.de }, motivo); return { ok: true }; }
