import * as S from './store.js';
import { $, esc, setBrand, toast } from './ui.js';

/* Política de privacidad para los clientes de cada negocio (Ley 81 de 2019 de Panamá, protección de datos personales). */
export function render(el, [slug]) {
  const t = slug ? S.tenant(decodeURIComponent(slug)) : null; setBrand(t); document.title = 'Privacidad' + (t ? ' · ' + t.nombre : '');
  const neg = t ? esc(t.nombre) : 'el negocio';
  let yo = {}; try { yo = JSON.parse(localStorage.getItem('glow.yo.' + t?.id) || '{}'); } catch (e) {}
  el.innerHTML = `<main class="wrap" style="padding-top:36px;max-width:680px;line-height:1.65">
    ${t ? `<a href="#/s/${esc(t.slug)}" class="sm">‹ Volver a ${neg}</a>` : '<a href="#/" class="sm">‹ Volver</a>'}
    <h1 style="font-size:30px;margin:14px 0 6px">Cómo cuidamos tus datos</h1>
    <p class="mut sm">Última actualización: diciembre de 2026.</p>
    <h3 style="margin-top:22px">Quién es responsable</h3><p>${neg} es responsable de tus datos. Usa Glow, una plataforma de citas hecha en Panamá, para guardarlos y enviarte tus mensajes. Glow solo los trata por encargo de ${neg} y no los vende ni los comparte con otros negocios.</p>
    <h3>Qué datos guardamos</h3><p>Tu nombre, tu número de WhatsApp, tus citas (servicio, fecha, profesional), tus compras y sellos de fidelidad, y las reseñas que dejes. Si lo das, tu cumpleaños y tu correo. Si entras con Google, solo recibimos tu nombre, tu correo y tu foto de perfil: nunca tu contraseña ni tus correos.</p>
    <h3>Para qué los usamos</h3><p>Para agendar y confirmar tus citas, enviarte recordatorios, llevar tu tarjeta de fidelidad y atenderte mejor. Solo te enviamos promociones si marcaste esa casilla al reservar.</p>
    <h3>Cuánto tiempo</h3><p>Mientras seas cliente de ${neg}. Si pides que borremos tus datos, se eliminan salvo lo que la ley obligue a conservar, como facturas.</p>
    <h3>Tus derechos</h3><p>Puedes pedir ver, corregir, borrar o llevarte tus datos, y oponerte a que los usemos para promociones. Escríbele a ${neg}${t?.tel ? ` al ${esc(t.tel)}` : ''} o a Glow por WhatsApp al +507 6130-5139. Te respondemos en un plazo máximo de 10 días hábiles.</p>
    <div class="card flat" style="margin-top:22px"><div class="b">Promociones por WhatsApp</div><p class="sm mut" style="margin:4px 0 12px">${yo.tel ? `Estás registrado con ${esc(yo.tel)}.` : 'Reserva al menos una vez desde este celular para administrar tus avisos aquí.'}</p>
      ${yo.tel ? `<button class="btn ghost w" id="baja">${yo.promos ? 'Dejar de recibir promociones' : 'Ya no recibes promociones · Volver a recibirlas'}</button>` : ''}</div>
  </main>`;
  const b = $('#baja', el); if (b) b.onclick = () => {
    const dig = String(yo.tel).replace(/\D/g, '').slice(-8); const c = S.clients(t.id).find(x => String(x.tel).replace(/\D/g, '').slice(-8) === dig);
    yo.promos = !yo.promos; localStorage.setItem('glow.yo.' + t.id, JSON.stringify(yo));
    if (c) S.saveClient({ id: c.id, promos: yo.promos, baja: !yo.promos });
    toast(yo.promos ? 'Listo, recibirás promociones' : 'Listo, ya no recibirás promociones'); render(el, [slug]);
  };
}
