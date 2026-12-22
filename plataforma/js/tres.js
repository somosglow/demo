/* Glow 3D en la app: imagen ya renderizada al instante y, si el equipo puede, el objeto en vivo encima (se carga aparte, sin frenar la reserva). */
export const img3d = (tipo, px = 72, cls = '') => `<img class="o3 ${cls}" src="img/3d/${tipo}.webp" width="${px}" height="${px}" alt="" loading="lazy" decoding="async">`;
let mod = null; const cargar = () => mod ||= import('../vendor/escena3d.mjs');
const libre = () => new Promise(r => (window.requestIdleCallback || (f => setTimeout(f, 500)))(r, { timeout: 2500 }));
/** Objeto que gira y se deja mover. Devuelve { cambiar, destruir }; mientras carga se ve la imagen. */
export function objeto3d(caja, o) {
  if (!caja) return { cambiar() {}, destruir() {} }; let vivo = null, fin = false, ult = o; caja.classList.add('c3'); caja.innerHTML = img3d(o.tipo, 200);
  libre().then(cargar).then(M => { if (fin || !caja.isConnected || !M.puede3D()) return; caja.addEventListener('glow:lento', () => { caja.classList.remove('listo'); try { vivo?.destruir(); } catch (e) {} vivo = null; }, { once: true }); vivo = M.objeto(caja, ult); requestAnimationFrame(() => setTimeout(() => caja.classList.add('listo'), 60)); }).catch(e => console.warn('3d', e.message));
  return { cambiar(tipo, color, color2) { ult = { ...ult, tipo, color, color2 }; const i = caja.querySelector('img'); if (i) i.src = `img/3d/${tipo}.webp`; vivo?.cambiar(tipo, color, color2); }, destruir() { fin = true; try { vivo?.destruir(); } catch (e) {} } };
}
