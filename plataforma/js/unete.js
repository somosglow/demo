import * as S from './store.js';
import { esc, ic, setBrand, tilt } from './ui.js';
import * as N from './nube.js';
const GLOW_WA = '50761305139';

/* Entrada por el link de un aliado: guarda quién recomendó al salón y lo lleva a crear su app. */
export function render(el, [cod]) {
  const a = S.aliado(cod); setBrand(null); document.title = 'Únete a Glow';
  if (a) try { localStorage.setItem('glow.ref', a.codigo); } catch (e) {}
  el.innerHTML = `<main class="wrap c" style="padding-top:44px;max-width:520px"><img src="img/glow-logo-dark.png" style="height:34px" alt="Glow">
    ${a ? `<div class="pill br in" style="margin:18px auto 0;display:inline-flex">Recomendado por ${esc(a.nombre)}</div>` : ''}
    <h1 class="in2" style="font-size:34px;margin:16px 0 8px">Tu salón, con la agenda llena</h1>
    <p class="mut in2">Tus clientes reservan solos a cualquier hora, reciben su recordatorio y vuelven con su tarjeta de fidelidad. Tú ves todo desde el celular.</p>
    ${a ? `<div class="card flat in3" style="margin-top:18px;text-align:left"><div class="b">🎁 ${esc(a.beneficio || 'Primer mes gratis')}</div><div class="sm mut" style="margin-top:4px">Por venir recomendado por ${esc(a.nombre)}.</div></div>` : ''}
    <div class="card flat in3" style="margin-top:12px;text-align:left">${S.PLANES.map(P => `<div class="stat-line"><span>Plan ${P.k}${P.k === 'Pro' ? ', con asistente de WhatsApp' : ''}</span><b>${S.money(P.p)}/mes</b></div>`).join('')}<div class="stat-line"><span>Instalación (opcional, una vez)</span><b>Gratis, ${S.money(S.INSTALACION.express)} o ${S.money(S.INSTALACION.completa)}</b></div><p class="xs mut" style="margin:8px 0 0">${S.PRUEBA_DIAS} días gratis. Sin contrato de permanencia.</p></div>
    ${N.activa()
      /* Versión real: crear negocios es solo del equipo de Glow (firestore.rules), así que el salón nos escribe con el código del aliado y Glow lo instala. */
      ? `<a class="btn w in3" style="margin-top:18px" target="_blank" rel="noopener" href="https://wa.me/${GLOW_WA}?text=${encodeURIComponent(`Hola, quiero la app de Glow para mi negocio. Vengo recomendado por ${a ? a.nombre + ' (código ' + a.codigo + ')' : 'un aliado (código ' + String(cod).toUpperCase() + ')'}.`)}">${ic('wa', 18)} Quiero la app de mi salón</a>
    <p class="xs dim" style="margin-top:12px">Te escribimos por WhatsApp para dejar todo instalado. Tu código de aliado queda en el mensaje.</p></main>`
      : `<a class="btn w in3" style="margin-top:18px" href="#/glow/nuevo">${ic('bolt', 18)} Crear la app de mi salón</a>
    <p class="xs dim" style="margin-top:12px">Toma 5 minutos. Después te contactamos para dejar todo instalado.</p></main>`}`;
  tilt(el);
}
