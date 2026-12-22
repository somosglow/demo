/* Pantallas de acceso a la nube: iniciar sesión, crear cuenta y unirse a un negocio con el código de invitación. */
import * as N from './nube.js';
import { $, esc, toast } from './ui.js';

const caja = (el, html) => { el.innerHTML = `<main class="wrap c" style="padding-top:56px;max-width:420px"><img src="img/glow-logo-dark.png" style="height:30px" alt="Glow">${html}</main>`; };
const err = e => ({ 'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/user-not-found': 'No hay una cuenta con ese correo.', 'auth/wrong-password': 'Contraseña incorrecta.', 'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Inicia sesión.', 'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.', 'auth/invalid-email': 'Revisa el correo.', 'auth/too-many-requests': 'Demasiados intentos. Espera un momento.', 'auth/network-request-failed': 'Sin conexión. Revisa tu internet.' }[e?.code] || 'No se pudo. Intenta otra vez.');

/** Inicio de sesión del equipo del negocio o de Glow. */
export function login(el, { titulo = 'Entra a tu panel', listo, modo: inicial = 'entrar', texto = '' }) {
  let modo = inicial;
  const pintar = () => {
    caja(el, `<h1 class="in" style="font-size:28px;margin:24px 0 6px">${texto && modo === 'crear' ? esc(titulo) : modo === 'entrar' ? esc(titulo) : 'Crea tu cuenta'}</h1>
      <p class="mut sm" style="margin-bottom:18px">${texto && modo === 'crear' ? esc(texto) : modo === 'entrar' ? 'Con el correo que registraste en Glow.' : 'Usa el correo del negocio. Después pondrás el código que te dio Glow.'}</p>
      <form id="lf" class="card flat" style="text-align:left">
        <div class="field"><label for="lc">Correo</label><input id="lc" type="email" autocomplete="email" required></div>
        <div class="field"><label for="lp">Contraseña</label><input id="lp" type="password" autocomplete="${modo === 'entrar' ? 'current-password' : 'new-password'}" minlength="6" required></div>
        <p class="xs" id="le" style="color:var(--bad);min-height:16px"></p>
        <button class="btn w" id="lb">${modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
      </form>
      <p class="sm" style="margin-top:14px"><a href="#" id="lm">${modo === 'entrar' ? '¿Primera vez? Crea tu cuenta' : 'Ya tengo cuenta'}</a>${modo === 'entrar' ? ' · <a href="#" id="lo">Olvidé mi contraseña</a>' : ''}</p>`);
    $('#lm', el).onclick = e => { e.preventDefault(); modo = modo === 'entrar' ? 'crear' : 'entrar'; pintar(); };
    $('#lo', el) && ($('#lo', el).onclick = async e => { e.preventDefault(); const c = $('#lc', el).value.trim(); if (!c) return ($('#le', el).textContent = 'Escribe tu correo arriba.'); try { await N.olvide(c); toast('Te enviamos un correo para cambiar la contraseña'); } catch (x) { $('#le', el).textContent = err(x); } });
    $('#lf', el).onsubmit = async e => {
      e.preventDefault(); const b = $('#lb', el); b.disabled = true; b.textContent = 'Un momento…';
      try { modo === 'entrar' ? await N.entrar($('#lc', el).value, $('#lp', el).value) : await N.crearCuenta($('#lc', el).value, $('#lp', el).value); listo(); }
      catch (x) { $('#le', el).textContent = err(x); b.disabled = false; b.textContent = modo === 'entrar' ? 'Entrar' : 'Crear cuenta'; }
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
