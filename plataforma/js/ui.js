import qrcode from '../vendor/qrcode.mjs';
import { audio, sfx } from './sonido.js';
import { icoTipo } from './oficios.js';
/* utilidades de interfaz: plantillas, íconos, hoja inferior, avisos, confeti, 3D */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ini = n => String(n || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
export const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const DIAS_L = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const h12 = s => { let [h, m] = String(s).split(':').map(Number); const p = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${p}`; };
export const fechaL = d => { const s = `${DIAS_L[d.getDay()]} ${d.getDate()} de ${MESES_L[d.getMonth()]}`; return s[0].toUpperCase() + s.slice(1); };
export const durL = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`;

const P = {
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2"/>',
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .8 3.2 2.6 3.7 5.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', cash: '<rect x="2" y="6" width="20" height="13" rx="3"/><circle cx="12" cy="12.5" r="3"/><path d="M6 6V4h12v2"/>',
  spark: '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  wa: '<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z"/><path d="M8.5 8.5c.3 2.6 2.4 5 5 5.8l1.3-1.2 2 .9c-.2 1.3-1.3 2-2.5 2-4 0-7.5-3.5-7.5-7.5 0-1.2.7-2.3 2-2.5l.9 2z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S10 8 12 8zm0 0c2-4 6-4 6-1.5S14 8 12 8z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  bag: '<path d="M6 8h12l1 12H5z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9c0 2 4 2 4 0 0 2 5 2 5 0 0 2 5 2 5 0 0 2 4 2 4 0"/>', bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  play: '<path d="M7 4v16l13-8z"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18"/>', book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', heart: '<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
};
export const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

export function toast(msg, icon = 'check') { $$('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = ic(icon, 18) + esc(msg); document.body.append(t); setTimeout(() => t.remove(), 2600); }

export function sheet(html, { onClose } = {}) {
  closeSheet(); const v = document.createElement('div'); v.className = 'veil'; const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = '<div class="grab"></div>' + html;
  v.onclick = () => { closeSheet(); onClose && onClose(); }; document.body.append(v, s); s.querySelector('[autofocus]')?.focus();
  let y0 = null; s.addEventListener('touchstart', e => { if (s.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  s.addEventListener('touchmove', e => { if (y0 != null) { const dy = e.touches[0].clientY - y0; if (dy > 0) s.style.transform = `translateY(${dy}px)`; } }, { passive: true });
  s.addEventListener('touchend', e => { if (y0 != null) { const dy = (e.changedTouches[0].clientY - y0); s.style.transform = ''; if (dy > 120) { closeSheet(); onClose && onClose(); } } y0 = null; });
  return s;
}
/* Al cerrar una hoja se avisa ('glow:hoja') para que la pantalla de atrás se repinte si cambió algo mientras estaba abierta. */
export function closeSheet() { const xs = $$('.veil,.sheet'); xs.forEach(x => x.remove()); if (xs.length) document.dispatchEvent(new Event('glow:hoja')); }

export function confetti(colors = ['#FFB547', '#FF7A59', '#fff', '#3DDC97', '#7C5CFF']) {
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.append(c); const x = c.getContext('2d');
  const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio;
  const ps = Array.from({ length: 160 }, () => ({ x: W / 2, y: H * .45, vx: (Math.random() - .5) * 26 * devicePixelRatio, vy: (-Math.random() * 22 - 8) * devicePixelRatio, r: (4 + Math.random() * 6) * devicePixelRatio, c: colors[Math.floor(Math.random() * colors.length)], a: Math.random() * 6, va: (Math.random() - .5) * .4 }));
  let f = 0; (function loop() { x.clearRect(0, 0, W, H); ps.forEach(p => { p.vy += .55 * devicePixelRatio; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); }); if (++f < 170) requestAnimationFrame(loop); else c.remove(); })();
  try { navigator.vibrate && navigator.vibrate([20, 40, 20]); } catch (e) {}
}

/* inclinación 3D con el dedo/ratón y con el giroscopio */
export function tilt(root = document) {
  $$('.tilt', root).forEach(el => {
    if (el._t) return; el._t = 1;
    const mv = (cx, cy) => { const r = el.getBoundingClientRect(); const x = (cx - r.left) / r.width - .5, y = (cy - r.top) / r.height - .5; el.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`; };
    el.addEventListener('pointermove', e => mv(e.clientX, e.clientY)); el.addEventListener('pointerleave', () => el.style.transform = '');
  });
}

export function vibrar(ms = 12) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

/* número que sube animado */
const contado = new Map(); // al refrescar, el número sigue desde donde iba (antes volvía a contar desde cero)
export function contar(root = document) {
  $$('[data-n]', root).forEach((el, i) => { const fin = Number(el.dataset.n), pre = el.dataset.pre || '', suf = el.dataset.suf || '', dec = Number(el.dataset.dec || 0); const k0 = location.hash + '#' + i, de = contado.get(k0) ?? 0; if (contado.size > 300) contado.clear(); contado.set(k0, fin);
    const pon = v => { const [e0, d0] = v.toFixed(dec).split('.'); el.textContent = pre + e0.replace(/\B(?=(\d{3})+$)/g, ',') + (d0 ? '.' + d0 : '') + suf; }; if (de === fin || matchMedia('(prefers-reduced-motion:reduce)').matches) return pon(fin);
    const t0 = performance.now(), d = 700; (function f(t) { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); pon(de + (fin - de) * e); if (k < 1 && el.isConnected) requestAnimationFrame(f); })(t0); });
}

/* cara = true en lo que ve el cliente (su app y la TV): ahí se aplica el estilo del negocio */
const lum = h => { const m = /^#?([0-9a-f]{6})/i.exec(h || ''); if (!m) return .5; const [R, G, B] = [0, 2, 4].map(i => { const v = parseInt(m[1].slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * R + .7152 * G + .0722 * B; };
/** Color de letra que se lee sobre un color. */
export const tintaSobre = c => lum(c || '#FF7A59') > .24 ? '#17120D' : '#fff';
export function setBrand(t, cara = false) { const d = document.documentElement, r = d.style; r.setProperty('--brand', t?.color || '#FF7A59'); r.setProperty('--brand2', t?.color2 || '#FFB547');
  /* botones: un solo color sólido del negocio, con letra que siempre se lee (negro sobre claro, blanco sobre oscuro) */
  const osc = cara && t?.estilo === 'elegante', c1 = t?.color || '#FF7A59', c2 = t?.color2 || '#FFB547'; const bt = osc ? (lum(c1) < .09 ? (lum(c2) < .09 ? '#F4F1EA' : c2) : c1) : lum(c1) > .8 ? '#17140F' : c1; r.setProperty('--btn', bt); r.setProperty('--cvm', lum(c1) > .24 ? '60%' : '82%'); r.setProperty('--ink', lum(bt) > .24 ? '#17120D' : '#fff');
  const e = cara && t?.estilo && t.estilo !== 'claro' ? t.estilo : ''; if (e) d.dataset.estilo = e; else delete d.dataset.estilo;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', (ESTILOS[e] || ESTILOS.claro).bg); }
export const ESTILOS = {
  claro: { n: 'Glow claro', d: 'Limpio y luminoso', bg: '#F6F5F2', card: '#FFFFFF', tx: '#0F1420', f: 'Poppins', w: 700 },
  elegante: { n: 'Elegante', d: 'Oscuro y fuerte · barberías', bg: '#0C0D10', card: '#1B1C21', tx: '#F4F1EA', f: 'Oswald', w: 600, up: 1 },
  natural: { n: 'Natural', d: 'Cálido y suave · spas', bg: '#F1ECE3', card: '#FFFCF7', tx: '#2A2621', f: 'Cormorant Garamond', w: 700 },
  vibrante: { n: 'Vibrante', d: 'Colores vivos · uñas', bg: '#FFF3F8', card: '#FFFFFF', tx: '#0F1420', f: 'Poppins', w: 800 },
  clasico: { n: 'Clásico', d: 'Sobrio y fino · salones', bg: '#FAF8F4', card: '#FFFFFF', tx: '#1D1B18', f: 'Playfair Display', w: 600 },
};
export const pickerEstilos = (sel, nombre = 'Tu negocio') => `<div class="estilos">${Object.entries(ESTILOS).map(([k, e]) => `<button type="button" class="est ${sel === k ? 'on' : ''}" data-est="${k}"><div class="pv" style="background:${e.bg};color:${e.tx}"><b style="font-family:'${e.f}';font-weight:${e.w};${e.up ? 'text-transform:uppercase;' : ''}">${esc(nombre).slice(0, 16)}</b><i></i></div><div class="b sm">${e.n}</div><div class="xs mut">${e.d}</div></button>`).join('')}</div>`;

/* .ics para agregar al calendario */
export function ics({ titulo, inicio, dur, lugar }) {
  const f = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const fin = new Date(inicio.getTime() + dur * 60000);
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Glow//ES', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@glow', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(inicio), 'DTEND:' + f(fin), 'SUMMARY:' + titulo, 'LOCATION:' + (lugar || ''), 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + titulo, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = 'cita.ics'; a.click();
}
export const wa = (tel, txt) => `https://wa.me/${String(tel || '').replace(/\D/g, '').replace(/^(\d{8})$/, '507$1')}?text=${encodeURIComponent(txt)}`;

/* foto desde el celular → JPEG comprimido (para portada, logo, galería y equipo) */
export function leerImagen(file, max = 1200, q = 0.78) {
  return new Promise((ok, mal) => { if (!file) return mal(new Error('sin archivo')); const r = new FileReader(); r.onerror = mal;
    r.onload = () => { const im = new Image(); im.onerror = mal; im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; im.src = r.result; }; r.readAsDataURL(file); });
}
/** Casilla de aceptación de los términos al pagar a Glow. Nunca viene marcada: la marca quien paga. */
export const casillaAcepto = (id, texto) => `<label class="row sm" style="gap:10px;margin-top:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="${id}" style="width:20px;height:20px;flex:none;margin-top:1px"><span>Leí y acepto los <a href="#/terminos" target="_blank" rel="noopener" style="text-decoration:underline">Términos del servicio</a><span id="${id}-t">${texto}</span></span></label>`;
/* Pantalla de pago (prototipo): Yappy, tarjeta por la página segura del procesador o transferencia ACH.
   En la versión real: la pasarela de pago (Tilopay: tarjeta y Yappy); el dinero va directo a la cuenta de quien cobra y nadie en Glow ve los datos de la tarjeta.
   onPagado(metodo) se llama al aprobar; en este prototipo no se mueve dinero. */
export function pagoSheet({ monto, a, concepto, metodos = ['Yappy', 'Tarjeta'], tel = '', ach = null, guardar = false, mensual = '', onPagado, alCancelar, enLinea = null, yappyReal = null, paypalReal = null }) {
  const m = '$' + Number(monto).toFixed(2).replace(/\.00$/, '');
  const cab = `<div class="c"><div class="xs mut">${esc(concepto)}</div><div style="font-size:40px;font-weight:800;letter-spacing:-.03em;margin:4px 0 2px">${m}</div><div class="xs mut">Para ${esc(a)}</div></div>`;
  /* enLinea(extra): pago real con la pasarela (el servidor crea el enlace). Sin enLinea es el prototipo simulado. */
  const aviso = enLinea ? '<p class="xs dim c" style="margin-top:12px">Pago seguro, cifrado por Tilopay.</p>' : '<p class="xs dim c" style="margin-top:12px">Prototipo: no se cobra dinero real.</p>';
  const NOM = { Yappy: ['Yappy', 'Te llega la solicitud a tu app de Yappy'], Tarjeta: ['Tarjeta de crédito o débito', 'Visa o Mastercard, en la página segura del procesador'], ACH: ['Transferencia ACH', 'Desde la banca en línea de tu banco'], PayPal: ['PayPal', 'Con tu cuenta PayPal o tarjeta, en la ventana de PayPal'] };
  /* Pago real: tarjeta y Yappy van juntos a la página segura de Tilopay (allí la persona elige); un toque menos en el celular. */
  /* Solo se nombra lo que la cuenta tiene activo: si Tilopay devuelve Yappy, el formulario lo muestra solo. */
  if (enLinea) NOM.Tarjeta = ['Tarjeta de crédito o débito', 'Visa o Mastercard, en la página segura de Tilopay'];
  if (enLinea && !ach) metodos = metodos.filter(k => k !== 'ACH'); // sin una cuenta para transferir no se ofrece
  if (enLinea && !yappyReal) { metodos = metodos.includes('Tarjeta') || metodos.includes('Yappy') ? ['Tarjeta', ...metodos.filter(k => k !== 'Tarjeta' && k !== 'Yappy')] : metodos; }
  const inicio = () => { sheet(`${cab}<div class="col" style="margin-top:16px;gap:10px">${metodos.map(k => `<button class="card flat" data-mp="${k}" style="cursor:pointer;text-align:left;display:flex;gap:12px;align-items:center;padding:14px"><div class="ico" style="flex:none;${k === 'Yappy' ? 'background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff;border:0' : ''}">${ic(k === 'Yappy' ? 'bolt' : k === 'Tarjeta' ? 'cash' : 'globe')}</div><div class="g"><div class="b sm">${NOM[k][0]}</div><div class="xs mut">${NOM[k][1]}</div></div>${ic('next', 16)}</button>`).join('')}</div>
${aviso}`, { onClose: alCancelar });
    $$('.sheet [data-mp]').forEach(b => b.onclick = () => ({ Yappy: yappy, Tarjeta: tarjeta, ACH: transf, PayPal: () => paypalReal && paypalReal() })[b.dataset.mp]()); };
  const listo = (metodo, extra = {}) => { closeSheet(); onPagado && onPagado(metodo, extra); };
  const yappy = () => { if (yappyReal) return yappyReal(); sheet(`${cab}<div class="field" style="margin-top:16px"><label>Tu número de Yappy</label><input id="py-t" type="tel" inputmode="tel" value="${esc(String(tel).replace(/^\+?507\s?/, ''))}" placeholder="6000-0000"></div><button class="btn w" id="py-ok" style="background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff">Enviar solicitud a mi Yappy</button><button class="btn ghost w" id="py-b" style="margin-top:8px">Otro método</button>${aviso}`);
    $('#py-b').onclick = inicio; $('#py-ok').onclick = () => { if (String($('#py-t').value).replace(/\D/g, '').length < 7) return toast('Revisa tu número de Yappy', 'x');
      sheet(`${cab}<div class="card flat c" style="margin-top:16px"><div class="b">Abre Yappy y aprueba el pago</div><div class="xs mut" style="margin-top:4px">Te enviamos una solicitud de ${m} a ${esc(a)}. Tienes 5 minutos.</div><div class="cargando" style="margin:14px auto 0"></div></div><button class="btn w" id="py-ya" style="margin-top:14px">Ya lo aprobé</button>${aviso}`);
      $('#py-ya').onclick = () => { $('#py-ya').textContent = 'Confirmando…'; setTimeout(() => listo('Yappy'), 800); }; }; };
  const directo = async () => { sheet(`${cab}<div class="card flat c" style="margin-top:16px"><div class="b">Abriendo el pago seguro…</div><div class="xs mut" style="margin-top:4px">Un momento…</div><div class="cargando" style="margin:14px auto 0"></div></div>`, { onClose: alCancelar });
    try { await enLinea({ guardar: false }); } catch (e) { toast(e.message, 'x'); inicio(); } };
  const tarjeta = () => { if (enLinea && !guardar) return directo(); sheet(`${cab}<div class="card flat" style="margin-top:16px"><div class="b sm">Pago seguro</div><div class="xs mut" style="margin-top:4px">Te llevamos un momento a la página segura de Tilopay para poner tu tarjeta y vuelves solo a Glow.</div></div>${guardar ? `<label class="row sm" style="gap:10px;margin-top:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="pt-g" checked style="width:20px;height:20px;flex:none;margin-top:1px"><span>Guardar mi tarjeta y cobrar mi mensualidad automáticamente cada mes. Te avisamos 3 días antes y lo puedes apagar cuando quieras.</span></label>` : ''}${enLinea && guardar ? casillaAcepto('pt-a', ` y autorizo el cobro automático de ${mensual || m} cada 30 días hasta que cancele.`) : ''}<button class="btn w" id="pt-ok" style="margin-top:14px">${ic('lock', 16)} Continuar al pago seguro</button><button class="btn ghost w" id="pt-b" style="${metodos.length < 2 ? 'display:none;' : ''}margin-top:8px">Otro método</button>${aviso}`);
    if ($('#pt-a')) $('#pt-g').onchange = e => { $('#pt-a-t').textContent = e.target.checked ? ` y autorizo el cobro automático de ${mensual || m} cada 30 días hasta que cancele.` : '.'; $('#pt-a').checked = false; }; // cambia lo que acepta: se vuelve a marcar
    $('#pt-b').onclick = inicio; $('#pt-ok').onclick = async () => { const g = !!$('#pt-g')?.checked; if ($('#pt-a') && !$('#pt-a').checked) { $('#pt-a').focus(); return toast('Marca que aceptas los Términos para continuar', 'x'); } $('#pt-ok').textContent = enLinea ? 'Abriendo el pago seguro…' : 'Procesando…';
      if (enLinea) { try { await enLinea({ guardar: g }); } catch (e) { toast(e.message, 'x'); $('#pt-ok').innerHTML = `${ic('lock', 16)} Continuar al pago seguro`; } return; }
      setTimeout(() => listo('Tarjeta', { guardar: g }), 1100); }; };
  const transf = () => { sheet(`${cab}<div class="card flat" style="margin-top:16px">${ach ? ach : '<div class="sm">Los datos de la cuenta aparecen aquí cuando esté abierta.</div>'}<div class="xs mut" style="margin-top:8px">Cuando transfieras, toca el botón y te confirmamos el pago al verlo en la cuenta.</div></div><button class="btn w" id="pa-ok" style="margin-top:14px">Ya transferí</button><button class="btn ghost w" id="pa-b" style="margin-top:8px">Otro método</button>${aviso}`);
    $('#pa-b').onclick = inicio; $('#pa-ok').onclick = () => listo('ACH'); };
  if (enLinea && metodos.length === 1) tarjeta(); else inicio(); // abono con un solo método: directo a Tilopay
}
/* Diseño de uñas de una cita: foto de referencia de la clienta (o la del catálogo), forma, largo y nota. Lo ven el profesional, recepción y el dueño. */
let S_riesgo = null; export const usarRiesgo = f => { S_riesgo = f; };
export function disenoHtml(b, dz, px = 64) {
  const dom = b?.domicilio ? `<div class="row" style="gap:10px;margin-top:8px;align-items:flex-start"><div class="sm"><b>A domicilio · ${esc(b.domicilio.zona)}</b><div class="xs">${esc(b.domicilio.direccion)}${b.domicilio.referencia ? ' · ' + esc(b.domicilio.referencia) : ''}</div><a class="xs" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.domicilio.direccion + ' ' + b.domicilio.zona + ' Panamá')}">Abrir en el mapa</a></div></div>` : '';
  const fi = b?.ficha ? `<details style="margin-top:8px"><summary class="sm" style="cursor:pointer"><b>${esc(b.ficha.nombre)}</b> · firmada ${esc(String(b.ficha.acepto || '').slice(0, 10))}</summary><div class="xs" style="margin-top:6px">${(b.ficha.respuestas || []).map(r => `<div style="margin:4px 0"><span class="mut">${esc(r.p)}</span><br><b>${esc(r.r || '—')}</b></div>`).join('')}${b.ficha.consentimiento ? `<div class="mut" style="margin-top:6px">${esc(b.ficha.consentimiento)}</div>` : ''}${b.ficha.firma ? `<img src="${esc(b.ficha.firma)}" alt="Firma" style="width:180px;max-width:100%;background:#fff;border-radius:8px;margin-top:6px;border:1px solid var(--line)">` : ''}<div class="mut">${esc(b.ficha.nombreFirma || '')}</div></div></details>` : '';
  const rg = S_riesgo && S_riesgo(b); const rgH = rg ? `<div class="xs" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:${rg.nivel === 'alto' ? 'color-mix(in srgb,var(--bad) 12%,transparent)' : 'color-mix(in srgb,var(--warn) 14%,transparent)'}">${rg.emoji} <b>${rg.nivel === 'alto' ? 'Riesgo alto' : 'Riesgo medio'} de que no llegue</b> · ${esc(rg.motivo)}. Escríbele para confirmar${rg.nivel === 'alto' ? ' o pídele un abono' : ''}.</div>` : '';
  return rgH + dom + fi + disenoSolo(b, dz, px);
}
function disenoSolo(b, dz, px) {
  if (!b || (!b.diseno && !b.referencia)) return ''; const r = b.referencia || {}; const foto = r.foto || dz?.foto || '';
  const det = [b.diseno?.nombre, r.forma, r.largo].filter(Boolean).map(esc).join(' · ');
  return `<div class="row dz-ref" style="gap:10px;margin-top:8px;align-items:center">${foto ? `<img src="${esc(foto)}" alt="Diseño que pidió la clienta" style="width:${px}px;height:${px}px;object-fit:cover;border-radius:12px;flex:none;border:1px solid var(--line)">` : ''}<div class="sm"><b>${r.foto ? 'Foto de referencia' : 'Diseño del catálogo'}</b>${det ? `<div class="xs mut">${det}</div>` : ''}${r.nota ? `<div class="xs">${esc(r.nota)}</div>` : ''}</div></div>`;
}
export const estrellas = (n, size = 16) => `<span style="color:#F5A623;font-size:${size}px;letter-spacing:1px">${'★'.repeat(Math.round(n))}<span style="color:#D9D6CF">${'★'.repeat(5 - Math.round(n))}</span></span>`;
export const avatar = (o, cls = '', estilo = '') => o?.foto ? `<div class="av ${cls}" style="${estilo};background:url(${o.foto}) center/cover"></div>` : `<div class="av ${cls}" style="--c:${o?.color || 'var(--grad)'};${estilo}">${esc(ini(o?.nombre))}</div>`;

/* tarjeta de fidelidad personalizada: cada sello es el logo del negocio (o sus iniciales, o un ícono), con el fondo que elija el dueño */
export function selloHtml(t) {
  const f = t.fidelidad || {}; const k = f.sello || 'logo';
  if (k === 'logo' && t.logo) return `<span class="sl-img" style="background-image:url(${t.logo})"></span>`;
  if (k === 'icono') return `<span class="sl-ic">${icoTipo(t.tipo, 20)}</span>`;
  if (k === 'estrella') return '<span class="sl-ic">★</span>';
  return `<span class="sl-ini">${esc(ini(t.nombre))}</span>`;
}
export const DISENOS = {
  barber: { n: 'Barbería clásica', d: 'Cuero, poste de barbero y sellos de cera' },
  neon: { n: 'Neón urbano', d: 'Negro con luces de neón de tu color' },
  marmol: { n: 'Mármol y oro', d: 'Mármol blanco con sellos de oro' },
  botanico: { n: 'Botánico', d: 'Verde suave con hojas, para spa' },
  holo: { n: 'Holográfica', d: 'Tornasol con brillos, para uñas' },
  lujo: { n: 'Negro y oro', d: 'Art déco de lujo, sellos hexagonales' },
  simple: { n: 'Simple', d: 'Tus colores, oscuro, claro o tu portada' },
};
export const DISENO_TIPO = { barberia: 'barber', unas: 'holo', spa: 'botanico', salon: 'marmol', estetica: 'lujo', pestanas: 'holo', facial: 'botanico', tatuajes: 'lujo', maquillaje: 'lujo', restaurante: 'marmol', panaderia: 'botanico', yoga: 'botanico' };
const DECO = {
  barber: '<i class="dz-pole"></i><svg class="dz-stitch" viewBox="0 0 100 60" preserveAspectRatio="none"><rect x="1.5" y="1.5" width="97" height="57" rx="5" fill="none" stroke="rgba(214,170,98,.45)" stroke-width=".5" stroke-dasharray="1.6 1.2" vector-effect="non-scaling-stroke"/></svg>',
  neon: '<i class="dz-grid"></i><i class="dz-glow"></i>',
  marmol: '<svg class="dz-marble" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice"><filter id="mrb"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .55  0 0 0 0 .57  0 0 0 -2.2 1.35"/></filter><rect width="400" height="260" filter="url(#mrb)" opacity=".55"/></svg><i class="dz-frame"></i>',
  botanico: '<svg class="dz-leaf l1" viewBox="0 0 120 120"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 110 C40 70 70 50 110 10"/><path d="M30 88c-10-14-8-30 6-38 6 16 2 30-6 38z" fill="currentColor" fill-opacity=".18"/><path d="M50 68c-8-16-2-32 14-36 2 18-4 30-14 36z" fill="currentColor" fill-opacity=".18"/><path d="M72 46c-4-16 4-30 20-30-2 16-8 26-20 30z" fill="currentColor" fill-opacity=".18"/><path d="M42 84c16 4 30-2 36-16-16-4-28 2-36 16z" fill="currentColor" fill-opacity=".18"/><path d="M64 62c16 2 28-6 32-20-16-2-26 6-32 20z" fill="currentColor" fill-opacity=".18"/></g></svg><svg class="dz-leaf l2" viewBox="0 0 120 120"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 110 C40 70 70 50 110 10"/><path d="M30 88c-10-14-8-30 6-38 6 16 2 30-6 38z" fill="currentColor" fill-opacity=".18"/><path d="M50 68c-8-16-2-32 14-36 2 18-4 30-14 36z" fill="currentColor" fill-opacity=".18"/><path d="M42 84c16 4 30-2 36-16-16-4-28 2-36 16z" fill="currentColor" fill-opacity=".18"/></g></svg>',
  holo: '<i class="dz-iri"></i><span class="dz-sp" style="left:12%;top:18%"></span><span class="dz-sp" style="left:78%;top:12%;animation-delay:.6s"></span><span class="dz-sp" style="left:88%;top:62%;animation-delay:1.2s">✧</span><span class="dz-sp" style="left:40%;top:8%;animation-delay:1.8s;font-size:10px"></span><span class="dz-sp" style="left:6%;top:72%;animation-delay:.9s;font-size:9px">✧</span>',
  lujo: '<svg class="dz-deco" viewBox="0 0 400 120" preserveAspectRatio="xMidYMin slice"><g fill="none" stroke="url(#oroL)" stroke-width="1"><defs><linearGradient id="oroL" x1="0" x2="1"><stop offset="0" stop-color="#8A6A2B"/><stop offset=".5" stop-color="#F3D88C"/><stop offset="1" stop-color="#8A6A2B"/></linearGradient></defs>' + [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M200 -10 L${20 + i * 60} 120"/>`).join('') + '<circle cx="200" cy="-10" r="40"/><circle cx="200" cy="-10" r="60"/><circle cx="200" cy="-10" r="80"/></g></svg><i class="dz-frame"></i>',
};
export function tarjetaFid(t, { nombre = 'Tu nombre aquí', n = 0, regalo = 0, qr = '', premio = false, nuevo = -1 } = {}) {
  const f = t.fidelidad || {}; const meta = f.meta || 12; const fondo = f.fondo || 'marca'; if (premio) n = meta;
  const bg = fondo === 'oscuro' ? 'linear-gradient(150deg,#1E1F25,#0B0C0F)' : fondo === 'portada' && t.portada ? `linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.7)),url(${t.portada}) center/cover` : fondo === 'claro' ? 'linear-gradient(150deg,#FFFFFF,#F1EFEA)' : (t.color || '#FF7A59');
  const tx = fondo === 'claro' ? '#17140F' : fondo === 'marca' ? tintaSobre(t.color) : '#fff';
  const dz = f.diseno || DISENO_TIPO[t.tipo] || 'simple'; const D = DISENOS[dz] && dz !== 'simple';
  return `<div class="fid ${D ? 'd-' + dz : ''} ${n >= meta ? 'full' : ''}" style="${D ? '' : `background:${bg};color:${tx};`}--sc:${t.color || '#FF7A59'};--sc2:${t.color2 || '#FFB547'}"><i class="holo"></i>${D ? DECO[dz] || '' : ''}${n >= meta ? '<div class="fid-rib">¡Premio listo! 🎉</div>' : ''}
    <div class="row sp"><div class="row" style="gap:10px">${t.logo ? `<span class="fid-logo" style="background-image:url(${t.logo})"></span>` : `<span class="fid-logo fid-ini">${esc(ini(t.nombre))}</span>`}<div><div class="b" style="font-size:15px">${esc(t.nombre)}</div><div class="xs" style="opacity:.8;letter-spacing:.12em">TARJETA DE FIDELIDAD</div></div></div><span class="ic-g">${ic('gift', 22)}</span></div>
    <div class="fid-nom">${esc(nombre)}</div>
    <div class="fid-st" style="grid-template-columns:repeat(${meta > 10 ? 6 : 5},1fr)">${Array.from({ length: meta }, (_, i) => `<div class="fs ${i < n ? 'on' : ''} ${i < regalo ? 'reg' : ''} ${i === n && n < meta ? 'next' : ''} ${i === nuevo ? 'nuevo' : ''}" style="animation-delay:${nuevo >= 0 ? (i === nuevo ? 0 : -1) : i * .09}s">${i < n ? selloHtml(t) : i === meta - 1 ? '<span class="sl-ic" style="opacity:.9">' + ic('gift', 18) + '</span>' : `<span class="xs" style="opacity:.55">${i + 1}</span>`}${i < regalo ? '<i class="fs-tag">Regalo</i>' : ''}</div>`).join('')}</div>
    <div class="fid-bar"><i style="width:${Math.min(100, n / meta * 100)}%"></i></div><div class="row sp" style="margin-top:8px"><span class="sm b">${n}/${meta} sellos</span><span class="sm" style="opacity:.9">${meta - n > 0 ? `${meta - n} para ${esc(f.premio || 'tu premio')}` : '¡Premio listo!'}</span></div>${qr}</div>`;
}

/* vida de la tarjeta: brillo holográfico que sigue el dedo o el giro del celular, vibración por sello y celebración al completarla */
export function animarFid(root, { sonar = true } = {}) {
  const card = root.querySelector('.fid'); if (!card) return () => {};
  const mueve = (x, y) => { card.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); card.style.setProperty('--my', (y * 100).toFixed(1) + '%'); card.style.transform = `perspective(900px) rotateY(${(x - .5) * 16}deg) rotateX(${(.5 - y) * 14}deg)`; };
  const pm = e => { const r = card.getBoundingClientRect(); mueve(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))); };
  const fin = () => { card.style.transform = ''; };
  const gy = e => { if (e.gamma == null) return; mueve(Math.min(1, Math.max(0, .5 + e.gamma / 50)), Math.min(1, Math.max(0, .5 + (e.beta - 40) / 60))); };
  card.addEventListener('pointermove', pm); card.addEventListener('pointerleave', fin); addEventListener('deviceorientation', gy);
  if (sonar) { const on = card.querySelectorAll('.fs.on').length; for (let i = 0; i < on; i++) setTimeout(() => vibrar(8), i * 90 + 300); }
  if (card.classList.contains('full')) setTimeout(() => confetti(), 400 + on0(card) * 90);
  return () => { removeEventListener('deviceorientation', gy); };
}
const on0 = c => c.querySelectorAll('.fs.on').length;
/* llena la tarjeta sello por sello (para ver cómo se siente completarla) */
export function llenarFid(cont, t, nombre, desde = 0) {
  const meta = t.fidelidad?.meta || 12; let n = desde;
  const paso = () => { n++; cont.innerHTML = tarjetaFid(t, { nombre, n, nuevo: n - 1 }); animarFid(cont, { sonar: false }); vibrar(n === meta ? [30, 60, 30, 60, 80] : 18); audio(); sfx.sello();
    if (n < meta) setTimeout(paso, n > meta - 3 ? 650 : 420); else setTimeout(() => celebrarPremio(t, { nombre, demo: true, alCerrar: () => { cont.innerHTML = tarjetaFid(t, { nombre, n: 0 }); cont.querySelector('.fid').classList.add('renueva'); animarFid(cont, { sonar: false }); toast('Tu tarjeta empieza de nuevo', 'gift'); } }), 900); };
  setTimeout(paso, 300);
}

/* celebración al completar la tarjeta: el regalo cae, rebota, gira, se abre y sale la tarjeta de felicitación; luego la tarjeta empieza de nuevo */
export const FRASES = [
  '{nombre}, completaste tus {meta} visitas y no queríamos dejarlo pasar sin decirte gracias. Cada vez que llegas nos alegras el día. Este regalo es para ti, con todo nuestro cariño.',
  'Hay clientes que se vuelven familia, {nombre}, y tú eres uno de ellos. Gracias por confiar en {negocio} {meta} veces. Te preparamos algo especial porque te lo mereces.',
  '{nombre}, {meta} visitas después solo nos queda decirte una cosa: gracias. Tu confianza es lo que nos impulsa a dar lo mejor cada día. Disfruta tu regalo, te lo ganaste.',
];
export const nombrePropio = n => String(n || '').trim().split(/\s+/)[0].toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase());
export function frasePremio(t, nombre) {
  const f = t.fidelidad || {}; const nm = nombrePropio(nombre); const base = f.frase?.trim() || FRASES[(nm || 'x').length % FRASES.length];
  return base.replaceAll('{nombre}, ', nm ? nm + ', ' : '').replaceAll(', {nombre}', nm ? ', ' + nm : '').replaceAll('{nombre}', nm || 'tú').replaceAll('{negocio}', t.nombre).replaceAll('{meta}', f.meta || 12).replaceAll('{premio}', f.premio || 'tu regalo').replace(/^\p{Ll}/u, c => c.toUpperCase());
}
/* el regalo: cae con sonido, rebota, se sacude, se abre con campanas y sale la tarjeta con QR y código para reclamarlo */
export function celebrarPremio(t, { nombre = '', codigo = '', vence = '', alCerrar = null, alReservar = null, alGuardar = null, demo = false } = {}) {
  if (/^tu nombre/i.test(nombre || '')) nombre = '';
  const f = t.fidelidad || {}; const cod = codigo || 'PREMIO-' + Math.random().toString(36).slice(2, 6).toUpperCase(); const nm = nombrePropio(nombre);
  const q = qrcode(0, 'M'); q.addData(cod); q.make(); const qr = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }).replace('<svg ', '<svg style="width:118px;height:118px;display:block" ');
  const fv = vence ? parseFecha(vence) : null;
  const v = document.createElement('div'); v.className = 'gift-veil';
  v.style.setProperty('--sc', t.color || '#FF7A59'); v.style.setProperty('--sc2', t.color2 || '#FFB547');
  v.innerHTML = `<div class="gift-rays"></div>
    <div class="gift-stage"><div class="gift"><div class="g-lid"><i class="g-bow l"></i><i class="g-bow r"></i><i class="g-knot"></i></div><div class="g-box"><i class="g-rib"></i></div></div>
      <div class="g-card"><div class="g-top">Un regalo para ti · ${esc(t.nombre)}</div>
        <h2 class="g-tit">¡Lo lograste${nm ? ', ' + esc(nm) : ''}!</h2>
        <p class="g-frase">${esc(frasePremio(t, nombre))}</p>
        <div class="g-prem"><div class="g-lbl">Tu regalo</div><div class="g-pn">${esc(f.premio || 'Servicio gratis')}</div></div>
        <div class="g-claim"><div class="g-qr">${qr}</div><div class="g-ct"><div class="g-lbl">Tu código</div><div class="g-cod">${cod}</div><div class="g-how">Muéstralo en recepción en tu próxima visita y listo.${fv ? ` Válido hasta el ${fv.getDate()} de ${MESES_L[fv.getMonth()]}.` : ''}</div></div></div>
        ${demo ? '<div class="g-demo">Vista de ejemplo</div>' : ''}
        <button class="btn w g-res" data-res>Reservar para usar mi regalo</button>
        <button class="g-ok" data-ok>${ic('gift', 15)} Guardar en mis cupones</button></div></div>
    <div class="g-tap">Toca el regalo para abrirlo</div>`;
  document.body.append(v);
  const gift = v.querySelector('.gift'); let abierto = false; const T0 = [];
  const tm = (fn, ms) => T0.push(setTimeout(fn, ms));
  audio(); sfx.caida(); tm(() => { sfx.golpe(.55); vibrar(25); }, 800); tm(() => { sfx.rebote(); }, 1000); tm(() => { sfx.golpe(.3); vibrar(12); }, 1250);
  tm(() => { v.classList.add('listo'); }, 1500); [1550, 2650].forEach(ms => tm(() => { if (!abierto) sfx.sacudida(); }, ms));
  const abrir = () => { if (abierto) return; abierto = true; audio(); v.classList.add('abre'); sfx.abrir(); vibrar([20, 40, 20, 40, 60]);
    setTimeout(() => { sfx.revelar(); sfx.brillo(); confetti(['#F7D774', '#FCE7A2', t.color || '#FF7A59', '#fff', t.color2 || '#FFB547']); vibrar(80); }, 600);
    setTimeout(() => v.classList.add('carta'), 900); };
  tm(abrir, 2600); gift.onclick = abrir;
  const cerrar = fn => { T0.forEach(clearTimeout); v.classList.add('sale'); setTimeout(() => { v.remove(); fn && fn(); }, 450); };
  v.querySelector('[data-ok]').onclick = () => { toast(demo ? 'En la app real queda guardado en Tus cupones' : 'Guardado en Tus cupones', 'gift'); cerrar(alGuardar || alCerrar); };
  v.querySelector('[data-res]').onclick = () => cerrar(alReservar || alCerrar);
  return cod;
}
const parseFecha = s => new Date(s.length === 10 ? s + 'T12:00' : s);

/* aviso de premio listo en el perfil del cliente (dueño, recepción y equipo) */
export const premioBanner = (vs, attr = 'data-canje') => vs.map(v => `<div class="prem-ban"><span class="pb-ic">${ic('gift', 22)}</span><div class="g"><div class="b sm">Premio listo para reclamar</div><div class="xs">${esc(v.titulo)} · ${v.codigo}${v.vence ? ' · vence ' + v.vence.slice(8) + '/' + v.vence.slice(5, 7) : ''}</div></div><button class="btn sm" ${attr}="${v.codigo}">Entregar</button></div>`).join('');
/* Candado de PIN: después de 5 intentos fallidos, ese teclado queda bloqueado 5 minutos (10 tras el segundo bloqueo). */
export const candado = {
  _k: k => 'glow.pinlock.' + k,
  _l(k) { try { return JSON.parse(localStorage.getItem(this._k(k))) || { n: 0, hasta: 0, veces: 0 }; } catch (e) { return { n: 0, hasta: 0, veces: 0 }; } },
  _g(k, v) { try { localStorage.setItem(this._k(k), JSON.stringify(v)); } catch (e) {} },
  bloqueado(k) { const l = this._l(k); const s = Math.ceil((l.hasta - Date.now()) / 1000); return s > 0 ? s : 0; },
  fallo(k) { const l = this._l(k); l.n++; if (l.n >= 5) { l.veces++; l.n = 0; l.hasta = Date.now() + (l.veces > 1 ? 600 : 300) * 1000; } this._g(k, l); return this.bloqueado(k); },
  ok(k) { this._g(k, { n: 0, hasta: 0, veces: 0 }); },
  /* «No volver a pedirlo en este celular»: se guarda una huella del PIN, así al cambiar el PIN se vuelve a pedir en todos lados. */
  _h(k, pin) { let h = 5381; for (const c of k + '|' + pin) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); },
  recordar(k, pin) { try { localStorage.setItem('glow.pinfijo.' + k, this._h(k, pin)); } catch (e) {} },
  recordado(k, pin) { try { return !!pin && localStorage.getItem('glow.pinfijo.' + k) === this._h(k, pin); } catch (e) { return false; } },
  olvidar(k) { try { localStorage.removeItem('glow.pinfijo.' + k); } catch (e) {} },
  casilla: `<label class="row" style="justify-content:center;gap:8px;margin:18px auto 0;color:var(--txt);max-width:300px"><input type="checkbox" id="pin-fijo" style="width:auto"> Es mi celular: no volver a pedirlo</label>`,
  aviso(s) { return `Demasiados intentos. Espera ${Math.ceil(s / 60)} min`; },
};

/** Al refrescar por datos nuevos no se repiten las animaciones de entrada (antes la pantalla parpadeaba). */
export const quieto = el => { for (const c of el.children) c.classList.add('quieto'); };
