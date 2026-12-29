/* Glow · Mensajes: lo que la gente escribe al WhatsApp, Instagram y Facebook de Glow. La IA contesta sola; aquí se lee, se contesta a mano y se pausa la IA.
   Los chats no se leen de la base de datos: los entrega el servidor solo a una cuenta que administra Glow. */
import * as N from './nube.js';
import { servidor } from './pagos.js';
import { $, $$, esc, ic, toast } from './ui.js';

const CANAL = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', web: 'Chat de Glow', telefono: 'Teléfono' };
const pedir = async (accion, x = {}) => {
  const tk = await N.idToken(); if (!tk) throw Object.assign(new Error('sesion'), { sesion: true });
  const r = await fetch(servidor() + '/glow/mensajes', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tk }, body: JSON.stringify({ accion, ...x }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'No se pudo conectar.'), { sesion: r.status === 401 || r.status === 403 }); return j;
};
const hora = f => { const d = new Date(f), h = new Date(); const t = d.toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === h.toDateString() ? t : d.toLocaleDateString('es-PA', { day: 'numeric', month: 'short' }) + ', ' + t; };
const tel = t => String(t).replace(/^507(\d{4})(\d{4})$/, '$1-$2');
const quien = c => c.nombre || (c.tel ? tel(c.tel) : 'Cliente de ' + CANAL[c.canal]);

export function render(el, NAV) {
  let chats = null, abierto = null, chat = null, filtro = 'todos', error = null, vivo = true, reloj = 0, ocupado = false;
  el.innerHTML = `<header class="top"><div class="wide in-top"><a class="logo" href="#/"><img src="img/glow-logo-dark.png" style="height:26px" alt="Glow"></a><span class="pill br">Panel maestro</span><div class="g"></div></div></header>
    <main class="wide" style="padding:22px 20px 40px">${NAV('mensajes')}
      <h1 class="in" style="font-size:32px">Mensajes</h1><p class="mut in" style="max-width:640px">Todo lo que le escriben a Glow. La IA contesta sola las 24 horas; cuando contestas tú, ella se pausa 2 horas en ese chat.</p>
      <div class="ms" id="ms"><section class="ms-l"><div class="ms-f" id="ms-f"></div><div id="ms-lista"></div></section><section class="ms-c" id="ms-chat"></section></div></main>`;
  const L = $('#ms-lista', el), C = $('#ms-chat', el), F = $('#ms-f', el);
  const pintarLista = () => {
    const cs = chats || [], piden = cs.filter(c => c.pide).length, nuevos = cs.filter(c => c.nuevo).length;
    F.innerHTML = [['todos', 'Todos'], ['pide', `Piden persona${piden ? ` (${piden})` : ''}`], ['nuevo', `Sin leer${nuevos ? ` (${nuevos})` : ''}`]].map(([k, n]) => `<button class="${filtro === k ? 'on' : ''}" data-f="${k}">${n}</button>`).join('');
    if (error) { L.innerHTML = `<div class="ms-v"><b>${error.sesion ? 'Entra con tu cuenta de Glow' : 'No se pudieron cargar los mensajes'}</b><p>${error.sesion ? 'Por seguridad, los chats solo se abren con la cuenta que administra Glow.' : esc(error.message)}</p>${error.sesion ? '' : '<button class="btn sm" data-otra>Intentar otra vez</button>'}</div>`; return; }
    if (!chats) { L.innerHTML = '<div class="ms-v"><p>Cargando…</p></div>'; return; }
    const ver = cs.filter(c => filtro === 'todos' || c[filtro]);
    L.innerHTML = ver.map(c => `<button class="ms-i ${c.id === abierto ? 'on' : ''} ${c.nuevo ? 'nuevo' : ''}" data-id="${esc(c.id)}"><span class="ms-a ${c.canal}">${esc(quien(c).slice(0, 1).toUpperCase())}</span><span class="ms-t"><b>${esc(quien(c))}</b><span>${c.ultimo ? (c.ultimo.de === 'ia' ? 'IA: ' : c.ultimo.de === 'wander' ? 'Tú: ' : '') + esc(c.ultimo.t) : ''}</span>${c.pide ? '<em>Pide hablar contigo</em>' : ''}</span><time>${c.ultimo ? hora(c.ultimo.f) : ''}</time></button>`).join('') || `<div class="ms-v"><b>${filtro === 'todos' ? 'Todavía no hay mensajes' : 'Nada pendiente aquí'}</b><p>${filtro === 'todos' ? 'Cuando alguien le escriba a Glow, aparece aquí.' : ''}</p></div>`;
  };
  const pintarChat = (bajar = true) => {
    $('#ms', el).classList.toggle('abierto', !!abierto);
    if (!abierto) { C.innerHTML = '<div class="ms-v"><p>Escoge una conversación para leerla.</p></div>'; return; }
    if (!chat) { C.innerHTML = '<div class="ms-v"><p>Abriendo…</p></div>'; return; }
    const c = chat, borrador = $('textarea', C)?.value || '', foco = document.activeElement === $('textarea', C);
    C.innerHTML = `<div class="ms-h"><button class="ms-b" data-volver aria-label="Volver">${ic('back', 18)}</button><div class="g"><b>${esc(quien(c))}</b><span>${CANAL[c.canal]}${c.tel ? ' · ' + esc(tel(c.tel)) : ''}</span></div>
        <button class="btn ghost sm" data-ia>${c.pausada ? 'Encender IA' : 'Pausar IA'}</button></div>
      ${c.pide ? `<div class="ms-p"><span><b>Pidió hablar contigo.</b> ${esc(c.pide.motivo || '')}</span><button class="btn ghost sm" data-listo>Ya lo atendí</button></div>` : ''}
      <div class="ms-m">${c.msgs.map(m => `<div class="ms-g ${m.de === 'cliente' ? '' : 'mio'} ${m.de}"><p>${esc(m.t)}</p><time>${m.de === 'ia' ? 'IA · ' : m.de === 'wander' ? 'Tú · ' : ''}${hora(m.f)}</time></div>`).join('')}</div>
      <p class="ms-e">${c.pausada ? (c.pausada - Date.now() > 864e5 ? 'La IA está en pausa: aquí contestas solo tú.' : `La IA está en pausa hasta las ${new Date(c.pausada).toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' })}`) : 'La IA está contestando este chat.'}</p>
      ${!c.puede ? '<div class="ms-p"><span>${c.canal === 'web' || c.canal === 'telefono' ? 'Aquí no se puede contestar. Si dejó su WhatsApp, escríbele por ahí.' : 'Este chat llegó por ManyChat. Contéstalo desde Instagram.'}</span></div>' : c.abierto ? `<form class="ms-r"><textarea rows="1" maxlength="1900" placeholder="Escribe tu respuesta" aria-label="Tu respuesta"></textarea><button class="btn">Enviar</button></form>`
      : `<div class="ms-p"><span>Pasaron más de 24 horas desde su último mensaje. Meta solo deja contestar dentro de ese tiempo.</span>${c.tel ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${esc(c.tel)}">Escribirle desde mi WhatsApp</a>` : ''}</div>`}`;
    const t = $('textarea', C); if (t) { t.value = borrador; if (foco) t.focus(); const alto = () => { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; }; t.oninput = alto; alto(); t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('form', C).requestSubmit(); } }; }
    if (bajar) { const m = $('.ms-m', C); m.scrollTop = m.scrollHeight; }
  };
  const cargar = async () => { try { chats = (await pedir('lista')).chats; error = null; } catch (e) { if (!chats || e.sesion) error = e; } if (vivo) pintarLista(); };
  const abrir = async (id, callado) => { if (!callado) { abierto = id; chat = null; pintarChat(); pintarLista(); } try { const c = (await pedir('ver', { id })).chat; if (!vivo || abierto !== id) return; const n = chat?.msgs.at(-1)?.f; const cambio = JSON.stringify(c) !== JSON.stringify(chat); chat = c; const x = chats?.find(y => y.id === id); if (x) x.nuevo = false; if (cambio) pintarChat(n !== c.msgs.at(-1)?.f); pintarLista(); } catch (e) { if (!callado) toast(e.message, 'x'); } };
  const hacer = async (accion, x) => { if (ocupado) return false; ocupado = true; try { const c = (await pedir(accion, { id: abierto, ...x })).chat; if (c.id === abierto) chat = c; return true; } catch (e) { toast(e.message, 'x'); return false; } finally { ocupado = false; } };
  el.onclick = async e => {
    const f = e.target.closest('[data-f]'), i = e.target.closest('[data-id]'); if (f) { filtro = f.dataset.f; return pintarLista(); } if (i) return abrir(i.dataset.id);
    if (e.target.closest('[data-otra]')) return cargar(); if (e.target.closest('[data-volver]')) { abierto = chat = null; pintarChat(); return pintarLista(); }
    if (e.target.closest('[data-ia]')) { const p = !chat.pausada; if (await hacer('ia', { pausar: p })) { toast(p ? 'IA en pausa en este chat' : 'La IA vuelve a contestar'); pintarChat(false); cargar(); } }
    if (e.target.closest('[data-listo]') && await hacer('listo')) { pintarChat(false); cargar(); }
  };
  el.onsubmit = async e => { e.preventDefault(); const t = $('textarea', C), v = t.value.trim(); if (!v) return; const b = $('form button', C); b.disabled = true; b.textContent = 'Enviando…';
    if (await hacer('responder', { texto: v })) { t.value = ''; pintarChat(); cargar(); } else { b.disabled = false; b.textContent = 'Enviar'; } };
  pintarLista(); pintarChat(); cargar();
  reloj = setInterval(() => { if (document.hidden || error?.sesion) return; cargar(); if (abierto && !ocupado) abrir(abierto, true); }, 15000);
  return () => { vivo = false; clearInterval(reloj); el.onclick = el.onsubmit = null; };
}
