/* Prueba de llamada: el dueño habla con su asistente de teléfono desde el panel. El micrófono y la voz son los del navegador (gratis);
   contesta el mismo servidor que atenderá la línea. Nada de lo que se diga aquí toca la agenda. */
import { $, esc, ic, sheet, closeSheet } from './ui.js';
import * as PG from './pagos.js';
import * as N from './nube.js';

const Oido = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const saludo = t => `Hola, gracias por llamar a ${String(t.nombre).replace(/&/g, 'y').replace(/·/g, ',')}. Soy ${t.asistente?.nombre && t.asistente.nombre !== 'Glow' ? t.asistente.nombre + ', el' : 'el'} asistente virtual. ¿En qué te ayudo?`;
/** Tarjeta de la pestaña «Llamadas». */
export const tarjeta = t => `<div class="card flat" style="max-width:560px"><div class="row sp"><h3 style="margin:0">Que tu teléfono se conteste solo</h3><span class="pill warn">En prueba</span></div>
  <p class="sm mut" style="margin:8px 0 0">Cuando no puedes contestar, tu asistente atiende la llamada: da precios y horarios, agenda la cita y te deja los recados. A tu cliente le llega la confirmación por WhatsApp.</p>
  <button class="btn w" data-a="llamar" style="margin-top:14px">${ic('bell', 17)} Hacer una llamada de prueba</button>
  <p class="xs mut" style="margin:10px 0 0">La prueba usa el micrófono de este equipo y no agenda nada. Por seguridad, por teléfono no se consultan ni se cancelan citas: el asistente deja el recado.</p></div>`;

export function abrir(t, { alCerrar } = {}) {
  let msgs = [], estado = 'hablando', rec = null, vivo = true, turno = 0; const R = Oido();
  sheet(`<div class="c"><div class="b" style="font-size:18px">${esc(t.nombre)}</div><div class="sm mut" id="ll-e" role="status" aria-live="polite">Llamando…</div></div>
    <div id="ll-c" class="col" style="gap:8px;min-height:180px;max-height:42vh;overflow:auto;padding:10px;margin:14px 0;border-radius:16px;background:var(--surf)"></div>
    <form id="ll-f" class="row" style="gap:8px"><input id="ll-i" placeholder="O escribe lo que dirías…" aria-label="Escribe lo que dirías" autocomplete="off" maxlength="300"><button class="btn ghost" aria-label="Enviar">${ic('next', 16)}</button></form>
    <div class="grid g2" style="margin-top:12px"><button class="btn" id="ll-m">Hablar</button><button class="btn ghost" id="ll-x">Colgar</button></div>`, { onClose: () => { vivo = false; callar(); alCerrar && alCerrar(); } });
  const pon = (e, x) => { estado = e; if (!vivo) return; $('#ll-e').textContent = x || { hablando: 'El asistente está hablando', oyendo: 'Te escucho…', pensando: 'Un momento…', lista: 'Toca Hablar y dile qué necesitas', fin: 'Llamada terminada' }[e]; const m = $('#ll-m'); m.disabled = e === 'pensando' || e === 'fin'; m.textContent = e === 'oyendo' ? 'Escuchando…' : 'Hablar'; };
  const pinta = () => { const c = $('#ll-c'); if (!c) return; c.innerHTML = msgs.map(m => `<div class="bub ${m.de === 'cliente' ? 'yo' : 'ia'}" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(m.t)}</div>`).join(''); c.scrollTop = c.scrollHeight; };
  function callar() { try { rec?.abort(); } catch (e) {} rec = null; window.speechSynthesis?.cancel(); }
  const leer = (x, luego) => { // lee en voz alta; si el equipo no tiene voz, sigue igual
    const V = window.speechSynthesis; let ya = false; const sigue = () => { if (!ya && vivo) { ya = true; clearTimeout(tope); luego(); } }, tope = setTimeout(sigue, 2500 + x.length * 90); if (!V || !window.SpeechSynthesisUtterance) return setTimeout(sigue, 300);
    try { V.cancel(); const u = new SpeechSynthesisUtterance(x), vs = V.getVoices(); u.lang = 'es-MX'; u.voice = vs.find(v => /es[-_](PA|MX|US|419)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null; u.onend = u.onerror = sigue; V.speak(u); } catch (e) { sigue(); } };
  const dice = (x, fin) => { msgs.push({ de: 'ia', t: x }); pinta(); pon('hablando'); leer(x, () => fin ? pon('fin') : R ? oir() : pon('lista', 'Escribe lo que dirías')); };
  function oir() {
    if (!vivo || !R || estado === 'pensando' || estado === 'fin') return; callar(); let dicho = ''; const r = rec = new R(); r.lang = 'es-PA'; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = e => { dicho = [...e.results].map(x => x[0].transcript).join(' ').trim(); };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') pon('lista', 'Permite el micrófono en tu navegador, o escribe abajo'); };
    r.onend = () => { if (rec !== r || !vivo) return; rec = null; if (dicho) envia(dicho); else if (estado === 'oyendo') pon('lista'); };
    pon('oyendo'); try { r.start(); } catch (e) { pon('lista'); }
  }
  async function envia(x) {
    if (estado === 'pensando' || estado === 'fin' || !vivo) return; callar(); msgs.push({ de: 'cliente', t: x }); pinta(); pon('pensando'); const k = ++turno;
    try {
      const token = await N.idToken(); if (!token) throw new Error('Inicia sesión en tu panel para probar la llamada.');
      const r = await fetch(PG.servidor() + '/llamadas/probar', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ tid: t.id, msgs }) }), j = await r.json().catch(() => ({}));
      if (!vivo || k !== turno) return; if (!r.ok || !j.texto) throw new Error(j.error || 'No pudo contestar. Intenta otra vez.'); dice(j.texto, j.fin);
    } catch (e) { if (vivo && k === turno) { msgs.pop(); pinta(); pon('lista', e instanceof TypeError ? 'Sin conexión. Intenta otra vez.' : e.message); } }
  }
  $('#ll-m').onclick = () => { if (estado === 'oyendo') { try { rec?.stop(); } catch (e) {} } else R ? oir() : $('#ll-i').focus(); };
  $('#ll-x').onclick = () => closeSheet();
  $('#ll-f').onsubmit = e => { e.preventDefault(); const i = $('#ll-i'), x = i.value.trim(); if (!x || estado === 'pensando' || estado === 'fin') return; i.value = ''; envia(x); };
  dice(saludo(t));
}
