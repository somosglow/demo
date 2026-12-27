/* Glow · Comprobantes por correo (Resend). Se envían solos al aprobarse un pago:
   - Abono de cita: al cliente (si dejó correo) y al negocio.
   - Pago a Glow (instalación o mensualidad): al dueño del negocio y a Glow.
   Sin el secreto RESEND_API_KEY no se envía nada (solo queda en el registro). Remitente: CORREO_DE (dominio verificado en Resend).
   Esto es un comprobante de pago, no la factura electrónica de la DGI (esa la emite el facturador/PAC). */
import * as DB from './db.js';
import * as VEN from './ventas.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plata = n => '$' + Number(n || 0).toFixed(2);
export const correoValido = c => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c || ''));

/** HTML del comprobante (simple, se ve bien en el celular). filas = [[etiqueta, valor], ...] */
export function comprobanteHTML({ titulo, negocio, filas, pie = '', nota = 'Pago procesado de forma segura por Tilopay · Glow', boton = '', link = '' }) {
  return `<!doctype html><html><body style="margin:0;background:#f6f4f0;font-family:Arial,Helvetica,sans-serif;color:#1d1b18">
<div style="max-width:480px;margin:0 auto;padding:24px"><div style="background:#fff;border-radius:16px;padding:24px">
<div style="font-size:13px;color:#7a746c">${esc(negocio)}</div><h1 style="font-size:22px;margin:6px 0 16px">${esc(titulo)}</h1>
<table style="width:100%;border-collapse:collapse;font-size:15px">${filas.map(([k, v]) => `<tr><td style="padding:8px 0;color:#7a746c;border-top:1px solid #eee">${esc(k)}</td><td style="padding:8px 0;text-align:right;font-weight:bold;border-top:1px solid #eee">${esc(v)}</td></tr>`).join('')}</table>
${pie ? `<p style="font-size:13px;color:#7a746c;margin-top:16px">${esc(pie)}</p>` : ''}${link ? `<p style="margin:20px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#FF7A59;color:#1d1b18;font-weight:bold;text-decoration:none;padding:13px 20px;border-radius:12px">${esc(boton)}</a></p>` : ''}</div>
<p style="font-size:12px;color:#9a948c;text-align:center">${esc(nota)}</p></div></body></html>`;
}

/** Mensaje sencillo para el dueño de un negocio, con un botón. */
export function avisoHTML({ titulo, texto, boton = '', link = '' }) {
  return `<!doctype html><html><body style="margin:0;background:#f6f4f0;font-family:Arial,Helvetica,sans-serif;color:#1d1b18">
<div style="max-width:480px;margin:0 auto;padding:24px"><div style="background:#fff;border-radius:16px;padding:24px"><h1 style="font-size:22px;line-height:1.25;margin:0 0 14px">${esc(titulo)}</h1>
<p style="font-size:16px;line-height:1.5;margin:0;white-space:pre-line">${esc(texto)}</p>
${link ? `<p style="margin:22px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#FF7A59;color:#1d1b18;font-weight:bold;text-decoration:none;padding:14px 22px;border-radius:12px">${esc(boton || 'Abrir mi panel')}</a></p>` : ''}</div>
<p style="font-size:12px;color:#8a847c;text-align:center">Glow · Te escribimos porque creaste tu app con nosotros. ¿Dudas? Responde este correo.</p></div></body></html>`;
}
/** Correo del dueño: el de la ficha o el de la cuenta con la que se registró (guardado en privado). */
export async function delDueno(env, n) { return n.email || (await DB.leer(env, `negocios/${n.id}/privado/acceso`).catch(() => null))?.duenoCorreo || ''; }

/** Envía un correo. Devuelve true si salió. */
export async function enviar(env, { para, asunto, html }, fetcher = fetch) {
  const lista = [].concat(para).filter(correoValido); if (!lista.length) return false;
  if (!env.RESEND_API_KEY) { // plan B: Gmail de Glow por el Apps Script de ventas
    if (VEN.activo(env)) return VEN.correo(env, { para: lista, asunto, html }, fetcher);
    console.log(`[correo sin activar] ${asunto} → ${lista.length} destinatario(s)`); return false; }
  const r = await fetcher('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.CORREO_DE || 'Glow <pagos@somosglow.app>', to: lista, subject: asunto, html }) });
  if (!r.ok) console.error('correo', r.status, await r.text().catch(() => ''));
  return r.ok;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** '2026-12-27' o '2026-12-27T15:30' → '27 de diciembre de 2026' ('27 de diciembre de 2026, 3:30 p. m.' con conHora). */
export function fechaLarga(f, conHora = false) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(f || ''); if (!m) return f || '—';
  const h = +m[4]; return `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}${conHora && m[4] ? `, ${h % 12 || 12}:${m[5]} ${h < 12 ? 'a. m.' : 'p. m.'}` : ''}`;
}
export const abonoCliente = (n, b, monto, ref) => ({ asunto: `Comprobante de tu abono · ${n.nombre}`, html: comprobanteHTML({ titulo: 'Recibimos tu abono', negocio: n.nombre,
  filas: [['Monto', plata(monto)], ['Cita', fechaLarga(b.inicio, true)], ['Código de cita', b.codigo || ''], ['Referencia', ref]], pie: 'El abono se descuenta del total de tu cita.' }) });
export const pagoGlow = (n, p, acepto = null) => ({ asunto: `Comprobante Glow · ${p.concepto === 'instalacion' ? 'Instalación' : p.concepto === 'verificacion' ? 'Tarjeta verificada' : 'Mensualidad'} ${plata(p.monto)}`, html: comprobanteHTML({ titulo: 'Gracias por tu pago', negocio: 'GLOW APP',
  filas: [['Negocio', n.nombre], ['Concepto', p.concepto === 'instalacion' ? 'Instalación' : p.concepto === 'verificacion' ? 'Verificación de tarjeta (se descuenta de tu primer mes)' : 'Mensualidad plan ' + n.plan], ['Monto', plata(p.monto)], ['Método', p.metodo], ['Fecha', fechaLarga(p.fecha)], ['N.º', p.id.toUpperCase()], ['Próximo cobro', fechaLarga(n.cobro?.proximo)], ...(acepto ? [['Términos aceptados', `Versión ${acepto.version}, ${fechaLarga(acepto.fecha, true)}`]] : [])],
  pie: acepto?.auto ? `Autorizaste el cobro automático de ${plata(acepto.mensual)} cada 30 días. Te avisamos 3 días antes y lo apagas cuando quieras en Mi plan Glow. Términos: https://somosglowapp.com/plataforma/#/terminos` : '' }) });
