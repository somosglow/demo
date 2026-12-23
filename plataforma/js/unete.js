import * as S from './store.js';
import { esc, ic, setBrand, tilt } from './ui.js';
const GLOW_WA = '50760029723';

/* Entrada por el link de un aliado: guarda quién recomendó al salón y lo lleva a crear su app. */
export function render(el, [cod]) {
  const codigo = String(cod).toUpperCase().slice(0, 20), a = S.aliado(cod); setBrand(null); document.title = 'Únete a Glow';
  try { localStorage.setItem('glow.ref', a?.codigo || codigo); } catch (e) {}
  el.innerHTML = `<main class="wrap c" style="padding-top:44px;max-width:520px"><img src="img/glow-logo-dark.png" style="height:34px" alt="Glow">
    ${a ? `<div class="pill br in" style="margin:18px auto 0;display:inline-flex">Recomendado por ${esc(a.nombre)}</div>` : ''}
    <h1 class="in2" style="font-size:34px;margin:16px 0 8px">Tu negocio, con su propia app</h1>
    <p class="mut in2">Tus clientes reservan solos a cualquier hora, reciben su recordatorio y vuelven con su tarjeta de fidelidad. Tú ves todo desde el celular.</p>
    ${a ? `<div class="card flat in3" style="margin-top:18px;text-align:left"><div class="b">${esc(a.beneficio || '15 días gratis')}</div><div class="sm mut" style="margin-top:4px">Por venir recomendado por ${esc(a.nombre)}.</div></div>` : ''}
    <div class="card flat in3" style="margin-top:12px;text-align:left">${S.PLANES.map(P => `<div class="stat-line"><span>Plan ${P.k}${P.k === 'Pro' ? ', con asistente de WhatsApp' : ''}</span><b>${S.money(P.p)}/mes</b></div>`).join('')}<div class="stat-line"><span>Instalación</span><b>No hay</b></div><p class="xs mut" style="margin:8px 0 0">${S.PRUEBA_DIAS} días gratis. Sin contrato de permanencia.</p></div>
    <a class="btn w in3" style="margin-top:18px" href="#/crear">${ic('bolt', 18)} Crear mi app gratis</a>
    <a class="btn ghost w in3" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/${GLOW_WA}?text=${encodeURIComponent(`Hola, quiero la app de Glow para mi negocio. Vengo recomendado por ${a ? a.nombre + ' (código ' + a.codigo + ')' : 'un aliado (código ' + codigo + ')'}.`)}">${ic('wa', 18)} Prefiero preguntar primero</a>
    <p class="xs dim" style="margin-top:12px">La creas en menos de 10 minutos y te ayudamos por WhatsApp si te trabas.</p></main>`;
  tilt(el);
}
