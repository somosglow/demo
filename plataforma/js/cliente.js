import { calendario, cerradoEn } from './agendar.js';
import * as S from './store.js';
import * as PG from './pagos.js';
import * as CK from './checkout.js';
import { quieto, $, $$, esc, ic, ini, h12, fechaL, durL, DIAS, MESES, toast, sheet, closeSheet, confetti, tilt, setBrand, vibrar, ics, wa, estrellas, avatar , tarjetaFid, selloHtml , animarFid, llenarFid , celebrarPremio, leerImagen, pagoSheet } from './ui.js';
import qrcode from '../vendor/qrcode.mjs';
import * as N from './nube.js';
import { objeto3d } from './tres.js';
import { botonGuardar } from './wallet.js';

const PAISES = [['507', '🇵🇦'], ['1', '🇺🇸'], ['57', '🇨🇴'], ['58', '🇻🇪'], ['506', '🇨🇷'], ['52', '🇲🇽'], ['593', '🇪🇨'], ['51', '🇵🇪'], ['56', '🇨🇱'], ['54', '🇦🇷'], ['55', '🇧🇷'], ['502', '🇬🇹'], ['503', '🇸🇻'], ['504', '🇭🇳'], ['505', '🇳🇮'], ['591', '🇧🇴'], ['595', '🇵🇾'], ['598', '🇺🇾'], ['34', '🇪🇸'], ['53', '🇨🇺']];
const T_EN = { 'Reservar cita': 'Book now', 'Servicios': 'Services', 'Nuestro equipo': 'Our team', 'Ofertas': 'Deals', 'Lo que dicen': 'Reviews', 'Productos': 'Products', 'Regala': 'Gift', 'Sin cita': 'Walk-in', 'Mis citas': 'My bookings', '¿Con quién?': 'Who?', '¿Cuándo?': 'When?', 'Confirma tu cita': 'Confirm', 'Continuar': 'Continue', 'Todos': 'All', 'Elegir profesional': 'Choose professional', 'Elegir hora': 'Choose time', 'Confirmar reserva': 'Confirm booking', 'Horario y ubicación': 'Hours & location', 'Invita y gana': 'Invite & earn', 'Membresías': 'Memberships' };

export function render(el, [slug]) {
  const t0 = S.tenant(slug); if (!t0) { el.innerHTML = `<div class="wrap empty"><h2>No encontramos este negocio</h2><p><a class="btn" href="#/">Ir a Glow</a></p></div>`; return; }
  if (!S.conCitas(t0)) { let off = null, vivo = true; import('./fiel.js').then(m => { if (vivo) off = m.render(el, [slug]); }); return () => { vivo = false; off && off(); }; } // sin citas: su página es la tarjeta de sellos
  const tid = t0.id; const T = () => S.tenant(tid);
  setBrand(t0, true); document.title = t0.nombre + ' · Reservas';
  if (T().estado !== 'activo') { el.innerHTML = `<div class="wrap empty"><h2>${esc(t0.nombre)}</h2><p>Las reservas en línea están en pausa. Escríbenos por WhatsApp.</p></div>`; return; }
  S.procesarAvisos(tid);
  const yoKey = 'glow.yo.' + tid;
  const yo = () => { try { return JSON.parse(localStorage.getItem(yoKey)) || {}; } catch (e) { return {}; } };
  let lang = localStorage.getItem('glow.lang') || 'es'; const L = s => lang === 'en' ? (T_EN[s] || s) : s;
  const qs = new URLSearchParams(location.hash.split('?')[1] || '');
  const ref = qs.get('ref') || sessionStorage.getItem('glow.ref.' + tid) || '';
  if (ref) sessionStorage.setItem('glow.ref.' + tid, ref);
  const st = { paso: 0, items: [], extras: [], staffId: null, fecha: null, hora: null, asignado: null, cat: null, reag: null, suc: T().sucursales?.[0]?.id || 'principal', cupon: ref && S.cuponValido(tid, 'AMIGO-' + ref) ? 'AMIGO-' + ref : '', diseno: '', ref: {}, abonar: false };
  /* solo se promete un WhatsApp si este negocio ya los envía de verdad */
  let avisa = !!t0.demo; if (!avisa) fetch(`${PG.servidor()}/negocios/funciones?tid=${encodeURIComponent(tid)}&slug=${encodeURIComponent(t0.slug)}`).then(r => r.json()).then(j => { avisa = !!j.avisos; }).catch(() => {});
  const pw = (si, no) => avisa ? si : no;
  const pasos = ['Servicios', 'Profesional', 'Día y hora', 'Confirmar'];
  const suc = () => (T().sucursales || []).find(s => s.id === st.suc) || T().sucursales?.[0];
  const prosSuc = () => S.staff(tid).filter(m => !T().sucursales || T().sucursales.length < 2 || (m.sucursal || 'principal') === st.suc);
  const miCliente = () => { const y = yo(); if (!y.tel) return null; const d = String(y.tel).replace(/\D/g, '').slice(-8); return S.clients(tid).find(x => x.tel.replace(/\D/g, '').slice(-8) === d); };

  function abierto() {
    const t = T(); const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); const h = S.horasDia(t, d).map(([a, b]) => [S.toMin(a), S.toMin(b)]);
    const cz = (t.cierres || []).find(c => c.fecha === S.ymd(d)); if (cz) return `<span class="pill">Hoy cerrado · ${esc(cz.motivo)}</span>`;
    const ab = h.find(([a, b]) => m >= a && m < b); if (ab) return `<span class="pill"><i class="dot"></i> Abierto · cierra ${h12(S.fromMin(ab[1]))}</span>`;
    for (let i = 0; i < 7; i++) { const dd = S.addDays(d, i); const hh = S.horasDia(t, dd); const nx = hh.find(([a]) => i > 0 || S.toMin(a) > m); if (nx) return `<span class="pill">Cerrado · abre ${i === 0 ? 'hoy' : i === 1 ? 'mañana' : DIAS[dd.getDay()]} ${h12(nx[0])}</span>`; }
    return '';
  }
  const rating = sid => { const r = S.reviews(tid).filter(x => !sid || x.staffId === sid); return r.length ? [(r.reduce((a, x) => a + x.estrellas, 0) / r.length).toFixed(1), r.length] : null; };
  const q = () => S.cotizar(tid, { items: st.items, extras: st.extras, staffId: st.asignado || st.staffId, cupon: st.cupon, diseno: S.pideDiseno(T(), st.items) ? st.diseno : '', domicilio: domSel(), fecha: st.fecha ? `${st.fecha}T${st.hora || '00:00'}` : '' });
  const precioTxt = s => { const ps = Object.values(s.precios || {}).map(Number).filter(n => !isNaN(n)); const min = Math.min(s.precio, ...ps), max = Math.max(s.precio, ...ps); return (s.desde || min !== max ? 'desde ' : '') + S.money(min); };

  /* resumen lateral (computadora): negocio + tu reserva + cómo llegar */
  function resumen() {
    const t = T(), c = q(), rt = rating(), m = S.member(st.asignado || st.staffId);
    const btn = st.paso === 0 ? [L('Elegir profesional'), 'sig'] : st.paso === 1 ? [L('Elegir hora'), 'sig'] : st.paso === 2 ? (st.hora ? ['Continuar', 'sig'] : null) : [L('Confirmar reserva'), 'reservar'];
    const hoy = S.horasDia(t, new Date());
    return `<div class="card side-res in2">
      <div class="row">${t.logo ? `<div class="av lg" style="background:#fff url(${t.logo}) center/contain no-repeat;border:1px solid var(--line)"></div>` : `<div class="av lg">${esc(ini(t.nombre))}</div>`}<div class="g"><div class="b disp" style="font-size:19px;line-height:1.1">${esc(t.nombre)}</div>${rt ? `<div class="row" style="gap:6px;margin-top:3px">${estrellas(+rt[0], 13)}<span class="xs b">${rt[0]}</span><span class="xs mut">(${rt[1]})</span></div>` : ''}</div></div>
      <div style="margin-top:10px" class="side-ab">${abierto()}</div><hr>
      <div class="row sp"><span class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Tu reserva</span>${st.items.length ? `<span class="xs mut">${durL(c.dur)}</span>` : ''}</div>
      ${st.items.length ? `<div style="margin-top:8px">${c.lineas.map(l => `<div class="row sp sm" style="margin:7px 0"><span>${esc(l.nombre)}</span><span class="b">${S.money(l.base)}</span></div>`).join('')}${c.extras.map(e => `<div class="row sp sm mut" style="margin:7px 0"><span>+ ${esc(e.nombre)}</span><span>${S.money(e.precio)}</span></div>`).join('')}
        ${c.descuento ? `<div class="row sp sm" style="color:var(--ok);margin:7px 0"><span>Descuento</span><span>-${S.money(c.descuento)}</span></div>` : ''}</div>
        ${st.paso >= 1 ? `<div class="row sm" style="margin-top:10px;gap:8px">${m ? avatar(m, 'r', 'width:28px;height:28px;font-size:11px') : `<div class="av r" style="width:28px;height:28px">${ic('bolt', 14)}</div>`}<span>${m ? 'Con ' + esc(m.nombre) : 'Con el primero libre'}</span></div>` : ''}
        ${st.fecha && st.hora && st.paso >= 2 ? `<div class="row sm" style="margin-top:8px;gap:8px"><div class="av r" style="width:28px;height:28px;--c:var(--card2);color:var(--txt)">${ic('cal', 14)}</div><span>${fechaL(S.parse(st.fecha + 'T00:00'))} · ${h12(st.hora)}</span></div>` : ''}
        <hr><div class="row sp"><span class="b">Total</span><span class="b" style="font-size:24px">${S.money(c.total)}</span></div>
        ${btn ? `<button class="btn w" style="margin-top:12px" data-a="${btn[1]}">${btn[0]} ${ic('next', 16)}</button>` : '<p class="xs mut c" style="margin:12px 0 0">Elige una hora para seguir</p>'}`
      : `<p class="sm mut" style="margin:10px 0 0">Elige uno o más servicios y aquí verás tu total.</p><button class="btn w" style="margin-top:12px" data-a="scrollsvc">${ic('cal', 17)} ${L('Reservar cita')}</button>`}
    </div>
    <div class="card flat in3" style="margin-top:12px"><div class="row" style="align-items:flex-start">${ic('globe', 18)}<div class="g sm">${esc(suc()?.dir || t.zona)}</div></div>
      <div class="row sm" style="margin-top:10px">${ic('clock', 18)}<span class="g">Hoy: ${hoy.length ? hoy.map(([a, b]) => h12(a) + ' – ' + h12(b)).join(', ') : 'cerrado'}</span></div>
      <div style="margin-top:12px">${comoLlegar()}</div></div>
    <p class="xs dim c" style="margin-top:12px">Pagas en el local · Cancela gratis según la política del negocio</p>`;
  }

  let pasoAntes = 0;
  function shell(body, dock = '', conChat = true) {
    const lado = st.paso <= 3; const va = st.paso === pasoAntes ? '' : st.paso > pasoAntes ? ' va' : ' vuelve'; pasoAntes = st.paso;
    el.innerHTML = `
    <header class="top"><div class="${lado ? 'wrap wide-d' : 'wrap'} in-top">
      ${st.paso > 0 && st.paso < 5 ? `<button class="ico" data-a="atras" aria-label="Atrás">${ic('back')}</button>` : `<div class="av r" style="width:38px;height:38px;font-size:13px">${esc(ini(T().nombre))}</div>`}
      <div class="g"><div class="b" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(T().nombre)}</div>${st.paso > 0 && st.paso < 5 ? `<div class="steps" style="margin-top:6px">${pasos.map((_, i) => `<i class="${i < st.paso ? 'on' : ''}"></i>`).join('')}</div>` : `<div class="xs mut">${esc(suc()?.nombre || T().zona)}</div>`}</div>
      ${st.paso === 0 ? `<button class="ico" data-a="lang" title="Idioma" style="font-size:12px;font-weight:700">${lang === 'es' ? 'EN' : 'ES'}</button>` : ''}
      <button class="ico" data-a="mis" aria-label="${L('Mis citas')}">${ic('cal')}</button>
    </div></header>
    <main class="${lado ? 'wrap wide-d con-side' : 'wrap'} pb">${lado ? `<div class="cl-grid"><div class="cl-main${va}">${body}</div><aside class="cl-side">${resumen()}</aside></div>` : body}</main>${dock}${conChat && st.paso === 0 && !st.items.length ? `<button class="chat" data-a="chat" aria-label="Asistente">${ic('spark', 24)}</button>` : ''}`;
    tilt(el);
  }

  /* ================= PÁGINA DEL SALÓN + SERVICIOS ================= */
  function abrirPremio(v) { const c = miCliente(); celebrarPremio(T(), { nombre: c?.nombre || '', codigo: v.codigo, vence: v.vence, alCerrar: () => inicio(), alReservar: () => { inicio(); $('#svcs')?.scrollIntoView({ behavior: 'smooth' }); toast('Elige tu servicio y en caja muestra tu código', 'gift'); } }); }
  function revisarPremio() {
    const c = miCliente(); if (!c) return; const v = S.premiosDe(tid, c.id).find(x => !localStorage.getItem('glow.premio.' + x.id)); if (!v) return; localStorage.setItem('glow.premio.' + v.id, '1');
    setTimeout(() => abrirPremio(v), 800);
  }

  /* ================= RESERVA EXPRÉS =================
     Un toque y vas directo a confirmar: "lo de siempre" si ya eres cliente, o el servicio más pedido, con las 3 horas más próximas de verdad. */
  /* sin historial, se ofrece el servicio típico del oficio y no el primero de la lista */
  const TIPICO = { barberia: /corte/i, salon: /corte|blower/i, unas: /manicur|semi/i, spa: /masaj|relaj/i, estetica: /facial|limpieza/i };
  const delOficio = s => { const re = TIPICO[T().tipo]; return !re || (re.test(s.nombre) && !/ni[ñn]|vip|barba/i.test(s.nombre)); };
  /* primero lo más pedido que sea propio del oficio (en una barbería, un corte y no una manicure); si no hay, lo que el dueño marcó como popular */
  const principal = (vivos, top) => { const l = S.agendables(tid).filter(s => vivos.has(s.id)), pop = (a, b) => (b.pop || 0) - (a.pop || 0);
    return (top.map(x => l.find(s => s.id === x)).find(s => s && delOficio(s)) || l.filter(delOficio).sort(pop)[0] || l.find(s => s.id === top[0]) || [...l].sort(pop)[0])?.id; };
  function expres(top) {
    const t = T(); if (S.faltaTarjeta(t) || t.estado === 'pausado' || st.items.length || st.reag) return '';
    const c = miCliente(); const vivos = new Set(S.agendables(tid).filter(s => !s.oculto && !S.esClase(s.id)).map(s => s.id)); const pros = new Set(prosSuc().map(m => m.id));
    const ult = c && S.bookings(tid).filter(b => b.cid === c.id && !['cancelada', 'no-show'].includes(b.estado) && b.items?.length && b.items.every(i => vivos.has(i))).sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
    const items = ult ? ult.items : [principal(vivos, top)].filter(Boolean); if (!items.length) return '';
    const pro = ult && pros.has(ult.staffId) && S.puede(S.member(ult.staffId), items) ? ult.staffId : null;
    const hs = []; for (let i = 0; i < 14 && hs.length < 3; i++) { const d = S.addDays(new Date(), i); let antes = -999, k = 0;
      for (const x of S.slots(tid, items, pro, d, 15, 0)) { const m = S.toMin(x.hora); if (!pros.has(x.staffId) || m - antes < 60) continue; hs.push([d, x, i]); antes = m; if (++k === 2 || hs.length === 3) break; } }
    if (!hs.length) return '';
    const nom = items.map(i => S.service(i).nombre).join(' + '), dur = items.reduce((a, i) => a + (S.service(i).dur || 0), 0), totales = hs.map(([, x]) => S.cotizar(tid, { items, extras: [], staffId: x.staffId }).total), total = Math.min(...totales), varia = totales.some(x => x !== total);
    return `<section class="xp in2" aria-label="Reserva exprés"><div class="xp-top"><span class="xp-ic">${ic('bolt', 18)}</span><div class="g"><div class="b">${ult ? `¿Repetimos, ${esc(c.nombre.split(' ')[0])}?` : 'Horas libres más cercanas'}</div><div class="xs mut">${ult ? 'La última vez: ' : ''}${esc(nom)}${pro ? ' con ' + esc(S.member(pro).nombre.split(' ')[0]) : ''} · ${durL(dur)}</div></div><div class="xp-p">${varia ? '<small class="xs mut">desde</small> ' : ''}<b>${S.money(total)}</b></div></div>
      <p class="xs mut xp-ay">${ult ? 'Toca una hora libre para reservar lo mismo.' : 'Toca una hora para reservar.'} Verás todo antes de confirmar.</p><div class="xp-hs">${hs.map(([d, x, i]) => `<button data-xp="${items.join(',')}|${pro || ''}|${S.ymd(d)}|${x.hora}|${x.staffId}"><small>${i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : DIAS[d.getDay()] + ' ' + d.getDate()}</small><b>${h12(x.hora)}</b></button>`).join('')}</div>
      <button class="xp-mas" data-a="scrollsvc">${ult ? 'Quiero otro servicio u otra hora' : 'Ver todos los servicios y horas'} ${ic('next', 13)}</button></section>`;
  }

  let cv3 = null, cv3caja = null; // el objeto 3D del oficio: uno solo por visita
  function inicio() {
    st.paso = 0; const t = T();
    const svs = S.services(tid); const cats = [...new Set(svs.map(s => s.cat))];
    const eleg = s => st.items.includes(s.id) || S.opcionesDe(s.id).some(o => st.items.includes(o.id)); const lista = svs.filter(s => !s.oculto && (!st.cat || s.cat === st.cat) && (!st.q || s.nombre.toLowerCase().includes(st.q.toLowerCase())));
    /* catálogos largos: por categoría, con 4 a la vista y un botón para ver el resto (antes eran 80 filas seguidas) */
    const porCat = lista.length > 14 && cats.length > 1 && !st.cat && !st.q, grupos = porCat ? cats.map(k => [k, lista.filter(s => s.cat === k)]).filter(g => g[1].length) : [['', lista]];
    const corta = l => l.length < 6 ? l : l.filter((s, i) => i < 4 || eleg(s));
    const c = miCliente(); const ahora = S.iso(new Date());
    const suyas = c ? S.activas(tid).filter(b => b.cid === c.id) : [], prox = [...suyas, ...exts.leer().filter(b => !suyas.some(x => x.id === b.id)).map(b => S.booking(b.id) || b)].filter(b => ['confirmada', 'llegó', 'pendiente'].includes(b.estado) && b.inicio.slice(0, 10) >= ahora.slice(0, 10)).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] || null;
    if (prox?._ext) setTimeout(() => refrescaExt(prox.id), 1500);
    const ofs = S.tiene(t, 'promos') ? S.offers(tid).filter(o => o.activa && (!o.vence || o.vence >= S.ymd(new Date()))) : [];
    const rt = rating(); const fila = S.esperaFila(tid); const ps = S.products(tid).filter(p => p.stock > 0).slice(0, 8); const pk = S.tiene(t, 'paquetes') ? S.packages(tid).filter(k => k.activo) : [];
    const mem = S.tiene(t, 'paquetes') ? S.clubOn(t) && (t.membresias || []).filter(m => m.activa) || [] : []; const rs = S.reviews(tid);
    const mes0 = S.ymd(new Date()).slice(0, 7); const top0 = Object.entries(S.bookings(tid).filter(b => b.inicio.startsWith(mes0) && b.estado !== 'cancelada').flatMap(b => b.items).reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]).slice(0, 6), top = top0.reduce((a, x) => a + x[1], 0) >= 10 ? top0 : []; /* con menos de 10 reservas no hay «lo más pedido» que presumir */
    const pop = new Set(top.slice(0, 3).map(x => x[0]));
    const prs = S.tiene(t, 'promos') ? S.promos(tid).filter(p => p.activa && (!p.vence || p.vence >= S.ymd(new Date()))) : [];
    shell(`
      <section class="cover in" style="margin-top:14px;${t.portada ? `background:linear-gradient(180deg,rgba(10,12,18,.15),rgba(10,12,18,.78)),url(${t.portada}) center/cover;min-height:330px;display:flex;flex-direction:column;justify-content:flex-end` : ''}">${t.portada ? '' : '<div class="cv-3d" id="cv-3d"></div>'}
        <div style="position:relative;z-index:1"><div class="row">${t.logo ? `<div class="av lg" style="background:#fff url(${t.logo}) center/contain no-repeat;box-shadow:0 8px 20px -8px rgba(0,0,0,.5)"></div>` : `<div class="av lg" style="--c:#fff;color:var(--brand)">${esc(ini(t.nombre))}</div>`}<div class="g"><div class="b cvn" style="font-size:18px">${esc(t.nombre)}</div>${rt ? `<div class="row" style="gap:6px">${estrellas(+rt[0], 15)}<span class="sm b">${rt[0]}</span><span class="xs" style="opacity:.85;white-space:nowrap">(${rt[1]}<span class="cvr"> reseñas</span>)</span></div>` : ''}</div></div>
        <div class="row wrapx" style="gap:6px;margin-top:12px">${abierto()}</div>
        <h1 style="font-size:30px;margin:12px 0 4px">${esc(t.lema || 'Reserva en segundos.')}</h1><div class="mut sm">${esc([S.TIPOS[t.tipo], donde()].filter(Boolean).join(' · '))}</div>
        ${(t.sucursales || []).length > 1 ? `<div class="seg" style="margin-top:14px;background:rgba(255,255,255,.18)">${t.sucursales.map(s => `<button class="${st.suc === s.id ? 'on' : ''}" data-suc="${s.id}" style="${st.suc === s.id ? '' : 'color:#fff'}">${esc(s.nombre)}</button>`).join('')}</div>` : ''}
        <div class="row" style="margin-top:16px"><button class="btn g" data-a="scrollsvc" style="background:#fff;color:#0F1420;white-space:nowrap;padding-inline:14px">${ic('cal', 18)} ${S.voz(t, 'reservar') === 'Reservar cita' ? L('Reservar cita') : esc(S.voz(t, 'reservar'))}</button>${t.fila && S.tiene(t, 'fila') ? `<button class="btn ghost" data-a="fila" style="background:rgba(255,255,255,.16);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.45)">${ic('users', 17)} ${L('Sin cita')}</button>` : ''}</div>
        <div class="row cover-acc" style="margin-top:12px;gap:8px">${wazeUrl() ? `<a class="cv" target="_blank" href="${wazeUrl()}"><span class="wz">W</span>Waze</a>` : ''}${t.tel ? `<a class="cv" data-a="llamar" href="tel:${t.tel.replace(/[^+\d]/g, '')}">${ic('bell', 15)}Llamar</a>` : ''}${t.tel ? `<a class="cv" target="_blank" href="${wa(t.tel, 'Hola ' + t.nombre + ', tengo una pregunta.')}">${ic('wa', 15)}WhatsApp</a>` : ''}<a class="cv" data-ir="resenas" href="#">${ic('star', 15)}${rt ? rt[0] : 'Reseñas'}</a></div>
        ${t.fila && fila.length ? `<div class="xs" style="margin-top:10px;opacity:.9">${fila.length} persona${fila.length > 1 ? 's' : ''} en fila · espera aprox. ${fila[fila.length - 1].min + 15} min</div>` : ''}</div>
      </section>
      ${(t.galeria || []).length ? `<div class="scroll-x in2" style="margin-top:12px">${t.galeria.map((g, i) => `<div data-gal="${i}" style="flex:none;width:${i === 0 ? 220 : 140}px;height:140px;border-radius:18px;background:url(${g}) center/cover;cursor:pointer;box-shadow:var(--sh)"></div>`).join('')}</div>` : ''}
      ${prox ? `<div class="card glass in2" style="margin-top:14px;cursor:pointer" data-a="pase" data-b="${prox.id}"><div class="row"><div class="ico" style="background:var(--grad);color:var(--ink);border:0">${ic('qr')}</div><div class="g"><div class="xs mut">Ya tienes cita</div><div class="b">${fechaL(S.parse(prox.inicio))} · ${h12(prox.inicio.slice(11))}</div><div class="xs mut">${esc([(prox.items || []).map(i => S.service(i)?.nombre).filter(Boolean).join(' + '), S.member(prox.staffId) ? 'con ' + S.member(prox.staffId).nombre.split(' ')[0] : ''].filter(Boolean).join(' '))}</div></div><span class="btn sm">Ver mi cita</span></div></div>` : ''}
      ${prox ? '' : expres(top.map(x => x[0]))}
      <nav class="seg" style="position:sticky;top:70px;z-index:20;margin-top:14px;width:100%;justify-content:space-between;box-shadow:0 6px 20px -12px rgba(15,20,32,.3)">${[['svcs', lang === 'en' ? L('Servicios') : S.voz(t, 'servicios')], ['equipo', 'Equipo'], ['resenas', 'Reseñas'], ['info', 'Info']].map(([k, l]) => `<button data-ir="${k}" style="flex:1">${l}</button>`).join('')}</nav>
      ${t.tipo === 'unas' ? casaUnas() : ''}
      ${top.length ? `<div class="in2" style="margin-top:22px"><div class="row sp"><h2>Lo más pedido</h2>${t.demo ? '<span class="xs mut">este mes</span>' : ''}</div><div class="scroll-x" style="margin-top:12px">${top.map(([sid, n], i) => { const sv = S.service(sid); return sv ? `<div class="card flat" style="min-width:210px"><div class="row sp"><span class="pill ${i === 0 ? 'br' : ''}">N.º ${i + 1} en reservas</span></div><div class="b" style="margin-top:10px">${esc(sv.nombre)}</div><div class="xs mut">${durL(sv.dur)}${t.demo ? ` · ${n} clientes este mes` : ''}</div><div class="row sp" style="margin-top:10px"><b>${precioTxt(sv)}</b><button class="btn sm" data-svc="${sv.id}" data-go="1">Reservar</button></div></div>` : ''; }).join('')}</div></div>` : ''}
      ${miCliente() && S.premiosDe(tid, miCliente().id).length ? `<div class="prem-ban in2" style="margin-top:14px;cursor:pointer" data-a="mipremio"><span class="pb-ic">${ic('gift', 22)}</span><div class="g"><div class="b">¡Tienes un regalo esperándote!</div><div class="xs">${esc(S.premiosDe(tid, miCliente().id)[0].titulo)} · muéstralo en tu próxima visita</div></div><span class="btn sm">Ver</span></div>` : ''}
      ${misVch().length ? `<div class="card glass in2" style="margin-top:14px;cursor:pointer" data-a="misvch"><div class="row"><div class="ico" style="background:var(--grad);color:var(--ink);border:0">${ic('gift')}</div><div class="g"><div class="xs mut">Tus cupones</div><div class="b">${misVch().length} cupón${misVch().length > 1 ? 'es' : ''} listo${misVch().length > 1 ? 's' : ''} para usar</div></div><span class="btn sm">Ver</span></div></div>` : ''}
      ${prs.length ? `<div class="in2" style="margin-top:22px"><div class="row sp"><h2>Promos</h2><span class="xs mut">Cupos limitados</span></div><div class="scroll-x" style="margin-top:12px">${prs.map(promoCard).join('')}</div></div>` : ''}
      ${ofs.length ? `<div class="in2" style="margin-top:22px"><h2>${L('Ofertas')}</h2><div class="scroll-x" style="margin-top:12px">${ofs.map(o => `<div class="offer" data-of="${o.id}" style="cursor:pointer"><span class="tag">${o.tipo === 'pct' ? '-' + o.valor + '%' : '-' + S.money(o.valor)}</span><div class="b" style="padding-right:60px">${esc(o.titulo)}</div><p class="sm mut" style="margin:6px 0 10px">${esc(o.desc)}</p><span class="xs mut">${S.diasOferta(o) ? S.diasOferta(o) + ' · ' : ''}${o.vence ? 'Hasta el ' + S.parse(o.vence + 'T00:00').getDate() + ' ' + MESES[S.parse(o.vence + 'T00:00').getMonth()] : 'Por tiempo limitado'}</span></div>`).join('')}</div></div>` : ''}
      <div class="in3" style="margin-top:24px" id="svcs"><h2>${lang === 'en' ? L('Servicios') : esc(S.voz(t, 'servicios'))}</h2>
        <div style="position:relative;margin-top:12px"><input id="buscar" placeholder="Buscar servicio" value="${esc(st.q || '')}" style="padding-left:42px"><span style="position:absolute;left:14px;top:13px;color:var(--mut)">${ic('search', 18)}</span></div>
        <div class="scroll-x" style="margin:12px -18px 14px"><button class="chip ${!st.cat ? 'on' : ''}" data-cat="">${L('Todos')}</button>${cats.map(k => `<button class="chip ${st.cat === k ? 'on' : ''}" data-cat="${esc(k)}">${esc(k)}</button>`).join('')}</div>
        <div class="col stagger">${grupos.map(([k, l]) => `${k ? `<h3 class="svc-g">${esc(k)}</h3>` : ''}${(k ? corta(l) : l).map(s => { const of = S.ofertaActiva(tid, s.id); return `
          <div class="svc ${eleg(s) ? 'on' : ''}" data-svc="${s.id}">
            <div class="g"><div class="b">${esc(s.nombre)}${pop.has(s.id) ? ' <span class="pill br" style="font-size:10px;padding:1px 7px">Popular</span>' : ''}</div><div class="xs mut">${S.opcionesDe(s.id).length ? esc(S.opcionesDe(s.id).find(o => st.items.includes(o.id))?.op || S.opcionesDe(s.id).map(o => o.op).join(', ')) : durL(s.dur)}${of ? ` · <span style="color:var(--brand);font-weight:600">${of.tipo === 'pct' ? '-' + of.valor + '%' : '-' + S.money(of.valor)}</span>` : ''}</div>${s.desc ? `<div class="xs dim">${esc(s.desc)}</div>` : ''}</div>
            <div class="b" style="text-align:right;white-space:nowrap">${precioTxt(s)}</div><div class="chk">${eleg(s) ? ic('check', 15) : ''}</div>
          </div>`; }).join('')}${k && l.length > corta(l).length ? `<button class="btn ghost sm w svc-mas" data-cat="${esc(k)}">Ver los ${l.length} de ${esc(k)}</button>` : ''}`).join('')}${lista.length ? '' : '<p class="sm mut c" style="padding:18px 0">No encontramos ese servicio. Prueba con otra palabra.</p>'}</div>
      </div>
      ${t.tipo === 'unas' ? '' : casaUnas()}
      ${S.unasActivo(T()) && S.disenos(tid).length ? `<div class="in3" style="margin-top:26px" id="disenos"><div class="row sp"><h2>Diseños de uñas</h2><span class="xs mut">toca uno para reservarlo</span></div>
        <div class="scroll-x" style="margin-top:12px">${S.disenos(tid).map(d => `<button class="card flat" data-dz="${d.id}" style="min-width:172px;max-width:172px;padding:0;overflow:hidden;text-align:left;cursor:pointer"><img src="${esc(d.foto)}" alt="${esc(d.nombre)}" loading="lazy" style="width:100%;aspect-ratio:4/3;height:auto;object-fit:cover;display:block"><div style="padding:10px 12px"><div class="b sm">${esc(d.nombre)}</div><div class="xs mut">+${S.money(d.precio)} · +${durL(d.dur)}${d.ejemplo ? ' · ejemplo' : ''}</div></div></button>`).join('')}</div>
        <p class="xs mut" style="margin-top:8px">¿Quieres otro diseño? Al confirmar tu cita puedes subir la foto del que te gusta.</p></div>` : ''}
      <div style="margin-top:26px" id="equipo"><h2>${lang === 'en' ? L('Nuestro equipo') : esc(prosSuc().some(m => m.rol && !/barber/i.test(m.rol)) && t.tipo === 'barberia' ? 'Nuestro equipo' : S.voz(t, 'equipo'))}</h2><div class="scroll-x" style="margin-top:12px">${prosSuc().length < 2 ? '' : `<div class="card flat c" style="min-width:160px;cursor:pointer" data-cual="1"><div class="av lg r" style="margin:0 auto;--c:var(--grad)">${ic('bolt', 26)}</div><div class="b" style="margin-top:10px">Cualquiera</div><div class="xs mut">El más pronto</div><span class="btn sm" style="margin-top:10px">Reservar</span></div>`}${prosSuc().map(m => { const r = rating(m.id); return `<div class="card tilt c" style="min-width:170px;cursor:pointer" data-verpro="${m.id}"><div class="pop">${avatar(m, 'lg r', 'margin:0 auto')}<div class="b" style="margin-top:10px">${esc(m.nombre)}</div><div class="xs mut">${esc(m.rol.split('·')[0])}</div>${r ? `<div class="xs" style="margin-top:4px">${estrellas(+r[0], 12)} <span class="mut">${r[0]}</span></div>` : ''}<span class="btn ghost sm" style="margin-top:10px">Ver perfil</span></div></div>`; }).join('')}</div></div>
      ${S.daSellos(t) ? `<div class="card glass" style="margin-top:22px"><div class="row sp"><div><div class="xs mut">Programa de fidelidad</div><h3>${esc(t.fidelidad?.premio || 'Premio')} al completar ${t.fidelidad?.meta || 12} visitas</h3></div><div class="ic-g">${ic('gift', 30)}</div></div>
        ${(t.fidelidad?.regalo ?? 2) > 0 && !miCliente()?.bienvenida ? `<div class="pill br" style="margin-top:8px">${t.fidelidad?.regalo ?? 2} sellos de regalo en tu primera reserva</div>` : ''}<div class="row" style="gap:6px;margin-top:10px">${Array.from({ length: Math.min(5, t.fidelidad?.meta || 12) }, (_, i) => `<div class="fs ${i < 2 ? 'on' : ''}" style="width:34px;color:var(--mut);--sc:${t.color}">${i < 2 ? selloHtml(t) : ''}</div>`).join('')}<span class="xs mut">…</span></div>
        <div class="grid g2" style="margin-top:10px"><div class="sm"><b>Cómo ganas:</b> 1 sello por cada visita.</div><div class="sm"><b>Cómo canjeas:</b> al llenar tu tarjeta, tu premio se aplica solo en tu próxima cita.</div></div>
        <div class="row" style="margin-top:12px"><button class="btn sm g" data-a="tarjeta">${ic('gift', 15)} Ver mi tarjeta</button></div></div>` : ''}
      ${mem.length ? `<div style="margin-top:24px"><h2>${L('Membresías')}</h2><p class="mut sm" style="margin:4px 0 12px">Paga al mes y ven cuando quieras. Cancela cuando quieras.</p><div class="scroll-x">${mem.map((m, i) => `<div class="card ${i === 1 ? 'glass' : 'flat'}" style="min-width:230px"><div class="row sp"><div class="b">${esc(m.nombre)}</div></div><div style="font-size:28px;font-weight:800;margin:6px 0">${S.money(m.precio)}<span class="xs mut">/mes</span></div><div class="sm mut">${esc(m.incluye)}</div><button class="btn sm w" style="margin-top:12px" data-mem="${m.id}">Quiero esta</button></div>`).join('')}</div></div>` : ''}
      <div class="grid g2" style="margin-top:22px">
        ${S.tiene(t, 'promos') ? '' : '<!--'}<div class="card flat tilt" data-a="regalo" style="cursor:pointer"><div class="pop"><div class="ic-g">${ic('gift', 28)}</div><div class="b" style="margin-top:6px">${L('Regala')} ${esc(t.nombre)}</div><div class="xs mut">Tarjeta de regalo digital</div></div></div>${S.tiene(t, 'promos') ? '' : '-->'}
        ${!S.daSellos(t) || t.referidos?.activo === false ? '<!--' : ''}<div class="card flat tilt" data-a="invita" style="cursor:pointer"><div class="pop"><div class="ic-g">${ic('heart', 28)}</div><div class="b" style="margin-top:6px">${L('Invita a un amigo')}</div><div class="xs mut">Los dos ganan un sello</div></div></div>${!S.daSellos(t) || t.referidos?.activo === false ? '-->' : ''}
        ${pk.map(k => `<div class="card flat" style="grid-column:1/-1"><div class="row"><div class="ic-g">${ic('gift', 26)}</div><div class="g"><div class="b">${esc(k.nombre)}</div><div class="xs mut">${k.sesiones} visitas · válido ${k.dias} días · ahorras ${S.money(Math.max(0, (S.service(k.servicio)?.precio || 0) * k.sesiones - k.precio))}</div></div><div class="b">${S.money(k.precio)}</div></div></div>`).join('')}</div>
      ${ps.length ? `<div style="margin-top:24px"><div class="row sp"><h2>${L('Productos')}</h2><span class="xs mut">Pídelos en tu cita</span></div><div class="scroll-x" style="margin-top:12px">${ps.map(p => `<div class="card flat" style="min-width:150px"><div style="height:70px;border-radius:14px;background:var(--soft);display:grid;place-items:center;font-size:30px">${p.emoji && p.emoji !== '🧴' ? esc(p.emoji) : ic('bag', 28)}</div><div class="sm b" style="margin-top:8px">${esc(p.nombre)}</div><div class="sm">${S.money(p.precio)}</div></div>`).join('')}</div></div>` : ''}
      ${rs.length ? `<div style="margin-top:26px" id="resenas"><div class="row sp"><h2>${L('Lo que dicen')}</h2><button class="btn ghost sm" data-a="calificar">${ic('star', 15)} Calificar</button></div>
        <div class="card flat" style="margin-top:12px"><div class="row" style="gap:20px"><div class="c"><div style="font-size:44px;font-weight:800;line-height:1">${rt[0]}</div>${estrellas(+rt[0], 14)}<div class="xs mut">${rt[1]} reseña${rt[1] === 1 ? '' : 's'}</div></div><div class="g">${[5, 4, 3, 2, 1].map(n => { const k = rs.filter(r => r.estrellas === n).length; return `<div class="row" style="gap:8px;margin:3px 0"><span class="xs" style="width:22px">${n}★</span><div class="g" style="height:7px;border-radius:9px;background:var(--card2);overflow:hidden"><div style="height:100%;width:${k / rs.length * 100}%;background:#F5A623;border-radius:9px"></div></div><span class="xs mut" style="width:22px;text-align:right">${k}</span></div>`; }).join('')}</div></div></div><div class="scroll-x" style="margin-top:10px">${rs.slice(-8).reverse().map(r => `<div class="card flat" style="min-width:240px"><div style="color:var(--warn)">${'★'.repeat(r.estrellas)}</div><p class="sm" style="margin:6px 0">${esc(r.texto)}</p><div class="xs mut">${esc(S.client(r.cid)?.nombre?.split(' ')[0] || 'Cliente')}${r.staffId ? ' · con ' + esc(S.member(r.staffId)?.nombre || '') : ''}</div></div>`).join('')}</div></div>` : ''}
      <div class="card flat pad0" style="margin-top:22px" id="info">${!exacta() ? '' : `<iframe title="Mapa" loading="lazy" style="width:100%;height:200px;border:0;display:block" src="https://www.openstreetmap.org/export/embed.html?bbox=${(S.geoDe(t)[1] - .008).toFixed(4)},${(S.geoDe(t)[0] - .005).toFixed(4)},${(S.geoDe(t)[1] + .008).toFixed(4)},${(S.geoDe(t)[0] + .005).toFixed(4)}&layer=mapnik&marker=${S.geoDe(t)[0].toFixed(5)},${S.geoDe(t)[1].toFixed(5)}"></iframe>`}<div style="padding:16px"><h3>${L('Horario y ubicación')}</h3><div class="sm" style="margin-top:10px">${horarioTxt()}</div>${donde() ? `<hr><div class="row">${ic('globe')}<div class="g sm">${esc(donde())}</div></div>` : ''}<div style="margin-top:10px">${comoLlegar()}</div><hr><div class="sm mut">${esc(t.politica)}</div>
        ${t.tel ? `<a class="btn ghost w sm" style="margin-top:12px" href="${wa(t.tel, 'Hola ' + t.nombre + ', tengo una pregunta.')}" target="_blank">${ic('wa', 16)} WhatsApp</a>` : ''}</div></div>
      <p class="c xs dim" style="margin-top:22px">Reservas con <img src="img/glow-logo-dark.png" alt="Glow" style="height:13px;vertical-align:-2px"></p>
    `, st.items.length ? dockHtml(L('Elegir profesional')) : '');
    if (!t.portada) { if (!cv3) { cv3caja = document.createElement('div'); cv3caja.className = 'cv-3d-in'; $('#cv-3d', el).append(cv3caja); cv3 = objeto3d(cv3caja, { tipo: t.tipo, zoom: innerWidth < 1000 ? 1.02 : .92 }); } else $('#cv-3d', el).append(cv3caja); }
    const bq = $('#buscar', el); if (bq) bq.oninput = () => { st.q = bq.value; const y = scrollY, p = bq.selectionStart; inicio(); scrollTo(0, y); const n = $('#buscar', el); n.focus(); n.setSelectionRange(p, p); };
    pasarela();
  }
  const vchKey = 'glow.vch.' + tid;
  const misVch = () => { let ids = []; try { ids = JSON.parse(localStorage.getItem(vchKey)) || []; } catch (e) {} const c = miCliente(); return S.vouchers(tid).filter(v => v.estado === 'activo' && (ids.includes(v.id) || (c && v.tipo === 'premio' && v.cid === c.id))); };
  function promoCard(p) {
    const q = p.cupos - (p.vendidos || 0), ok = S.promoDisponible(p), pct = Math.round((1 - p.precio / p.normal) * 100), dias = p.vence ? Math.max(0, Math.ceil((S.parse(p.vence + 'T23:59') - new Date()) / 864e5)) : null;
    return `<div class="promo ${ok ? '' : 'agot'}" data-promo="${p.id}"><div class="row sp"><span class="pill br">-${pct}%</span>${dias !== null && ok ? `<span class="xs mut">${dias === 0 ? 'Termina hoy' : dias === 1 ? 'Termina mañana' : 'Quedan ' + dias + ' días'}</span>` : ''}</div>
      <div class="b disp" style="font-size:18px;margin-top:10px">${esc(p.titulo)}</div><div class="xs mut" style="margin-top:2px">${esc(p.desc || '')}</div>
      <div class="row" style="gap:8px;margin-top:10px;align-items:baseline"><b style="font-size:26px">${S.money(p.precio)}</b><s class="sm dim">${S.money(p.normal)}</s></div>
      <div class="bar-c"><i style="width:${Math.min(100, (p.vendidos || 0) / p.cupos * 100)}%"></i></div>
      <div class="row sp xs" style="margin-top:6px"><span class="${q <= 10 && ok ? 'b' : 'mut'}" style="${q <= 10 && ok ? 'color:var(--bad)' : ''}">${ok ? `Quedan ${q} de ${p.cupos}` : 'Agotada'}</span><span class="mut">${p.vendidos || 0} vendidas</span></div>
      <button class="btn sm w" style="margin-top:12px" ${ok ? '' : 'disabled'}>${ok ? 'Comprar cupón' : 'Agotada'}</button></div>`;
  }
  function comprar(pid) {
    const p = S.promo(pid); if (!S.promoDisponible(p)) return toast('Esta promo ya no está disponible', 'x'); const y = yo();
    sheet(`<div class="row"><div class="g"><div class="xs mut">Promo · ${esc(T().nombre)}</div><h2 style="margin-top:4px">${esc(p.titulo)}</h2></div><div style="text-align:right"><b style="font-size:26px">${S.money(p.precio)}</b><div class="xs dim"><s>${S.money(p.normal)}</s></div></div></div>
      <div class="card flat" style="margin:14px 0"><div class="stat-line"><span class="mut">Quedan</span><b>${p.cupos - (p.vendidos || 0)} de ${p.cupos} cupos</b></div><div class="stat-line"><span class="mut">Úsalo hasta</span><b>${p.validez || 60} días después de comprar</b></div><div class="stat-line"><span class="mut">Cómo se usa</span><b>Muestra el código o QR al llegar</b></div></div>
      <div class="field"><label>Tu nombre</label><input id="pr-n" value="${esc(y.nombre || '')}" placeholder="Nombre y apellido"></div>
      <div class="field"><label>WhatsApp (te enviamos el cupón)</label><input id="pr-t" type="tel" value="${esc(y.telLocal || '')}" placeholder="6000-0000"></div>
      <label>Paga con</label><div class="row" style="margin-bottom:6px"><button class="btn g" data-pm="Yappy" style="background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff">Yappy</button><button class="btn dark g" data-pm="Tarjeta" style="background:var(--txt);color:var(--bg)">${ic('cash', 17)} Tarjeta</button></div>
      <p class="xs dim c">${T().demo ? 'Demo: el pago es simulado.' : 'Apartas tu cupo ahora y pagas en el local; se activa al cobrarlo.'}</p>`);
    $$('.sheet [data-pm]').forEach(bn => bn.onclick = () => {
      const nombre = $('#pr-n').value.trim(), tel = $('#pr-t').value.trim(); if (nombre.length < 2) return toast('Escribe tu nombre', 'user'); if (tel.replace(/\D/g, '').length < 7) return toast('Revisa tu WhatsApp', 'wa');
      localStorage.setItem(yoKey, JSON.stringify({ ...yo(), nombre, tel: '+' + (yo().pais || S.pais().tel) + ' ' + tel, telLocal: tel, pais: yo().pais || S.pais().tel }));
      bn.innerHTML = 'Procesando…'; setTimeout(() => { try { const v = S.comprarPromo(pid, { nombre, tel: '+507 ' + tel }, bn.dataset.pm, { pendiente: !T().demo }); let ids = []; try { ids = JSON.parse(localStorage.getItem(vchKey)) || []; } catch (e) {} ids.push(v.id); localStorage.setItem(vchKey, JSON.stringify(ids)); closeSheet(); confetti(); verVch(v.id); inicio(); } catch (e) { toast(e.message, 'x'); closeSheet(); inicio(); } }, 900);
    });
  }
  function verVch(id) {
    const v = S.vouchers(tid).find(x => x.id === id); if (v.tipo === 'premio') { closeSheet(); return abrirPremio(v); } const p = S.promo(v.pid); const qr = qrcode(0, 'M'); qr.addData(v.codigo); qr.make();
    sheet(`<div class="pass tilt"><div class="hd"><div class="row sp"><b>${esc(T().nombre)}</b><span class="pill">${v.estado === 'pendiente' ? 'Apartado · pagas en el local' : 'Cupón pagado'}</span></div><h2 style="margin-top:10px;color:#fff">${esc(p?.titulo || 'Promo')}</h2><div class="sm" style="opacity:.9">${v.estado === 'pendiente' ? 'Paga ' + S.money(v.precio) + ' al llegar y se activa' : 'Pagado ' + S.money(v.precio) + ' · ' + esc(v.metodo)}</div></div><div class="cut"></div>
      <div class="c" style="padding:18px"><div class="qr" style="border:1px solid var(--line)">${qr.createSvgTag({ cellSize: 5, margin: 1, scalable: true }).replace('<svg ', '<svg style="width:170px;height:170px" ')}</div><div class="b" style="font-size:22px;letter-spacing:.08em;margin-top:10px">${v.codigo}</div><div class="xs mut">${v.vence ? 'Válido hasta el ' + S.parse(v.vence + 'T00:00').getDate() + ' ' + MESES[S.parse(v.vence + 'T00:00').getMonth()] : ''} · Muéstralo al llegar</div></div></div>
      <button class="btn w" style="margin-top:14px" data-a="scrollsvc">${ic('cal', 17)} Reservar mi cita</button>`);
    $('.sheet [data-a=scrollsvc]').onclick = () => { closeSheet(); st.items = p ? [...p.servicios] : []; inicio(); $('#svcs')?.scrollIntoView({ behavior: 'smooth' }); };
  }
  const geo = () => S.geoDe(T());
  /* A dónde llevar al cliente: el punto exacto si el dueño lo marcó; si no, su dirección escrita; si no hay ninguna, no se ofrece (antes Waze iba al centro del barrio). */
  const exacta = () => !T().geoAprox || T().demo, donde = () => suc()?.dir || T().zona || '';
  const wazeUrl = () => exacta() ? `https://waze.com/ul?ll=${geo()[0]},${geo()[1]}&navigate=yes` : suc()?.dir ? `https://waze.com/ul?q=${encodeURIComponent(suc().dir)}&navigate=yes` : '';
  const comoLlegar = (cls = 'sm') => { const t = T(), b = [wazeUrl() && `<a class="btn ghost ${cls}" target="_blank" href="${wazeUrl()}"><span class="wz">W</span> Waze</a>`,
    donde() && `<a class="btn ghost ${cls}" target="_blank" href="https://www.google.com/maps/search/?api=1&query=${t.ubicExacta ? geo().join(',') : encodeURIComponent(t.nombre + ' ' + donde())}">${ic('globe', 15)} Maps</a>`,
    t.tel && `<a class="btn ghost ${cls}" data-a="llamar" href="tel:${t.tel.replace(/[^+\d]/g, '')}">${ic('bell', 15)} Llamar</a>`].filter(Boolean); return b.length ? `<div class="grid llegar" style="grid-template-columns:repeat(${b.length},minmax(0,1fr))">${b.join('')}</div>` : ''; };
  function horarioTxt() { const t = T(); return [1, 2, 3, 4, 5, 6, 0].map(d => { const hoy = new Date().getDay() === d, h = hoy ? S.horasDia(t, new Date()) : t.horario[d] || []; return `<div class="row sp" style="padding:3px 0;${hoy ? 'font-weight:600' : ''}"><span class="${hoy ? '' : 'mut'}">${DIAS[d]}${hoy ? ' · hoy' : ''}</span><span>${h.length ? h.map(([a, b]) => h12(a) + ' – ' + h12(b)).join(', ') : 'Cerrado'}</span></div>`; }).join('') + ((t.cierres || []).filter(c => c.fecha >= S.ymd(new Date())).slice(0, 3).map(c => `<div class="xs" style="color:var(--bad);margin-top:6px">Cerrado el ${S.parse(c.fecha + 'T00:00').getDate()} ${MESES[S.parse(c.fecha + 'T00:00').getMonth()]} · ${esc(c.motivo)}</div>`).join('')) + (t.temprano || []).filter(c => c.fecha >= S.ymd(new Date())).slice(0, 3).map(c => `<div class="xs" style="color:var(--bad);margin-top:6px">El ${S.parse(c.fecha + 'T00:00').getDate()} ${MESES[S.parse(c.fecha + 'T00:00').getMonth()]} cerramos a las ${h12(c.hasta)}${c.motivo ? ' · ' + esc(c.motivo) : ''}</div>`).join(''); }
  const dockHtml = (txt) => { const c = q(); return `<div class="dock"><div class="card glass"><div class="g"><div class="b">${S.money(c.total)}${c.descuento ? ` <s class="xs dim">${S.money(c.sub)}</s>` : ''} <span class="mut xs">· ${durL(c.dur)}</span></div><div class="xs mut">${st.items.length} servicio${st.items.length > 1 ? 's' : ''}${st.extras.length ? ' + ' + st.extras.length + ' extra' : ''}</div></div><button class="btn" data-a="sig">${txt} ${ic('next', 16)}</button></div></div>`; };

  /* ================= PROFESIONAL + EXTRAS ================= */
  function profesional() {
    if (S.esClase(st.items[0])) { st.staffId = null; return hora(); } // en una clase el horario ya trae a quien la da
    st.paso = 1;
    const pros = prosSuc().filter(m => S.puede(m, st.items)); const ids = pros.map(m => m.id);
    const exd = S.extrasDe(tid).filter(e => st.extras.includes(e.id)).reduce((a, e) => a + (e.dur || 0), 0) + durDiseno();
    const prox = m => { for (let i = 0; i < 14; i++) { const d = S.addDays(new Date(), i); const s = S.slots(tid, st.items, m, d, 15, exd).filter(x => ids.includes(x.staffId))[0]; if (s) return (i === 0 ? 'hoy' : i === 1 ? 'mañana' : DIAS[d.getDay()] + ' ' + d.getDate()) + ' ' + h12(s.hora); } return 'sin espacios'; };
    const precioCon = m => S.money(st.items.reduce((a, i) => a + S.precio(i, m), 0));
    const exs = S.extrasDe(tid);
    shell(`<h2 class="in" style="margin:18px 0 4px">${L('¿Con quién?')}</h2><p class="mut sm in">Elige a tu profesional o el primer espacio libre.</p>
      <div class="col stagger" style="margin-top:14px">
        <div class="svc ${st.staffId === null ? 'on' : ''}" data-pro=""><div class="av r" style="--c:var(--grad)">${ic('bolt', 20)}</div><div class="g"><div class="b">Cualquiera</div><div class="xs mut">El más pronto: ${prox(null)}</div></div><div class="chk">${st.staffId === null ? ic('check', 15) : ''}</div></div>
        ${pros.map(m => { const r = rating(m.id); return `<div class="svc ${st.staffId === m.id ? 'on' : ''}" data-pro="${m.id}">${avatar(m, 'r')}<div class="g"><div class="b">${esc(m.nombre)} ${r ? `<span class="xs" style="color:var(--warn)">★ ${r[0]}</span>` : ''}</div><div class="xs mut">${esc(m.rol)} · próximo: ${prox(m.id)}</div></div><div class="b sm">${precioCon(m.id)}</div><div class="chk">${st.staffId === m.id ? ic('check', 15) : ''}</div></div>`; }).join('')}
      </div>
      ${exs.length ? `<h3 style="margin:24px 0 4px">¿Agregas algo?</h3><p class="mut xs" style="margin:0 0 10px">Extras opcionales</p><div class="row wrapx">${exs.map(e => `<button class="chip ${st.extras.includes(e.id) ? 'on' : ''}" data-ex="${e.id}">${st.extras.includes(e.id) ? '✓ ' : '+ '}${esc(e.nombre)} · ${S.money(e.precio)}</button>`).join('')}</div>` : ''}`, dockHtml(L('Elegir hora')));
  }

  /* ================= DÍA Y HORA ================= */
  let memoH = { k: '', d: {} };
  function hora() {
    st.paso = 2; const hoy = new Date(); const dz = domSel(); const exd = S.extrasDe(tid).filter(e => st.extras.includes(e.id)).reduce((a, e) => a + (e.dur || 0), 0) + durDiseno() + (dz ? +(S.zonaDom(T(), dz.zona)?.traslado || 0) : 0);
    const pros = prosSuc().map(m => m.id);
    const llave = [S.version(), st.items, st.staffId, exd, st.suc, S.hm(hoy)].join('|'); if (memoH.k !== llave) memoH = { k: llave, d: {} }; // 28 días: se calculan una vez, no en cada toque
    const sl = d => (memoH.d[S.ymd(d)] ||= S.slots(tid, st.items, st.staffId, d, 15, exd).filter(x => pros.includes(x.staffId)));
    const tope = S.addDays(hoy, 91), ini0 = st.fecha && S.parse(st.fecha + 'T00:00') > S.addDays(hoy, 24) ? S.addDays(S.parse(st.fecha + 'T00:00'), -3) : hoy, dias = Array.from({ length: 28 }, (_, i) => S.addDays(ini0, i)).filter(d => d <= tope); // 28 días a la vista; el calendario llega a 3 meses
    if (!st.fecha) st.fecha = S.ymd(dias.find(d => sl(d).length) || hoy);
    const ss = sl(S.parse(st.fecha + 'T00:00'));
    const grupos = [['Mañana', 0, 720], ['Tarde', 720, 1080], ['Noche', 1080, 1440]].map(([n, a, b]) => [n, ss.filter(s => S.toMin(s.hora) >= a && S.toMin(s.hora) < b)]).filter(g => g[1].length);
    const f0 = S.parse(st.fecha + 'T00:00');
    shell(`${domHora()}<h2 class="in" style="margin:18px 0 12px">${L('¿Cuándo?')}</h2>
      <div class="row sp" style="margin-bottom:6px"><span class="xs mut" style="text-transform:capitalize">${MESES[f0.getMonth()]} ${f0.getFullYear()}</span><button class="btn ghost sm" data-a="meses">${ic('cal', 15)} ${L('Ver meses')}</button></div>
      <div class="days in2">${dias.map(d => { const k = S.ymd(d); const n = sl(d).length; return `<div class="day ${k === st.fecha ? 'on' : ''} ${n ? '' : 'off'}" data-dia="${k}"><small>${DIAS[d.getDay()]}</small><b>${d.getDate()}</b>${n ? `<i class="lv" style="${n < 6 ? 'background:var(--warn)' : ''}"></i>` : ''}</div>`; }).join('')}</div>
      ${grupos.length ? grupos.map(([n, g]) => `<div class="in3" style="margin-top:16px"><div class="row sp"><h3>${n}</h3><span class="xs mut">${g.length} ${g.length === 1 ? 'libre' : 'libres'}</span></div><div class="slots stagger" style="margin-top:10px">${g.map(s => `<div class="slot ${st.hora === s.hora ? 'on' : ''}" data-hora="${s.hora}|${s.staffId}">${h12(s.hora)}${s.cupos != null ? `<small class="xs" style="display:block;opacity:.75">${s.cupos === 1 ? 'último cupo' : s.cupos + ' cupos'}${st.staffId ? '' : ' · ' + esc(S.member(s.staffId)?.nombre?.split(' ')[0] || '')}</small>` : ''}</div>`).join('')}</div></div>`).join('')
        : `<div class="card c" style="margin-top:20px"><h3>Este día está lleno</h3><p class="mut sm">Únete a la lista de espera por si se libera un espacio.</p><button class="btn ghost" data-a="espera">${ic('bell', 16)} Avisarme si se libera</button></div>`}
      <p class="xs dim c" style="margin-top:16px">Punto verde: muchos espacios · amarillo: quedan pocos</p>
    `, st.hora ? `<div class="dock"><div class="card glass"><div class="g"><div class="b">${fechaL(f0)}</div><div class="xs mut">${h12(st.hora)} · con ${esc(S.member(st.asignado).nombre)}</div></div><button class="btn" data-a="sig">${L('Continuar')} ${ic('next', 16)}</button></div></div>` : '');
    const on = $('.day.on', el); on && on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  /* Cambio de hora de una cita abierta desde el link: no hay que volver a escribir los datos */
  function moverExt(b) {
    sheet(`<h2>Cambiar mi cita</h2><div class="card flat" style="margin-top:12px"><div class="xs mut">Antes</div><div class="sm"><s>${fechaL(S.parse(b.inicio))}, ${h12(b.inicio.slice(11, 16))}</s></div><div class="xs mut" style="margin-top:10px">Ahora</div><div class="b">${fechaL(S.parse(st.fecha + 'T00:00'))}, ${h12(st.hora)}</div><div class="sm mut">con ${esc(S.member(st.asignado)?.nombre || '')}</div></div><button class="btn w" id="mv-ok" style="margin-top:14px">Confirmar el cambio</button>`);
    const x = $('#mv-ok'); x.onclick = async () => { x.disabled = true; x.textContent = 'Cambiando…';
      try { const id = guardaExt(await PG.miCita(tid, b, 'mover', { inicio: `${st.fecha}T${st.hora}`, staffId: st.asignado })); Object.assign(st, { reag: null, items: [], extras: [], fecha: null, hora: null }); closeSheet(); inicio(); setTimeout(() => { verPase(id); toast('Listo, tu cita cambió de hora'); }, 350); }
      catch (e) { toast(e.message, 'x'); closeSheet(); st.hora = null; hora(); } };
  }

  /* ================= CONFIRMAR ================= */
  function confirmar() {
    const mv = st.reag && S.booking(st.reag); if (mv && porServidor(mv) && !S.esClase(st.items[0])) return moverExt(mv);
    st.paso = 3; const y = yo(); const t = T(); const c = q(); const m = S.member(st.asignado);
    const ya = st.reag ? (S.booking(st.reag)?.pago?.pagado || 0) : 0; const ab = ya ? null : abonoDe(t, c.total, y.tel); const dep = ab?.obligatorio ? ab.monto : 0; const confia = (t.demo || PG.abonoReal(t)) && !!S.abonoConf(t) && !ab && !ya; const paga = ab && (ab.obligatorio || st.abonar);
    const pais = y.pais || S.pais().tel;
    PG.calentar(t); if (PG.abonoEnLinea(t)) CK.precargar(); if (PG.yappyEnLinea(t)) CK.precargarYappy();
    shell(`<h2 class="in" style="margin:18px 0 14px">${L('Confirma tu cita')}</h2>${st.reag && S.booking(st.reag) ? `<div class="card flat in xs" style="margin:-6px 0 12px">Cambias tu cita del <b>${fechaL(S.parse(S.booking(st.reag).inicio))}, ${h12(S.booking(st.reag).inicio.slice(11, 16))}</b>. Esa hora se libera cuando confirmes la nueva.</div>` : ''}
      <div class="card glass tilt in2"><div class="row pop"><div class="av r" style="--c:${m.color}">${esc(ini(m.nombre))}</div><div class="g"><div class="b">${fechaL(S.parse(st.fecha + 'T00:00'))}</div><div class="mut sm">${h12(st.hora)} · ${durL(c.dur)} · con ${esc(m.nombre)}</div><div class="xs mut">${esc(suc()?.nombre || '')}</div></div></div>
        <hr>${c.lineas.map(l => `<div class="row sp sm" style="margin:6px 0"><span>${esc(l.nombre)}${l.oferta ? ` <span class="pill br" style="font-size:10px">${esc(l.oferta)}</span>` : ''}</span><span>${S.money(l.base)}</span></div>`).join('')}
        ${c.extras.map(e => `<div class="row sp sm" style="margin:6px 0"><span class="mut">+ ${esc(e.nombre)}</span><span>${S.money(e.precio)}</span></div>`).join('')}
        ${c.descuento ? `<div class="row sp sm" style="margin:6px 0;color:var(--ok)"><span>Descuentos${c.cupon ? ' · ' + esc(c.cupon.codigo) : ''}</span><span>-${S.money(c.descuento)}</span></div>` : ''}
        <div class="row sp" style="margin-top:10px"><span class="b">Total</span><span class="b" style="font-size:22px">${S.money(c.total)}</span></div>${S.ITBMS ? `<div class="xs dim">+ ${S.impTxt()} al pagar en el local</div>` : ''}</div>
      ${S.tiene(t, 'promos') || /^AMIGO-/.test(st.cupon || '') ? `<div class="row in3" style="margin-top:12px"><input id="f-cup" placeholder="¿Tienes un cupón?" value="${esc(st.cupon)}" style="text-transform:uppercase"><button class="btn ghost" data-a="cupon">Aplicar</button></div>` : ''}
      ${domCard()}
      ${fichaCard()}
      ${acompCard()}
      ${S.pideDiseno(t, st.items) ? unasCard() : ''}
      <div class="in3" style="margin-top:14px">
        <div id="f-cuenta"></div>
        <div class="field"><label>Tu nombre</label><input id="f-nom" autocomplete="name" value="${esc(y.nombre || '')}" placeholder="Nombre y apellido"></div>
        <div class="field"><label>WhatsApp</label><div class="row"><select id="f-pais" style="width:112px;flex:none">${PAISES.map(([k, f]) => `<option value="${k}" ${k === pais ? 'selected' : ''}>${f} +${k}</option>`).join('')}</select><input id="f-tel" type="tel" inputmode="tel" autocomplete="tel" value="${esc(y.telLocal || '')}" placeholder="6000-0000"></div></div>
        <div class="field"><label>Nota (opcional)</label><input id="f-nota" placeholder="Ej.: es mi primera vez" value="${esc(st.reag ? S.booking(st.reag)?.nota || '' : '')}"></div>
      </div>
      ${ab ? `<div class="card flat in4" id="abono"><div class="row"><div class="ico">${ic('lock')}</div><div class="g"><div class="b">${ab.obligatorio ? 'Abono para separar tu cita: ' + S.money(ab.monto) : '¿Quieres separar tu cita con ' + S.money(ab.monto) + '?'}</div><div class="xs mut">Se descuenta de tu total. Si cancelas con ${S.HORAS_CREDITO} horas o más de anticipación, queda como saldo a favor para tu próxima cita.</div></div></div>
        ${ab.obligatorio ? '' : `<div class="grid g2" style="margin-top:12px;gap:8px"><button class="chip ${st.abonar ? 'on' : ''}" data-abono="1" style="justify-content:center;white-space:normal;padding-inline:8px">Abonar ${S.money(ab.monto)} ahora</button><button class="chip ${st.abonar ? '' : 'on'}" data-abono="0" style="justify-content:center;white-space:normal;padding-inline:8px">Pagar todo en el local</button></div>`}</div><p class="xs mut in4">${esc(t.politica)}</p>`
        : `${ya ? `<div class="card flat in4"><div class="b">✓ Tu abono de ${S.money(ya)} pasa a la nueva hora</div></div>` : confia ? `<div class="card flat in4"><div class="b">Eres cliente frecuente: no necesitas abonar</div></div>` : ''}<p class="xs mut in4">${esc(t.politica)}</p>`}
      <label class="row xs" style="gap:10px;margin-top:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="f-promo" ${y.promos ? 'checked' : ''} style="width:20px;height:20px;flex:none;margin-top:1px"><span>Quiero recibir promociones y avisos de ${esc(t.nombre)} por WhatsApp. Puedo darme de baja cuando quiera.</span></label>
      <p class="xs dim" style="margin-top:10px">${pw('Te enviaremos la confirmación y los recordatorios de tu cita por WhatsApp. ', '')}Al confirmar aceptas que ${esc(t.nombre)} use tus datos solo para atenderte. <a href="#/privacidad/${esc(t.slug)}">Política de privacidad</a></p>
    `, `<div class="dock"><div style="max-width:560px;margin:0 auto"><button class="btn w" data-a="reservar" id="btn-res">${paga ? ic('lock', 17) + ' Abonar ' + S.money(ab.monto) + ' y reservar' : ic('check', 18) + ' ' + L('Confirmar reserva')}</button></div></div>`);
    cuentaPaso3(); activarFirma(); pasarela();
    const fr = $('#f-ref'); if (fr) fr.onchange = async e => { const f = e.target.files[0]; if (!f) return; try { $('#ref-txt').textContent = 'Subiendo…'; let ft = await leerImagen(f, 800, .7); if (ft.length > 290000) ft = await leerImagen(f, 560, .55); st.ref.foto = ft; const im = $('#ref-img'); im.src = st.ref.foto; im.style.display = ''; $('#ref-txt').textContent = 'Cambiar foto'; toast('Foto lista: tu manicurista la verá antes de tu cita', 'check'); } catch (er) { $('#ref-txt').textContent = 'Subir foto de referencia'; toast('No pudimos leer esa foto. Prueba con otra.', 'x'); } };
  }
  /* Viene alguien más: otra persona del grupo, a la misma hora con otro profesional o justo después. */
  const acomp = () => (st.acomp || []).filter(x => x.dia === st.fecha && x.h === st.hora && x.de === st.asignado);
  function acompCard() { if (st.reag || S.esClase(st.items[0]) || domSel() || S.staff(tid).length < 1) return ''; const l = acomp();
    return `<div class="card flat in3" style="margin-top:12px" id="acomp"><div class="row sp"><div><div class="b">¿Vienes con alguien?</div><div class="xs mut">Reserva también para tu hija, tu pareja o un amigo.</div></div>${l.length < 3 ? `<button class="btn ghost sm" data-a="acomp">${ic('plus', 15)} Agregar</button>` : ''}</div>${l.map((x, i) => `<div class="row sp sm" style="margin-top:10px"><span><b>${esc(x.para)}</b> · ${esc(S.service(x.s).nombre)}<br><span class="xs mut">${h12(x.inicio)} con ${esc(S.member(x.m).nombre)} · ${S.money(S.precio(x.s, x.m))}</span></span><button class="ico" data-a="quitaacomp" data-i="${i}" aria-label="Quitar a ${esc(x.para)}">${ic('x', 15)}</button></div>`).join('')}</div>`; }
  function agregarAcomp() { const sv = S.agendables(tid).filter(s => !s.oculto && !s.clase?.cupo), dur = q().dur, pros = new Set(prosSuc().map(m => m.id)), a0 = S.toMin(st.hora), f = S.parse(st.fecha + 'T00:00');
    sheet(`<h2>¿Quién más viene?</h2><div class="field"><label>Nombre</label><input id="ac-n" maxlength="60" autocomplete="off"></div><div class="field"><label>Servicio</label><select id="ac-s">${sv.map(s => `<option value="${s.id}">${esc(s.nombre)} · ${precioTxt(s)}</option>`).join('')}</select></div><label>Hora</label><div id="ac-h" class="col" style="gap:8px"></div>`);
    const pinta = () => { const s = $('#ac-s').value, d = S.service(s).dur, mios = [[st.asignado, a0, a0 + dur + S.pausaDe(st.items)], ...acomp().map(x => [x.m, S.toMin(x.inicio), S.toMin(x.inicio) + S.service(x.s).dur + S.pausaDe([x.s])])];
      const ops = S.staff(tid).filter(m => pros.has(m.id) && S.puede(m, [s])).flatMap(m => S.slots(tid, [s], m.id, f).map(x => ({ h: x.hora, a: S.toMin(x.hora), m }))).filter(o => o.a >= a0 && o.a <= a0 + dur + 60 && !mios.some(([m, x, y]) => m === o.m.id && o.a < y && o.a + d + S.pausaDe([s]) > x)).sort((x, y) => x.a - y.a).filter((o, i, l) => l.findIndex(z => z.a === o.a) === i).slice(0, 5);
      $('#ac-h').innerHTML = ops.map(o => `<button class="chip" data-ac="${o.h}|${o.m.id}" style="justify-content:flex-start">${h12(o.h)} con ${esc(o.m.nombre)}${o.a === a0 ? ' · a la misma hora' : ''}</button>`).join('') || '<p class="mut sm">No hay espacio cerca de tu hora para ese servicio. Prueba otro servicio o cambia tu hora.</p>';
      $$('#ac-h [data-ac]').forEach(b => b.onclick = () => { const n = $('#ac-n').value.trim(); if (n.length < 2) return toast('Escribe su nombre', 'user'); const [h, m] = b.dataset.ac.split('|'); leerRef(); leerDom(); leerFicha(); st.acomp = [...acomp(), { para: n, s, m, inicio: h, dia: st.fecha, h: st.hora, de: st.asignado }]; const g = ['#f-nom', '#f-tel', '#f-nota'].map(k => $(k)?.value), y = scrollY; closeSheet(); confirmar(); ['#f-nom', '#f-tel', '#f-nota'].forEach((k, i) => { if ($(k) && g[i]) $(k).value = g[i]; }); scrollTo(0, y); }); };
    $('#ac-s').onchange = pinta; pinta(); }
  /** Crea las citas de los acompañantes, unidas a la principal. Si una hora se ocupó mientras tanto, se avisa y la principal queda. */
  function crearAcomp(b, l, cliente) { l.forEach((x, i) => { try { const c = S.crearCita(tid, { items: [x.s], staffId: x.m, inicio: `${x.dia}T${x.inicio}`, cliente, origen: 'app', sucursal: st.suc, para: x.para, grupo: b.grupo, grupoN: i + 1, grupoDe: l.length + 1 }); PG.respaldarCita(T(), c, S.client(c.cid)); } catch (e) { toast(`La hora de ${x.para} se acaba de ocupar. Reserva para ${x.para} otra vez.`, 'x'); } }); st.acomp = []; }
  /* Tu diseño de uñas: el del catálogo y/o una foto de referencia, con forma y largo. Lo ve tu manicurista antes de la cita. */
  function unasCard() {
    const dz = st.diseno && S.disenos(tid).find(d => d.id === st.diseno); const r = st.ref;
    return `<div class="card flat in3" style="margin-top:12px" id="unas"><div class="row sp"><div class="b">Tu diseño de uñas</div>${dz ? '<button class="chip" data-a="quitadz">Quitar diseño</button>' : ''}</div>
      ${dz ? `<div class="row" style="gap:10px;margin-top:10px"><img src="${esc(dz.foto)}" alt="${esc(dz.nombre)}" style="width:64px;height:64px;object-fit:cover;border-radius:12px;flex:none"><div class="g"><div class="b sm">${esc(dz.nombre)}</div><div class="xs mut">+${S.money(dz.precio)} · +${durL(dz.dur)}, ya sumado a tu total</div></div></div>`
        : `<p class="xs mut" style="margin:6px 0 0">${T().unas?.estudio !== false ? 'Opcional. Arma tu diseño en la mano o sube una foto:' : 'Opcional. Sube la foto del diseño que quieres:'} tu manicurista lo ve antes de la cita, prepara los materiales y te dice el precio exacto si cambia.${S.disenos(tid).length ? ' También puedes escoger uno del catálogo.' : ''}</p>`}
      ${T().unas?.estudio !== false ? `${r.foto && !r.look ? '' : '<div id="un-pasa" class="un-mini" data-a="estudio"></div>'}<button class="btn w" data-a="estudio" style="margin-top:12px">${r.look ? 'Cambiar mi diseño' : 'Armar mis uñas en la mano'}</button>` : ''}
      <div class="row" style="gap:10px;margin-top:12px;align-items:center"><img id="ref-img" src="${esc(r.foto || '')}" alt="Tu foto de referencia" style="width:64px;height:64px;object-fit:cover;border-radius:12px;flex:none;${r.foto ? '' : 'display:none'}"><label class="btn ghost" style="cursor:pointer;flex:1">${ic('plus', 16)} <span id="ref-txt">${r.foto ? 'Cambiar foto' : 'Subir foto de referencia'}</span><input type="file" accept="image/*" id="f-ref" hidden></label></div>
      <div class="xs mut" style="margin:12px 0 6px">Forma</div><div class="row wrapx" style="gap:6px">${S.FORMAS.map(f => `<button class="chip ${r.forma === f ? 'on' : ''}" data-forma="${f}">${f}</button>`).join('')}</div>
      <div class="xs mut" style="margin:12px 0 6px">Largo</div><div class="row wrapx" style="gap:6px">${S.LARGOS.map(f => `<button class="chip ${r.largo === f ? 'on' : ''}" data-largo="${f}">${f}</button>`).join('')}</div>
      <input id="f-refn" maxlength="200" placeholder="Detalle (opcional): color, piedritas, solo 2 uñas con diseño…" value="${esc(r.nota || '')}" style="margin-top:12px"></div>`;
  }
  const casaUnas = () => S.unasActivo(T()) && T().unas?.estudio !== false && (T().tipo === 'unas' || S.services(tid).some(S.esUnas)) ? `<section class="un-casa in3" id="un-casa"><div id="un-pasa"></div><div><h2>Prueba tus uñas antes de venir</h2><p>Escoge forma, largo, color y diseño, uña por uña.</p><button class="btn" data-a="estudio">Probar diseños</button></div></section>` : '';
  /* Estudio de uñas: lo que arma la clienta queda en su cita como foto, forma, largo y nota */
  async function abrirEstudio() {
    leerRef(); const U = await import('./unas.js'), t = T(); const pre = t.unas?.precios || (t.demo ? U.PRECIOS : null);
    U.estudio({ inicial: st.ref.look || null, catalogo: S.disenos(tid).filter(d => !d.ejemplo || t.demo).map(d => ({ id: d.id, nombre: d.nombre, foto: d.foto, look: d.look })), precios: pre, boton: st.paso === 3 ? 'Usar este diseño' : 'Reservar con este diseño', listo: async (L, cat) => {
      if (cat) return verDiseno(cat.id); const e = U.estimar(L, pre); try { st.ref = { ...st.ref, foto: await U.foto(L), forma: L.forma, largo: L.largo, nota: (U.describir(L) + (e ? ` Extra aprox. $${e}.` : '')).slice(0, 200), look: L }; } catch (er) { return toast('No pudimos guardar tu diseño. Intenta otra vez.', 'x'); }
      if (st.paso === 3) { const g = k => $(k)?.value, a = [g('#f-nom'), g('#f-tel'), g('#f-nota')], y = scrollY; confirmar(); scrollTo(0, y); ['#f-nom', '#f-tel', '#f-nota'].forEach((k, i) => { if (a[i] != null && $(k)) $(k).value = a[i]; }); return toast('Tu diseño va en la cita', 'check'); }
      toast('Diseño guardado. Escoge tu servicio y tu hora', 'check'); if (st.items.some(i => S.esUnas(S.service(i)) || t.tipo === 'unas')) return profesional(); const s = S.services(tid).filter(x => t.tipo === 'unas' || S.esUnas(x)); if (s.length === 1 && !S.opcionesDe(s[0].id).length) { st.items = [s[0].id]; return profesional(); } st.cat = null; inicio(); setTimeout(() => document.getElementById('svcs')?.scrollIntoView({ behavior: 'smooth' }), 80); } });
  }
  /* la mano de la página se va cambiando sola de diseño, solo mientras se ve */
  let pasa = null; async function pasarela() { clearInterval(pasa); const c = $('#un-pasa'); if (!c) return; const U = await import('./unas.js'); let i = 0, piel = +localStorage.getItem('glow.piel') || 1; const p = () => { const x = $('#un-pasa'); if (!x) return clearInterval(pasa); const r = x.getBoundingClientRect(); if (i && (r.bottom < 0 || r.top > innerHeight || document.hidden || document.querySelector('.un'))) return; x.innerHTML = U.mano(st.ref.look || U.nuevo(U.LISTOS[i++ % U.LISTOS.length], piel)); }; p(); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) pasa = setInterval(p, 2600); }
  function verDiseno(id) {
    const d = S.disenos(tid).find(x => x.id === id); if (!d) return; const sv = S.service(d.servicio);
    sheet(`<img src="${esc(d.foto)}" alt="${esc(d.nombre)}" style="width:100%;max-height:340px;object-fit:cover;border-radius:18px;display:block">
      <h2 style="margin:14px 0 4px">${esc(d.nombre)}</h2>${d.ejemplo ? '<p class="xs mut" style="margin:0 0 6px">Dibujo de ejemplo de la demo</p>' : ''}
      <div class="card flat" style="margin-top:8px">${sv ? `<div class="row sp sm" style="margin:4px 0"><span>${esc(sv.nombre)}</span><span>${precioTxt(sv)}</span></div>` : ''}<div class="row sp sm" style="margin:4px 0"><span>Diseño</span><span>+${S.money(d.precio)}</span></div><div class="row sp xs mut" style="margin:4px 0"><span>Tiempo</span><span>${durL((sv?.dur || 0) + (+d.dur || 0))}</span></div></div>
      <button class="btn w" data-dzok style="margin-top:14px">${ic('cal', 17)} Reservar este diseño</button>`);
    $('.sheet [data-dzok]').onclick = () => { closeSheet(); if (sv && !st.items.includes(sv.id)) st.items.push(sv.id); st.diseno = d.id; if (d.forma && !st.ref.forma) st.ref.forma = d.forma; profesional(); };
  }
  /* A domicilio: el cliente escoge en el local o en su casa, la zona (con su recargo) y escribe su dirección */
  function domSel() { const d = S.domicilioDe(T()); if (!d) return null; if (!st.dom) st.dom = { modo: d.solo ? 'casa' : 'local', zona: d.zonas.length === 1 ? d.zonas[0].nombre : '', direccion: '', referencia: '' }; return st.dom.modo === 'casa' && st.dom.zona ? st.dom : null; }
  /* Antes de escoger la hora: ¿en el local o a domicilio? (el traslado cambia qué horas caben) */
  function domHora() {
    const d = S.domicilioDe(T()); if (!d || S.esClase(st.items[0])) return ''; domSel(); const o = st.dom;
    return `<div class="card flat in" style="margin-top:14px"><div class="b sm">${d.solo ? '¿En qué zona estás?' : '¿Dónde quieres tu cita?'}</div>
      ${d.solo ? '' : `<div class="grid g2" style="margin-top:8px;gap:8px"><button class="chip ${o.modo === 'local' ? 'on' : ''}" data-dom="local" style="justify-content:center">En el local</button><button class="chip ${o.modo === 'casa' ? 'on' : ''}" data-dom="casa" style="justify-content:center">A domicilio</button></div>`}
      ${o.modo === 'casa' ? `<div class="row wrapx" style="gap:6px;margin-top:8px">${d.zonas.map(z => `<button class="chip ${o.zona === z.nombre ? 'on' : ''}" data-dzona="${esc(z.nombre)}">${esc(z.nombre)}${+z.recargo ? ' · +' + S.money(z.recargo) : ''}</button>`).join('')}</div>${o.zona ? '' : '<p class="xs mut" style="margin:6px 0 0">Escoge tu zona para ver las horas con el traslado incluido.</p>'}` : ''}</div>`;
  }
  function leerDom() { if (!st.dom) return; const a = $('#f-dir'), r = $('#f-dref'); if (a) st.dom.direccion = a.value.trim(); if (r) st.dom.referencia = r.value.trim(); }
  function domCard() {
    const d = S.domicilioDe(T()); if (!d) return ''; domSel(); const o = st.dom;
    return `<div class="card flat in3" style="margin-top:12px" id="dom"><div class="b">${d.solo ? 'Te atendemos en tu casa' : '¿Dónde quieres tu cita?'}</div>
      ${d.solo ? '' : `<div class="grid g2" style="margin-top:10px;gap:8px"><button class="chip ${o.modo === 'local' ? 'on' : ''}" data-dom="local" style="justify-content:center">En el local</button><button class="chip ${o.modo === 'casa' ? 'on' : ''}" data-dom="casa" style="justify-content:center">A domicilio</button></div>`}
      ${o.modo === 'casa' ? `<div class="xs mut" style="margin:12px 0 6px">Tu zona</div><div class="row wrapx" style="gap:6px">${d.zonas.map(z => `<button class="chip ${o.zona === z.nombre ? 'on' : ''}" data-dzona="${esc(z.nombre)}">${esc(z.nombre)}${+z.recargo ? ' · +' + S.money(z.recargo) : ''}</button>`).join('')}</div>
        <input id="f-dir" maxlength="200" placeholder="Dirección: calle, edificio o casa, número" value="${esc(o.direccion)}" style="margin-top:12px">
        <input id="f-dref" maxlength="120" placeholder="Referencia (opcional): frente al súper, portón negro…" value="${esc(o.referencia)}" style="margin-top:8px">
        <p class="xs mut" style="margin:8px 0 0">El recargo de tu zona ya está en tu total. Llegamos a la hora de tu cita.</p>` : ''}</div>`;
  }
  /* Ficha y consentimiento: preguntas del negocio + firma con el dedo. Queda guardado en la cita. */
  function fichaDe() { const f = S.fichasPara(T(), st.items)[0]; if (!f) return null; if (f.primeraVez && localStorage.getItem(`glow.ficha.${tid}.${f.id}`)) return null; if (st.reag && S.booking(st.reag)?.ficha?.id === f.id) return null; /* ya la firmó en la cita que está cambiando */ if (!st.ficha || st.ficha.id !== f.id) st.ficha = { id: f.id, respuestas: [], firma: '', nombreFirma: '', acepto: false }; return f; }
  function leerFicha() { if (!st.ficha) return; document.querySelectorAll('[data-fq]').forEach(i => { if (i.type === 'radio') { if (i.checked) st.ficha.respuestas[+i.dataset.fq] = i.value; } else st.ficha.respuestas[+i.dataset.fq] = i.value.trim(); }); const ac = $('#fi-ok'); if (ac) st.ficha.acepto = ac.checked; }
  function fichaCard() {
    const f = fichaDe(); if (!f) return ''; const r = st.ficha.respuestas;
    return `<div class="card flat in3" style="margin-top:12px" id="ficha"><div class="b">${esc(f.nombre)}</div><p class="xs mut" style="margin:4px 0 8px">${esc(T().nombre)} te pide llenar esto antes de tu cita. Solo lo ve el negocio.</p>
      ${(f.preguntas || []).map((p, i) => p.tipo === 'sino' ? `<div class="sm" style="margin-top:10px">${esc(p.texto)}</div><div class="row" style="gap:14px;margin-top:4px">${['Sí', 'No'].map(v => `<label class="row sm" style="gap:6px;cursor:pointer"><input type="radio" name="fq${i}" data-fq="${i}" value="${v}" ${r[i] === v ? 'checked' : ''}>${v}</label>`).join('')}</div>`
        : `<div class="sm" style="margin-top:10px">${esc(p.texto)}</div><input data-fq="${i}" maxlength="300" value="${esc(r[i] || '')}" style="margin-top:4px">`).join('')}
      ${f.consentimiento ? `<p class="xs" style="margin:14px 0 0;padding:10px;border-radius:12px;background:var(--soft)">${esc(f.consentimiento)}</p>` : ''}
      <div class="xs mut" style="margin:12px 0 6px">Firma aquí con tu dedo</div><canvas id="fi-firma" width="600" height="180" style="width:100%;height:120px;border:1.5px dashed var(--line2);border-radius:14px;background:#fff;touch-action:none"></canvas>
      <div class="row sp"><button class="chip" data-a="borrarfirma" style="margin-top:6px">Borrar firma</button>${st.ficha.firma ? '<span class="xs" style="color:var(--ok)">✓ Firmado</span>' : ''}</div>
      <label class="row xs" style="gap:10px;margin-top:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="fi-ok" ${st.ficha.acepto ? 'checked' : ''} style="width:20px;height:20px;flex:none">Leí y acepto. La información que di es verdadera.</label></div>`;
  }
  function activarFirma() {
    const cv = $('#fi-firma'); if (!cv) return; const cx = cv.getContext('2d'); cx.lineWidth = 4; cx.lineCap = 'round'; cx.strokeStyle = '#111';
    if (st.ficha?.firma) { const im = new Image(); im.onload = () => cx.drawImage(im, 0, 0); im.src = st.ficha.firma; }
    let on = false, trazos = 0; const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = e => { on = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); cx.beginPath(); cx.moveTo(x, y); };
    cv.onpointermove = e => { if (!on) return; const [x, y] = pt(e); cx.lineTo(x, y); cx.stroke(); trazos++; };
    cv.onpointerup = () => { if (!on) return; on = false; if (trazos > 3) st.ficha.firma = cv.toDataURL('image/png'); };
  }
  function durDiseno() { return S.pideDiseno(T(), st.items) && st.diseno ? (+S.disenos(tid).find(d => d.id === st.diseno)?.dur || 0) : 0; }
  function leerRef() { const n = $('#f-refn'); if (n) st.ref.nota = n.value.trim(); }
  async function reservar() {
    if (S.faltaTarjeta(T())) return sheet(`<h2>Página en preparación</h2><p class="mut sm" style="margin:6px 0 14px">${esc(T().nombre)} está terminando de preparar sus reservas en línea. Vuelve en un rato${T().tel ? ' o escríbeles por WhatsApp para agendar' : ''}.</p>${T().tel ? `<a class="btn w" href="${wa(T().tel, 'Hola, quiero agendar una cita')}" target="_blank" rel="noopener">${ic('wa', 18)} Escribir por WhatsApp</a>` : ''}`);
    if (T().estado === 'pausado') return sheet(`<h2>Reservas en pausa</h2><p class="mut sm" style="margin:6px 0 14px">${esc(T().nombre)} no está recibiendo reservas en línea por ahora.${T().tel ? ' Escríbeles por WhatsApp para agendar.' : ''}</p>${T().tel ? `<a class="btn w" href="${wa(T().tel, 'Hola ' + T().nombre + ', quiero agendar una cita.')}" target="_blank" rel="noopener">${ic('wa', 16)} Escribir por WhatsApp</a>` : ''}`);
    const nombre = $('#f-nom').value.trim(), local = $('#f-tel').value.trim(), pais = $('#f-pais').value, nota = $('#f-nota').value.trim();
    if (nombre.length < 2) return toast('Escribe tu nombre', 'user'); if (local.replace(/\D/g, '').length < 7) return toast('Revisa tu WhatsApp', 'wa');
    leerRef(); leerDom(); leerFicha(); const dom = domSel(); const fdef = fichaDe();
    if (fdef) { const faltan = (fdef.preguntas || []).findIndex((p, i) => p.tipo === 'sino' && !st.ficha.respuestas[i]); if (faltan >= 0) { $('#ficha')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Responde las preguntas de la ficha', 'edit'); }
      if (!st.ficha.firma) { $('#fi-firma')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Falta tu firma', 'edit'); } if (!st.ficha.acepto) return toast('Marca que aceptas el consentimiento', 'edit'); }
    const ficha = fdef ? { ...st.ficha, nombreFirma: $('#f-nom').value.trim() } : null;
    if (S.domicilioDe(T()) && st.dom?.modo === 'casa') { if (!st.dom.zona) return toast('Escoge tu zona', 'pin'); if ((st.dom.direccion || '').length < 6) return toast('Escribe tu dirección', 'pin'); }
    const tel = '+' + pais + ' ' + local; const promos = !!$('#f-promo')?.checked; localStorage.setItem(yoKey, JSON.stringify({ nombre, tel, telLocal: local, pais, promos })); if (N.activa() && !t0.demo) N.guardarPerfil({ nombre: N.nombreCuenta() || nombre, tel, pais });
    const t = T(); const c = q(); const ya = st.reag ? (S.booking(st.reag)?.pago?.pagado || 0) : 0; /* al cambiar la hora, el abono ya pagado viaja a la nueva cita: no se cobra otra vez */ const ab = ya ? null : abonoDe(t, c.total, tel); const dep = ab && (ab.obligatorio || st.abonar) ? ab.monto : 0;
    /* Candado en el servidor: si otra persona confirmó esta hora hace un segundo, se avisa y se escoge otra. */
    if (!S.esClase(st.items[0])) {
      if (st.apartando) return; st.apartando = true; if (!t.demo) toast('Apartando tu hora…', 'cal');
      const esMia = await PG.apartar(t, { staffId: st.asignado, inicio: `${st.fecha}T${st.hora}`, dur: c.dur, excl: st.reag, tel }); st.apartando = false;
      if (esMia === 'vetado') return toast(S.AVISO_VETO, 'wa');
      if (!esMia) { toast('Esa hora se acaba de ocupar. Elige otra, por favor.', 'x'); st.hora = null; hora(); return; }
    }
    const van = st.reag ? [] : acomp(), grupoDe = van.length ? { grupo: S.uid('g'), grupoN: 0, grupoDe: van.length + 1 } : {};
    const hacer = (metodo) => {
      try {
        const b = S.crearCita(tid, { items: st.items, extras: st.extras, staffId: st.asignado, inicio: `${st.fecha}T${st.hora}`, cliente: { nombre, tel, promos, consentimiento: S.iso(new Date()) }, nota, deposito: dep, metodo, origen: 'app', cupon: st.cupon, sucursal: st.suc, diseno: S.pideDiseno(T(), st.items) ? st.diseno : '', referencia: S.pideDiseno(T(), st.items) ? st.ref : null, domicilio: dom, ficha, reemplaza: st.reag, ...grupoDe });
        PG.respaldarCita(t, b, S.client(b.cid)); crearAcomp(b, van, { nombre, tel }); st.reag = null; st.diseno = ''; st.ref = {}; st.abonar = false; if (b.ficha) { try { localStorage.setItem(`glow.ficha.${tid}.${b.ficha.id}`, b.ficha.acepto); } catch (e) {} st.ficha = null; } listo(b);
      } catch (e) { toast(e.message, 'x'); st.hora = null; hora(); }
    };
    if (!dep) return hacer('');
    /* Negocio que cobra en línea (Yappy directo o tarjeta): la cita se crea sin pagar y el cliente paga aquí mismo */
    if (PG.abonoReal(t)) {
      let b; try {
        b = S.crearCita(tid, { items: st.items, extras: st.extras, staffId: st.asignado, inicio: `${st.fecha}T${st.hora}`, cliente: { nombre, tel, promos, consentimiento: S.iso(new Date()) }, nota, deposito: dep, metodo: PG.yappyEnLinea(t) ? 'Yappy' : 'Tarjeta', origen: 'app', cupon: st.cupon, sucursal: st.suc, diseno: S.pideDiseno(T(), st.items) ? st.diseno : '', referencia: S.pideDiseno(T(), st.items) ? st.ref : null, domicilio: dom, ficha, pagoEnLinea: { obligatorio: !!ab?.obligatorio }, reemplaza: st.reag, ...grupoDe });
        crearAcomp(b, van, { nombre, tel });
        st.reag = null; st.diseno = ''; st.ref = {}; st.abonar = false; if (b.ficha) { try { localStorage.setItem(`glow.ficha.${tid}.${b.ficha.id}`, b.ficha.acepto); } catch (e) {} st.ficha = null; }
      } catch (e) { toast(e.message, 'x'); st.hora = null; hora(); return; }
      PG.respaldarCita(t, b, S.client(b.cid));
      try { await pagarAbono(b, dep, 'Abono para separar tu cita', { alPagar: nb => listo(nb), alCancelar: () => { if (ab?.obligatorio) toast('Tu hora queda apartada 30 minutos. Paga el abono desde Mis citas.'); listo(b); } }); }
      catch (e) { closeSheet(); toast((ab?.obligatorio ? 'No pudimos abrir el pago. Tu hora queda apartada 30 minutos: intenta de nuevo desde Mis citas.' : 'No pudimos abrir el pago, pero tu cita quedó confirmada sin abono.') + (e?.message ? ' (' + e.message + ')' : ''), 'x'); listo(b); }
      return;
    }
    pagoSheet({ monto: dep, a: t.nombre, concepto: 'Abono para separar tu cita', metodos: S.abonoConf(t)?.metodos || ['Yappy', 'Tarjeta'], tel, onPagado: hacer });
  }

  /* ================= LISTO + PASE QR ================= */
  function qrSvg(txt, px = 180) { const qq = qrcode(0, 'M'); qq.addData(txt); qq.make(); return qq.createSvgTag({ cellSize: 5, margin: 1, scalable: true }).replace('<svg ', `<svg style="width:${px}px;height:${px}px" `); }
  function listo(b) {
    st.paso = 5; const t = T(); const c = S.client(b.cid); const pend = b.estado === 'pendiente';
    const dir = suc()?.dir || t.zona || ''; const mapa = b.domicilio ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.domicilio.direccion + ' ' + b.domicilio.zona + ' Panamá')}` : t.geo?.lat ? `https://www.google.com/maps/search/?api=1&query=${t.geo.lat},${t.geo.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.nombre + ' ' + dir)}`;
    const accion = (k, icono, txt, extra = '') => `<button class="btn ghost sm" data-a="${k}" ${extra} style="flex-direction:column;gap:4px;padding:12px 4px;height:auto;border-radius:16px;white-space:nowrap">${ic(icono, 18)}<span class="xs">${txt}</span></button>`;
    shell(`<section class="c" style="padding-top:22px">
      <div class="ico in" style="margin:0 auto;width:72px;height:72px;border-radius:24px;background:var(--grad);color:var(--ink);border:0;box-shadow:0 20px 50px -16px var(--brand)">${ic(debeAbono(b) ? 'lock' : 'check', 36)}</div>
      <h1 class="in2" style="font-size:32px;margin-top:14px">${debeAbono(b) ? 'Falta tu abono' : `¡Listo, ${esc(c.nombre.split(' ')[0])}!`}</h1>
      <p class="mut in2" style="margin:4px auto 0;max-width:340px">${pend ? 'Tu hora quedó apartada. Paga el abono para confirmarla.' : 'Tu cita quedó confirmada. ' + pw('Te recordamos por WhatsApp antes de tu cita.', 'Guárdala en tu calendario para que no se te pase.')}</p>
      ${b.domicilio ? `<div class="pill in2" style="margin-top:10px">A domicilio · ${esc(b.domicilio.direccion)}</div>` : ''}
      ${b.pago?.pagado ? `<div class="pill ok in2" style="margin-top:10px">${ic('lock', 14)} Abonaste ${S.money(b.pago.pagado)} con ${esc(b.pago.metodo)} · se descuenta de tu total</div>` : ''}
      ${b.bienvenida ? `<div class="in3" style="margin-top:16px"><div class="reg-banner" style="margin-bottom:10px"><span class="ic-g">${ic('gift', 30)}</span><div><div class="b">¡Bienvenido! Te regalamos ${b.bienvenida} sellos</div><div class="xs mut">Por ser tu primera reserva en ${esc(t.nombre)} con Glow.</div></div></div></div>` : ''}
      ${pase(b)}
      ${S.delGrupo(b).map(x => `<div class="card flat in3 row sp" style="margin-top:10px;text-align:left"><div><div class="b sm">${esc(x.para || S.service(x.items[0])?.nombre || '')}</div><div class="xs mut">${x.items.map(i => esc(S.service(i)?.nombre)).join(' + ')} con ${esc(S.member(x.staffId)?.nombre || '')}</div></div><b>${h12(x.inicio.slice(11))}</b></div>`).join('')}
      <div id="ls-wallet"></div>
      <div class="grid in4" style="grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px">
        ${accion('ics', 'cal', 'Calendario', `data-b="${b.id}"`)}
        <a class="btn ghost sm" target="_blank" rel="noopener" href="${mapa}" style="flex-direction:column;gap:4px;padding:12px 4px;height:auto;border-radius:16px;white-space:nowrap">${ic('pin', 18)}<span class="xs">Ubicación</span></a>
        <a class="btn ghost sm" target="_blank" rel="noopener" href="${wa('', `Reservé en ${t.nombre} ✨ ${S.linkSalon(t.slug)}`)}" style="flex-direction:column;gap:4px;padding:12px 4px;height:auto;border-radius:16px;white-space:nowrap">${ic('wa', 18)}<span class="xs">Compartir</span></a>
        ${accion('mis', 'edit', 'Cambiar')}
      </div>
      ${b.bienvenida || !S.daSellos(t) ? '' : `<div class="in4" style="margin-top:18px">${tarjetaFid(t, { nombre: c.nombre, n: c.sellos || 0 })}<div id="ls-fid"></div></div>`}
      <button class="btn w in4" style="margin-top:16px" data-a="inicio">Volver al inicio</button>`, '', false);
    scrollTo(0, 0); if (debeAbono(b)) return; confetti([t.color2, t.color, '#0F1420']);
    /* Guardar en Google Wallet: el pase de la cita y la tarjeta de fidelidad (solo si Glow lo tiene activado) */
    botonGuardar($('#ls-wallet'), t, { bid: b.id }); botonGuardar($('#ls-fid'), t, { cid: c.id });
  }
  /* cita con abono obligatorio sin pagar: la hora está apartada pero no confirmada, así que no se enseña un pase que parezca listo */
  const debeAbono = b => b.estado === 'pendiente' && Number(b.pago?.deposito || 0) > Number(b.pago?.pagado || 0) && b.inicio > S.iso(new Date());
  const pagarPendiente = async bid => { const b = S.booking(bid); try { await pagarAbono(b, Number(b.pago.deposito) - Number(b.pago.pagado || 0), 'Abono para separar tu cita', { alPagar: nb => listo(nb), alCancelar: () => listo(S.booking(bid)) }); } catch (e) { closeSheet(); toast(e.message, 'x'); listo(S.booking(bid)); } };
  function pase(b) {
    const t = T(); const m = S.member(b.staffId); const f = S.parse(b.inicio); const hoy = b.inicio.slice(0, 10) === S.ymd(new Date());
    return `<div class="pass tilt in3" style="margin-top:16px"><div class="hd pop"><div class="row sp"><span class="b">${esc(t.nombre)}</span><span class="pill">${esc(b.estado)}</span></div>
      <div style="font-size:24px;font-weight:700;margin-top:10px">${fechaL(f)}</div><div style="font-size:36px;font-weight:800;line-height:1.05">${h12(b.inicio.slice(11))}</div></div>
      <div class="cut"></div><div style="padding:16px" class="c"><div class="sm">${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')}${(b.extras || []).length ? ' + extras' : ''} · con ${esc(m?.nombre)}</div>
      ${debeAbono(b) ? `<div class="b" style="margin-top:14px;font-size:17px">Falta pagar tu abono de ${S.money(Number(b.pago.deposito) - Number(b.pago.pagado || 0))}</div><div class="xs mut" style="margin-top:4px">Tu cita todavía no está confirmada. Te guardamos la hora 30 minutos; tu pase con QR sale aquí al pagar.</div>${PG.abonoReal(t) || t.demo ? `<button class="btn w" style="margin-top:12px" data-a="pagarab" data-b="${b.id}">${ic('lock', 16)} Pagar ${S.money(Number(b.pago.deposito) - Number(b.pago.pagado || 0))} y confirmar</button>` : ''}</div></div>` : `<div class="qr" style="margin:12px auto 6px;padding:8px;border:1px solid var(--line)">${qrSvg(location.href.split('#')[0] + '#/s/' + t.slug + '?cita=' + b.codigo + '&b=' + b.id, 150)}</div><div class="b" style="letter-spacing:.12em">${esc(b.codigo)}</div><div class="xs mut">Muestra este pase al llegar</div>
      ${hoy && b.estado === 'confirmada' ? `<button class="btn w" style="margin-top:12px" data-a="llegue" data-b="${b.id}">${ic('check', 18)} Ya llegué</button>` : ''}</div></div>`}`;
  }

  /* ================= CUENTA (opcional): Google rellena sus datos y guarda sus citas para cualquier teléfono ================= */
  async function traerCuenta() {
    N.abrirMias(tid); const p = await N.perfil() || {}, y = yo(); const n = { ...y, nombre: y.nombre || p.nombre || '' };
    if (!y.tel && p.tel) { const d = String(p.tel); const m = d.match(/^\+(\d{1,3}) (.+)$/); n.pais = m ? m[1] : (p.pais || S.pais().tel); n.telLocal = m ? m[2] : d; n.tel = '+' + n.pais + ' ' + n.telLocal; }
    localStorage.setItem(yoKey, JSON.stringify(n)); return n;
  }
  async function cuentaCard(donde, { titulo, alEntrar }) {
    if (!donde || !N.activa() || T().demo) return; const A = await import('./acceso.js'); if (!donde.isConnected) return;
    if (!N.esAnonimo() && N.user()) { donde.innerHTML = `<div class="xs mut" style="margin-bottom:12px">Entraste como <b>${esc(N.correoCuenta())}</b>. Tus citas quedan guardadas en tu cuenta.</div>`; return; }
    if (A.rapidos(donde, { listo: async () => { const y = await traerCuenta(); vibrar(10); alEntrar(y); } })) donde.insertAdjacentHTML('beforeend', `<div class="o-linea"><span>${titulo}</span></div>`);
  }
  function cuentaPaso3() { cuentaCard($('#f-cuenta'), { titulo: 'o escribe tus datos', alEntrar: y => {
    const n = $('#f-nom'), t = $('#f-tel'), p = $('#f-pais'); if (!n) return; if (!n.value.trim()) n.value = y.nombre || ''; if (!t.value.trim() && y.telLocal) { t.value = y.telLocal; if (y.pais) p.value = y.pais; }
    cuentaPaso3(); toast(t.value ? 'Listo, tus datos están puestos' : 'Listo. Solo falta tu WhatsApp', 'check'); if (!t.value) t.focus(); } }); }

  /* ================= MIS CITAS ================= */
  function mis() {
    const y = yo();
    if (!y.tel) { sheet(`<h2>${L('Mis citas')}</h2><p class="mut sm">Escribe el WhatsApp con el que reservaste.</p><div id="m-cuenta" style="margin-top:12px"></div><div class="field"><input id="m-tel" type="tel" aria-label="Tu WhatsApp" placeholder="6000-0000" autofocus></div><button class="btn w" id="m-ok">Ver mis citas</button>`); cuentaCard($('#m-cuenta'), { titulo: 'o con tu WhatsApp', alEntrar: y => { if (y.tel) { closeSheet(); setTimeout(mis, 900); } else { toast('Escribe el WhatsApp con el que reservas', 'wa'); $('#m-tel')?.focus(); } } }); $('#m-ok').onclick = () => { const v = $('#m-tel').value; if (v.replace(/\D/g, '').length < 7) return; localStorage.setItem(yoKey, JSON.stringify({ ...y, tel: v, telLocal: v })); closeSheet(); mis(); }; return; }
    const t = T(); const c = miCliente();
    const de = c ? S.bookings(tid).filter(b => b.cid === c.id) : [], bs = [...de, ...exts.leer().filter(b => !de.some(x => x.id === b.id) && exts.poner(b.id)).map(b => S.booking(b.id))].sort((a, b) => b.inicio.localeCompare(a.inicio));
    const hoyS = S.ymd(new Date()); const fut = bs.filter(b => b.inicio.slice(0, 10) >= hoyS && ['confirmada', 'llegó', 'pendiente'].includes(b.estado)).reverse(); const pas = bs.filter(b => !fut.includes(b)).slice(0, 10);
    const rv = S.reviews(tid); const paqs = c ? S.cpackages(tid).filter(k => k.cid === c.id && k.restantes > 0) : [];
    sheet(`<div class="row sp"><h2>${L('Mis citas')}</h2><button class="btn ghost sm" id="m-salir">Cambiar número</button></div>
      ${c && S.daSellos(t) ? `<div class="card glass" style="margin-top:12px"><div class="row"><div class="ico" style="background:var(--grad);color:var(--ink);border:0">${ic('gift')}</div><div class="g"><div class="b">${c.sellos || 0} de ${t.fidelidad?.meta || 12} sellos</div><div class="xs mut">${c.premios ? `Tienes ${c.premios} premio(s) para usar` : 'Sigue sumando para tu premio'}</div></div></div>
        ${t.referidos?.activo !== false ? `<button class="btn w sm" style="margin-top:12px" id="m-inv">${ic('gift', 15)} Invita a un amigo · los dos ganan un sello</button>` : ''}${(() => { const s = S.socio(c); return s ? `<div class="xs" style="margin-top:6px">Membresía <b>${esc(s.m.nombre)}</b>${s.quedan === null ? '' : ` · te quedan <b>${s.quedan}</b> visita${s.quedan === 1 ? '' : 's'}`}${s.vence ? ` · hasta el ${esc(S.fechaTxt(s.vence))}` : ''}</div>` : ''; })()}${paqs.map(k => `<div class="xs" style="margin-top:6px">${esc(k.nombre)}: te quedan <b>${k.restantes}</b></div>`).join('')}</div>` : ''}
      <h3 style="margin:18px 0 8px">Próximas</h3>
      ${fut.length ? fut.map(b => `<div class="card flat" style="margin-bottom:10px"><div class="b">${fechaL(S.parse(b.inicio))} · ${h12(b.inicio.slice(11))}</div><div class="sm mut">${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')} · ${esc(S.member(b.staffId)?.nombre)}</div>
        ${b.pago?.pendiente && !(b.pago?.pagado > 0) && PG.abonoReal(t) ? `<button class="btn w sm" style="margin-top:10px" data-pagab="${b.id}">${ic('lock', 15)} Pagar abono de ${S.money(b.pago.deposito)}${b.estado === 'pendiente' ? ' (aparta tu hora)' : ''}</button>` : ''}
        <div class="row" style="margin-top:10px"><button class="btn sm g" data-pase="${b.id}">${ic('qr', 15)} Pase</button>${S.puedeCambiar(b) ? `<button class="btn ghost sm g" data-reag="${b.id}">Cambiar</button><button class="btn danger sm" data-can="${b.id}">Cancelar</button>` : ''}</div>${S.puedeCambiar(b) ? '' : `<div class="xs mut" style="margin-top:8px" data-ventana>Faltan menos de ${S.horasCambio(t)} h para tu cita: para cambiarla o cancelarla escríbenos${t.tel ? ` <a target="_blank" href="${wa(t.tel, `Hola ${t.nombre}, necesito cambiar mi cita de ${fechaL(S.parse(b.inicio))} a las ${h12(b.inicio.slice(11))} (código ${b.codigo}).`)}">por WhatsApp</a>` : ''}.</div>`}</div>`).join('') : '<p class="mut sm">No tienes citas próximas.</p>'}
      <h3 style="margin:18px 0 8px">Historial</h3>
      ${pas.length ? pas.map(b => `<div class="li"><div class="g"><div class="sm b">${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')}</div><div class="xs mut">${S.parse(b.inicio).toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' })} · ${b.estado}</div></div>
        ${b.estado === 'completada' && !rv.find(r => r.bid === b.id) ? `<button class="btn sm" data-res="${b.id}">${ic('star', 14)} Calificar</button>` : `<button class="btn ghost sm" data-rep="${b.id}">Repetir</button>`}</div>`).join('') : '<p class="mut sm">Aún no hay historial.</p>'}
      ${c ? '<p class="c xs" style="margin:18px 0 0"><a href="#/mio">Ver mis tarjetas y citas de otros negocios</a></p>' : ''}`);
    $('#m-salir').onclick = () => { localStorage.removeItem(yoKey); closeSheet(); mis(); };
    const mi = $('#m-inv'); if (mi) mi.onclick = () => { closeSheet(); invita(); };
    $$('[data-can]').forEach(x => x.onclick = () => { if (!dosToques(x, '¿Seguro? Toca otra vez')) return; if (!S.puedeCambiar(S.booking(x.dataset.can))) { toast('Ya no se puede cancelar desde la app: escríbenos', 'x'); return mis(); } cancelarMia(x.dataset.can).then(ok => { if (ok) { closeSheet(); mis(); } }); });
    /* Cambiar la hora: la cita nueva conserva el diseño de uñas, la foto de referencia, el domicilio y la ficha ya firmada (Max, 21 dic) */
    $$('[data-reag]').forEach(x => x.onclick = () => cambiarHora(x.dataset.reag));
    $$('[data-rep]').forEach(x => x.onclick = () => { const b = S.booking(x.dataset.rep); Object.assign(st, { items: b.items.filter(S.service), extras: [], staffId: b.staffId, fecha: null, hora: null }); closeSheet(); hora(); });
    $$('[data-pase]').forEach(x => x.onclick = () => { closeSheet(); verPase(x.dataset.pase); });
    $$('[data-pagab]').forEach(x => x.onclick = async () => { const bb = S.bookings(tid).find(z => z.id === x.dataset.pagab); if (!bb) return;
      try { await pagarAbono(bb, Number(bb.pago?.deposito || 0) - Number(bb.pago?.pagado || 0), 'Abono de tu cita', { alCancelar: mis, alPagar: mis }); } catch (e) { toast(e.message, 'x'); mis(); } });
    $$('[data-res]').forEach(x => x.onclick = () => resena(x.dataset.res, c));
  }
  /* el abono solo se pide si se puede cobrar de verdad (pasarela conectada) o en los negocios de ejemplo */
  const abonoDe = (t, total, tel) => (t?.demo || PG.abonoReal(t)) ? S.abonoPara(t, total, tel) : null;
  /** Cobra el abono de una cita: Yappy directo al salón y/o tarjeta (Tilopay), sin salir de Glow. */
  function pagarAbono(b, monto, concepto, { alCancelar, alPagar } = {}) {
    const t = T(); const cuerpo = { tid, bid: b.id, cita: b };
    const tarjeta = () => CK.pagarAqui({ datos: { tipo: 'abono', ...cuerpo }, respaldo: { ruta: '/pagos/abono', datos: cuerpo }, monto, a: t.nombre, concepto, alCancelar });
    const yap = () => CK.pagarYappy({ ...cuerpo, monto, a: t.nombre, concepto, tel: S.client(b.cid)?.tel || '', alCancelar, alPagar: () => {
      S._remoto('bookings', [{ id: b.id, estado: b.estado === 'pendiente' ? 'confirmada' : b.estado, pago: { ...(b.pago || {}), pagado: Number(b.pago?.pagado || 0) + Number(monto), pendiente: false, metodo: 'Yappy', enLinea: true } }]);
      closeSheet(); confetti(); toast('¡Abono recibido! Tu cita quedó apartada', 'check'); alPagar && alPagar(S.bookings(tid).find(x => x.id === b.id) || b); } });
    if (PG.yappyEnLinea(t) && PG.abonoEnLinea(t)) {
      const m = S.money(monto);
      sheet(`<div class="c"><div class="xs mut">${esc(concepto)}</div><div style="font-size:40px;font-weight:800;letter-spacing:-.03em;margin:4px 0 2px">${m}</div><div class="xs mut">Para ${esc(t.nombre)}</div></div>
        <div class="col" style="margin-top:16px;gap:10px"><button class="btn w" data-mp="y" style="background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff">${ic('bolt', 16)} Pagar con Yappy</button><button class="btn ghost w" data-mp="t">${ic('cash', 16)} Tarjeta de crédito o débito</button></div>`, { onClose: alCancelar });
      return new Promise((ok, no) => { $$('.sheet [data-mp]').forEach(x => x.onclick = () => { if (x.dataset.mp === 'y') { yap(); ok(); } else tarjeta().then(ok, no); }); });
    }
    if (PG.yappyEnLinea(t)) { yap(); return Promise.resolve(); }
    return tarjeta();
  }
  const refCode = c => (c.nombre.split(' ')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().slice(0, 5) + c.id.slice(-3).toUpperCase());
  /* El pase con todo lo que se puede hacer con la cita. Si se abrió desde el link en otro celular (_ext), los cambios los hace el servidor. */
  function verPase(bid) {
    const b = S.booking(bid), t = T(), viva = ['confirmada', 'pendiente'].includes(b.estado) && b.inicio > S.iso(new Date()), puede = viva && S.puedeCambiar(b);
    sheet(pase(b) + (puede ? `<div class="row" style="margin-top:14px"><button class="btn ghost g" id="ps-cam">${ic('edit', 16)} Cambiar hora</button><button class="btn danger g" id="ps-can">Cancelar cita</button></div>`
      : viva ? `<p class="xs mut c" style="margin-top:12px">Faltan menos de ${S.horasCambio(t)} h: para cambiarla o cancelarla escríbele al negocio${t.tel ? ` <a target="_blank" href="${wa(t.tel, `Hola ${t.nombre}, necesito cambiar mi cita de ${fechaL(S.parse(b.inicio))} a las ${h12(b.inicio.slice(11, 16))} (código ${b.codigo}).`)}">por WhatsApp</a>` : ''}.</p>`
      : b.estado === 'cancelada' ? `<button class="btn w" style="margin-top:14px" id="ps-otra">${ic('cal', 16)} Reservar otra hora</button>` : ''));
    tilt(document.querySelector('.sheet')); const pa = $('.sheet [data-a=pagarab]'); if (pa) pa.onclick = () => pagarPendiente(bid); const ll = $('.sheet [data-a=llegue]'); if (ll) ll.onclick = () => llegue(bid);
    const cm = $('#ps-cam'), cn = $('#ps-can'), ot = $('#ps-otra'); if (cm) cm.onclick = () => cambiarHora(bid); if (ot) ot.onclick = () => { closeSheet(); inicio(); };
    if (cn) cn.onclick = async () => { if (!dosToques(cn, '¿Seguro? Toca otra vez')) return; cn.disabled = true; if (await cancelarMia(bid)) { closeSheet(); inicio(); } else cn.disabled = false; };
  }
  /* En un negocio real, todo lo que el cliente hace con su cita pasa por el servidor: así siempre llega al negocio, aunque la cita la haya anotado el salón o se abra en otro celular. */
  /* Citas que se abrieron desde un link: se recuerdan en este celular para que salgan de primero en la página y en Mis citas. */
  const extKey = 'glow.ext.' + tid;
  const exts = { leer: () => { try { return (JSON.parse(localStorage.getItem(extKey)) || []).filter(b => b.inicio >= S.ymd(S.addDays(new Date(), -1))); } catch (e) { return []; } },
    guardar: c => { try { localStorage.setItem(extKey, JSON.stringify([...exts.leer().filter(b => b.id !== c.id), { ...c, _ext: true }].slice(-10))); } catch (e) {} },
    quitar: id => { try { localStorage.setItem(extKey, JSON.stringify(exts.leer().filter(b => b.id !== id))); } catch (e) {} },
    /** Pone la cita en la app si la nube todavía no la trajo. */ poner: id => { if (S.booking(id)) return true; const c = exts.leer().find(b => b.id === id); if (c) S._remoto('bookings', [c]); return !!c; } };
  let extVista = false;
  const refrescaExt = async id => { if (extVista || T().demo) return; extVista = true; const c = exts.leer().find(b => b.id === id); if (!c) return; try { const j = await PG.miCita(tid, c, 'ver'); if (JSON.stringify([j.cita.inicio, j.cita.estado, j.cita.staffId]) !== JSON.stringify([c.inicio, c.estado, c.staffId])) { guardaExt(j); if (st.paso === 0 && el.isConnected && !document.querySelector('.sheet')) inicio(); } } catch (e) { if (/No encontramos/.test(e.message)) { exts.quitar(id); if (st.paso === 0 && el.isConnected && !document.querySelector('.sheet')) inicio(); } } };
  const porServidor = b => !T().demo && !!b?.codigo;
  const guardaExt = j => { exts.guardar(j.cita); const ya = S.booking(j.cita.id); S._remoto('bookings', [ya?.codigo && !ya._ext ? { id: j.cita.id, inicio: j.cita.inicio, staffId: j.cita.staffId, estado: j.cita.estado, confirmo: j.cita.confirmo } : { ...j.cita, _ext: true }]); return j.cita.id; };
  async function cancelarMia(bid) { const b = S.booking(bid); try { if (porServidor(b)) guardaExt(await PG.miCita(tid, b, 'cancelar')); else { S.delGrupo(b).filter(x => ['confirmada', 'pendiente'].includes(x.estado)).forEach(x => S.estado(x.id, 'cancelada', { nota: 'Cancelada por el cliente' }, { silencio: true })); S.estado(bid, 'cancelada', { nota: 'Cancelada por el cliente' }); } toast('Cita cancelada'); return true; } catch (e) { toast(e.message, 'x'); return false; } }
  /** Abre la cita de un link (?cita= o ?confirmar=): primero la busca en este celular y, si no está, se la pide al servidor. */
  async function abrirCita(codigo, bid, confirma) {
    if (!T().demo && !S.bookings(tid).some(x => x.codigo === codigo && !x._ext)) sheet(`<div class="c" style="padding:26px 0" role="status"><div class="esp-c"></div><h3 style="margin-top:16px">Abriendo tu cita…</h3></div>`);
    const falla = m => { if (!el.isConnected) return; const t = T(); sheet(`<div class="c"><h2>No pudimos abrir tu cita</h2><p class="mut sm" style="margin:8px 0 16px">${esc(/fetch|network|abort|time/i.test(m || '') || !m ? 'Parece un problema de conexión. Tu cita sigue guardada en el negocio.' : m)}</p><button class="btn w" id="ac-re">Intentar otra vez</button>${t.tel ? `<a class="btn ghost w" style="margin-top:8px" target="_blank" href="${wa(t.tel, `Hola ${t.nombre}, no puedo abrir mi cita con código ${codigo}.`)}">${ic('wa', 16)} Escribirle al negocio</a>` : ''}</div>`); $('#ac-re').onclick = () => abrirCita(codigo, bid, confirma); };
    const mia = () => S.bookings(tid).find(x => x.codigo === codigo && !x._ext), fin = (id, ok) => { if (!el.isConnected) return; if (st.paso === 0) inicio(); verPase(id); if (ok) toast('¡Gracias! Tu cita quedó confirmada'); };
    const local = b => { const ok = confirma && b.estado === 'confirmada'; if (ok) S.confirmarCita(b.id); fin(b.id, ok); };
    let b = mia(); const id = bid || b?.id;
    if (id && !T().demo) { let j = null, er = null; try { j = await PG.miCita(tid, { id, codigo }, confirma ? 'confirmar' : 'ver'); } catch (e) { er = e; if (confirma) j = await PG.miCita(tid, { id, codigo }, 'ver').catch(() => null); }
      if (j) return fin(guardaExt(j), confirma && !er); if ((b = mia())) return fin(b.id); return falla(er?.message); }
    if (b) return local(b);
    for (let i = 0; i < 16 && el.isConnected; i++) { await new Promise(ok => setTimeout(ok, 500)); if ((b = mia())) return local(b); } // sus citas todavía están bajando de la nube
    falla('No encontramos esa cita con ese código.');
  }
  async function llegue(bid) { const b = S.booking(bid); if (porServidor(b)) { try { guardaExt(await PG.miCita(tid, b, 'llegue')); } catch (e) { return toast(e.message, 'x'); } closeSheet(); confetti(); toast('¡Bienvenido! Ya le avisamos a tu profesional'); return inicio(); } S.estado(bid, 'llegó'); S.msg(tid, { cid: b.cid, bid, tipo: 'Llegada', canal: 'Panel', texto: `${S.client(b.cid)?.nombre} llegó a su cita (${b.inicio.slice(11)}).` }); closeSheet(); confetti(); toast('¡Bienvenido! Ya le avisamos a tu profesional'); inicio(); }
  function cambiarHora(bid) { if (S.delGrupo(S.booking(arguments[0])).length) return toast('Vienen varias personas: para cambiar la hora escríbele al negocio', 'wa'); const b = S.booking(bid); const dz = b.diseno?.id && S.disenos(tid).some(d => d.id === b.diseno.id) ? b.diseno.id : '';
      Object.assign(st, { items: b.items, extras: (b.extras || []).filter(e => typeof e === 'string'), staffId: b.staffId, fecha: null, hora: null, reag: b.id, diseno: dz, ref: { ...(b.referencia || {}) }, dom: b.domicilio ? { modo: 'casa', zona: b.domicilio.zona, direccion: b.domicilio.direccion || '', referencia: b.domicilio.referencia || '' } : null, ficha: null });
      closeSheet(); hora(); toast('Elige la nueva hora', 'cal'); }
  function dosToques(btn, txt) { if (btn.dataset.ok) return Date.now() - btn.dataset.ok > 350; /* un doble toque sin querer no cuenta */ const antes = btn.innerHTML; btn.dataset.ok = Date.now(); btn.textContent = txt; setTimeout(() => { if (!btn.dataset.ok) return; delete btn.dataset.ok; btn.innerHTML = antes; }, 6000); return false; }
  function resena(bid, c) {
    let n = 5; const b = S.booking(bid);
    sheet(`<h2>¿Cómo te fue con ${esc(S.member(b.staffId)?.nombre || '')}?</h2><div class="row" style="justify-content:center;gap:6px;margin:18px 0;font-size:40px;cursor:pointer">${[1, 2, 3, 4, 5].map(i => `<span data-st="${i}" style="color:var(--warn)">★</span>`).join('')}</div>
      <textarea id="r-txt" rows="3" placeholder="Cuéntanos (opcional)"></textarea><button class="btn w" id="r-ok" style="margin-top:12px">Enviar</button>`);
    $$('[data-st]').forEach(s => s.onclick = () => { n = +s.dataset.st; $$('[data-st]').forEach(x => x.style.opacity = +x.dataset.st <= n ? 1 : .25); vibrar(); });
    $('#r-ok').onclick = () => { S.addReview({ tid, cid: c.id, bid, staffId: b.staffId, estrellas: n, texto: $('#r-txt').value.trim() || ''.repeat(n) });
      closeSheet(); if (n >= 4) sheet(`<div class="c"><h2>¡Gracias!</h2><p class="mut">¿Nos ayudas con tu reseña en Google? A otros les sirve mucho.</p><a class="btn w" target="_blank" href="https://www.google.com/search?q=${encodeURIComponent(T().nombre + ' ' + T().zona)}">${ic('star', 16)} Dejar reseña en Google</a></div>`); else toast('Gracias, lo vamos a mejorar'); };
  }

  /* ================= FILA SIN CITA ================= */
  function fila(mia = sessionStorage.getItem('glow.fila.' + tid)) {
    const w = S.esperaFila(tid); const yoq = mia && S.queue(tid).find(x => x.id === mia);
    if (yoq && !['listo', 'cancelado'].includes(yoq.estado)) { const pos = w.find(x => x.id === mia);
      sheet(`<div class="c"><div class="xs mut">Tu turno</div><div style="font-size:72px;font-weight:800;line-height:1" class="grad-t">#${yoq.numero}</div>
        ${yoq.estado === 'atendiendo' ? `<h2 style="margin-top:10px">¡Es tu turno!</h2><p class="mut">Pasa con ${esc(S.member(yoq.staffId)?.nombre || 'tu profesional')}.</p>` : `<h2 style="margin-top:10px">${pos ? pos.pos === 1 ? 'Eres el siguiente' : `Hay ${pos.pos - 1} antes que tú` : 'En fila'}</h2><p class="mut">Espera aproximada: <b>${pos ? pos.min : 0} min</b>. ${pw('Puedes salir a dar una vuelta: te avisamos por WhatsApp.', 'Deja esta página abierta para ver cómo avanza la fila.')}</p>`}
        <button class="btn ghost w" id="f-salir" style="margin-top:12px">Salir de la fila</button></div>`);
      $('#f-salir').onclick = () => { S.guardar('queue', { id: mia, estado: 'cancelado' }); sessionStorage.removeItem('glow.fila.' + tid); closeSheet(); toast('Saliste de la fila'); inicio(); }; return; }
    const y = yo();
    sheet(`<h2>Fila sin cita</h2><p class="mut sm">${w.length ? `${w.length} persona${w.length > 1 ? 's' : ''} esperando · aprox. ${(w[w.length - 1]?.min || 0) + 15} min` : '¡No hay fila! Pasa ahora.'}</p>
      <div class="field"><label>Servicio</label><select id="q-s">${S.agendables(tid).map(s => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('')}</select></div>
      <div class="field"><label>Nombre</label><input id="q-n" value="${esc(y.nombre || '')}"></div><div class="field"><label>WhatsApp</label><input id="q-t" type="tel" value="${esc(y.telLocal || '')}"></div>
      <button class="btn w" id="q-ok">${ic('users', 17)} Tomar mi turno</button>`);
    $('#q-ok').onclick = () => { const n = $('#q-n').value.trim(); if (!n) return toast('Escribe tu nombre', 'user'); const qq = S.unirseFila(tid, { nombre: n, tel: $('#q-t').value, servicio: $('#q-s').value }); sessionStorage.setItem('glow.fila.' + tid, qq.id); confetti(); fila(qq.id); };
  }

  /* ================= REGALO / INVITA / PROFESIONAL / MEMBRESÍA ================= */
  function regalo() {
    let monto = 25;
    sheet(`<div class="c"><div class="ic-g">${ic('gift', 30)}</div><h2>Tarjeta de regalo</h2><p class="mut sm">Se envía por WhatsApp con un código para usar en ${esc(T().nombre)}.</p></div>
      <div class="row" style="justify-content:center;margin:14px 0">${[15, 25, 50, 100].map(v => `<button class="chip ${v === monto ? 'on' : ''}" data-m="${v}">${S.money(v)}</button>`).join('')}</div>
      <div class="field"><label>De</label><input id="g-de" value="${esc(yo().nombre || '')}"></div><div class="field"><label>Para</label><input id="g-para" placeholder="Nombre de quien lo recibe"></div><div class="field"><label>WhatsApp de quien lo recibe</label><input id="g-tel" type="tel"></div>
      <button class="btn w" id="g-ok"${PG.yappyEnLinea(T()) ? ' style="background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff"' : ''}>${T().demo ? 'Pagar y enviar' : PG.yappyEnLinea(T()) ? 'Pagar con Yappy' : 'Apartar tarjeta'}</button><p class="xs dim c">${T().demo ? 'Demo: no se cobra.' : PG.yappyEnLinea(T()) ? 'Se activa al instante y le llega por WhatsApp.' : 'La pagas en el local o por WhatsApp y se activa al cobrarla.'}</p>`);
    $$('.sheet [data-m]').forEach(x => x.onclick = () => { monto = +x.dataset.m; $$('.sheet [data-m]').forEach(y => y.classList.toggle('on', y === x)); });
    $('#g-ok').onclick = () => { const para = $('#g-para').value.trim(); if (!para) return toast('¿Para quién es?', 'gift'); const tel = $('#g-tel').value;
      const real = !T().demo; const g = S.venderRegalo(tid, { monto, de: $('#g-de').value, para, tel, metodo: 'Yappy', pendiente: real });
      if (real && PG.yappyEnLinea(T())) { // pago en línea: directo al Yappy del salón y se activa sola
        return CK.pagarYappy({ tid, gid: g.id, regalo: { codigo: g.codigo, monto, de: $('#g-de').value, para, tel }, monto, a: T().nombre, concepto: 'Tarjeta de regalo para ' + para, tel: yo().tel || '', listo: ['¡Regalo pagado!', `Le enviamos el código ${g.codigo} a ${para} por WhatsApp.`],
          alPagar: () => { S._remoto('giftcards', [{ id: g.id, estado: 'activa', saldo: +monto }]); closeSheet(); confetti(); toast('¡Tarjeta de regalo activada!', 'check'); } }); }
      if (real) { S.msg(tid, { canal: 'Panel', estado: 'entregado', tipo: 'Tarjeta de regalo por cobrar', texto: `${$('#g-de').value || 'Un cliente'} apartó una tarjeta de regalo de ${S.money(monto)} para ${para} (${g.codigo}). Cóbrala y actívala en Ofertas y regalos.` });
        return sheet(`<div class="c"><div class="ic-g">${ic('gift', 30)}</div><h2>Tarjeta apartada</h2><p class="mut">Código <b>${esc(g.codigo)}</b> por ${S.money(monto)}. Págala en ${esc(T().nombre)} (o escríbeles por WhatsApp) y se activa al instante para ${esc(para)}.</p><a class="btn w" target="_blank" href="${wa(T().tel || '', `Hola 👋 Quiero pagar la tarjeta de regalo ${g.codigo} de ${S.money(monto)}.`)}">${ic('wa', 17)} Escribir al negocio</a></div>`); }
      sheet(`<div class="c"><div class="ic-g">${ic('check', 30)}</div><h2>¡Regalo listo!</h2><div class="pass" style="margin:14px 0"><div class="hd"><div class="b">${esc(T().nombre)}</div><div style="font-size:40px;font-weight:800">${S.money(g.monto)}</div><div class="sm">Para ${esc(para)}</div></div><div style="padding:14px"><div class="b" style="letter-spacing:.1em">${g.codigo}</div></div></div>
        <a class="btn w" target="_blank" href="${wa(tel, `🎁 ${g.de || 'Alguien especial'} te regaló ${S.money(g.monto)} en ${T().nombre}. Código: ${g.codigo}. Reserva aquí 👉 ${location.href.split('#')[0]}#/s/${T().slug}`)}">${ic('wa', 17)} Enviar por WhatsApp</a></div>`); confetti(); };
  }
  function invita() {
    const c = miCliente(); const t = T(); const pct = +(t.referidos?.pct ?? 10); const n = Math.max(1, +(t.referidos?.sellos ?? 1));
    const regalo = `${pct ? pct + '% de descuento y ' : ''}${n} sello${n > 1 ? 's' : ''} de regalo`;
    if (!c) return sheet(`<div class="c"><div class="ic-g">${ic('heart', 30)}</div><h2>Invita a un amigo</h2><p class="mut">Reserva tu primera cita para tener tu tarjeta. Luego invitas a tus amigos: ellos reciben ${regalo} y tú ganas ${n} sello cuando vengan.</p></div>`);
    const code = refCode(c); const link = `${location.href.split('#')[0]}#/s/${t.slug}?ref=${code}`;
    if (!S.coupons(tid).find(x => x.codigo === 'AMIGO-' + code)) S.guardar('coupons', { tid, codigo: 'AMIGO-' + code, tipo: 'pct', valor: pct, activo: true, usos: 0, max: 20, vence: '', nota: 'Invitación de ' + c.nombre, refDe: c.id });
    const mios = S.clients(tid).filter(x => x.invitadoPor === c.id); const vinieron = mios.filter(x => S.bookings(tid).some(b => b.cid === x.id && b.estado === 'completada'));
    const texto = `Ven a ${t.nombre} 💈✨ Reserva con mi link y te regalan ${regalo}. Cuando vengas, yo también gano un sello 😄 👉 ${link}`;
    sheet(`<div class="c"><div class="ic-g">${ic('heart', 30)}</div><h2>Invita a un amigo</h2><p class="mut">Tu amigo recibe <b>${regalo}</b> en su primera cita. Cuando venga, <b>tú ganas ${n} sello${n > 1 ? 's' : ''}</b> en tu tarjeta.</p>
      <a class="btn w" style="margin-top:14px" target="_blank" href="${wa('', texto)}">${ic('wa', 17)} Invitar por WhatsApp</a>
      <div class="xs mut" style="margin-top:14px">O que escanee tu código en persona</div>
      <div class="qr" style="margin:8px auto;border:1px solid var(--line)">${qrSvg(link, 150)}</div><div class="b" style="letter-spacing:.1em">${code}</div>
      ${mios.length ? `<div class="card flat" style="margin-top:14px;text-align:left"><div class="b sm">Amigos que has invitado: ${mios.length}</div>${mios.slice(-5).reverse().map(x => `<div class="li"><div class="g sm">${esc(x.nombre.split(' ')[0])}</div><span class="pill ${vinieron.includes(x) ? 'ok' : ''}">${vinieron.includes(x) ? '+' + n + ' sello' : 'Reservó'}</span></div>`).join('')}</div>` : ''}</div>`);
  }
  function verPro(id) {
    const m = S.member(id); const r = rating(id); const rs = S.reviews(tid).filter(x => x.staffId === id).slice(-4).reverse();
    sheet(`<div class="c">${avatar(m, 'lg r', 'margin:0 auto;width:96px;height:96px;font-size:30px')}<h2 style="margin-top:10px">${esc(m.nombre)}</h2><div class="mut sm">${esc(m.rol)}</div>${r ? `<div style="color:var(--warn);margin-top:4px">★ ${r[0]} <span class="mut sm">· ${r[1]} reseña${r[1] === 1 ? '' : 's'}</span></div>` : ''}</div>
      ${m.bio ? `<p class="c" style="margin:14px 0">${esc(m.bio)}</p>` : ''}
      ${(m.galeria || []).length ? `<div class="grid g3" style="margin-bottom:12px">${m.galeria.map(g => `<div style="aspect-ratio:1;border-radius:14px;background:url(${g}) center/cover"></div>`).join('')}</div>` : ''}
      ${rs.map(x => `<div class="card flat" style="margin-bottom:8px"><div style="color:var(--warn)">${'★'.repeat(x.estrellas)}</div><div class="sm">${esc(x.texto)}</div></div>`).join('')}
      <button class="btn w" id="p-ok" style="margin-top:10px">${ic('cal', 17)} Reservar con ${esc(m.nombre)}</button>`);
    $('#p-ok').onclick = () => { st.staffId = id; closeSheet(); if (st.items.length) hora(); else { $('#svcs')?.scrollIntoView({ behavior: 'smooth' }); toast('Elige tu servicio', 'scissors'); } };
  }
  function membresia(id) {
    const m = (T().membresias || []).find(x => x.id === id); const y = yo();
    sheet(`<div class="c"><div class="ic-g">${ic('star', 30)}</div><h2>${esc(m.nombre)}</h2><div style="font-size:34px;font-weight:800">${S.money(m.precio)}<span class="sm mut">/mes</span></div><p class="mut">${esc(m.incluye)}</p></div>
      <div class="field"><label>Nombre</label><input id="mb-n" value="${esc(y.nombre || '')}"></div><div class="field"><label>WhatsApp</label><input id="mb-t" type="tel" value="${esc(y.telLocal || '')}"></div>
      <button class="btn w" id="mb-ok">${T().demo ? 'Activar con pago mensual' : 'Quiero esta membresía'}</button><p class="xs dim c">${T().demo ? 'Demo: no se cobra.' : 'El negocio te escribe para cobrar el primer mes y activarla. Pagas mes a mes y la dejas cuando quieras.'}</p>`);
    $('#mb-ok').onclick = () => { const n = $('#mb-n').value.trim(), tel = $('#mb-t').value.trim(); if (!n || tel.replace(/\D/g, '').length < 7) return toast('Completa tus datos', 'user');
      localStorage.setItem(yoKey, JSON.stringify({ ...y, nombre: n, tel, telLocal: tel })); const c = S.upsertClient(tid, { nombre: n, tel });
      if (!T().demo) { S.msg(tid, { canal: 'Panel', estado: 'entregado', tipo: 'Quiere membresía', cid: c.id, texto: `${n} (${tel}) quiere la membresía ${m.nombre} de ${S.money(m.precio)}/mes. Escríbele para cobrarla y actívala en su ficha.` }); closeSheet(); return toast('¡Listo! El negocio te escribe para activar tu membresía', 'check'); }
      S.saveClient({ id: c.id, membresia: m.nombre, membresiaDesde: S.ymd(new Date()) });
      S.guardar('sales', { tid, bid: null, cid: c.id, fecha: S.iso(new Date()), sub: m.precio, servicios: m.precio, productos: [], itbms: +(m.precio * S.ITBMS).toFixed(2), propina: 0, total: +(m.precio * (1 + S.ITBMS)).toFixed(2), cobrado: +(m.precio * (1 + S.ITBMS)).toFixed(2), metodo: 'Tarjeta', concepto: 'Membresía ' + m.nombre });
      closeSheet(); confetti(); toast('¡Bienvenido al club!'); };
  }

  /* ================= TARJETA DE FIDELIDAD + WALLET ================= */
  function tarjeta() {
    const c = miCliente(); const t = T(); const meta = t.fidelidad?.meta || 12; const n = c?.sellos || 0;
    const reg = c?.bienvenida ? Math.min(n, t.fidelidad?.regalo ?? 2) : 0;
    sheet(`<div class="tilt">${tarjetaFid(t, { nombre: c ? c.nombre : 'Tu nombre aquí', n: c ? n : 0, regalo: reg, qr: c ? `<div class="c" style="margin-top:14px"><div class="qr" style="padding:8px">${qrSvg('GLOW-FID-' + c.id, 110)}</div><div class="xs" style="opacity:.85;margin-top:6px">Muéstralo en caja para sumar tu sello</div></div>` : '' })}</div>
      ${!c && (t.fidelidad?.regalo ?? 2) > 0 ? `<div class="reg-banner" style="margin-top:12px"><span class="ic-g">${ic('gift', 28)}</span><div class="sm"><b>Te regalamos ${t.fidelidad?.regalo ?? 2} sellos</b> en tu primera reserva desde la app.</div></div>` : ''}
      <p class="xs mut c" style="margin:10px 0 0">Cómo ganas: 1 sello por visita. Al llenarla, tu premio (${esc(t.fidelidad?.premio || 'premio')}) se aplica solo.</p>
      <div id="tj-w" style="margin-top:12px"></div>
      <button class="btn ghost w sm" style="margin-top:10px" data-llenar>${ic('spark', 15)} Ver cómo se siente completarla</button>`);
    const sh = document.querySelector('.sheet'); const parar = animarFid(sh); botonGuardar($('#tj-w'), t, { cid: c?.id });
    $('.sheet [data-llenar]').onclick = () => { const cont = sh.querySelector('.fid').parentElement; llenarFid(cont, t, c ? c.nombre : 'Tu nombre aquí', c ? (c.sellos || 0) : 0); };
  }
  /* ================= ASISTENTE 24/7 ================= */
  function chat() {
    const t = T(); const hist = [['ia', `¡Hola! Soy el asistente virtual de ${esc(t.nombre)} ✨ Pregúntame precios, horarios, ofertas o cómo reservar.`]];
    const norm = x => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const responder = txt => { const s = norm(txt);
      const sv = S.services(tid).find(x => norm(x.nombre).split(/\s+/).some(w => w.length > 3 && s.includes(w)));
      if (/hora|abre|cierra|horario|abierto/.test(s)) return 'Nuestro horario: ' + [1, 2, 3, 4, 5, 6, 0].map(d => `${DIAS[d]} ${(t.horario[d] || []).map(([a, b]) => h12(a) + '–' + h12(b)).join(', ') || 'cerrado'}`).join(' · ');
      if (sv) return `${sv.nombre}: ${precioTxt(sv)}${S.ITBMS ? ` (+${S.IMP})` : ''}, dura ${durL(sv.dur)}. Tócalo en la lista de servicios y elige tu hora`;
      if (/precio|cuanto|cuesta|vale|costo/.test(s)) return 'Algunos precios: ' + S.services(tid).slice(0, 5).map(x => `${x.nombre} ${precioTxt(x)}`).join(' · ') + '. Todos están en la lista de servicios.';
      if (/oferta|promo|descuento|cupon/.test(s)) { const o = S.offers(tid).filter(o => o.activa); return o.length ? 'Ofertas activas: ' + o.map(x => `${x.titulo} (${x.desc})`).join(' · ') : 'Ahora no hay ofertas, pero si invitas a un amigo ambos ganan'; }
      if (/membres|club|mensual/.test(s)) { const m = S.clubOn(t) ? (t.membresias || []).filter(x => x.activa) : []; return m.length ? 'Membresías: ' + m.map(x => `${x.nombre} ${S.money(x.precio)}/mes (${x.incluye})`).join(' · ') : 'Por ahora no tenemos membresías.'; }
      if (/donde|ubicacion|direccion|llegar/.test(s)) return 'Estamos en ' + (suc()?.dir || t.zona) + '. Toca "Cómo llegar" al final de la página.';
      if (/cancel|cambiar|mover|reagend/.test(s)) return 'Puedes cambiar o cancelar en el botón del calendario de arriba (Mis citas). ' + t.politica;
      if (/pago|yappy|tarjeta|efectivo|transfer/.test(s)) return 'Aceptamos Yappy, tarjeta, efectivo y transferencia.' + (t.deposito?.activo ? ` Para apartar pedimos un depósito de ${t.deposito.pct}%.` : '');
      if (/fila|sin cita|walk|ahora/.test(s)) return 'Sí atendemos sin cita: toca "Sin cita" arriba y toma tu turno desde el celular.';
      if (/regalo|gift/.test(s)) return 'Tenemos tarjetas de regalo desde $15. Toca "Regala" en la página';
      if (/hola|buenas|hey|saludos/.test(s)) return '¡Hola! ¿Qué servicio te interesa?';
      return null; };
    const pinta = () => { const m = $('.sheet .msgs'); if (m) { m.innerHTML = hist.map(([k, x]) => `<div class="bub ${k === 'yo' ? 'yo' : 'ia'}">${esc(x)}</div>`).join(''); m.scrollTop = 1e6; } };
    sheet(`<div class="row"><div class="av r" style="--c:var(--grad)">${ic('spark', 20)}</div><div class="g"><div class="b">Asistente de ${esc(t.nombre)}</div><div class="xs mut">Asistente virtual · responde 24/7</div></div></div>
      <div class="msgs" style="margin:14px 0"></div>
      <div class="row wrapx" style="margin-bottom:10px">${['Precios', 'Horario', 'Ofertas', '¿Dónde están?'].map(x => `<button class="chip" data-qq="${x}">${x}</button>`).join('')}</div>
      <div class="row"><input id="c-in" placeholder="Escribe tu pregunta…"><button class="btn" id="c-go">${ic('next', 18)}</button></div>`);
    pinta();
    const enviar = txt => { if (!txt.trim()) return; hist.push(['yo', esc(txt)]); const r = responder(txt); hist.push(['ia', r ? esc(r) : `No estoy seguro Te paso con el equipo: <a href="${wa(t.tel, txt)}" target="_blank"><b>escribir por WhatsApp</b></a>`]); pinta(); $('#c-in').value = ''; };
    $('#c-go').onclick = () => enviar($('#c-in').value); $('#c-in').onkeydown = e => e.key === 'Enter' && enviar(e.target.value);
    $$('.sheet [data-qq]').forEach(b => b.onclick = () => enviar(b.dataset.qq));
  }

  /* ================= EVENTOS ================= */
  el.onclick = e => {
    const a = e.target.closest('[data-promo],[data-ir],[data-cual],[data-a],[data-svc],[data-cat],[data-pro],[data-dia],[data-hora],[data-ex],[data-suc],[data-of],[data-verpro],[data-mem],[data-gal],[data-dz],[data-forma],[data-largo],[data-abono],[data-dom],[data-dzona],[data-xp]'); if (!a) return; vibrar(8);
    if (a.dataset.abono !== undefined) { st.abonar = a.dataset.abono === '1'; a.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === a)); const ab = abonoDe(T(), q().total, yo().tel); const bt = $('#btn-res'); if (bt && ab) bt.innerHTML = st.abonar ? ic('lock', 17) + ' Abonar ' + S.money(ab.monto) + ' y reservar' : ic('check', 18) + ' ' + L('Confirmar reserva'); return; }
    if (a.dataset.dom || a.dataset.dzona !== undefined) { leerRef(); leerDom(); leerFicha(); const g = id => $(id)?.value, nom = g('#f-nom'), tl = g('#f-tel'), nt = g('#f-nota'); if (a.dataset.dom) st.dom.modo = a.dataset.dom; else st.dom.zona = a.dataset.dzona;
      if (st.paso === 2) { st.hora = null; const y2 = scrollY; hora(); scrollTo(0, y2); return; }
      const y = scrollY; confirmar(); scrollTo(0, y); if (nom != null) $('#f-nom').value = nom; if (tl != null) $('#f-tel').value = tl; if (nt != null) $('#f-nota').value = nt; return; }
    if (a.dataset.a === 'estudio') return abrirEstudio();
    if (a.dataset.dz) return verDiseno(a.dataset.dz);
    if (a.dataset.forma || a.dataset.largo) { const k = a.dataset.forma ? 'forma' : 'largo', v = a.dataset[k]; st.ref[k] = st.ref[k] === v ? '' : v; a.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === a && !!st.ref[k])); return; }
    if (a.dataset.ir) return document.getElementById(a.dataset.ir)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (a.dataset.xp) { const [its, pro, dia, h, quien] = a.dataset.xp.split('|'); Object.assign(st, { items: its.split(','), extras: [], staffId: pro || null, fecha: dia, hora: h, asignado: quien }); confirmar(); return scrollTo(0, 0); }
    if (a.dataset.cual) { st.staffId = null; if (st.items.length) return hora(); $('#svcs')?.scrollIntoView({ behavior: 'smooth' }); return toast('Elige tu servicio', 'scissors'); }
    if (a.dataset.svc && S.opcionesDe(a.dataset.svc).length) { const s = S.service(a.dataset.svc), os = S.opcionesDe(s.id).filter(o => !o.oculto), ya = os.find(o => st.items.includes(o.id)), y = scrollY; // varios precios: escoge cuál
      sheet(`<h2>${esc(s.nombre)}</h2><p class="mut sm" style="margin-bottom:12px">${lang === 'en' ? 'Choose one' : '¿Cuál es el tuyo?'}</p>${os.map(o => `<button class="svc ${ya === o ? 'on' : ''}" data-opc="${o.id}" style="width:100%;text-align:left;margin-bottom:8px"><div class="g"><div class="b">${esc(o.op)}</div><div class="xs mut">${durL(o.dur)}</div></div><div class="b">${precioTxt(o)}</div></button>`).join('')}${ya ? `<button class="btn ghost w" data-opc="">Quitar este servicio</button>` : ''}`);
      $$('.sheet [data-opc]').forEach(b => b.onclick = () => { st.items = st.items.filter(i => !os.some(o => o.id === i) && !S.esClase(i)); if (b.dataset.opc) st.items.push(b.dataset.opc); st.hora = null; st.fecha = null; closeSheet(); if (a.dataset.go && b.dataset.opc) return profesional(); inicio(); scrollTo(0, y); }); return; }
    if (a.dataset.go && a.dataset.svc) { if (!st.items.includes(a.dataset.svc)) st.items.push(a.dataset.svc); return profesional(); }
    if (a.dataset.gal) return sheet(`<div class="col">${T().galeria.map(g => `<img src="${g}" style="width:100%;border-radius:18px">`).join('')}</div>`);
    const keep = f => { const y = scrollY; f(); scrollTo(0, y); };
    if (a.dataset.svc) { const i = st.items.indexOf(a.dataset.svc); // una clase se reserva sola: no se mezcla con otros servicios
      if (i >= 0) st.items.splice(i, 1); else if (S.esClase(a.dataset.svc) || S.esClase(st.items[0])) { if (st.items.length) toast(S.esClase(a.dataset.svc) ? 'Las clases se reservan solas' : 'Cambiamos la clase por este servicio', 'cal'); st.items = [a.dataset.svc]; } else st.items.push(a.dataset.svc); st.hora = null; st.fecha = null; return keep(inicio); }
    if (a.dataset.cat !== undefined) { st.cat = a.dataset.cat || null; if (a.classList.contains('svc-mas')) { inicio(); return $('#svcs', el)?.scrollIntoView({ block: 'start' }); } return keep(inicio); }
    if (a.dataset.suc) { st.suc = a.dataset.suc; st.staffId = null; return keep(inicio); }
    if (a.dataset.of) { const o = S.offers(tid).find(x => x.id === a.dataset.of); (o.servicios || []).filter(s => !S.opcionesDe(s).length).forEach(s => !st.items.includes(s) && st.items.push(s)); toast('Oferta agregada', 'gift'); return keep(inicio); }
    if (a.dataset.verpro) return verPro(a.dataset.verpro);
    if (a.dataset.mem) return membresia(a.dataset.mem);
    if (a.dataset.promo) return comprar(a.dataset.promo);
    if (a.dataset.pro !== undefined) { st.staffId = a.dataset.pro || null; st.fecha = null; st.hora = null; return keep(profesional); }
    if (a.dataset.ex) { const i = st.extras.indexOf(a.dataset.ex); i >= 0 ? st.extras.splice(i, 1) : st.extras.push(a.dataset.ex); st.hora = null; return keep(profesional); }
    if (a.dataset.dia) { st.fecha = a.dataset.dia; st.hora = null; return keep(hora); }
    if (a.dataset.hora) { const [h, sid] = a.dataset.hora.split('|'); st.hora = h; st.asignado = sid; return keep(hora); }
    const k = a.dataset.a;
    if (k === 'sig') { if (st.paso === 0) profesional(); else if (st.paso === 1) hora(); else if (st.paso === 2) confirmar(); }
    if (k === 'borrarfirma') { const cv = $('#fi-firma'); if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); if (st.ficha) st.ficha.firma = ''; return; }
    if (k === 'atras') { if (st.paso === 1) inicio(); else if (st.paso === 2) (S.esClase(st.items[0]) ? inicio() : profesional()); else if (st.paso === 3) hora(); }
    if (k === 'reservar') reservar();
    if (k === 'quitadz') { leerRef(); st.diseno = ''; return keep(confirmar); }
    if (k === 'cupon') { const v = $('#f-cup').value.trim().toUpperCase(); if (!v) return; if (S.cuponValido(tid, v)) { st.cupon = v; toast('Cupón aplicado', 'gift'); keep(confirmar); } else toast('Cupón no válido o vencido', 'x'); }
    if (k === 'mis') mis();
    if (k === 'pase' && exts.poner(a.dataset.b)) verPase(a.dataset.b);
    if (k === 'llegue') llegue(a.dataset.b);
    if (k === 'pagarab') pagarPendiente(a.dataset.b);
    if (k === 'ics') { const b = S.booking(a.dataset.b); ics({ titulo: `${T().nombre}: ${b.items.map(i => S.service(i).nombre).join(' + ')}`, inicio: S.parse(b.inicio), dur: b.dur, lugar: suc()?.dir || T().zona }); }
    if (k === 'inicio') { Object.assign(st, { items: [], extras: [], staffId: null, fecha: null, hora: null, diseno: '', ref: {} }); inicio(); }
    if (k === 'scrollsvc') { $('#svcs')?.scrollIntoView({ behavior: 'smooth' }); toast('Elige uno o varios servicios', 'scissors'); }
    if (k === 'lang') { lang = lang === 'es' ? 'en' : 'es'; localStorage.setItem('glow.lang', lang); inicio(); }
    if (k === 'tarjeta') tarjeta();
    if (k === 'mipremio') { const v = S.premiosDe(tid, miCliente()?.id)[0]; if (v) abrirPremio(v); }
    if (k === 'misvch') { const vs = misVch(); if (vs.length === 1) verVch(vs[0].id); else { sheet(`<h2>Tus cupones</h2><div class="col" style="margin-top:12px">${vs.map(v => `<button class="svc" data-v="${v.id}"><div class="g"><div class="b">${esc(S.promo(v.pid)?.titulo || v.titulo || 'Promo')}</div><div class="xs mut">${v.codigo}</div></div>${ic('next')}</button>`).join('')}</div>`); $$('.sheet [data-v]').forEach(x => x.onclick = () => verVch(x.dataset.v)); } }
    if (k === 'llamar') { if (!T().tel || T().demo) { e.preventDefault(); toast(T().demo ? 'Demo: aquí se abre la llamada al negocio' : 'Este negocio no tiene teléfono', 'bell'); } }
    if (k === 'calificar') { const c = miCliente(); const b = c && S.bookings(tid).filter(x => x.cid === c.id && x.estado === 'completada' && !S.reviews(tid).some(r => r.bid === x.id)).sort((a, b) => b.inicio.localeCompare(a.inicio))[0]; if (b) resena(b.id, c); else sheet(`<div class="c"><div style="font-size:44px;color:#F5A623">★★★★★</div><h2>Reseñas verificadas</h2><p class="mut">Para que las estrellas sean reales, solo pueden calificar los clientes que ya vinieron. ${pw('Después de tu cita te llega el enlace por WhatsApp, o lo encuentras en', 'Después de tu cita, califícalo en')} <b>Mis citas</b>.</p><button class="btn w" data-x="1">Entendido</button></div>`), $('.sheet [data-x]') && ($('.sheet [data-x]').onclick = closeSheet); }
    if (k === 'fila') fila(); if (k === 'regalo') regalo(); if (k === 'invita') invita(); if (k === 'chat') chat();
    if (k === 'acomp') return agregarAcomp(); if (k === 'quitaacomp') { const l = acomp(); l.splice(+a.dataset.i, 1); st.acomp = l; const g = ['#f-nom', '#f-tel', '#f-nota'].map(z => $(z)?.value); keep(confirmar); ['#f-nom', '#f-tel', '#f-nota'].forEach((z, i) => { if ($(z) && g[i]) $(z).value = g[i]; }); return; }
    if (k === 'meses') { let mes = (st.fecha || S.ymd(new Date())).slice(0, 7); const ver = () => { sheet(`<h2>${L('¿Cuándo?')}</h2>${calendario({ mes, dia: st.fecha, max: S.ymd(S.addDays(new Date(), 91)), cerrado: cerradoEn(T()) })}`); $$('.sheet [data-cm]').forEach(x => x.onclick = () => { mes = x.dataset.cm; ver(); }); $$('.sheet [data-cd]').forEach(x => x.onclick = () => { st.fecha = x.dataset.cd; st.hora = ''; closeSheet(); hora(); }); }; return ver(); }
    if (k === 'espera') { const y = yo(); sheet(`<h2>Lista de espera</h2><p class="mut sm">${pw('Te avisamos por WhatsApp', 'El negocio te escribe')} si se libera un espacio el ${fechaL(S.parse(st.fecha + 'T00:00'))}.</p><div class="field"><label>Nombre</label><input id="w-n" value="${esc(y.nombre || '')}"></div><div class="field"><label>WhatsApp</label><input id="w-t" type="tel" value="${esc(y.telLocal || '')}"></div><button class="btn w" id="w-ok">Avisarme</button>`);
      $('#w-ok').onclick = () => { S.addWait({ tid, fecha: st.fecha, items: st.items, nombre: $('#w-n').value, tel: $('#w-t').value }); closeSheet(); toast(pw('Listo, te avisamos', 'Listo, quedaste en la lista')); }; }
  };
  const off = S.onChange(() => {
    if (document.querySelector('.sheet .msgs')) return;
    const f = sessionStorage.getItem('glow.fila.' + tid); const sh = document.querySelector('.sheet');
    if (f && sh && sh.textContent.includes('Tu turno')) return fila(f);
    if (sh || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    const y = scrollY; if (st.paso === 2) hora(); else if (st.paso === 0) inicio(); else return; quieto(el); scrollTo(0, y);
  });
  inicio(); revisarPremio();
  /* enlace directo desde el Asistente Glow: servicio + día + hora + profesional ya elegidos */
  const svcQ = qs.get('svc'); if (svcQ && S.service(svcQ)?.tid === tid) { st.items = [svcQ]; if (qs.get('casa') && S.domicilioDe(T())) { domSel(); st.dom.modo = 'casa'; const m = S.member(qs.get('pro')); if (m?.tid === tid) st.staffId = m.id; hora(); } else if (qs.get('dia') && qs.get('hora')) { st.fecha = qs.get('dia'); st.hora = qs.get('hora'); st.asignado = qs.get('pro') || null; st.staffId = null; if (st.asignado && S.libre(tid, st.asignado, st.fecha + 'T' + st.hora, S.service(svcQ).dur)) confirmar(); else hora(); } else profesional(); }
  const promoQ = qs.get('promo'); if (promoQ && S.promo(promoQ)?.tid === tid) setTimeout(() => comprar(promoQ), 500);
  /* regreso de la pasarela: si el pago no pasó, lo decimos claro y se puede reintentar ahí mismo */
  const cita = qs.get('cita'); const bq = cita ? S.bookings(tid).find(x => x.codigo === cita) : null;
  if (qs.get('pago') === 'revisar') sheet(`<div class="c"><h3 style="margin:8px 0 4px">Estamos confirmando tu pago</h3><p class="sm mut" style="margin:0">Tu banco lo aprobó y falta que quede registrado en tu cita. <b>No pagues otra vez.</b> Lo revisamos solos en unos minutos; si no cambia, escríbele al negocio con tu código ${esc(qs.get('cita') || '')}.</p></div><button class="btn w" id="pr-x" style="margin-top:16px">Entendido</button>`), $('#pr-x').onclick = () => closeSheet();
  /* la cita puede no estar en este celular (el pago volvió en otra pestaña): se le pide al servidor con su identificador */
  const pagoNo = bq => {
    const falta = Number(bq.pago?.deposito || 0) - Number(bq.pago?.pagado || 0); const motivo = (qs.get('motivo') || '').slice(0, 140);
    sheet(`<div class="c"><div class="ico" style="margin:0 auto;width:56px;height:56px;border-radius:18px;background:rgba(229,72,77,.12);color:#C2363B;border:0">${ic('x', 26)}</div>
      <h3 style="margin:12px 0 4px">Tu abono no se completó</h3><p class="sm mut" style="margin:0">${esc(CK.motivoBanco(motivo))} No se te cobró nada.</p>
      ${bq.estado === 'pendiente' ? '<p class="xs mut" style="margin-top:8px">Tu hora queda apartada unos minutos mientras pagas.</p>' : ''}</div>
      <button class="btn w" id="ab-re" style="margin-top:16px">${ic('lock', 16)} Intentar de nuevo · ${S.money(falta)}</button><button class="btn ghost w" id="ab-ver" style="margin-top:8px">Ver mi cita</button>`);
    $('#ab-ver').onclick = () => { closeSheet(); verPase(bq.id); };
    $('#ab-re').onclick = async () => { const cuerpo = { tid, bid: bq.id, cita: bq };
      try { await pagarAbono(bq, falta, 'Abono de tu cita', { alCancelar: () => verPase(bq.id), alPagar: nb => verPase(nb.id) }); } catch (e) { toast(e.message, 'x'); } };
  };
  const pagoR = qs.get('pago'), bidQ = qs.get('b');
  if (pagoR === 'no' && cita && PG.abonoReal(T())) { if (bq) pagoNo(bq); else if (bidQ) PG.miCita(tid, { id: bidQ, codigo: cita }, 'ver').then(j => { if (!el.isConnected) return; const x = S.booking(guardaExt(j)); if (Number(x.pago?.deposito || 0) > Number(x.pago?.pagado || 0)) pagoNo(x); else verPase(x.id); }).catch(() => abrirCita(cita, bidQ, false)); }
  else if (cita && pagoR !== 'revisar') abrirCita(cita, bidQ, false);
  if (qs.get('pago') === 'ok') { confetti(); toast('¡Abono recibido! Tu cita quedó apartada', 'check'); }
  if (pagoR === 'no' && !((bq || bidQ) && PG.abonoReal(T()))) toast('El pago no se completó. Puedes intentarlo de nuevo desde Mis citas.', 'x');
  const conf = qs.get('confirmar'); if (conf) abrirCita(conf, qs.get('b'), true);
  const res = qs.get('resena'); if (res) { const b = S.bookings(tid).find(x => x.codigo === res); if (b && b.estado === 'completada' && !S.reviews(tid).some(r => r.bid === b.id)) setTimeout(() => resena(b.id, S.client(b.cid)), 400); }
  return () => { clearInterval(pasa); document.querySelector('.un')?.remove(); document.body.classList.remove('un-on'); off(); el.onclick = null; cv3 && cv3.destruir(); };
}
