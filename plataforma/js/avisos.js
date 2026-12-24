/* Glow · avisos al celular con la app cerrada (cita nueva, cancelación, «tu cliente llegó»).
   Cada celular del equipo o del dueño que los active se anota en negocios/{tid}/privado/avisos (solo lo lee el equipo del negocio); el servidor
   (servidor/asistente/avisos.js) manda el aviso. En iPhone hace falta tener Glow en la pantalla de inicio (iOS 16.4 o más nuevo). */
import cfg from './nube-config.js';
import * as N from './nube.js';
import * as PG from './pagos.js';
import { ic, toast } from './ui.js';

const clave = (tid, quien) => `glow.avisos.${tid}.${quien}`;
const leer = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const iphone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const puede = () => 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
const idDe = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');

/** on | off | bloqueado | instalar (iPhone sin la app en inicio) | no (este navegador no puede) */
export function estado(t, quien) {
  if (!cfg || !PG.real(t) || !N.activa()) return 'no'; if (!puede()) return iphone() && !instalada() ? 'instalar' : 'no';
  if (Notification.permission === 'denied') return 'bloqueado'; return leer(clave(t.id, quien)) && Notification.permission === 'granted' ? 'on' : 'off';
}
/** Tarjeta para la app del equipo y el panel. `quien` = id del profesional, 'recepcion' o 'panel'. */
export function tarjeta(t, quien) {
  const e = estado(t, quien); if (e === 'no' || e === 'on') return '';
  const tx = { off: 'Te suena el celular con cada cita nueva, cambio o cancelación, aunque Glow esté cerrado.', bloqueado: 'Las notificaciones están bloqueadas. Actívalas en los ajustes del navegador para este sitio.', instalar: 'En iPhone: toca Compartir → «Agregar a inicio», abre Glow desde ahí y activa los avisos.' }[e];
  return `<div class="card flat in2" style="margin-top:12px"><div class="row"><span>${ic('bell', 22)}</span><div class="g"><div class="b sm">Avisos en este celular</div><div class="xs mut">${tx}</div></div>${e === 'off' ? '<button class="btn sm" data-avisos>Activar</button>' : ''}</div></div>`;
}
export async function activar(t, quien) {
  const p = await Notification.requestPermission(); if (p !== 'granted') { toast('Sin permiso no te pueden llegar los avisos', 'x'); return false; }
  try {
    const fb = await import('../vendor/firebase-avisos.mjs'); if (!(await fb.isSupported())) throw new Error('este navegador no recibe avisos');
    const app = fb.getApps().find(a => a.name === 'avisos') || fb.initializeApp(cfg, 'avisos'); const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); await navigator.serviceWorker.ready;
    const token = await fb.getToken(fb.getMessaging(app), { serviceWorkerRegistration: reg }); if (!token) throw new Error('sin respuesta');
    const id = await idDe(token + '|' + quien);
    await N.guardarPrivado(t.id, 'avisos', { disp: { [id]: { token, quien, f: new Date().toISOString().slice(0, 16), ua: navigator.userAgent.slice(0, 80) } } });
    try { localStorage.setItem(clave(t.id, quien), id); } catch (e) {} toast('Listo: te llegan los avisos en este celular', 'bell');
    fetch(PG.servidor() + '/avisos/prueba', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid: t.id, id }) }).catch(() => {}); return true;
  } catch (e) { console.warn('avisos', e); toast('No se pudieron activar los avisos. Intenta otra vez.', 'x'); PG.reportar?.('avisos', e); return false; }
}
/** Se llama después de guardar un aviso nuevo: el servidor lo manda al instante (si algo falla, lo recoge la revisión de cada 5 minutos). */
const cola = new Map();
export function empujar(tid) { clearTimeout(cola.get(tid)); cola.set(tid, setTimeout(() => { cola.delete(tid); fetch(PG.servidor() + '/avisos/ya', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid }) }).catch(() => {}); }, 900)); }
