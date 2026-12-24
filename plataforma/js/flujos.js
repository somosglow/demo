/* Glow — catálogo de automatizaciones.
   Cada flujo es: un disparador (cuándo), un destinatario (a quién), un canal y una plantilla editable por el negocio.
   El motor (store.js → disparar / procesarAuto) deja cada mensaje en la cola "outbox".
   En la versión real, un servidor toma esa cola y la envía por WhatsApp oficial, notificación o correo. */

export const GRUPOS = ['Citas', 'Después de la visita', 'Fidelidad', 'Ventas', 'Recuperar clientes', 'Para tu equipo', 'Para ti'];

export const PARA = { cliente: 'Cliente', equipo: 'Profesional', dueno: 'Dueño', espera: 'Lista de espera' };

export const FLUJOS = [
  { k: 'confirmacion', n: 'Confirmación de cita', g: 'Citas', para: 'cliente', cuando: 'Al reservar', fijo: true,
    t: 'Hola {nombre} ✨ Tu cita en {negocio} quedó confirmada: {fecha} a las {hora} con {profesional}. Código {codigo}.' },
  { k: 'abono_recibido', n: 'Abono recibido', g: 'Citas', para: 'cliente', cuando: 'Al pagar el abono en línea', fijo: true,
    t: 'Hola {nombre} ✅ {negocio} recibió tu abono de {monto}. Tu cita del {fecha} a las {hora} quedó apartada (código {codigo}). Se descuenta del total. Comprobante: {comprobante}.' },
  { k: 'rec24', n: 'Recordatorio 24 h', g: 'Citas', para: 'cliente', cuando: '24 horas antes',
    t: 'Hola {nombre} 👋 Te esperamos mañana a las {hora} en {negocio}. Confirma o cambia tu cita aquí 👉 {link_confirmar}' },
  { k: 'rec_antes', n: 'Recordatorio del día', g: 'Citas', para: 'cliente', cuando: 'Unas horas antes (lo eliges abajo)',
    t: '¡Hoy es tu cita! {hora} en {negocio} con {profesional}. Tu pase 👉 {link_cita}' },
  { k: 'cambio_hora', n: 'Cambio de hora', g: 'Citas', para: 'cliente', cuando: 'Cuando el negocio cambia la hora',
    t: 'Hola {nombre}, tu cita en {negocio} se movió al {fecha} a las {hora}. Si no te queda bien, cámbiala aquí 👉 {link_cita}' },
  { k: 'cancelacion', n: 'Cita cancelada', g: 'Citas', para: 'cliente', cuando: 'Cuando se cancela una cita',
    t: 'Hola {nombre}, tu cita del {fecha} a las {hora} en {negocio} quedó cancelada. ¿Te buscamos otra hora? 👉 {link}' },
  { k: 'espera_libre', n: 'Se liberó un espacio', g: 'Citas', para: 'espera', cuando: 'Cuando se libera un espacio el día que alguien esperaba',
    t: 'Hola {nombre} 🎉 Se liberó un espacio el {fecha} en {negocio}. ¿Lo apartamos? 👉 {link}' },
  { k: 'no_show', n: 'No vino', g: 'Citas', para: 'cliente', cuando: 'Cuando se marca «No vino»',
    t: 'Hola {nombre}, hoy te esperábamos a las {hora} en {negocio} 😔 ¿Todo bien? Si quieres, reagenda aquí 👉 {link}' },

  { k: 'gracias', n: 'Gracias + reseña', g: 'Después de la visita', para: 'cliente', cuando: 'Al cobrar el servicio',
    t: '¡Gracias por venir a {negocio}, {nombre}! 💛 ¿Nos dejas tu reseña? Te toma 1 minuto 👉 {link_resena}' },
  { k: 'resena_2', n: 'Segundo pedido de reseña', g: 'Después de la visita', para: 'cliente', cuando: '2 días después, si no dejó reseña',
    t: 'Hola {nombre} ✦ ¿Cómo te fue con tu {servicio} en {negocio}? Tu opinión nos ayuda muchísimo 🙏 👉 {link_resena}' },

  { k: 'bienvenida_sellos', n: 'Sellos de bienvenida', g: 'Fidelidad', para: 'cliente', cuando: 'En su primera reserva por la app',
    t: '🎁 {nombre}, por ser nuevo en {negocio} te regalamos {sellos} sellos en tu tarjeta de fidelidad. ¡Completa los {meta} y gana {premio}!' },
  { k: 'tarjeta_casi', n: 'Tarjeta casi completa', g: 'Fidelidad', para: 'cliente', cuando: 'Cuando le faltan 2 sellos o menos',
    t: '¡{nombre}, ya casi! ✨ Te faltan {faltan} sellos para ganar {premio} en {negocio}. Reserva tu próxima visita 👉 {link}' },
  { k: 'referido_bienvenida', n: 'Invitado: regalo', g: 'Fidelidad', para: 'cliente', cuando: 'En su primera visita, si vino invitado por un amigo',
    t: '¡Bienvenido a {negocio}, {nombre}! 🎉 Como vienes de parte de {amigo}, los dos ganan {sellos} sello de regalo en su tarjeta.' },
  { k: 'referido_gano', n: 'Invitó a un amigo', g: 'Fidelidad', para: 'cliente', cuando: 'Cuando su amigo viene por primera vez',
    t: '🎉 {nombre}, {amigo} vino a {negocio} con tu invitación. ¡Ganaste {sellos} sello! Invita a otro amigo y sigue sumando 👉 {link}' },
  { k: 'premio', n: 'Premio ganado', g: 'Fidelidad', para: 'cliente', cuando: 'Al completar la tarjeta',
    t: '🎁 ¡{nombre}, completaste tu tarjeta en {negocio}! Tu regalo: {premio}. Código {cupon}. Muéstralo en tu próxima visita 💛' },
  { k: 'premio_vence', n: 'Premio por vencer', g: 'Fidelidad', para: 'cliente', cuando: '7 días antes de que venza su premio',
    t: 'Hola {nombre} 🎁 Tu premio en {negocio} ({premio}) vence el {vence}. ¡Reserva y úsalo! 👉 {link}' },

  { k: 'cupon_promo', n: 'Cupón de promo', g: 'Ventas', para: 'cliente', cuando: 'Al comprar una promo',
    t: '¡Listo {nombre}! Compraste «{promo}». Tu cupón: {cupon}. Muéstralo en {negocio} al llegar.' },
  { k: 'cupon_vence', n: 'Cupón por vencer', g: 'Ventas', para: 'cliente', cuando: '3 días antes de que venza un cupón',
    t: 'Hola {nombre} ⏳ Tu cupón {cupon} de «{promo}» vence el {vence}. Reserva tu hora en {negocio} 👉 {link}' },

  { k: 'tetoca', n: '«Te toca tu cita»', g: 'Recuperar clientes', para: 'cliente', cuando: 'Días después de su última visita (lo eliges abajo), si no tiene cita',
    t: 'Hola {nombre} 👋 ¡Ya te toca! Aparta tu hora en {negocio} en 10 segundos 👉 {link}' },
  { k: 'extranamos', n: 'Te extrañamos', g: 'Recuperar clientes', para: 'cliente', cuando: '45 días sin venir',
    t: 'Hola {nombre} 👋 ¡Te extrañamos en {negocio}! Aparta tu próxima cita en segundos aquí 👉 {link}' },
  { k: 'cumple', n: 'Feliz cumpleaños', g: 'Recuperar clientes', para: 'cliente', cuando: 'El día de su cumpleaños',
    t: '¡Feliz cumpleaños, {nombre}! 🎉 En {negocio} queremos celebrarlo contigo. Aparta tu cita aquí 👉 {link}' },

  { k: 'nueva_cita_equipo', n: 'Nueva cita', g: 'Para tu equipo', para: 'equipo', canal: 'Equipo', cuando: 'Cuando le reservan una cita',
    t: '📅 Nueva cita: {cliente} · {servicio} · {fecha} a las {hora}.' },
  { k: 'cancelacion_equipo', n: 'Cita cancelada', g: 'Para tu equipo', para: 'equipo', canal: 'Equipo', cuando: 'Cuando le cancelan una cita',
    t: '❌ Se canceló: {cliente} · {fecha} a las {hora}. Ese espacio quedó libre.' },
  { k: 'llegada_equipo', n: 'Tu cliente llegó', g: 'Para tu equipo', para: 'equipo', canal: 'Equipo', cuando: 'Cuando su cliente llega',
    t: '👋 {cliente} ya llegó para su {servicio} de las {hora}.' },

  { k: 'nueva_cita_dueno', n: 'Reserva nueva', g: 'Para ti', para: 'dueno', canal: 'Panel', cuando: 'Cada reserva nueva',
    t: '📅 {cliente} reservó {servicio} con {profesional} · {fecha} {hora} ({origen}).' },
  { k: 'premio_dueno', n: 'Premio por entregar', g: 'Para ti', para: 'dueno', canal: 'Panel', cuando: 'Cuando un cliente completa su tarjeta',
    t: '🎁 {cliente} completó su tarjeta. Tiene listo: {premio} ({cupon}).' },
  { k: 'stock_bajo', n: 'Poco inventario', g: 'Para ti', para: 'dueno', canal: 'Panel', cuando: 'Cuando un producto queda con 3 o menos',
    t: '📦 Quedan {stock} de «{producto}». Es buen momento para pedir más.' },
  { k: 'referido_dueno', n: 'Cliente traído por otro', g: 'Para ti', para: 'dueno', canal: 'Panel', cuando: 'Cuando viene un cliente invitado por otro',
    t: '💌 {cliente} vino invitado por {amigo}. A los dos se les sumó un sello.' },
  { k: 'informe_referidos', n: 'Informe semanal de invitados', g: 'Para ti', para: 'dueno', canal: 'Panel', cuando: 'Cada lunes, desde las 9 am',
    t: '📊 Tu semana en {negocio}: {nuevos} clientes nuevos llegaron invitados por otros clientes: {quienes}. Quien más trae: {top}.' },
  { k: 'resumen_dia', n: 'Resumen del día', g: 'Para ti', para: 'dueno', canal: 'Panel', cuando: 'Cada noche, desde las 8 pm',
    t: '🌙 Tu día en {negocio}: {citas} citas atendidas, {ventas} vendidos, {noshow} no vinieron y {nuevos} clientes nuevos.' },
];

export const flujo = k => FLUJOS.find(f => f.k === k);

export const VARIABLES = {
  nombre: 'Primer nombre del cliente', cliente: 'Nombre completo del cliente', negocio: 'Nombre de tu negocio',
  fecha: 'Fecha de la cita', hora: 'Hora de la cita', profesional: 'Quién atiende', servicio: 'Servicio',
  codigo: 'Código de la cita', link: 'Link para reservar', link_cita: 'Link a su pase de la cita', link_confirmar: 'Link para confirmar la cita', link_resena: 'Link para dejar su reseña', premio: 'Premio de la tarjeta',
  faltan: 'Sellos que le faltan', sellos: 'Sellos de regalo', meta: 'Sellos para completar', cupon: 'Código del cupón',
  monto: 'Monto del abono', comprobante: 'Número del comprobante de pago', promo: 'Nombre de la promo', vence: 'Fecha en que vence',
};

/** Rellena {variables}. Las que no existan quedan vacías. */
export const rellenar = (txt, v) => String(txt || '').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '').replace(/ {2,}/g, ' ').trim();

/* ===== Plantillas de WhatsApp (Meta) =====
   Fuera de las 24 h de conversación, WhatsApp solo deja enviar textos aprobados por Meta. Cada aviso al cliente tiene su plantilla fija "glow_<flujo>";
   el texto que edite el negocio se usa solo dentro de las 24 h. Reglas de Meta: no empezar ni terminar con una variable y no pegar dos variables. */
const U = 'UTILITY', M = 'MARKETING';
export const WA = {
  confirmacion: [U, 'Hola {nombre}, tu cita en {negocio} quedó confirmada para el {fecha} a las {hora} con {profesional}. Puedes verla o cambiarla aquí: {link_cita} . Te esperamos.'],
  abono_recibido: [U, 'Hola {nombre}, recibimos tu abono de {monto} para tu cita en {negocio} el {fecha} a las {hora}. Tu hora ya quedó apartada. Gracias.'],
  rec24: [U, 'Hola {nombre}, te recordamos tu cita de mañana a las {hora} en {negocio}. Confírmala o cámbiala aquí: {link_confirmar} . Gracias.'],
  rec_antes: [U, 'Hola {nombre}, hoy tienes cita a las {hora} en {negocio} con {profesional}. Aquí está tu pase: {link_cita} . Nos vemos pronto.'],
  cambio_hora: [U, 'Hola {nombre}, tu cita en {negocio} se movió al {fecha} a las {hora}. Si no te queda bien, cámbiala aquí: {link_cita} . Gracias por entender.'],
  cancelacion: [U, 'Hola {nombre}, tu cita del {fecha} a las {hora} en {negocio} quedó cancelada. Si no pediste este cambio, responde a este mensaje.'],
  espera_libre: [U, 'Hola {nombre}, se liberó un espacio el {fecha} en {negocio}, como nos pediste. Puedes apartarlo aquí: {link} . Se asigna por orden de llegada.'],
  no_show: [U, 'Hola {nombre}, hoy tenías cita a las {hora} en {negocio} y no pudimos atenderte. Puedes reagendarla aquí: {link} . Esperamos que todo esté bien.'],
  gracias: [M, 'Hola {nombre}, gracias por venir a {negocio}. Si tienes un minuto, cuéntanos cómo te fue aquí: {link_resena} . Tu opinión nos ayuda mucho.'],
  premio: [M, 'Hola {nombre}, completaste tu tarjeta en {negocio}. Tu premio es: {premio}. Muestra el código {cupon} en tu próxima visita.'],
  tetoca: [M, 'Hola {nombre}, ya te toca tu próxima cita en {negocio}. Aparta tu hora aquí: {link} . Te esperamos.'],
  extranamos: [M, 'Hola {nombre}, hace tiempo que no te vemos en {negocio}. Cuando quieras volver, reserva aquí: {link} . Será un gusto atenderte.'],
  cumple: [M, 'Hola {nombre}, feliz cumpleaños de parte de {negocio}. Si quieres celebrarlo con nosotros, aparta tu cita aquí: {link} . Que lo pases muy bien.'],
};
const EJ = { nombre: 'Ana', monto: '$10.00', negocio: 'Salón Aurora', fecha: 'viernes 8 de enero', hora: '3:00 pm', profesional: 'Carla', premio: 'Corte gratis', cupon: 'PREMIO-A1B2', link: 'https://somosglowapp.com/salon-aurora', link_cita: 'https://somosglowapp.com/salon-aurora?cita=AB12', link_confirmar: 'https://somosglowapp.com/salon-aurora?confirmar=AB12', link_resena: 'https://somosglowapp.com/salon-aurora?resena=AB12' };
/* Si hay que cambiar el texto de una plantilla ya aprobada, va con otro nombre. La primera de cancelación invitaba a reservar y Meta la pasó a promoción (cuesta 6 veces más). */
const OTRO_NOMBRE = { cancelacion: 'glow_cancelacion_2' };
export const nombreWA = k => OTRO_NOMBRE[k] || 'glow_' + k;
export const camposWA = k => [...(WA[k]?.[1] || '').matchAll(/\{(\w+)\}/g)].map(m => m[1]);
/** Lo que se manda a Meta para que apruebe la plantilla. */
export const plantillaWA = k => { let i = 0; return { name: nombreWA(k), language: 'es', category: WA[k][0], components: [{ type: 'BODY', text: WA[k][1].replace(/\{\w+\}/g, () => `{{${++i}}}`), example: { body_text: [camposWA(k).map(c => EJ[c])] } }] }; };
/** Los valores de un aviso, en el orden de su plantilla; null si falta alguno (entonces no se usa la plantilla). */
export const valoresWA = (k, v) => { const xs = camposWA(k).map(c => String(v?.[c] ?? '').replace(/\s+/g, ' ').trim().slice(0, 200)); return xs.length && xs.every(Boolean) ? xs : null; };
