/* Pantallas de acceso a la nube: iniciar sesión, crear cuenta y unirse a un negocio con el código de invitación. */
import * as N from './nube.js';
import { $, esc, toast } from './ui.js';
import { PROVEEDORES } from './nube-config.js';

const caja = (el, html) => { el.innerHTML = `<main class="wrap c" style="padding-top:56px;max-width:420px"><img src="img/glow-logo-dark.png" style="height:30px" alt="Glow">${html}</main>`; };
const err = e => ({ 'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/user-not-found': 'No hay una cuenta con ese correo.', 'auth/wrong-password': 'Contraseña incorrecta.', 'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Inicia sesión.', 'auth/weak-password': 'Escoge una contraseña más larga.', 'auth/invalid-email': 'Revisa el correo.', 'auth/too-many-requests': 'Demasiados intentos. Espera un momento.', 'auth/popup-blocked': 'Tu navegador bloqueó la ventana. Permite las ventanas emergentes y toca otra vez.', 'auth/account-exists-with-different-credential': 'Ese correo ya tiene cuenta. Entra con tu contraseña.', 'auth/unauthorized-domain': 'Entra con tu correo por ahora.', 'auth/operation-not-allowed': 'Entra con tu correo por ahora.', 'auth/network-request-failed': 'Sin conexión. Revisa tu internet.' }[e?.code] || 'No se pudo. Intenta otra vez.');

const LOGO = {
  google: '<svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8a10.1 10.1 0 0 1-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.9-12.3-9H4.4v5.7A22 22 0 0 0 24 46z"/><path fill="#FBBC05" d="M11.7 28.2a13.2 13.2 0 0 1 0-8.4v-5.7H4.4a22 22 0 0 0 0 19.8l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3A22 22 0 0 0 4.4 14.1l7.3 5.7c1.8-5.2 6.6-9 12.3-9z"/></svg>',
  apple: '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.6 2-3.7-1.1-1.6-2.8-1.8-3.4-1.8-1.5-.2-2.8.8-3.6.8-.7 0-1.9-.8-3.1-.8-1.6 0-3.1.9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.6.8 1.1 1.7 2.4 3 2.4 1.2-.1 1.6-.8 3.1-.8 1.4 0 1.8.8 3.1.7 1.3 0 2.1-1.1 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.6-1-2.6-3.8zM14 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1.1.1 2.2-.5 2.8-1.3z"/></svg>',
};
/* Google no deja iniciar sesión dentro del navegador de Instagram, Facebook, TikTok y parecidos: ahí se ofrece el correo o abrir en Safari/Chrome. */
export const dentroDeApp = (ua = navigator.userAgent) => /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Bytedance|Line\/|Snapchat|; wv\)/i.test(ua);
const k2 = b => b.dataset.prov === 'apple' ? 'Apple' : 'Google';
/** Botones de Google/Apple. `listo(usuario)` corre al entrar; los errores van a `falla(texto)`. Devuelve false si aquí no se pueden usar. */
export function rapidos(donde, { listo, falla = t => toast(t, 'x') }) {
  if (!donde || !PROVEEDORES.length || dentroDeApp()) return false;
  donde.innerHTML = PROVEEDORES.map(k => `<button type="button" class="btn-prov ${k}" data-prov="${k}">${LOGO[k]}<span>Continuar con ${k === 'apple' ? 'Apple' : 'Google'}</span></button>`).join('');
  N.prepararProveedor();
  donde.querySelectorAll('[data-prov]').forEach(b => b.onclick = async () => {
    if (b.disabled) return; b.disabled = true; const t = $('span', b), antes = t.textContent; t.textContent = 'Un momento…';
    // En el iPhone la página de Google abre en otra pestaña o el navegador la bloquea sin avisar: a los 8 s se explica qué hacer y se puede intentar otra vez.
    const intento = b._n = (b._n || 0) + 1, suelta = () => { if (b._n === intento) { b.disabled = false; t.textContent = antes; } };
    const espera = setTimeout(() => { if (b._n !== intento || !b.isConnected) return; suelta(); falla(`Si no ves la ventana de ${k2(b)}, búscala en tus otras pestañas. Si no está, toca el botón otra vez y permite las ventanas emergentes, o entra con tu correo.`); }, 8000);
    try { const u = await N.conProveedor(b.dataset.prov); clearTimeout(espera); await listo(u); }
    catch (x) { if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(x?.code)) { console.warn('entrada', x?.code || x); falla(err(x)); } }
    clearTimeout(espera); suelta();
  });
  return true;
}

/** Inicio de sesión y registro del equipo del negocio o de Glow: con Google en un toque o a mano. */
export function login(el, { titulo = 'Entra a tu panel', listo, modo: inicial = 'entrar', texto = '' }) {
  let modo = inicial; const v = {};
  const guardar = () => ['ln', 'lt', 'lc'].forEach(i => { const x = $('#' + i, el); if (x) v[i] = x.value; });
  const pintar = () => {
    const crear = modo === 'crear';
    caja(el, `<h1 class="in" style="font-size:28px;margin:24px 0 6px">${texto && crear ? esc(titulo) : crear ? 'Crea tu cuenta' : texto ? 'Entra a tu cuenta' : esc(titulo)}</h1>
      <p class="mut sm" style="margin-bottom:18px">${texto && crear ? esc(texto) : crear ? 'Después pondrás el código que te dio Glow.' : 'Con la cuenta que registraste en Glow.'}</p>
      <div class="card flat" style="text-align:left">
        <div id="lprov"></div>
        <p class="xs" id="le" role="alert" style="color:var(--bad);margin:0"></p>
        <div class="o-linea" id="lo-l"><span>${crear ? 'o regístrate con tu correo' : 'o con tu correo'}</span></div>
        <form id="lf">
          ${crear ? `<div class="field"><label for="ln">Nombre y apellido</label><input id="ln" autocomplete="name" maxlength="80" value="${esc(v.ln || '')}" required></div>
          <div class="field"><label for="lt">WhatsApp</label><input id="lt" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="6000-0000" value="${esc(v.lt || '')}" required></div>` : ''}
          <div class="field"><label for="lc">Correo</label><input id="lc" type="email" autocomplete="email" value="${esc(v.lc || '')}" required></div>
          <div class="field"><label for="lp">Contraseña</label><div class="clave"><input id="lp" type="password" autocomplete="${crear ? 'new-password' : 'current-password'}" minlength="${crear ? 8 : 6}" required><button type="button" id="lv" aria-label="Mostrar contraseña">Ver</button></div>${crear ? '<div class="xs mut" style="margin-top:4px">Mínimo 8 caracteres.</div>' : ''}</div>
          <button class="btn w" id="lb">${crear ? 'Crear cuenta' : 'Entrar'}</button>
        </form>
        ${crear ? '<p class="xs mut" style="margin:12px 0 0;text-align:center">Al crear tu cuenta aceptas los <a href="#/terminos">Términos</a> y la <a href="#/privacidad">Privacidad</a>.</p>' : ''}
      </div>
      <p class="sm" style="margin-top:14px"><a href="#" id="lm">${crear ? 'Ya tengo cuenta' : '¿Primera vez? Crea tu cuenta'}</a>${crear ? '' : ' · <a href="#" id="lo">Olvidé mi contraseña</a>'}</p>`);
    const mal = t => { $('#le', el).textContent = t; $('#le', el).style.margin = t ? '10px 0 0' : '0'; };
    if (!rapidos($('#lprov', el), { listo, falla: mal })) {
      $('#lo-l', el).remove();
      if (PROVEEDORES.length && dentroDeApp()) { $('#lprov', el).innerHTML = '<p class="xs mut" style="margin:0 0 14px">Para entrar con Google, abre esta página en Safari o Chrome. <a href="#" id="lcop">Copiar enlace</a></p>'; $('#lcop', el).onclick = async e => { e.preventDefault(); try { await navigator.clipboard.writeText(location.href); toast('Enlace copiado: pégalo en Safari o Chrome', 'check'); } catch (x) { toast('Toca los tres puntos y elige "Abrir en el navegador"'); } }; }
    }
    $('#lv', el).onclick = () => { const i = $('#lp', el), ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; $('#lv', el).textContent = ver ? 'Ocultar' : 'Ver'; $('#lv', el).setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña'); };
    $('#lm', el).onclick = e => { e.preventDefault(); guardar(); modo = crear ? 'entrar' : 'crear'; pintar(); };
    $('#lo', el) && ($('#lo', el).onclick = async e => { e.preventDefault(); const c = $('#lc', el).value.trim(); if (!c) return mal('Escribe tu correo y vuelve a tocar "Olvidé mi contraseña".'); try { await N.olvide(c); mal(''); toast('Te enviamos un correo para cambiar la contraseña'); } catch (x) { mal(err(x)); } });
    $('#lf', el).onsubmit = async e => {
      e.preventDefault(); const b = $('#lb', el), tel = $('#lt', el)?.value.trim() || ''; mal('');
      if (crear && tel.replace(/\D/g, '').length < 7) return mal('Revisa tu WhatsApp.');
      b.disabled = true; b.textContent = 'Un momento…';
      try { crear ? await N.crearCuenta($('#lc', el).value, $('#lp', el).value, { nombre: $('#ln', el).value.trim(), tel, acepto: new Date().toISOString() }) : await N.entrar($('#lc', el).value, $('#lp', el).value); listo(); }
      catch (x) { mal(err(x)); b.disabled = false; b.textContent = crear ? 'Crear cuenta' : 'Entrar'; }
    };
  };
  pintar();
}

/** El usuario ya inició sesión pero aún no es miembro de este negocio: pone el código de invitación. */
export function unirse(el, { tid, nombre, listo, unir = c => N.unirse(tid, c), verificar = () => N.esMiembro(tid) }) {
  caja(el, `<h1 class="in" style="font-size:26px;margin:24px 0 6px">Conecta tu cuenta con ${esc(nombre || 'tu negocio')}</h1>
    <p class="mut sm" style="margin-bottom:18px">Escribe el código de 6 letras que te dio Glow al crear tu negocio.</p>
    <form id="uf" class="card flat" style="text-align:left"><div class="field"><label for="uc">Código de invitación</label><input id="uc" maxlength="6" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em;font-size:20px" required></div>
    <p class="xs" id="ue" style="color:var(--bad);min-height:16px"></p><button class="btn w" id="ub">Conectar</button></form>
    <p class="sm" style="margin-top:14px"><a href="#" id="us">Usar otra cuenta</a> · ${esc(N.user()?.email || '')}</p>`);
  $('#us', el).onclick = async e => { e.preventDefault(); await N.salir(); location.reload(); };
  $('#uf', el).onsubmit = async e => {
    e.preventDefault(); const b = $('#ub', el); b.disabled = true;
    try { await unir($('#uc', el).value); if (!(await verificar())) throw 0; listo(); }
    catch (x) { $('#ue', el).textContent = 'Ese código no es correcto. Revísalo con Glow.'; b.disabled = false; }
  };
}

export function aviso(el, titulo, texto) { caja(el, `<h1 class="in" style="font-size:26px;margin:24px 0 6px">${esc(titulo)}</h1><p class="mut">${esc(texto)}</p><p style="margin-top:18px"><a class="btn ghost" href="#/">Ir al inicio</a></p>${N.user()?.email ? `<p class="sm" style="margin-top:14px"><a href="#" id="us">Usar otra cuenta</a> · ${esc(N.user().email)}</p>` : ''}`);
  const o = $('#us', el); if (o) o.onclick = async e => { e.preventDefault(); await N.salir(); location.reload(); }; }
