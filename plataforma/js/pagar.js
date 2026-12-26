import * as S from './store.js';
import * as N from './nube.js';
import * as PG from './pagos.js';
import * as CK from './checkout.js';
import { VERSION as TERMINOS } from './terminos.js';
import { esc, ic, setBrand, pagoSheet, confetti, toast, botonAcepta } from './ui.js';
import * as CAP from './capacitacion.js';

/* Link de pago que Glow le manda a un negocio por WhatsApp (instalación o mensualidad).
   El negocio lo abre en su celular y paga con tarjeta o transferencia. El monto lo calcula Glow, no el link.
   En la versión real el link lo genera Tilopay y el pago se confirma con el aviso del procesador en el servidor;
   en este prototipo no se cobra dinero real. */
const INCLUYE = {
  propia: ['Guía paso a paso y videos', 'Soporte por WhatsApp con una persona en Panamá'],
  express: ['Configuramos tus servicios, precios, equipo y horarios', 'Tu perfil de Google listo para reservar', '1 hora de capacitación por videollamada'],
  completa: ['Todo lo de Express', 'Pasamos tus clientes a Glow', 'Vinil en tu entrada, póster NFC y stickers para cada estación', 'Reel en colaboración para tu Instagram', 'Capacitación en tu local a todo el equipo'],
};

export function render(el, [slug]) {
  setBrand(null); document.title = 'Pagar a Glow';
  const t = S.tenant(slug);
  const caja = body => { el.innerHTML = `<main class="wrap" style="padding-top:36px;max-width:480px"><div class="c"><img src="img/glow-logo-dark.png" alt="Glow" style="height:30px"></div>${body}</main>`; };
  if (!t) return caja(`<div class="card flat c" style="margin-top:24px"><h2>No encontramos este link</h2><p class="mut sm">Escríbenos por WhatsApp y te mandamos uno nuevo.</p></div>`);
  const c = new URLSearchParams(location.hash.split('?')[1] || '').get('c') || '';
  /* regreso de Tilopay: el servidor ya verificó y registró el pago */
  const vuelta = new URLSearchParams(location.hash.split('?')[1] || '').get('pago');
  if (vuelta === 'ok') { confetti(); return caja(`<div class="card glass c in" style="margin-top:20px"><div class="ico" style="margin:0 auto;width:64px;height:64px;border-radius:22px;background:var(--grad);color:var(--ink);border:0">${ic('check', 30)}</div><h2 style="margin:14px 0 6px">¡Pago recibido!</h2><p class="mut sm">Gracias, ${esc(t.nombre)}. Te llega el comprobante por WhatsApp.</p>${S.tenant(slug).capacitacion ? '' : `<div class="card flat" style="margin-top:14px;text-align:left">${CAP.html(t.id)}</div>`}</div>`), el.querySelector('#cap') && CAP.bind(el, t.id); }
  if (vuelta === 'revisar') return caja(`<div class="card glass c in" style="margin-top:20px"><h2 style="margin:4px 0 6px">Estamos confirmando tu pago</h2><p class="mut sm">Tu banco lo aprobó y falta que quede registrado. <b>No pagues otra vez.</b> Escríbenos por WhatsApp y lo revisamos contigo.</p></div>`);
  if (vuelta === 'no') setTimeout(() => import('./ui.js').then(u => u.toast('El pago no se completó. Puedes intentarlo de nuevo.', 'x')), 300);
  const pinta = () => {
    const tt = t.cobro ? S.tenant(slug) : { ...t, cobro: { inst: 'propia' } };
    const pp = S.porPagarGlow(tt, c === 'instalacion' || c === 'mensualidad' ? c : '');
    const pagada = pp.concepto === 'instalacion' && tt.cobro?.instPagada;
    const P = S.PLANES.find(p => p.k === tt.plan), mes = pp.concepto === 'mensualidad', menos = mes && pp.monto < S.mensualidad(tt);
    const lista = pp.concepto === 'instalacion' ? INCLUYE[tt.cobro?.inst || 'completa'] : [`Tu app en línea con el plan ${tt.plan}${P ? ` (${P.d.toLowerCase()})` : ''}`, 'Recordatorios por WhatsApp, fidelidad y reportes', 'Soporte y mejoras sin costo extra'];
    caja(`<div class="card glass in" style="margin-top:20px"><div class="xs mut">Pago a GLOW APP</div><h2 style="margin:4px 0 2px">${esc(pp.txt)}</h2><div class="sm mut">${esc(tt.nombre)}</div>
      <div style="font-size:44px;font-weight:800;letter-spacing:-.03em;margin:12px 0 4px">${S.money(pp.monto)}</div>
      ${pp.concepto === 'mensualidad' && !tt.cobro?.pagos && pp.monto < S.mensualidad(tt) ? '<div class="pill br">Primer mes a mitad de precio</div>' : ''}
      <hr><div class="xs mut" style="margin-bottom:6px">Qué incluye</div>${lista.map(x => `<div class="row sm" style="gap:8px;align-items:flex-start;margin:6px 0"><span style="color:var(--ok)">${ic('check', 16)}</span>${esc(x)}</div>`).join('')}
      ${pagada ? `<div class="pill ok" style="margin-top:14px">${ic('check', 14)} Ya está pagada. ¡Gracias!</div>` : PG.real(tt) ? (mes ? botonAcepta({ id: 'pg-sus', txt: `Suscribirme por ${S.money(pp.monto)}${menos ? '' : ' al mes'}`, sub: menos ? `Después, ${S.money(S.mensualidad(tt))} al mes` : `Se renueva cada 30 días por ${S.money(S.mensualidad(tt))}`, auto: `el cobro de ${S.money(S.mensualidad(tt))} cada 30 días hasta que canceles` }) + `<button class="btn ghost sm w" id="pg-una" style="margin-top:12px">Prefiero pagar solo este mes</button>` : botonAcepta({ id: 'pg-una', txt: `Pagar ${S.money(pp.monto)}` })) : `<button class="btn w" data-a="pagar" style="margin-top:16px">${ic('lock', 17)} Pagar ${S.money(pp.monto)}</button>`}
      <div class="row xs mut" style="gap:6px;justify-content:center;margin-top:12px">${ic('lock', 14)} Pago protegido · Glow no ve ni guarda los datos de tu tarjeta</div></div>
      <p class="xs dim c" style="margin-top:12px">Sin permanencia: cancelas cuando quieras. Si tienes dudas, responde al WhatsApp por donde te llegó este link.</p>`);
    const va = guardar => CK.pagarAqui({ datos: { tipo: 'glow', tid: tt.id, c: pp.concepto }, respaldo: { ruta: '/cobros/enlace', datos: { tid: tt.id, c: pp.concepto, guardar, ...(guardar || !mes ? { acepto: { version: TERMINOS } } : {}) } }, monto: pp.monto, a: 'GLOW APP', concepto: pp.txt + ' · ' + tt.nombre }).catch(e => toast(e.message, 'x'));
    const sus = el.querySelector('#pg-sus'), una = el.querySelector('#pg-una'); if (sus) sus.onclick = () => va(true); if (una) una.onclick = () => va(false);
    const b = el.querySelector('[data-a=pagar]'); if (!b) return;
    b.onclick = () => pagoSheet({ monto: pp.monto, a: 'GLOW APP', concepto: pp.txt + ' · ' + tt.nombre, metodos: ['Tarjeta', 'ACH'], tel: tt.tel || '', guardar: true, onPagado: (m, ex = {}) => {
      /* Prototipo: con la nube activa el registro lo hace el servidor al recibir el aviso del procesador; aquí solo en modo demo. */
      if (!N.activa() && t.cobro) { S.registrarPago(t.id, { concepto: pp.concepto, monto: pp.monto, metodo: m === 'Tarjeta' ? 'Link de pago (tarjeta)' : 'Transferencia', nota: 'Pago por link' }); if (ex.guardar) S.guardar('tenants', { id: t.id, cobro: { ...S.tenant(t.id).cobro, auto: true, tarjeta: 'Visa •••• 4242 (ejemplo)' } }); }
      confetti();
      caja(`<div class="card glass c in" style="margin-top:20px"><div class="ico" style="margin:0 auto;width:64px;height:64px;border-radius:22px;background:var(--grad);color:var(--ink);border:0">${ic('check', 30)}</div>
        <h2 style="margin:14px 0 6px">${m === 'ACH' ? '¡Gracias! Te confirmamos al ver la transferencia' : '¡Pago recibido!'}</h2><p class="mut sm">${esc(pp.txt)} · ${S.money(pp.monto)}. Te llega el comprobante por WhatsApp.</p>
        ${pp.concepto === 'instalacion' ? '<p class="sm" style="margin-top:10px">Tu app queda en línea en 7 días y tus 15 días gratis empiezan ese día.</p>' : ''}${S.tenant(slug).capacitacion ? `<div class="card flat" style="margin-top:14px;text-align:left">${CAP.resumen(S.tenant(slug).capacitacion)}</div>` : CAP.html(t.id)}</div><p class="xs dim c" style="margin-top:12px">Prototipo: no se cobró dinero real.</p>`);
      if (el.querySelector('#cap')) CAP.bind(el, t.id);
    } });
  };
  pinta();
}
