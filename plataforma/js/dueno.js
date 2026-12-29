import { OFICIOS, GRUPOS as RAMOS } from './oficios.js';
import * as AV from './avisos.js';
import * as AG from './agendar.js';
import * as CB from './cobro.js';
import { cerradoEn } from './agendar.js';
import * as CT from './citas.js';
import * as S from './store.js';
import * as PG from './pagos.js';
import * as CK from './checkout.js';
import * as WA from './whatsapp.js';
import * as N from './nube.js';
import { canjear as canjearCupon } from './canje.js';
import { $, $$, esc, ic, ini, h12, fechaL, durL, DIAS, MESES, MESES_L, toast, sheet, closeSheet, tilt, setBrand, vibrar, contar, wa, confetti, leerImagen, estrellas, avatar , quieto, pickerEstilos, ESTILOS , tarjetaFid , DISENOS, DISENO_TIPO , premioBanner , celebrarPremio, candado , disenoHtml , pagoSheet } from './ui.js';
import qrcode from '../vendor/qrcode.mjs';
import { FLUJOS, GRUPOS, PARA, VARIABLES, flujo, rellenar } from './flujos.js';
import * as LL from './llamada.js';
import * as AYU from './ayuda.js';
import * as A from './agente.js';
import * as CAP from './capacitacion.js';
import * as Q from './buscar.js';

const BASICO = ['inicio', 'sellos', 'vivo', 'agenda', 'caja', 'clientes', 'catalogo', 'plan', 'ajustes'];
const SECC0 = [['inicio', 'home', 'Inicio'], ['sellos', 'gift', 'Tarjetas de sellos'], ['vivo', 'bolt', 'Día a día'], ['agenda', 'cal', 'Agenda'], ['fila', 'users', 'Fila sin cita'], ['caja', 'cash', 'Caja'], ['clientes', 'heart', 'Clientes'], ['promos', 'gift', 'Ofertas y regalos'], ['marketing', 'spark', 'Marketing'], ['mensajes', 'bell', 'Automatizaciones'], ['asistente', 'spark', 'Asistente IA'], ['catalogo', 'scissors', 'Servicios y productos'], ['equipo', 'user', 'Equipo'], ['reportes', 'chart', 'Reportes'], ['plan', 'store', 'Mi plan Glow'], ['ajustes', 'gear', 'Ajustes']];
/* Cada tipo de negocio ve solo lo suyo y con sus palabras: una cafetería no tiene agenda; una clínica tiene pacientes y tratamientos. */
const SOLO_CITAS = ['agenda', 'fila', 'vivo', 'asistente'];
const secciones = t => SECC0.filter(([k]) => S.conCitas(t) ? k !== 'sellos' || S.conSellos(t) : !SOLO_CITAS.includes(k) && k !== 'sellos' && (k !== 'caja' || S.tiene(t, 'caja'))).map(([k, i, l]) => [k, i, k === 'clientes' ? S.voz(t, 'clientes') : k === 'inicio' && !S.conCitas(t) ? 'Tarjetas' : k === 'catalogo' ? (S.conCitas(t) ? (S.voz(t, 'servicios') === 'Servicios' ? l : S.voz(t, 'servicios')) : 'Menú y productos') : l]);
const GRUPO = { inicio: 'Hoy', clientes: 'Clientes y ventas', catalogo: 'Tu negocio' };
const METODOS = ['Yappy', 'Tarjeta', 'Efectivo', 'Transferencia'];
const AYUDA = nombre => 'https://wa.me/50760029723?text=' + encodeURIComponent(`Hola Glow Soy de ${nombre}, necesito ayuda con mi app.`);

export function render(el, [slug, sec = 'inicio']) {
  const t0 = S.tenant(slug); if (!t0) { location.hash = '#/'; return; }
  const tid = t0.id; const T = () => S.tenant(tid);
  setBrand(t0); document.title = t0.nombre + ' · Panel';
  const key = 'glow.dueno.' + tid;
  const st = { vdia: S.ymd(new Date()), dia: S.ymd(new Date()), q: '', seg: 'todos', tab: 'servicios', ptab: 'vendibles', per: 'mes', suc: 'todas' };
  S.procesarAvisos(tid);

  function gate() {
    const due = S.staff(tid)[0]; let pin = '';
    el.innerHTML = `<main class="wrap c" style="padding-top:60px"><img src="img/glow-logo-dark.png" style="height:30px" alt="Glow"><h1 class="in" style="font-size:30px;margin:26px 0 6px">Panel de ${esc(t0.nombre)}</h1><p class="mut in2">PIN del dueño</p>
      <div class="row" id="pins" style="justify-content:center;gap:14px;margin:18px 0">${[0, 1, 2, 3].map(() => '<i style="width:14px;height:14px;border-radius:50%;border:1.5px solid var(--line2);display:block"></i>').join('')}</div>
      <div class="grid teclado in3" style="max-width:280px;margin:0 auto">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button class="btn ghost" style="min-height:64px;font-size:22px" data-k="${k}">${k}</button>`).join('')}</div>
      ${candado.casilla}
      ${S.tenant(tid)?.demo ? `<p class="xs dim" style="margin-top:16px">Demo: el PIN es ${due.pin}</p>` : `<button class="btn ghost sm" id="pin-olvido" style="margin-top:16px;border:0">¿Olvidaste tu PIN?</button>`}</main>`;
    /* PIN olvidado: el dueño confirma con la contraseña de su cuenta y entra; luego cambia el PIN en Equipo. */
    if ($('#pin-olvido')) $('#pin-olvido').onclick = async () => { const N = await import('./nube.js'); const correo = N.user()?.email; if (!correo) return toast('Entra con el correo de tu cuenta', 'lock');
      if (!N.conClave()) { await N.prepararProveedor(); // la cuenta entra con Google: no tiene contraseña de Glow
        sheet(`<h2>¿Olvidaste tu PIN?</h2><p class="mut sm" style="margin-bottom:14px">Confirma que eres tú con tu cuenta <b>${esc(correo)}</b>. Luego cambias tu PIN en Equipo → ${esc(due.nombre)}.</p><button class="btn w" id="po-g">Confirmar con Google</button>`);
        $('#po-g').onclick = async () => { const b = $('#po-g'); b.disabled = true; try { await N.confirmarProveedor(); candado.ok(key); sessionStorage.setItem(key, 1); closeSheet(); pintar(); toast('Listo. Cambia tu PIN en Equipo', 'check'); } catch (e) { b.disabled = false; if (e.code !== 'auth/popup-closed-by-user') toast(e.code === 'auth/user-mismatch' ? 'Esa es otra cuenta. Escoge ' + correo : 'No se pudo confirmar. Intenta otra vez', 'lock'); } }; return; }
      sheet(`<h2>¿Olvidaste tu PIN?</h2><p class="mut sm">Escribe la contraseña de tu cuenta <b>${esc(correo)}</b> para entrar. Luego cambias tu PIN en Equipo → ${esc(due.nombre)}.</p><div class="field"><label>Contraseña</label><input id="po-c" type="password" autocomplete="current-password"></div><button class="btn w" id="po-ok">Entrar a mi panel</button>`);
      $('#po-ok').onclick = async () => { const b = $('#po-ok'); b.disabled = true; try { await N.entrar(correo, $('#po-c').value); candado.ok(key); sessionStorage.setItem(key, 1); closeSheet(); pintar(); toast('Listo. Cambia tu PIN en Equipo', 'check'); } catch (e) { b.disabled = false; toast(/too-many/.test(e.code || '') ? 'Demasiados intentos. Espera unos minutos.' : 'Contraseña incorrecta', 'lock'); } }; };
    el.onclick = e => { const k = e.target.closest('[data-k]'); if (!k) return; vibrar(10); pin = k.dataset.k === '⌫' ? pin.slice(0, -1) : (pin + k.dataset.k).slice(0, 4);
      $$('#pins i').forEach((d, i) => d.style.background = i < pin.length ? 'var(--brand)' : '');
      if (pin.length === 4) { const bl = candado.bloqueado(key); if (bl) { pin = ''; $$('#pins i').forEach(d => d.style.background = ''); return toast(candado.aviso(bl), 'lock'); } if (due.pin && pin === String(due.pin)) { candado.ok(key); if ($('#pin-fijo')?.checked) candado.recordar(key, due.pin); sessionStorage.setItem(key, 1); pintar(); } else { const b2 = candado.fallo(key); pin = ''; $$('#pins i').forEach(d => d.style.background = ''); toast(b2 ? candado.aviso(b2) : 'PIN incorrecto', 'lock'); } } };
  }

  function layout(body) {
    const t = T(); const fila = S.esperaFila(tid).length; const nuevos = S.outbox(tid).filter(m => m.canal === 'Panel' && !m.visto).length;
    el.innerHTML = `
    <aside class="side"><a class="logo" href="#/" style="padding:4px 8px 14px"><span class="${t.adornos !== false ? 'nv-logo' : ''}"><img src="img/glow-logo-dark.png" style="height:24px;display:block" alt="Glow"></span></a>
      <div class="row side-biz">${t.logo ? `<div class="av" style="width:36px;height:36px;background:#fff url(${t.logo}) center/contain no-repeat;border:1px solid var(--line)"></div>` : `<div class="av" style="width:36px;height:36px;font-size:12px">${esc(ini(t.nombre))}</div>`}<div class="g"><div class="b sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.nombre)}</div><div class="xs mut">Plan ${esc(t.plan)}</div></div></div>
      ${secciones(t).filter(([k]) => !t.modoInicio || BASICO.includes(k) || k === sec).map(([k, i, l]) => (GRUPO[k] ? `<div class="side-g">${GRUPO[k]}</div>` : '') + `<a href="#/s/${t.slug}/panel/${k}" class="${sec === k ? 'on' : ''}">${ic(i)}<span class="g">${l}</span>${BLOQ[k] && !S.tiene(t, BLOQ[k]) ? `<span style="opacity:.55">${ic('lock', 14)}</span>` : ''}${k === 'fila' && fila ? `<span class="pill br">${fila}</span>` : ''}${k === 'mensajes' && nuevos ? `<span class="pill br">${nuevos}</span>` : ''}</a>`).join('')}
      ${t.modoInicio ? `<a href="#" data-a="modo" style="color:var(--brand);font-weight:600">${ic('plus')}Ver todo el sistema</a>` : ''}<div class="g" style="min-height:10px"></div><a href="#" data-a="ayuda">${ic('spark')}Ayuda de Glow</a><a href="#/s/${t.slug}" target="_blank">${ic('link')}Ver mi app</a>${S.conCitas(t) ? `<a href="#/s/${t.slug}/recepcion">${ic('bell')}Recepción</a><a href="#/s/${t.slug}/tv" target="_blank">${ic('play')}Pantalla TV</a><a href="#/s/${t.slug}/accesos">${ic('qr')}Accesos y QR</a><a href="#/s/${t.slug}/equipo">${ic('users')}App del equipo</a>` : ''}<a href="#/guia">${ic('book')}Guía</a></aside>
    <div class="main"><button class="bq-b" data-a="buscar" aria-label="Buscar o preguntar">${ic('search', 18)}<span class="g">${innerWidth < 620 ? 'Busca o pregunta algo' : 'Busca un cliente o pregunta: “¿cuánto vendí hoy?”'}</span><kbd>Ctrl K</kbd></button>${S.faltaTarjeta(t) && !['plan', 'inicio'].includes(sec) ? `<button class="avisa" data-a="activarprueba">${ic('lock', 16)}<span class="g">Tu página aún no recibe reservas</span><b>Activar gratis</b></button>` : ''}${S.faltaTarjeta(t) && sec === 'inicio' ? `<div class="card in" style="margin-bottom:14px;border:2px solid var(--brand)"><div class="b">Activa tus 15 días gratis</div><div class="sm mut" style="margin:4px 0 10px">Tu página de reservas se abre a tus clientes cuando verificas tu tarjeta. Hoy no se cobra tu plan: se aparta $1 que se descuenta de tu primer mes, y el cobro llega el día 15. Cancelas cuando quieras.</div><button class="btn" data-a="activarprueba">${ic('lock', 16)} Activar mi prueba</button></div>` : ''}${body}</div>
    <nav class="tabbar mobnav">${(S.conCitas(t) ? [['inicio', 'home', 'Inicio'], ['agenda', 'cal', 'Agenda'], S.conSellos(t) ? ['sellos', 'gift', 'Sellos'] : ['caja', 'cash', 'Caja'], ['clientes', 'heart', S.voz(t, 'clientes')], ['mas', 'gear', 'Más']] : [['inicio', 'gift', 'Tarjetas'], ...(S.tiene(t, 'caja') ? [['caja', 'cash', 'Caja']] : []), ['clientes', 'heart', 'Clientes'], ['mas', 'gear', 'Más']]).map(([k, i, l]) => `<button class="${sec === k || (k === 'mas' && !['inicio', 'agenda', S.conSellos(t) && S.conCitas(t) ? 'sellos' : 'caja', 'clientes'].includes(sec)) ? 'on' : ''}" data-nav="${k}">${ic(i)}${l}</button>`).join('')}</nav>`;
    if (!document.body.classList.contains('pn')) document.body.classList.add('pn');
    tilt(el); contar(el);
  }
  const buscador = () => Q.abrir(tid, { secc: secciones(T()), ir: k => { location.hash = `#/s/${T().slug}/panel/${k}`; }, cita, ficha, nueva,
    acciones: [['Nueva cita', 'plus', () => nueva(), 'agendar reservar'], ['Cobrar', 'cash', () => cobrar(null), 'venta pago caja'], ['Nuevo cliente', 'user', () => editCliente(), 'agregar'], ['Anotar un gasto', 'wallet', () => gasto(), 'compra'], ['Compartir mi link', 'link', () => compartir(), 'enlace qr instagram']] });
  const atajo = e => { if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && sessionStorage.getItem(key)) { e.preventDefault(); buscador(); } };
  document.addEventListener('keydown', atajo);
  const head = (tit, sub = '', der = '') => `<div class="row sp wrapx in" style="margin:6px 0 18px;gap:12px"><div><h1 style="font-size:30px">${tit}</h1>${sub ? `<div class="mut sm" style="margin-top:4px">${sub}</div>` : ''}</div><div class="row wrapx">${der}</div></div>`;
  const tabs = (lista, act, attr) => `<div class="seg in" style="margin-bottom:16px;flex-wrap:wrap">${lista.map(([k, l]) => `<button class="${act === k ? 'on' : ''}" data-${attr}="${k}">${l}</button>`).join('')}</div>`;
  const cuenta = arr => Object.entries(arr.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);
  const csv = (nombre, filas) => { const txt = filas.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv' })); a.download = nombre + '.csv'; a.click(); toast('Archivo descargado', 'copy'); };

  /* ================= DÍA A DÍA (en vivo hoy, y cualquier día anterior) ================= */
  function eventosDel(d) {
    const ev = []; const add = (t, ic0, col, tit, sub, monto = 0, ref = '') => ev.push({ t, ic: ic0, col, tit, sub, monto, ref });
    const nom = cid => esc(S.client(cid)?.nombre || 'Cliente'); const pro = id => esc(S.member(id)?.nombre || '');
    const svc = b => esc(b.items.map(i => S.service(i)?.nombre).filter(Boolean).join(' + '));
    S.sales(tid).filter(v => v.fecha.startsWith(d)).forEach(v => add(v.fecha, 'cash', 'ok', `Cobro de ${S.money(v.cobrado)}`, `${nom(v.cid)} · ${esc(v.metodo)}${v.staffId ? ' · con ' + pro(v.staffId) : ''}${v.propina ? ' · propina ' + S.money(v.propina) : ''}`, v.cobrado, v.bid ? 'b:' + v.bid : ''));
    S.bookings(tid).forEach(b => {
      if (b.creado?.startsWith(d) && b.creado.slice(11, 16) !== '00:00') add(b.creado, 'cal', 'br', b.origen === 'app' ? 'Nueva reserva por la app' : b.origen === 'sin cita' ? 'Cliente sin cita' : 'Cita agendada', `${nom(b.cid)} · ${svc(b)} · ${b.inicio.slice(0, 10) === d ? 'hoy' : b.inicio.slice(8, 10) + '/' + b.inicio.slice(5, 7)} ${h12(b.inicio.slice(11))} con ${pro(b.staffId)}${b.bienvenida ? ' · sellos de regalo' : ''}`, 0, 'b:' + b.id);
      if (!b.inicio.startsWith(d)) return; const ini0 = S.parse(b.inicio);
      if (['llegó', 'en curso', 'completada'].includes(b.estado) && (b.t_llegó || b.estado !== 'completada')) add(b.t_llegó || b.inicio, 'check', 'ok', 'Llegó', `${nom(b.cid)} · cita de ${h12(b.inicio.slice(11))} con ${pro(b.staffId)}`, 0, 'b:' + b.id);
      if (b.estado === 'en curso') add(b.t_en_curso || b['t_en curso'] || b.inicio, 'scissors', 'br', 'En silla ahora', `${nom(b.cid)} · ${svc(b)} con ${pro(b.staffId)}`, 0, 'b:' + b.id);
      if (b.estado === 'no-show') add(b['t_no-show'] || S.iso(new Date(ini0.getTime() + 15 * 60000)), 'x', 'bad', 'No vino', `${nom(b.cid)} · ${h12(b.inicio.slice(11))} con ${pro(b.staffId)}`, 0, 'b:' + b.id);
      if (b.estado === 'cancelada') add(b.t_cancelada || b.inicio, 'x', 'mut', 'Cita cancelada', `${nom(b.cid)} · ${h12(b.inicio.slice(11))}${b.nota ? ' · ' + esc(b.nota) : ''}`, 0, 'b:' + b.id);
    });
    S.vouchers(tid).forEach(v => { if (v.tipo === 'premio') { if (v.creado.startsWith(d)) add(v.creado, 'gift', 'warn', 'Completó su tarjeta', `${nom(v.cid)} ganó: ${esc(v.titulo)} · ${v.codigo}`); if (v.canjeado?.startsWith(d)) add(v.canjeado, 'gift', 'ok', 'Premio reclamado', `${nom(v.cid)} · ${esc(v.titulo)}`); return; } if (v.creado.startsWith(d)) add(v.creado, 'gift', 'br', `Promo vendida · ${S.money(v.precio)}`, `${nom(v.cid)} · ${esc(S.promo(v.pid)?.titulo || v.titulo || '')} · ${v.codigo}`, v.precio); if (v.canjeado?.startsWith(d)) add(v.canjeado, 'qr', 'ok', 'Cupón canjeado', `${nom(v.cid)} · ${esc(S.promo(v.pid)?.titulo || v.titulo || '')}`); });
    S.queue(tid).filter(q => q.creado.startsWith(d)).forEach(q => add(q.creado, 'users', 'warn', `Turno #${q.numero} sin cita`, `${esc(q.nombre)} · ${esc(S.service(q.servicio)?.nombre || '')}${q.staffId ? ' · con ' + pro(q.staffId) : ''}`));
    S.reviews(tid).filter(r => r.fecha?.startsWith(d)).forEach(r => add(r.fecha, 'star', 'warn', `Reseña ${'★'.repeat(r.estrellas)}`, `${nom(r.cid)}: "${esc(r.texto)}"`));
    S.clients(tid).filter(c => c.creado?.startsWith(d)).forEach(c => add(c.creado, 'user', 'br', 'Cliente nuevo', esc(c.nombre)));
    S.giftcards(tid).filter(g => g.creado?.startsWith(d)).forEach(g => add(g.creado, 'gift', 'ok', `Tarjeta de regalo · ${S.money(g.monto)}`, `De ${esc(g.de)} para ${esc(g.para)}`, g.monto));
    const ahora = S.iso(new Date()); return ev.filter(e => e.t <= ahora).sort((a, b) => b.t.localeCompare(a.t));
  }
  function vivo() {
    const t = T(); const hoy = S.ymd(new Date()); const d = st.vdia; const esHoy = d === hoy; const f = S.parse(d + 'T00:00');
    const man = S.ymd(S.addDays(f, 1)); const m = S.metricas(tid, d, man); const sem = S.ymd(S.addDays(f, -7)); const mS = S.metricas(tid, sem, S.ymd(S.addDays(f, -6)));
    const vs = S.sales(tid).filter(v => v.fecha.startsWith(d)); const cob = vs.reduce((a, v) => a + v.cobrado, 0), prop = vs.reduce((a, v) => a + (v.propina || 0), 0);
    const bs = S.bookings(tid).filter(b => b.inicio.startsWith(d) && b.estado !== 'cancelada'); const ns = bs.filter(b => b.estado === 'no-show').length; const nuevos = S.clients(tid).filter(c => c.creado?.startsWith(d)).length;
    const ev = eventosDel(d); const horas = Array.from({ length: 14 }, (_, i) => i + 8); const porH = horas.map(h => vs.filter(v => +v.fecha.slice(11, 13) === h).reduce((a, v) => a + v.sub, 0)); const mxH = Math.max(1, ...porH);
    const hAhora = new Date().getHours();
    const ms = S.staff(tid).map(x => [x, vs.filter(v => v.staffId === x.id).reduce((a, v) => a + v.sub, 0), bs.filter(b => b.staffId === x.id && b.estado === 'completada').length]).sort((a, b) => b[1] - a[1]); const mxM = Math.max(1, ...ms.map(x => x[1]));
    const cmp = (a, b) => { if (!b) return ''; const p = Math.round((a - b) / b * 100); return `<span class="cmp ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span>`; };
    const dias = Array.from({ length: 14 }, (_, i) => S.addDays(new Date(), -i));
    const DS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    layout(`${head(esHoy ? '<span class="live-dot"></span> Hoy en vivo' : 'Así fue el ' + fechaL(f).toLowerCase(), esHoy ? 'Todo lo que pasa en tu negocio, al instante: reservas, llegadas, cobros, promos y reseñas.' : 'Revisa cualquier día: lo que se vendió, quién vino y qué pasó, minuto a minuto.', `<button class="ico" data-vd="-1">${ic('back')}</button><input type="date" id="v-d" value="${d}" max="${hoy}" style="width:auto"><button class="ico" data-vd="1" ${esHoy ? 'disabled style="opacity:.35"' : ''}>${ic('next')}</button>${esHoy ? '' : `<button class="btn sm" data-vd="0">Hoy</button>`}`)}
      <div class="scroll-x dias-v in" style="margin:-6px -16px 14px;padding:2px 16px">${dias.map(x => { const k = S.ymd(x); const tot = S.ventaDia(tid, k); return `<button class="dv ${k === d ? 'on' : ''}" data-vk="${k}"><small>${k === hoy ? 'hoy' : DS[x.getDay()]}</small><b>${x.getDate()}</b><span>${tot ? '$' + Math.round(tot) : '—'}</span></button>`; }).join('')}</div>
      <div class="grid g4 stagger">
        <div class="kpi"><div class="l">Cobrado ${esHoy ? 'hoy' : 'ese día'}</div><div class="v grad-t" data-n="${cob}" data-pre="$" data-dec="2">0</div><div class="xs mut">${esHoy && m.ingresos < mS.ingresos ? `el ${DS[f.getDay()]} pasado: ${S.money(mS.ingresos)}` : cmp(m.ingresos, mS.ingresos) + ` vs el ${DS[f.getDay()]} anterior`}</div></div>
        <div class="kpi"><div class="l">Citas</div><div class="v">${bs.length}</div><div class="xs mut">${m.completadas} atendidas${esHoy ? ' · ' + bs.filter(b => ['confirmada', 'llegó', 'en curso'].includes(b.estado)).length + ' por atender' : ''}</div></div>
        <div class="kpi"><div class="l">Ticket promedio</div><div class="v">${S.money(m.completadas ? m.ingresos / m.completadas : 0)}</div><div class="xs mut">propinas ${S.money(prop)}</div></div>
        <div class="kpi"><div class="l">No vinieron</div><div class="v" style="${ns ? 'color:var(--bad)' : ''}">${ns}</div><div class="xs mut">${nuevos} cliente${nuevos === 1 ? '' : 's'} nuevo${nuevos === 1 ? '' : 's'}</div></div>
      </div>
      <div class="grid rsp" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);margin-top:12px;align-items:start">
        <div class="card flat in2"><div class="row sp"><h3>${esHoy ? 'Lo que está pasando' : 'Lo que pasó'}</h3><span class="pill">${ev.length} movimiento${ev.length === 1 ? '' : 's'}</span></div>
          <div class="feed">${ev.length ? ev.map((e, i) => `<div class="fe ${i === 0 && esHoy ? 'nuevo' : ''}" ${e.ref ? `data-fe="${e.ref}"` : ''}><div class="fe-t">${h12(e.t.slice(11, 16))}</div><div class="fe-i ${e.col}">${ic(e.ic, 16)}</div><div class="g"><div class="b sm">${e.tit}</div><div class="xs mut">${e.sub}</div></div>${e.monto ? `<b class="sm" style="color:var(--ok)">+${S.money(e.monto)}</b>` : ''}</div>`).join('') : `<div class="empty">${esHoy ? 'Todavía no hay movimientos hoy. Aquí verás todo en cuanto pase.' : 'No hubo movimientos ese día.'}</div>`}</div></div>
        <div class="col" style="gap:12px">
          <div class="card flat in3"><h3>Ventas por hora</h3><div class="bars hh" style="height:130px">${horas.map((h, i) => `<div class="bw"><div class="bar ${esHoy && h === hAhora ? 'hoy' : ''}" style="height:${porH[i] / mxH * 100}%;animation-delay:${i * .04}s" title="${S.money(porH[i])}"></div><small>${h > 12 ? h - 12 : h}</small></div>`).join('')}</div><div class="xs mut" style="margin-top:6px">${porH.some(Boolean) ? 'Hora más fuerte: ' + h12(String(horas[porH.indexOf(Math.max(...porH))]) + ':00') : 'Sin ventas'}</div></div>
          <div class="card flat in3"><h3>Tu equipo ${esHoy ? 'hoy' : 'ese día'}</h3>${ms.map(([x, v, n]) => `<div class="li">${avatar(x, 'r', 'width:34px;height:34px;font-size:12px')}<div class="g"><div class="row sp"><span class="b sm">${esc(x.nombre)}</span><b class="sm">${S.money(v)}</b></div><div style="height:6px;border-radius:9px;background:var(--card2);margin-top:5px;overflow:hidden"><div style="height:100%;width:${v / mxM * 100}%;background:${x.color};border-radius:9px;animation:grow 1s var(--ease) both;transform-origin:left"></div></div><div class="xs mut" style="margin-top:3px">${n} atendido${n === 1 ? '' : 's'}</div></div></div>`).join('')}</div>
          <div class="card flat in4"><h3>Por método de pago</h3>${METODOS.map(k => { const v = vs.reduce((a, x) => a + S.porMetodo(x, k), 0); return `<div class="stat-line"><span class="mut">${k}</span><b>${S.money(v)}</b></div>`; }).join('')}</div>
        </div></div>`);
    const di = $('#v-d', el); if (di) di.onchange = () => { if (di.value) { st.vdia = di.value > hoy ? hoy : di.value; vivo(); } };
  }

  /* ================= INICIO ================= */
  /* primeros pasos: guía al dueño nuevo hasta tener su negocio listo */
  function pasos(t) {
    const P = [
      ['Sube tu logo y portada', !!(t.logo || t.portada), 'ajustes'],
      ['Revisa tus servicios y precios', S.services(tid).some(x => x.editado) || !t.modoInicio, 'catalogo'],
      ...(t.demo || !S.daSellos(t) ? [] : [[`Revisa tu premio: ${t.fidelidad?.premio || 'Servicio gratis'} a las ${t.fidelidad?.meta || 12} visitas`, !!t.fidelidad?.revisada, 'ajustes']]),
      ['Agrega a tu equipo con su foto', S.staff(tid).some(m => m.foto), 'equipo'],
      ['Comparte tu link en Instagram y WhatsApp', !!t.compartido, 'compartir'],
      ...(t.plan !== 'Personal' && !t.demo ? [['Conecta tu Yappy para cobrar abonos', !!t.pagos?.yappy, 'yappy']] : []),
      ['Recibe tu primera reserva', S.bookings(tid).some(b => b.origen === 'app'), ''],
    ];
    const hechos = P.filter(x => x[1]).length; if (hechos === P.length && !t.modoInicio) return '';
    return `<div class="card glass in" style="margin-bottom:14px"><div class="row sp wrapx"><div><div class="xs mut">Primeros pasos · ${hechos} de ${P.length}</div><h3 style="margin-top:2px">${hechos === P.length ? '¡Tu negocio está listo!' : 'Deja tu negocio listo en menos de 10 minutos'}</h3></div>${t.modoInicio ? `<button class="btn ghost sm" data-a="modo">Ver todo el sistema</button>` : ''}</div>
      <div class="bar-c"><i style="width:${hechos / P.length * 100}%"></i></div>
      <a class="btn w" href="#/videos" style="margin-top:12px">${ic('play', 15)} Aprende en 8 videos cortos</a>
      <div class="grid g3 rsp" style="margin-top:12px;gap:8px">${P.map(([l, ok, k]) => `<${k ? `a href="${k === 'compartir' || k === 'yappy' ? '#' : `#/s/${t.slug}/panel/${k}`}" ${k === 'compartir' ? 'data-a="compartir"' : k === 'yappy' ? 'data-a="yp"' : ''}` : 'div'} class="row sm" style="gap:8px;text-decoration:none;padding:8px 10px;border-radius:12px;background:var(--surf);border:1px solid var(--line);${ok ? 'opacity:.6' : ''}"><span class="av r" style="width:24px;height:24px;font-size:11px;${ok ? '--c:var(--ok);color:#fff' : '--c:var(--card2)'}">${ok ? ic('check', 13) : ''}</span><span class="g" style="${ok ? 'text-decoration:line-through' : 'font-weight:600'}">${l}</span></${k ? 'a' : 'div'}>`).join('')}</div></div>`;
  }
  /* tu mes contra el mes pasado: ventas acumuladas día a día, proyección y comparación */
  function valorGlow() {
    const v = S.valorMes(tid); if (!v) return '';
    const it = [['cal', v.solas, 'citas se reservaron solas', v.fuera ? `${v.fuera} fuera de horario` : 'sin que nadie contestara'], ['bell', v.rec, 'recordatorios y avisos enviados', v.conf ? `${v.conf} citas confirmadas` : 'menos clientes que no llegan'],
      ['heart', v.nuevos, 'clientes nuevos', v.volvieron ? `${v.volvieron} volvieron por una campaña` : 'entraron por tu link'], ['star', v.resenas, 'reseñas nuevas', 'más confianza en Google'], ['spark', v.horas + ' h', 'que no pasaste en el WhatsApp', 'tiempo para atender']];
    return `<div class="card flat in2" style="margin-top:12px"><div class="row sp wrapx"><div><div class="xs mut">Lo que Glow hizo por ti en ${S.nombreMes(v.mes)}</div><h3 style="margin-top:2px">Tu negocio trabajó solo mientras atendías</h3></div><span class="pill">El día 1 te llega el resumen</span></div>
      <div class="grid rsp" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:12px">${it.map(([i, n, l, d]) => `<div><div class="row" style="gap:8px">${ic(i, 18)}<b style="font-size:22px">${n}</b></div><div class="sm">${l}</div><div class="xs mut">${d}</div></div>`).join('')}</div></div>`;
  }
  /* Clientes que llegaron por Glow, por Google y por el cartel del local. Las visitas las cuenta el servidor. */
  let alcance = null;
  function trajoGlow() {
    const t = T(), mes = S.ymd(new Date()).slice(0, 7), r = S.llegaron(tid, mes), vis = alcance?.['m' + mes.replace('-', '')] || {}, enMapa = t.publico !== false && t.mercado !== false;
    if (alcance === null) { alcance = {}; import('./nube.js').then(N => N.user() ? N.leerPrivado(tid, 'alcance') : null).then(d => { if (d) { alcance = d; const x = $('#trajo'); if (x) x.outerHTML = trajoGlow(); } }).catch(() => {}); }
    const suma = k => r.glow[k] + r.google[k], filas = [...(enMapa ? [['glow', 'Mapa y buscador de Glow'], ['google', 'Google']] : []), ['qr', 'El cartel de tu local']];
    const nada = filas.every(([k]) => !r[k].citas && !r[k].nuevos && !(vis[k] > 0));
    return `<div class="card flat in2" id="trajo" style="margin-top:12px"><div class="row sp wrapx"><div><h3>${enMapa ? 'Clientes que te trajo Glow' : 'Clientes que llegaron por tu cartel'}</h3><div class="xs mut">En ${S.nombreMes(mes)}. Solo cuenta como nuevo quien no estaba en tu lista.</div></div><button class="btn ghost sm" data-a="cartel">${ic('qr', 15)} Imprimir mi cartel</button></div>
      ${enMapa ? `<div class="row" style="align-items:baseline;gap:10px;margin-top:10px"><b style="font-size:38px;line-height:1">${suma('nuevos')}</b><span class="sm">${suma('nuevos') === 1 ? 'cliente nuevo' : 'clientes nuevos'}${suma('ventas') ? ` · ${S.money(suma('ventas'))} en ventas` : ''}</span></div>` : ''}
      ${nada ? `<p class="mut sm" style="margin:12px 0 0">Todavía no hay visitas este mes. Pon tu cartel en la caja y en los espejos para empezar a contar.</p>` : `<table class="t" style="margin-top:10px"><thead><tr><th>De dónde</th><th>Visitas</th><th>${S.conCitas(t) ? 'Reservas' : 'Tarjetas'}</th><th>Nuevos</th></tr></thead><tbody>${filas.map(([k, n]) => `<tr><td>${n}</td><td>${vis[k] || 0}</td><td>${S.conCitas(t) ? r[k].citas : r[k].nuevos}</td><td class="b">${r[k].nuevos}</td></tr>`).join('')}</tbody></table>`}</div>`;
  }
  function mesVsMes() {
    const hoy = new Date(); const d = hoy.getDate(); const y = hoy.getFullYear(), mo = hoy.getMonth();
    const ini = new Date(y, mo, 1), iniP = new Date(y, mo - 1, 1), diasMes = new Date(y, mo + 1, 0).getDate(), diasP = new Date(y, mo, 0).getDate();
    const porDia = (base, n) => { const a = Array(n).fill(0); S.sales(tid).forEach(v => { const f = S.parse(v.fecha); if (f.getFullYear() === base.getFullYear() && f.getMonth() === base.getMonth()) a[f.getDate() - 1] += v.sub; }); return a; };
    const acum = a => a.reduce((o, x, i) => (o.push((o[i - 1] || 0) + x), o), []);
    const A = acum(porDia(ini, diasMes)).slice(0, d), B = acum(porDia(iniP, diasP));
    const ya = A[d - 1] || 0, antes = B[Math.min(d, diasP) - 1] || 0, totP = B[diasP - 1] || 0;
    const pct = antes ? Math.round((ya - antes) / antes * 100) : 0; const proy = d ? ya / d * diasMes : 0;
    const mP = S.metricas(tid, S.ymd(iniP), S.ymd(new Date(y, mo - 1, Math.min(d, diasP) + 1))), mA = S.metricas(tid, S.ymd(ini), S.ymd(S.addDays(hoy, 1)));
    const nuevos = base => S.clients(tid).filter(c => { if (!c.creado) return false; const f = S.parse(c.creado); return f >= base && f < new Date(base.getFullYear(), base.getMonth(), d + 1); }).length;
    const nA = nuevos(ini), nP = nuevos(iniP);
    const W = 640, H = 210, pl = 6, pr = 6, pt = 14, pb = 26, mx = Math.max(1, proy, totP) * 1.08; const X = i => pl + i / 30 * (W - pl - pr), Y = v => pt + (1 - v / mx) * (H - pt - pb);
    const linea = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    const pathA = linea(A), area = pathA + `L${X(A.length - 1).toFixed(1)},${Y(0)}L${X(0)},${Y(0)}Z`;
    const proyL = `M${X(d - 1).toFixed(1)},${Y(ya).toFixed(1)}L${X(diasMes - 1).toFixed(1)},${Y(proy).toFixed(1)}`;
    const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const cmp = (a, b, fmt = x => x) => { if (!a && !b) return '<div class="xs mut">igual que el mes pasado</div>'; const p = b ? Math.round((a - b) / b * 100) : 100; return `<span class="cmp ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span><div class="xs mut">vs ${fmt(b)} el mes pasado</div>`; };
    return `<div class="card flat in2 mvm" style="margin-top:12px"><div class="row sp wrapx" style="align-items:flex-start"><div><div class="xs mut">Tu mes vs el mes pasado · al día ${d}</div><h3 style="font-size:22px;margin-top:2px">${S.money(ya)} en ${MES[mo]} <span class="cmp ${pct >= 0 ? 'up' : 'down'}" style="font-size:14px">${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}%</span></h3><div class="sm mut">A esta fecha de ${MES[(mo + 11) % 12]} llevabas ${S.money(antes)}. ${pct >= 0 ? '¡Vas mejor!' : 'Aún puedes alcanzarlo: lanza una promo o escríbele a tus inactivos.'}</div></div>
      <div class="row" style="gap:14px"><span class="xs row" style="gap:6px"><i class="lg-a"></i>${MES[mo]}</span><span class="xs row" style="gap:6px"><i class="lg-b"></i>${MES[(mo + 11) % 12]}</span><span class="xs row" style="gap:6px"><i class="lg-c"></i>proyección</span></div></div>
      <div class="mvm-wrap"><svg viewBox="0 0 ${W} ${H}" class="mvm-svg" preserveAspectRatio="none"><defs><linearGradient id="mvA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".35"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient><linearGradient id="mvL" x1="0" x2="1"><stop offset="0" stop-color="var(--brand2)"/><stop offset="1" stop-color="var(--brand)"/></linearGradient></defs>
        ${[.25, .5, .75, 1].map(k => `<line x1="${pl}" x2="${W - pr}" y1="${Y(mx / 1.08 * k)}" y2="${Y(mx / 1.08 * k)}" class="gl" vector-effect="non-scaling-stroke"/>`).join('')}
        <path d="${linea(B)}" class="lb" vector-effect="non-scaling-stroke"/><path d="${proyL}" class="lc" vector-effect="non-scaling-stroke"/><path d="${area}" fill="url(#mvA)" class="la-area"/><path d="${pathA}" class="la" pathLength="1"/>

</svg><i class="mvm-dot" style="left:${(X(d - 1) / W * 100).toFixed(1)}%;top:calc(${(Y(ya) / H * 100).toFixed(1)}% * 220 / 238)"></i><div class="mvm-y">${[.25, .5, .75, 1].map(k => `<span style="top:${(Y(mx / 1.08 * k) / H * 100).toFixed(1)}%">${S.money(Math.round(mx / 1.08 * k))}</span>`).join('')}</div><div class="mvm-x">${[1, 8, 15, 22, 29].map(n => `<span style="left:${(X(n - 1) / W * 100).toFixed(1)}%">${n}</span>`).join('')}</div></div>
      <div class="grid g4 mvm-k"><div><div class="xs mut">Proyección del mes</div><div class="b" style="font-size:18px">${S.money(Math.round(proy))}</div><div class="xs mut">${MES[(mo + 11) % 12]} cerró en ${S.money(totP)}</div></div>
        <div><div class="xs mut">Citas atendidas</div><div class="b" style="font-size:18px">${mA.completadas}</div>${cmp(mA.completadas, mP.completadas)}</div>
        <div><div class="xs mut">Clientes nuevos</div><div class="b" style="font-size:18px">${nA}</div>${cmp(nA, nP)}</div>
        <div><div class="xs mut">Ticket promedio</div><div class="b" style="font-size:18px">${S.money(mA.completadas ? ya / mA.completadas : 0)}</div>${cmp(mA.completadas ? ya / mA.completadas : 0, mP.completadas ? antes / mP.completadas : 0, S.money)}</div></div></div>`;
  }
  /* ---------- "Tu día": héroe 3D del inicio ---------- */
  function tuDia(t, hoy) {
    const bs = S.bookings(tid).filter(b => b.inicio.startsWith(hoy) && b.estado !== 'cancelada').sort((a, b) => a.inicio.localeCompare(b.inicio));
    const hechas = bs.filter(b => ['completada', 'no-show'].includes(b.estado)).length, tot = bs.length;
    const ahora = new Date(); const mNow = ahora.getHours() * 60 + ahora.getMinutes();
    const tr = (t.horario || {})[ahora.getDay()] || []; const a0 = tr.length ? Math.min(...tr.map(x => S.toMin(x[0]))) : 540, a1 = tr.length ? Math.max(...tr.map(x => S.toMin(x[1]))) : 1140;
    const pos = m => Math.max(0, Math.min(100, (m - a0) / Math.max(1, a1 - a0) * 100));
    const prox = bs.find(b => !['completada', 'no-show'].includes(b.estado) && S.toMin(b.inicio.slice(11, 16)) >= mNow - 10);
    const falta = prox ? S.toMin(prox.inicio.slice(11, 16)) - mNow : 0;
    const vendido = S.sales(tid).filter(v => v.fecha.startsWith(hoy)).reduce((a, v) => a + v.cobrado, 0); // lo mismo que dice Caja
    const p = tot ? hechas / tot : 0, R = 46, C = 2 * Math.PI * R;
    const svc = b => (b.items || []).map(i => S.service(i)?.nombre).filter(Boolean).join(' + ');
    return `<div class="dia3 tilt in" style="--pc:${p}">
      <div class="d3-glow"></div>
      <div class="d3-ring pop"><svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="${R}" class="bg"/><circle cx="55" cy="55" r="${R}" class="fg" style="stroke-dasharray:${C.toFixed(1)};--off:${(C * (1 - p)).toFixed(1)}"/></svg>
        <div><b data-n="${hechas}">0</b><span>${tot ? `de ${tot} citas` : 'citas hoy'}</span></div></div>
      <div class="d3-mid pop">
        <div class="d3-k">${prox ? (falta <= 0 ? 'Ahora mismo' : falta < 60 ? `Próxima cita en ${falta} min` : `Próxima cita a las ${h12(prox.inicio.slice(11, 16))}`) : tot ? 'Ya no quedan citas hoy' : 'Hoy no hay citas todavía'}</div>
        <div class="d3-n">${prox ? esc(S.client(prox.cid)?.nombre || 'Cliente') : tot ? '¡Buen trabajo hoy!' : 'Comparte tu link'}</div>
        <div class="d3-s">${prox ? `${esc(svc(prox))} · con ${esc((S.member(prox.staffId)?.nombre || '').split(' ')[0])}` : ''}</div>
        <div class="d3-line" aria-label="Citas de hoy en la línea de tiempo"><i class="now" style="left:${pos(mNow)}%"></i>${bs.map(b => `<b class="${b.estado === 'completada' ? 'ok' : b.estado === 'no-show' ? 'no' : ''}" style="left:${pos(S.toMin(b.inicio.slice(11, 16)))}%" title="${h12(b.inicio.slice(11, 16))} · ${esc(S.client(b.cid)?.nombre || '')}"></b>`).join('')}</div>
        <div class="d3-h"><span>${h12(S.fromMin(a0))}</span><span>${h12(S.fromMin(a1))}</span></div>
      </div>
      <div class="d3-r pop"><span>Cobrado hoy</span><b data-n="${vendido}" data-pre="$" data-dec="2">$0</b><a class="btn sm" href="#/s/${t.slug}/panel/caja">${ic('cash', 15)} Cobrar</a></div>
    </div>`;
  }

  function inicio() {
    const t = T(); const hoy = S.ymd(new Date()), man = S.ymd(S.addDays(new Date(), 1));
    const mh = S.metricas(tid, hoy, man); const mes = hoy.slice(0, 7) + '-01';
    const mm = S.metricas(tid, mes, man); const sem = S.metricas(tid, S.ymd(S.addDays(new Date(), -6)), man);
    const dias = Array.from({ length: 14 }, (_, i) => S.addDays(new Date(), i - 13)); const ing = dias.map(d => S.ventaDia(tid, S.ymd(d))); const mx = Math.max(1, ...ing);
    const pend = S.activas(tid).filter(b => b.inicio.startsWith(hoy) && !['completada', 'no-show'].includes(b.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const llegaron = pend.filter(b => b.estado === 'llegó');
    const nuevas = S.bookings(tid).filter(b => b.origen === 'app').sort((a, b) => b.creado.localeCompare(a.creado)).slice(0, 5);
    const topS = cuenta(S.bookings(tid).filter(b => b.inicio >= mes && b.estado === 'completada').flatMap(b => b.items)).slice(0, 5);
    const topM = S.staff(tid).map(m => [m, S.sales(tid).filter(v => v.staffId === m.id && v.fecha >= mes).reduce((a, v) => a + v.sub, 0)]).sort((a, b) => b[1] - a[1]);
    const gastos = S.expenses(tid).filter(x => x.fecha >= mes).reduce((a, x) => a + x.monto, 0);
    const bajo = S.products(tid).filter(p => p.stock <= (p.minimo || 0));
    const rt = S.reviews(tid); const prom = rt.length ? rt.reduce((a, r) => a + r.estrellas, 0) / rt.length : 0;
    const ahoraI = S.iso(new Date()), pasado = S.ymd(S.addDays(new Date(), 2)); const riesgoH = S.activas(tid).filter(b => b.inicio >= ahoraI && b.inicio < pasado && S.riesgo(b)?.nivel === 'alto');
    const dMan = S.addDays(new Date(), 1); const ocMan = S.metricas(tid, S.ymd(dMan), S.ymd(S.addDays(dMan, 1))); const mananaFlojo = (t.horario?.[dMan.getDay()] || []).length && ocMan.ocupacion < 0.4;
    const h = new Date().getHours(); const sal = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const alertas = [
      llegaron.length && [`${llegaron.length} cliente${llegaron.length > 1 ? 's' : ''} ya llegó`, llegaron.map(b => S.client(b.cid)?.nombre.split(' ')[0]).join(', '), 'agenda'],
      S.premiosPendientes(tid).length && [`${S.premiosPendientes(tid).length} premio${S.premiosPendientes(tid).length > 1 ? 's' : ''} por reclamar`, S.premiosPendientes(tid).map(v => S.client(v.cid)?.nombre.split(' ')[0]).join(', ') + ': ya pueden pedirlo', 'clientes'],
      S.esperaFila(tid).length && [`${S.esperaFila(tid).length} en la fila sin cita`, 'Asígnales un profesional', 'fila'],
      bajo.length && [`${bajo.length} producto${bajo.length > 1 ? 's' : ''} por agotarse`, bajo.map(p => p.nombre).join(', '), 'catalogo'],
      S.waitlist(tid).length && [`${S.waitlist(tid).length} en lista de espera`, 'Avísales si se libera un espacio', 'marketing'],
      riesgoH.length && [`${riesgoH.length} cita${riesgoH.length > 1 ? 's' : ''} con riesgo de que no lleguen`, riesgoH.slice(0, 3).map(b => `${S.client(b.cid)?.nombre.split(' ')[0]} (${S.riesgo(b).motivo})`).join(', ') + ' · escríbeles para confirmar', 'agenda'],
      mananaFlojo && S.clients(tid).length >= 10 && [`Mañana vas al ${Math.round(ocMan.ocupacion * 100)}%`, 'Manda la campaña «Llena tu día flojo» a tus clientes', 'marketing'],
    ].filter(Boolean);
    layout(`${head(`${sal}`, fechaL(new Date()) + ' · ' + esc(t.nombre), `<a class="btn ghost sm" href="#/s/${t.slug}/panel/vivo"><span class="live-dot"></span> En vivo</a><a class="btn ghost sm" href="#/s/${t.slug}" target="_blank">${ic('link', 16)} Mi app</a><button class="btn sm" data-a="compartir">${ic('qr', 16)} Compartir</button>`)}
      ${t.adornos !== false && window.GlowTemporada?.modo ? window.GlowTemporada.tarjeta(esc(t.nombre), cerradoEn(t)(`${new Date().getFullYear()}-12-25`), `#/s/${t.slug}/panel/ajustes`) : ''}
      ${tuDia(t, hoy)}
      ${pasos(t)}
      ${AV.tarjeta(t, 'panel')}
      ${alertas.length ? `<div class="scroll-x in" style="margin:0 -16px 12px;padding:2px 16px 4px">${alertas.map(([a, b, s]) => `<a class="card flat" href="#/s/${t.slug}/panel/${s}" style="min-width:240px;text-decoration:none"><div class="b sm">${a}</div><div class="xs mut">${esc(b)}</div></a>`).join('')}</div>` : ''}
      <div class="grid g4 stagger">
        <div class="kpi tilt"><div class="l">Vendido hoy${S.sales(tid).some(v => v.itbms) ? ' <span class="xs">(sin ITBMS)</span>' : ''}</div><div class="v pop" data-n="${mh.ingresos}" data-pre="$">0</div><div class="xs mut">${mh.completadas} servicios</div></div>
        <div class="kpi tilt"><div class="l">Citas hoy</div><div class="v pop" data-n="${mh.citas - mh.cancel}">0</div><div class="xs mut">${pend.length} por atender</div></div>
        <div class="kpi tilt"><div class="l">Vendido en el mes</div><div class="v pop grad-t" data-n="${mm.ingresos}" data-pre="$">0</div><div class="xs mut">Ganancia aprox. ${S.money(mm.ingresos - gastos)}</div></div>
        <div class="kpi tilt"><div class="l">Reputación</div><div class="v pop">${rt.length ? prom.toFixed(1) : '—'}</div><div class="xs">${rt.length ? `${estrellas(prom, 13)} <span class="mut">${rt.length}</span>` : '<span class="mut">Aún sin reseñas</span>'}</div></div>
      </div>
      ${mesVsMes()}${trajoGlow()}${valorGlow()}
      <div class="grid rsp" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);margin-top:12px">
        <div class="card flat in2"><div class="row sp"><h3>Ventas · últimos 14 días</h3><span class="pill">${S.money(ing.reduce((a, b) => a + b, 0))}</span></div>
          <div class="bars">${ing.map((v, i) => `<div class="bw" title="${S.money(v)}"><div class="bar ${i === 13 ? 'hoy' : ''}" style="height:${Math.max(2, v / mx * 100)}%;animation-delay:${i * .04}s"></div><small>${dias[i].getDate()}</small></div>`).join('')}</div></div>
        <div class="card flat in3 c"><h3 style="text-align:left">Ocupación · 7 días</h3><div class="ring-kpi" style="--p:${Math.round(sem.ocupacion * 100)};margin:16px auto 8px"><div><div style="font-size:28px;font-weight:700">${Math.round(sem.ocupacion * 100)}%</div><div class="xs mut">de la agenda</div></div></div>
          <p class="xs mut" style="margin:0">${sem.ocupacion < .6 ? 'Hay espacio: lanza una oferta en Marketing → Día flojo.' : 'Agenda sana. Sube precios en tus horas pico.'}</p></div>
      </div>
      <div class="grid g3 rsp" style="margin-top:12px">
        <div class="card flat in3"><div class="row sp"><h3>Por atender hoy</h3><a class="xs mut" href="#/s/${t.slug}/panel/agenda">Agenda →</a></div>${pend.length ? pend.slice(0, 6).map(b => `<div class="li" data-b="${b.id}" style="cursor:pointer"><div style="width:58px" class="b sm">${h12(b.inicio.slice(11))}</div><div class="g"><div class="sm b">${esc(S.client(b.cid)?.nombre)}</div><div class="xs mut">${esc(S.service(b.items[0])?.nombre)} · ${esc(S.member(b.staffId)?.nombre)}</div></div><span class="pill ${b.estado === 'llegó' ? 'ok' : ''}">${b.estado}</span></div>`).join('') : '<div class="empty">Todo atendido</div>'}</div>
        <div class="card flat in4"><h3>Servicios estrella del mes</h3>${topS.map(([sid, n], i) => `<div class="li"><div class="av" style="width:32px;height:32px;font-size:12px">${i + 1}</div><div class="g sm">${esc(S.service(sid)?.nombre)}</div><span class="b sm">${n}</span></div>`).join('')}</div>
        <div class="card flat in4"><h3>Tu equipo este mes</h3>${topM.map(([m, v]) => `<div class="li">${avatar(m, 'r', 'width:34px;height:34px;font-size:12px')}<div class="g"><div class="sm b">${esc(m.nombre)}</div><div style="height:6px;border-radius:9px;background:var(--card2);margin-top:6px;overflow:hidden"><div style="height:100%;width:${topM[0][1] ? v / topM[0][1] * 100 : 0}%;background:${m.color};border-radius:9px;animation:grow 1s both"></div></div></div><span class="b sm">${S.money(v)}</span></div>`).join('')}</div>
      </div>
      <div class="card flat in4" style="margin-top:12px"><div class="row sp"><h3>${ic('bolt', 18)} Reservas desde tu app</h3><span class="pill"><i class="dot"></i> En vivo</span></div>${nuevas.length ? nuevas.map(b => `<div class="li" data-b="${b.id}" style="cursor:pointer"><div class="av r" style="width:34px;height:34px;font-size:12px">${esc(ini(S.client(b.cid)?.nombre))}</div><div class="g"><div class="sm"><b>${esc(S.client(b.cid)?.nombre)}</b> reservó ${esc(S.service(b.items[0])?.nombre)}</div><div class="xs mut">${fechaL(S.parse(b.inicio))} · ${h12(b.inicio.slice(11))}</div></div></div>`).join('') : '<p class="mut sm">Cuando tus clientes reserven por tu link, aparecen aquí al instante.</p>'}</div>`);
  }

  /* ================= AGENDA ================= */
  function agenda() {
    const t = T(); const sucs = t.sucursales || []; const ms = S.staff(tid).filter(m => st.suc === 'todas' || (m.sucursal || 'principal') === st.suc); const f = S.parse(st.dia + 'T00:00');
    const hs = Object.values(t.horario).flat(); const a0 = Math.min(...hs.map(x => S.toMin(x[0])), 540), a1 = Math.max(...hs.map(x => S.toMin(x[1])), 1140);
    const H = 64 / 30; const bs = S.bookings(tid).filter(b => b.inicio.startsWith(st.dia) && b.estado !== 'cancelada'); const filas = (a1 - a0) / 30;
    const cierre = (t.cierres || []).find(c => c.fecha === st.dia); const lista = localStorage.getItem('glow.agv') === 'lista';
    layout(`${head('Agenda', `${fechaL(f)} · ${bs.length} citas${cierre ? ' · ' + esc(cierre.motivo) : ''}`, `<div class="ag-dia"><button class="ico" data-dd="-1" aria-label="Día anterior">${ic('back')}</button><input type="date" value="${st.dia}" data-fecha aria-label="Escoger día"><button class="ico" data-dd="1" aria-label="Día siguiente">${ic('next')}</button><button class="btn ghost sm" data-dd="0">Hoy</button></div>
      <div class="ag-acc">${sucs.length > 1 ? `<select data-sucsel aria-label="Sucursal"><option value="todas">Todas las sucursales</option>${sucs.map(s => `<option value="${s.id}" ${st.suc === s.id ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}</select>` : ''}<div class="seg ag-v" role="group" aria-label="Cómo ver el día"><button class="${lista ? '' : 'on'}" data-agv="cols">Horario</button><button class="${lista ? 'on' : ''}" data-agv="lista">Lista</button></div><button class="btn ghost sm" data-a="bloquear">${ic('lock', 15)} Bloquear</button><button class="btn sm" data-a="nueva">${ic('plus', 16)} Cita</button></div>`)}
      ${lista ? listaDia(bs, ms) : `
      <div class="agenda in2" id="ag" style="--n:${ms.length}">
        <div class="hcol"><div class="hd" style="height:56px"></div>${Array.from({ length: filas }, (_, i) => `<div class="hl">${(a0 + i * 30) % 60 === 0 ? h12(S.fromMin(a0 + i * 30)).replace(':00', '') : ''}</div>`).join('')}</div>
        ${ms.map(m => `<div style="position:relative" data-col="${m.id}"><div class="hd" style="height:56px">${avatar(m, 'r', 'width:30px;height:30px;font-size:11px')}<div><div>${esc(m.nombre)}</div><div class="xs mut" style="font-weight:400">${bs.filter(b => b.staffId === m.id).length} citas</div></div></div>
          <div style="position:relative" class="colb">${Array.from({ length: filas }, (_, i) => `<div class="cell" data-slot="${m.id}|${S.fromMin(a0 + i * 30)}"></div>`).join('')}
          ${(m.bloqueos || []).filter(x => x.fecha === st.dia).map(x => `<div class="ev" style="top:${(S.toMin(x.desde) - a0) * H}px;height:${(S.toMin(x.hasta) - S.toMin(x.desde)) * H}px;left:4px;right:4px;--c:repeating-linear-gradient(45deg,#F1F0EC,#F1F0EC 6px,#fff 6px,#fff 12px);color:var(--mut);cursor:default;border:1px dashed var(--line2)">${esc(x.motivo || 'Bloqueado')}</div>`).join('')}
          ${bs.filter(b => b.staffId === m.id).map(b => `<div class="ev ${b.dur * H < 46 ? 'corta' : ''} ${b.estado === 'completada' ? 'done' : ''} ${b.estado === 'no-show' ? 'ns' : ''}" data-b="${b.id}" style="top:${(S.toMin(b.inicio.slice(11)) - a0) * H}px;height:${b.dur * H - 3}px;left:4px;right:4px;--c:linear-gradient(135deg,color-mix(in srgb,${m.color} 22%,#fff),color-mix(in srgb,${m.color} 12%,#fff));border-left:4px solid ${m.color}"><b>${b.estado === 'llegó' ? '' : ''}${S.riesgo(b) ? `<span title="Riesgo de que no llegue: ${esc(S.riesgo(b).motivo)}">${S.riesgo(b).emoji} </span>` : ''}${esc(S.client(b.cid)?.nombre)}</b>${h12(b.inicio.slice(11))} · ${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')}</div>`).join('')}
          </div></div>`).join('')}
      </div><p class="xs dim" style="margin-top:10px">Toca una cita para cobrar o cambiarla. Toca un espacio vacío para crear una. Para mover una cita de hora o de persona, ${matchMedia('(pointer:coarse)').matches ? 'déjala presionada y arrástrala' : 'arrástrala'}.</p>`}`);
    $$('[data-agv]', el).forEach(x => x.onclick = () => { localStorage.setItem('glow.agv', x.dataset.agv); agenda(); });
    if (st.dia === S.ymd(new Date())) { const n = new Date(); const mm = n.getHours() * 60 + n.getMinutes(); if (mm > a0 && mm < a1) $$('.colb', el).forEach(c => { const d = document.createElement('div'); d.className = 'now'; d.style.top = (mm - a0) * H + 'px'; c.append(d); }); const ag = $('#ag', el); if (ag && mm > a0 && mm < a1) ag.scrollTop = agTop?.dia === st.dia ? agTop.y : Math.max(0, (mm - a0 - 45) * H); }
    const ag = $('#ag', el); if (ag) { if (agTop?.dia === st.dia) { ag.scrollTop = agTop.y; ag.scrollLeft = agTop.x; } ag.onscroll = () => { agTop = { dia: st.dia, y: ag.scrollTop, x: ag.scrollLeft }; }; arrastrar(a0, H); }
    $('[data-fecha]', el).onchange = e => { st.dia = e.target.value; agenda(); };
    const ss = $('[data-sucsel]', el); if (ss) ss.onchange = e => { st.suc = e.target.value; agenda(); };
  }
  let agTop = null; // al cobrar o mover una cita, la agenda se queda donde estaba
  /* El día en lista: una cita por renglón, en orden, para el celular de recepción. */
  function listaDia(bs, ms) {
    const ids = new Set(ms.map(m => m.id)), l = bs.filter(b => ids.has(b.staffId) || !S.member(b.staffId)).sort((a, b) => a.inicio.localeCompare(b.inicio)), ya = S.iso(new Date());
    if (!l.length) return `<div class="card flat c in2" style="padding:34px 20px"><h3>No hay citas este día</h3><p class="mut sm" style="margin:6px 0 14px">Agenda una o mira otro día.</p><button class="btn sm" data-a="nueva">${ic('plus', 16)} Cita</button></div>`;
    const EST = { completada: ['Cobrada', 'ok'], 'no-show': ['No vino', 'no'], 'llegó': ['Ya llegó', 'ok'], 'en curso': ['En curso', 'va'], pendiente: ['Por aprobar', 'va'] }; let paso = false;
    return `<div class="card flat pad0 in2 agl">${l.map(b => { const m = S.member(b.staffId), e = EST[b.estado], linea = !paso && b.inicio >= ya && st.dia === ya.slice(0, 10) ? (paso = true, '<div class="agl-ya"><span>Ahora</span></div>') : '';
      return `${linea}<button class="agl-f ${['completada', 'no-show'].includes(b.estado) ? 'fin' : ''}" data-b="${b.id}"><span class="agl-h"><b>${h12(b.inicio.slice(11))}</b><small>${durL(b.dur)}</small></span><i style="background:${m?.color || 'var(--line2)'}"></i><span class="g"><b>${esc(S.client(b.cid)?.nombre || 'Cliente')}</b><small>${b.items.map(i => esc(S.service(i)?.nombre || '')).join(' + ')}</small><small>con ${esc(m?.nombre || 'nadie asignado')}</small></span><span class="agl-d"><b>${S.money(b.total)}</b>${e ? `<small class="${e[1]}">${e[0]}</small>` : ''}</span></button>`; }).join('')}</div>`;
  }
  function arrastrar(a0, H) {
    $$('.ev[data-b]', el).forEach(ev => {
      /* Con el dedo hay que dejar la cita presionada; así, deslizar la agenda nunca mueve nada. Y nada se mueve ni se avisa sin confirmarlo. */
      let y0 = null, x0, top0, mov = false, col0, listo = false, reloj = 0;
      const suelta = () => { clearTimeout(reloj); y0 = null; listo = false; mov = false; ev.classList.remove('drag'); ev.style.top = top0 + 'px'; };
      ev.addEventListener('touchmove', e => { if (listo) e.preventDefault(); }, { passive: false });
      ev.oncontextmenu = e => e.preventDefault();
      ev.onpointerdown = e => { if (e.button) return; y0 = e.clientY; x0 = e.clientX; top0 = parseFloat(ev.style.top); mov = false; col0 = ev.closest('[data-col]'); listo = e.pointerType === 'mouse';
        if (!listo) reloj = setTimeout(() => { if (y0 == null) return; listo = true; ev.classList.add('drag'); vibrar(15); }, 380); else ev.setPointerCapture(e.pointerId); };
      ev.onpointermove = e => { if (y0 == null) return; const dy = e.clientY - y0, lejos = Math.abs(dy) > 6 || Math.abs(e.clientX - x0) > 12; if (!listo) { if (lejos) suelta(); return; } if (lejos) mov = true; if (mov) { ev.classList.add('drag'); ev.style.top = Math.max(0, top0 + Math.round(dy / (15 * H)) * 15 * H) + 'px'; } };
      ev.onpointercancel = () => { if (y0 != null) suelta(); };
      ev.onpointerup = e => { if (y0 == null) return; const was = mov, sost = listo && e.pointerType !== 'mouse', y = parseFloat(ev.style.top); clearTimeout(reloj); y0 = null; listo = false; mov = false; ev.classList.remove('drag'); if (!was) return sost ? null : cita(ev.dataset.b);
        const b = S.booking(ev.dataset.b), nueva = a0 + Math.round(y / H / 15) * 15, volver = () => { ev.style.top = top0 + 'px'; };
        const destCol = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest && n.closest('[data-col]')).find(Boolean) || col0; const sid = destCol.dataset.col, ini0 = `${st.dia}T${S.fromMin(nueva)}`;
        if (ini0 === b.inicio && sid === b.staffId) return volver();
        if (['completada', 'no-show'].includes(b.estado)) { volver(); return toast('Esa cita ya terminó', 'x'); }
        if (!S.libre(tid, sid, ini0, b.dur, b.id)) { volver(); return toast('Ese espacio está ocupado o fuera de horario', 'x'); }
        volver(); mover(b, ini0, sid); };
    });
  }
  function mover(b, ini0, sid) {
    const de = S.member(b.staffId)?.nombre || '', a = S.member(sid).nombre, nom = S.client(b.cid)?.nombre || 'Cliente';
    sheet(`<h2>¿Mover esta cita?</h2><div class="card flat" style="margin:14px 0"><div class="b">${esc(nom)}</div><div class="stat-line"><span class="mut">Antes</span><span>${h12(b.inicio.slice(11))} con ${esc(de)}</span></div><div class="stat-line"><span class="mut">Ahora</span><b>${h12(ini0.slice(11))} con ${esc(a)}</b></div></div><button class="btn w" data-mv="1">Mover y avisarle</button><button class="btn ghost w" style="margin-top:8px" data-mv="0">Mover sin avisar</button><button class="btn ghost w" style="margin-top:8px;border:0" data-mv="">Dejarla como estaba</button>`);
    $$('.sheet [data-mv]').forEach(x => x.onclick = () => { closeSheet(); if (!x.dataset.mv) return;
      if (!S.moverCita(b.id, ini0, sid, { avisar: x.dataset.mv === '1' })) return toast('Ese espacio se acaba de ocupar', 'x'); toast(`Movida a ${h12(ini0.slice(11))} · ${a}`, 'cal'); });
  }
  function cita(id) {
    const b = S.booking(id); if (!b) return; const c = S.client(b.cid) || { id: '', nombre: 'Cliente', tel: '' }; const m = S.member(b.staffId) || { nombre: 'profesional que ya no está' }; const t = T();
    const paq = S.cpackages(tid).filter(k => k.cid === c.id && k.restantes > 0);
    sheet(`<div class="row">${avatar(c, 'lg r')}<div class="g"><h2>${esc(c.nombre)}</h2><div class="mut sm">${esc(c.tel)}${c.membresia ? ' · ' + esc(c.membresia) : ''}</div></div><span class="pill ${b.estado === 'llegó' ? 'ok' : ''}">${b.estado}</span></div>
      <div class="card flat" style="margin-top:14px"><div class="b">${fechaL(S.parse(b.inicio))} · ${h12(b.inicio.slice(11))}</div><div class="mut sm">${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')}${(b.extras || []).length ? ' + ' + S.extrasDe(tid).filter(e => b.extras.includes(e.id)).map(e => esc(e.nombre)).join(', ') : ''} · ${durL(b.dur)} · con ${esc(m.nombre)}${b.para ? ` · para <b>${esc(b.para)}</b>` : ''}</div>
        <div class="row sp" style="margin-top:8px"><span class="xs mut">Código ${esc(b.codigo)} · vino de ${esc(b.origen)}${b.cupon ? ' · cupón ' + esc(b.cupon) : ''}</span><span class="b">${S.money(b.total)}</span></div>${b.pago?.pagado ? `<div class="xs" style="color:var(--ok);margin-top:4px">Pagado: ${S.money(b.pago.pagado)} (${esc(b.pago.metodo)})</div>` : ''}${b.nota ? `<div class="sm" style="margin-top:6px">${esc(b.nota)}</div>` : ''}${S.saldoFavor(tid, c.id) > 0 ? `<div class="sm" style="margin-top:6px;color:var(--ok)">Saldo a favor del cliente: ${S.money(S.saldoFavor(tid, c.id))} (abono de una cita que canceló a tiempo)</div>` : ''}${disenoHtml(b, b.diseno && S.diseno(b.diseno.id), 120)}${c.notas ? `<div class="sm" style="margin-top:6px">${esc(c.notas)}</div>` : ''}${paq.length ? `<div class="xs" style="margin-top:6px">Tiene paquete: ${esc(paq[0].nombre)} (${paq[0].restantes} restantes)</div>` : ''}</div>
      ${S.delGrupo(b).length ? `<div class="card flat" style="margin-top:10px"><div class="xs mut">En la misma visita</div>${S.delGrupo(b).map(x => `<div class="sm" style="margin-top:4px">${h12(x.inicio.slice(11))} · ${x.items.map(i => esc(S.service(i)?.nombre)).join(' + ')} con ${esc(S.member(x.staffId)?.nombre || '')}${x.para ? ' · para ' + esc(x.para) : ''} · ${S.money(x.total)}</div>`).join('')}${b.estado !== 'completada' ? '<button class="btn ghost sm" style="margin-top:8px" data-x="grupo">Cancelar toda la visita</button>' : ''}</div>` : ''}
      <div class="grid g2" style="margin-top:12px">
        ${b.estado !== 'completada' ? `<button class="btn" data-x="cobrar">${ic('cash', 17)} Cobrar</button>${b.estado === 'confirmada' ? `<button class="btn ok" data-x="llegó">${ic('check', 17)} Llegó</button>` : `<button class="btn ok" data-x="en curso">${ic('play', 15)} En curso</button>`}` : ''}
        <a class="btn ghost" target="_blank" href="${wa(c.tel, `Hola ${c.nombre.split(' ')[0]} 👋 Te recordamos tu cita en ${t.nombre} el ${fechaL(S.parse(b.inicio))} a las ${h12(b.inicio.slice(11))}. ¿Nos confirmas? ✦`)}">${ic('wa', 17)} Recordar</a>
        ${CT.seMueve(b) ? `<button class="btn ghost" style="grid-column:1/-1" data-x="mover">${ic('cal', 16)} Cambiar día u hora</button>` : ''}<button class="btn ghost" data-x="ficha">${ic('user', 16)} Ficha</button>
        ${b.estado !== 'completada' ? `${b.inicio <= S.iso(new Date()) ? '<button class="btn danger" data-x="no-show">No vino</button>' : ''}<button class="btn danger" data-x="cancelada">${ic('x', 16)} Cancelar</button>` : ''}</div>`);
    $$('[data-x]').forEach(x => x.onclick = () => { const k = x.dataset.x; if (k === 'cobrar') return cobrar(id); if (k === 'mover') return CT.cambiar(tid, id); if (k === 'ficha') return ficha(c.id);
      /* "No vino" y "Cancelar" le escriben al cliente: se piden dos toques para evitar un toque sin querer. */
      if ((k === 'no-show' || k === 'cancelada' || k === 'grupo') && !x.dataset.ok) { x.dataset.ok = 1; x.dataset.txt = x.innerHTML; x.textContent = '¿Seguro? Toca otra vez'; return setTimeout(() => { delete x.dataset.ok; x.innerHTML = x.dataset.txt; }, 3000); }
      if (k === 'grupo') { S.delGrupo(b).filter(x => x.estado !== 'completada').forEach(x => S.estado(x.id, 'cancelada', {}, { silencio: true })); S.estado(id, 'cancelada'); closeSheet(); return toast('Visita cancelada'); }
      S.estado(id, k);
      closeSheet(); toast({ cancelada: 'Cita cancelada', 'no-show': 'Marcada: no vino', 'llegó': 'Llegada registrada', 'en curso': 'En curso' }[k]); });
  }
  const nueva = (pre = {}) => AG.nuevaCita(tid, { d: st.dia, ...pre });

  /* ================= FILA ================= */
  function fila() {
    const t = T(); const hoy = S.ymd(new Date()); const w = S.esperaFila(tid); const at = S.queue(tid).filter(q => q.estado === 'atendiendo' && q.creado.startsWith(hoy)); const listos = S.queue(tid).filter(q => q.estado === 'listo' && q.creado.startsWith(hoy)).length;
    layout(`${head('Fila sin cita', 'Clientes que llegan sin reservar. Cada uno ve su turno en vivo en el celular.', `<a class="btn ghost sm" href="#/s/${t.slug}/tv" target="_blank">${ic('play', 15)} Pantalla TV</a><button class="btn sm" data-a="qadd">${ic('plus', 16)} Agregar a la fila</button>`)}
      <div class="grid g3 stagger"><div class="kpi"><div class="l">Esperando</div><div class="v" data-n="${w.length}">0</div></div><div class="kpi"><div class="l">Atendiendo</div><div class="v" data-n="${at.length}">0</div></div><div class="kpi"><div class="l">Atendidos hoy</div><div class="v" data-n="${listos}">0</div></div></div>
      <div class="grid g2 rsp" style="margin-top:12px"><div class="card flat in2"><h3>En espera</h3>${w.length ? w.map(q => `<div class="li"><div class="av" style="width:44px;height:44px">#${q.numero}</div><div class="g"><div class="b sm">${esc(q.nombre)}</div><div class="xs mut">${esc(S.service(q.servicio)?.nombre || '')} · espera ~${q.min} min</div></div><select data-asig="${q.id}" style="width:auto;padding:8px"><option value="">Asignar…</option>${S.staff(tid).map(m => `<option value="${m.id}">${esc(m.nombre)}</option>`).join('')}</select></div>`).join('') : '<div class="empty">Nadie esperando</div>'}</div>
      <div class="card flat in3"><h3>Atendiendo ahora</h3>${at.length ? at.map(q => `<div class="li"><div class="av" style="width:44px;height:44px">#${q.numero}</div><div class="g"><div class="b sm">${esc(q.nombre)}</div><div class="xs mut">con ${esc(S.member(q.staffId)?.nombre)}</div></div><button class="btn sm" data-qok="${q.id}">Terminar y cobrar</button></div>`).join('') : '<div class="empty">—</div>'}
        <hr><h3>Estado del equipo</h3>${S.staff(tid).map(m => `<div class="li">${avatar(m, 'r', 'width:34px;height:34px;font-size:12px')}<div class="g sm b">${esc(m.nombre)}</div><select data-mest="${m.id}" style="width:auto;padding:8px">${['disponible', 'ocupado', 'almorzando', 'fuera'].map(x => `<option ${m.estadoFila === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>`).join('')}</div></div>`);
    $$('[data-asig]', el).forEach(s => s.onchange = () => { if (!s.value) return; const q = S.queue(tid).find(x => x.id === s.dataset.asig); S.guardar('queue', { id: q.id, estado: 'atendiendo', staffId: s.value }); S.msg(tid, { tipo: 'Turno', texto: `${q.nombre}, ¡es tu turno! Pasa con ${S.member(s.value).nombre}.` }); toast('Cliente avisado: es su turno'); });
    $$('[data-mest]', el).forEach(s => s.onchange = () => S.saveStaff({ id: s.dataset.mest, estadoFila: s.value }));
  }

  /* ================= CAJA ================= */
  function caja() {
    const hoy = S.ymd(new Date()); const vs = S.sales(tid).filter(v => v.fecha.startsWith(hoy));
    const por = S.bookings(tid).filter(b => b.inicio.startsWith(hoy) && ['confirmada', 'llegó', 'en curso'].includes(b.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const met = METODOS.map(k => [k, vs.reduce((a, v) => a + S.porMetodo(v, k), 0)]);
    const tot = vs.reduce((a, v) => a + v.cobrado, 0), sub = vs.reduce((a, v) => a + v.sub, 0), it = vs.reduce((a, v) => a + v.itbms, 0), pr = vs.reduce((a, v) => a + (v.propina || 0), 0);
    const gas = S.expenses(tid).filter(x => x.fecha === hoy);
    layout(`${head('Caja', `Cobros de hoy con ${S.impTxt()}`, `<button class="btn ghost sm" data-a="canjear">${ic('qr', 16)} Canjear cupón</button><button class="btn ghost sm" data-a="venta">${ic('plus', 16)} Venta sin cita</button><button class="btn ghost sm" data-a="gasto">${ic('cash', 16)} Gasto</button><button class="btn sm" data-a="cierre">${ic('check', 16)} Cierre del día</button>`)}
      <div class="grid g4 stagger"><div class="kpi"><div class="l">Cobrado hoy</div><div class="v grad-t" data-n="${tot}" data-pre="$" data-dec="2">0</div></div>${met.slice(0, 3).map(([k, v]) => `<div class="kpi"><div class="l">${k}</div><div class="v" data-n="${v}" data-pre="$" data-dec="2">0</div></div>`).join('')}</div>
      ${tot ? `<div class="card flat in2 split" style="margin-top:12px"><div class="row sp"><h3>Cómo te pagaron hoy</h3><span class="xs mut">${vs.filter(v => !v.anula).length} cobro${vs.filter(v => !v.anula).length === 1 ? '' : 's'}</span></div><div class="sp-bar">${met.filter(([, v]) => v > 0).map(([k, v], i) => `<i class="m${i}" style="--w:${(v / tot * 100).toFixed(1)}%" title="${k} ${S.money(v)}"></i>`).join('')}</div><div class="sp-leg">${met.filter(([, v]) => v > 0).map(([k, v], i) => `<span><b class="m${i}"></b>${k} <strong>${Math.round(v / tot * 100)}%</strong></span>`).join('')}</div></div>` : ''}
      <div class="grid g2 rsp" style="margin-top:12px"><div class="card flat in2"><h3>Por cobrar</h3>${por.length ? por.map(b => `<div class="li"><div style="width:58px" class="b sm">${h12(b.inicio.slice(11))}</div><div class="g"><div class="sm b">${esc(S.client(b.cid)?.nombre)}</div><div class="xs mut">${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')} · ${esc(S.member(b.staffId)?.nombre)}</div></div><button class="btn sm" data-cob="${b.id}">${S.money(b.total * (1 + S.ITBMS) - (b.pago?.pagado || 0))}</button></div>`).join('') : '<div class="empty ok">Todo cobrado por hoy</div>'}</div>
      <div class="card flat in3"><h3>Movimientos de hoy</h3>${vs.length ? vs.slice().reverse().map(v => `<div class="li" data-venta="${v.id}" style="cursor:pointer"><div class="g"><div class="sm b">${esc(v.concepto || S.client(v.cid)?.nombre || 'Venta')}${v.anulada ? ' <span class="pill bad" style="font-size:10px">Devuelta</span>' : v.devuelto ? ' <span class="pill" style="font-size:10px">Devuelta en parte</span>' : ''}</div><div class="xs mut">${v.fecha.slice(11)} · ${esc(v.metodo)}${v.staffId ? ' · ' + esc(S.member(v.staffId)?.nombre || '') : ''}${v.productos?.length ? ' · ' + v.productos.map(p => p.qty + '× ' + esc(p.nombre)).join(', ') : ''}${v.gift ? ' · regalo ' + S.money(v.gift) : ''}${v.paquete ? ' · paquete' : ''}</div></div><span class="b sm" ${v.anula ? 'style="color:var(--bad)"' : ''}>${S.money(v.cobrado)}</span></div>`).join('') : '<div class="empty">Aún no hay cobros hoy</div>'}<button class="btn ghost sm" style="margin-top:8px" data-a="ventasant">Buscar una venta anterior</button>
        ${gas.map(g => `<div class="li"><div class="g sm">${esc(g.concepto)}</div><span class="sm" style="color:var(--bad)">-${S.money(g.monto)}</span></div>`).join('')}
        <hr><div class="stat-line"><span class="mut">Ventas sin ${S.IMP}</span><span>${S.money(sub)}</span></div><div class="stat-line"><span class="mut">${S.impTxt()}</span><span>${S.money(it)}</span></div><div class="stat-line"><span class="mut">Propinas</span><span>${S.money(pr)}</span></div><div class="stat-line"><span class="mut">Transferencias</span><span>${S.money(met[3][1])}</span></div></div></div>`);
  }
  function cobrar(id, cid = null) {
    const b = id ? S.booking(id) : null; const c = b ? S.client(b.cid) : cid ? S.client(cid) : null; let met = 'Yappy'; const prods = {};
    const paq = c ? S.cpackages(tid).filter(k => k.cid === c.id && k.restantes > 0 && b && b.items.includes(k.servicio)) : []; const club = b ? S.conMembresia(b) : null;
    const calc = () => { const d = +$('#c-d').value || 0, p = +$('#c-p').value || 0; const usaPaq = $('#c-pq')?.checked; const usaMb = !usaPaq && $('#c-mb')?.checked; const serv = b ? (usaPaq ? 0 : b.total - (usaMb ? club.cubre + club.desc : 0)) : 0;
      const vp = Object.entries(prods).reduce((a, [pid, q]) => a + S.product(pid).precio * q, 0); const sub = Math.max(0, serv + vp - d); const it = sub * S.ITBMS;
      $('#c-it').textContent = S.money(it); $('#c-pr').textContent = S.money(vp); $('#c-tot').textContent = S.money(sub + it + p - (b?.pago?.pagado || 0)); };
    sheet(`<h2>${b ? 'Cobrar · ' + esc(c?.nombre) : 'Venta sin cita'}</h2>${b ? `<div class="mut sm">${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')} · ${esc(S.member(b.staffId)?.nombre)}</div>` : ''}
      ${!b ? `<div class="field" style="margin-top:12px"><label>Cliente (opcional)</label><input id="c-cli" list="dl-c2" placeholder="Nombre"><datalist id="dl-c2">${S.clients(tid).slice(0, 400).map(x => `<option value="${esc(x.nombre)}">`).join('')}</datalist></div>` : ''}
      <div class="card flat" style="margin-top:12px">${b ? `<div class="stat-line"><span>Servicios</span><span>${S.money(b.total)}</span></div>` : ''}
        ${paq.length ? `<label class="row" style="margin:8px 0;color:var(--txt)"><input type="checkbox" id="c-pq" style="width:auto"> Usar paquete (${paq[0].restantes} restantes)</label>` : ''}
        ${club ? `<label class="row" style="margin:8px 0;color:var(--txt)"><input type="checkbox" id="c-mb" checked style="width:auto"> Usar membresía ${esc(club.m.nombre)}${club.quedan === null ? '' : ` (${club.quedan} restante${club.quedan === 1 ? '' : 's'})`}</label>` : ''}
        <label style="margin-top:10px">Productos</label><div class="row wrapx">${S.products(tid).filter(p => p.stock > 0).map(p => `<button class="chip" data-pr="${p.id}">${esc(p.nombre)} · ${S.money(p.precio)} <b data-q="${p.id}"></b></button>`).join('')}</div>
        <div class="stat-line" style="margin-top:8px"><span>Productos</span><span id="c-pr">$0</span></div>
        <div class="grid g3" style="margin-top:10px"><div class="field"><label>Descuento</label><input id="c-d" type="number" inputmode="decimal" value="0"></div><div class="field"><label>Propina</label><input id="c-p" type="number" inputmode="decimal" value="0"></div><div class="field"><label>Tarjeta regalo</label><input id="c-g" placeholder="Código"></div></div>
        <div class="stat-line"><span>${S.impTxt()}</span><span id="c-it"></span></div>${b?.pago?.pagado ? `<div class="stat-line"><span>Depósito pagado</span><span>-${S.money(b.pago.pagado)}</span></div>` : ''}<div class="row sp" style="margin-top:8px"><span class="b">A cobrar</span><span class="b" style="font-size:26px" id="c-tot"></span></div></div>
      <div class="row wrapx" style="margin:14px 0">${METODOS.map(k => `<button class="chip g ${k === met ? 'on' : ''}" style="justify-content:center" data-met="${k}">${k}</button>`).join('')}</div>${CB.doble(METODOS)}<button class="btn w" id="c-ok">${ic('check', 18)} Cobrado</button>
      <p class="xs dim c" style="margin-top:8px">La factura electrónica se emite con el facturador DGI del negocio.</p>`);
    calc(); CB.monta(); ['#c-d', '#c-p'].forEach(k => $(k).oninput = calc); $('#c-pq') && ($('#c-pq').onchange = calc); $('#c-mb') && ($('#c-mb').onchange = calc);
    $$('[data-pr]').forEach(x => x.onclick = () => { const p = x.dataset.pr; prods[p] = ((prods[p] || 0) + 1) % (Math.min(5, S.product(p).stock) + 1); if (!prods[p]) delete prods[p]; x.classList.toggle('on', !!prods[p]); $(`[data-q="${p}"]`).textContent = prods[p] ? '×' + prods[p] : ''; calc(); });
    $$('[data-met]').forEach(x => x.onclick = () => { met = x.dataset.met; $$('[data-met]').forEach(y => y.classList.toggle('on', y === x)); });
    $('#c-ok').onclick = () => { const dividido = CB.leer(); if (dividido === false) return; const productos = Object.entries(prods).map(([pid, qty]) => ({ pid, qty })); if (!b && !productos.length) return toast('Agrega al menos un producto', 'x');
      let cid2 = null; if (!b && $('#c-cli').value.trim()) cid2 = S.clients(tid).find(x => x.nombre === $('#c-cli').value.trim())?.id || null;
      const r = S.cobrar(id, { metodo: met, dividido, propina: +$('#c-p').value || 0, descuento: +$('#c-d').value || 0, productos, gift: $('#c-g').value.trim(), paquete: $('#c-pq')?.checked ? paq[0].id : '', membresia: !!$('#c-mb')?.checked, tid, cid: cid2 });
      closeSheet(); toast(`Cobrado ${S.money(r.pendiente)}${r.pagoGift ? ' (+' + S.money(r.pagoGift) + ' regalo)' : ''}`); confetti([T().color2, T().color, '#0F1420']); };
  }

  /** Después de anular un cobro equivocado: abre el cobro otra vez. */
  const otraVez = bid => { if (bid) setTimeout(() => cobrar(bid), 350); };
  /* ================= CLIENTES ================= */
  function clientes() {
    const hoy = new Date(); const lim = S.iso(S.addDays(hoy, -45)); const mesC = String(hoy.getMonth() + 1).padStart(2, '0');
    const por = new Map(); // una sola pasada por las citas, aunque haya miles de clientes
    S.bookings(tid).forEach(b => { if (!['completada', 'no-show'].includes(b.estado)) return; let x = por.get(b.cid); if (!x) por.set(b.cid, x = { n: 0, gasto: 0, ult: undefined, ns: 0 }); if (b.estado === 'no-show') return x.ns++; x.n++; x.gasto += b.total; if (!x.ult || b.inicio > x.ult) x.ult = b.inicio; });
    const data = S.clients(tid).map(c => ({ c, n: 0, gasto: 0, ult: undefined, ns: 0, ...(por.get(c.id) || {}) }));
    const segs = { todos: () => true, vip: x => x.n >= 12, inactivos: x => x.ult && x.ult < lim, cumple: x => (x.c.cumple || '').slice(5, 7) === mesC, nuevos: x => x.n <= 1, miembros: x => !!x.c.membresia, plantones: x => x.ns >= 2 };
    const lista = data.filter(segs[st.seg]).filter(x => !st.q || (x.c.nombre + x.c.tel + (x.c.etiquetas || '')).toLowerCase().includes(st.q.toLowerCase())).sort((a, b) => b.gasto - a.gasto);
    layout(`${head(S.voz(T(), 'clientes'), `${data.length} ${S.voz(T(), 'clientes').toLowerCase()} · ${data.filter(segs.inactivos).length} no vuelven hace +45 días`, `${S.repetidos(tid).length ? `<button class="btn ghost sm" data-a="repetidos">${ic('users', 15)} ${S.repetidos(tid).length} repetido${S.repetidos(tid).length > 1 ? 's' : ''}</button>` : ''}<button class="btn ghost sm" data-a="importar">${ic('plus', 15)} Importar lista</button><button class="btn ghost sm" data-a="exportar">${ic('copy', 15)} Exportar</button><button class="btn sm" data-a="ncli">${ic('plus', 16)} Nuevo cliente</button>`)}
      <div class="row in" style="margin-bottom:12px"><div class="g" style="position:relative"><input id="q" placeholder="Buscar por nombre, teléfono o etiqueta" value="${esc(st.q)}" style="padding-left:42px"><span style="position:absolute;left:14px;top:13px;color:var(--mut)">${ic('search', 18)}</span></div></div>
      <div class="scroll-x in2" style="margin:0 0 14px">${[['todos', 'Todos'], ['vip', 'VIP'], ['miembros', 'Miembros'], ['inactivos', 'No vuelven'], ['cumple', 'Cumplen este mes'], ['nuevos', '🆕 Nuevos'], ['plantones', '⚠️ Plantones']].map(([k, l]) => `<button class="chip ${st.seg === k ? 'on' : ''}" data-seg="${k}">${l} · ${data.filter(segs[k]).length}</button>`).join('')}</div>
      <div class="card flat pad0 in3"><table class="t"><thead><tr><th>Cliente</th><th>Visitas</th><th>Gastó</th><th class="hide-m">Última</th><th></th></tr></thead><tbody>
      ${lista.slice(0, 80).map(x => `<tr data-c="${x.c.id}" style="cursor:pointer"><td><div class="row">${avatar(x.c, 'r', 'width:34px;height:34px;font-size:12px')}<div><div class="b">${esc(x.c.nombre)}${x.c.membresia ? '' : ''}</div><div class="xs mut">${esc(x.c.tel)}${x.c.etiquetas ? ' · ' + esc(x.c.etiquetas) : ''}</div></div></div></td><td>${x.n}</td><td>${S.money(x.gasto)}</td><td class="mut hide-m">${x.ult ? Math.round((hoy - S.parse(x.ult)) / 864e5) + ' días' : '—'}</td><td><a class="ico" target="_blank" href="${wa(x.c.tel, `Hola ${x.c.nombre.split(' ')[0]} 👋`)}">${ic('wa', 18)}</a></td></tr>`).join('')}
      </tbody></table>${lista.length ? (lista.length > 80 ? `<p class="xs mut c">Mostrando 80 de ${lista.length}. Usa la búsqueda.</p>` : '') : data.length ? '<div class="empty">Sin resultados</div>' : `<div class="empty">Aquí van a aparecer tus clientes.<br><span class="sm">Trae los que ya tienes y les llegan sus recordatorios desde el primer día.</span><br><button class="btn sm" data-a="importar" style="margin-top:14px">Traer mi lista</button></div>`}</div>`);
    const q = $('#q'); q.oninput = () => { st.q = q.value; const p = q.selectionStart; clientes(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
  }
  function editCliente(id = null) {
    const c = id ? S.client(id) : { nombre: '', tel: '', email: '', cumple: '', notas: '', etiquetas: '' };
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} cliente</h2><div class="field"><label>Nombre</label><input id="e-n" value="${esc(c.nombre)}" autofocus></div><div class="grid g2"><div class="field"><label>WhatsApp</label><input id="e-t" type="tel" value="${esc(c.tel)}"></div><div class="field"><label>Correo</label><input id="e-e" type="email" value="${esc(c.email || '')}"></div></div>
      <div class="grid g2"><div class="field"><label>Cumpleaños</label><input id="e-c" type="date" value="${esc(c.cumple || '')}"></div><div class="field"><label>Etiquetas</label><input id="e-g" value="${esc(c.etiquetas || '')}" placeholder="VIP, alérgica al tinte…"></div></div>
      <div class="field"><label>Notas</label><textarea id="e-o" rows="2">${esc(c.notas || '')}</textarea></div><button class="btn w" id="e-ok">Guardar</button>`);
    $('#e-ok').onclick = () => { const n = $('#e-n').value.trim(); if (!n) return toast('Falta el nombre', 'user');
      const d = { nombre: n, tel: $('#e-t').value.trim(), email: $('#e-e').value.trim(), cumple: $('#e-c').value, etiquetas: $('#e-g').value.trim(), notas: $('#e-o').value };
      if (id) S.saveClient({ id, ...d }); else S.guardar('clients', { tid, ...d, creado: S.iso(new Date()), sellos: 0, premios: 0 }); closeSheet(); toast('Cliente guardado'); };
  }
  function importar() {
    sheet(`<h2>Importar clientes</h2><p class="mut sm">Sube el archivo .csv que exportas de Excel, Google Sheets o de tu app de citas anterior, o pega tu lista: una persona por línea, <b>nombre, teléfono</b> y opcional cumpleaños. Reconocemos solas las columnas de nombre, apellido, teléfono, correo, cumpleaños y notas.</p>
      <input type="file" id="i-f" accept=".csv,.txt,text/csv" style="margin-top:6px"><p class="xs mut" style="margin:6px 0 0">¿Tienes un Excel (.xlsx)? Ábrelo y usa Archivo → Guardar como → CSV.</p>
      <textarea id="i-t" rows="6" style="margin-top:10px" placeholder="María Pérez, 6123-4567&#10;José Ríos, 6987-6543, 12/05/1990"></textarea><div id="i-prev" class="xs mut" style="margin-top:8px"></div><button class="btn w" id="i-ok" style="margin-top:12px">Importar</button>`);
    const dig = x => String(x || '').replace(/\D/g, '').slice(-8);
    const calc = () => { const lista = S.leerClientes($('#i-t').value); const ya = new Set(S.clients(tid).map(c => dig(c.tel))); const nuevos = [], vistos = new Set(); let rep = 0;
      lista.forEach(c => { const d = dig(c.tel); if (ya.has(d) || vistos.has(d)) { rep++; return; } vistos.add(d); nuevos.push(c); }); return { nuevos, rep }; };
    const prev = () => { const r = calc(); $('#i-prev').innerHTML = $('#i-t').value.trim() ? `Se importarán <b>${r.nuevos.length}</b> clientes${r.rep ? ` · ${r.rep} ya estaban o están repetidos` : ''}${r.nuevos[0] ? ` · ej.: ${esc(r.nuevos[0].nombre)}, ${esc(r.nuevos[0].tel)}` : ''}` : ''; $('#i-ok').textContent = r.nuevos.length ? `Importar ${r.nuevos.length} clientes` : 'Importar'; };
    $('#i-t').oninput = prev;
    $('#i-f').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (/\.xlsx?$/i.test(f.name)) return toast('Guarda tu Excel como CSV y súbelo de nuevo', 'x'); $('#i-t').value = await f.text(); prev(); };
    $('#i-ok').onclick = () => { const { nuevos, rep } = calc(); if (!nuevos.length) return toast('No encontramos clientes con nombre y teléfono', 'x');
      S.enLote(() => nuevos.forEach(c => S.guardar('clients', { tid, nombre: c.nombre, tel: c.tel, email: c.email, cumple: c.cumple, notas: c.notas, etiquetas: 'importado', origen: 'importado', creado: S.iso(new Date()), sellos: 0, premios: 0 })));
      closeSheet(); toast(`${nuevos.length} clientes importados${rep ? ` · ${rep} repetidos omitidos` : ''}`, 'check'); clientes(); };
  }
  /* Invita a un amigo: informe de clientes que trajeron otros clientes */
  function invitaPanel(t) {
    const r = S.referidosInfo(tid, 7); const n = Math.max(1, +(t.referidos?.sellos ?? 1)); const pct = +(t.referidos?.pct ?? 10);
    const nodo = (x, d) => `<div style="margin-left:${d ? 18 : 0}px;${d ? 'border-left:2px solid var(--line);padding-left:10px' : ''}"><div class="row" style="gap:8px;margin:6px 0">${avatar(x.c, 'r', 'width:28px;height:28px;font-size:11px')}<span class="sm ${d ? '' : 'b'}">${esc(x.c.nombre.split(' ')[0])}</span>${x.hijos.length ? `<span class="pill br">trajo ${x.hijos.length}</span>` : ''}</div>${x.hijos.map(h => nodo(h, d + 1)).join('')}</div>`;
    return `<div class="card flat"><div class="row sp"><div><div class="b">Invita a un amigo</div><div class="xs mut">En su tarjeta, cada cliente tiene el botón «Invita a un amigo». Su amigo recibe ${pct ? pct + '% y ' : ''}${n} sello; cuando viene, el que invitó gana ${n} sello.</div></div><div class="switch ${t.referidos?.activo !== false ? 'on' : ''}" data-a="refsw"></div></div>
      <div class="grid g3" style="margin-top:12px"><div class="kpi"><div class="l">Nuevos esta semana</div><div class="v">${r.nuevos.length}</div></div><div class="kpi"><div class="l">Traídos en total</div><div class="v">${r.total}</div></div><div class="kpi"><div class="l">Ya vinieron</div><div class="v">${S.clients(tid).filter(c => c.invitadoPor && S.bookings(tid).some(b => b.cid === c.id && b.estado === 'completada')).length}</div></div></div></div>
      <div class="grid g2 rsp" style="margin-top:12px"><div class="card flat"><h3>Clientes nuevos · de dónde vienen</h3><p class="xs mut" style="margin:2px 0 8px">Te llega este informe cada lunes.</p>${r.nuevos.length ? r.nuevos.slice(0, 12).map(x => `<div class="li">${avatar(x.c, 'r', 'width:32px;height:32px;font-size:12px')}<div class="g"><div class="sm b">${esc(x.c.nombre)}</div><div class="xs mut">invitado por ${esc(x.por.nombre.split(' ')[0])}</div></div><span class="pill ${x.vino ? 'ok' : ''}">${x.vino ? 'Ya vino' : 'Reservó'}</span></div>`).join('') : '<div class="empty">Cuando un cliente invite a un amigo, aquí ves quién lo trajo.</div>'}</div>
      <div class="card flat"><h3>Quién te trae más clientes</h3>${r.raices.length ? r.raices.slice(0, 4).map(x => nodo(x, 0)).join('') : '<div class="empty">Aún nadie. Recuérdales el botón de su tarjeta.</div>'}</div></div>`;
  }
  function dosToquesD(btn, txt) { if (btn.dataset.ok) return Date.now() - btn.dataset.ok > 350; /* un doble toque sin querer no cuenta */ const antes = btn.innerHTML; btn.dataset.ok = Date.now(); btn.textContent = txt; setTimeout(() => { if (!btn.dataset.ok) return; delete btn.dataset.ok; btn.innerHTML = antes; }, 6000); return false; }
  /* Conectar Tilopay del negocio: las credenciales se guardan en privado (solo el negocio y el servidor las leen) */
  function conectarPF() {
    const t = T(); const servidor = PG.servidor();
    sheet(`<h2>Conectar Tilopay</h2><p class="mut sm">Así tus clientes abonan con tarjeta (Visa o Mastercard) y el dinero entra directo a tu cuenta de Tilopay. Glow no ve ni guarda tarjetas.</p>
      <div class="card flat sm" style="margin:12px 0"><b>Dónde encuentro mis datos:</b> entra a admin.tilopay.com → <b>Conexión a plataformas</b>. Ahí están la <b>llave de API</b>, el <b>usuario de API</b> y la <b>contraseña de API</b> (no es la contraseña con la que entras a Tilopay). Mientras tu cuenta esté en modo prueba, los cobros son de prueba.</div>
      <div class="field"><label>Llave de API (key)</label><input id="tp-k" autocomplete="off" spellcheck="false"></div>
      <div class="field"><label>Usuario de API</label><input id="tp-u" autocomplete="off" spellcheck="false"></div>
      <div class="field"><label>Contraseña de API</label><input id="tp-p" type="password" autocomplete="new-password"></div>
      <button class="btn w" id="pf-ok">${ic('check', 17)} Probar y guardar</button>
      ${t.pagos?.enLinea ? '<button class="btn ghost w" id="pf-off" style="margin-top:8px">Desconectar</button>' : ''}
      <p class="xs dim c" style="margin-top:10px">${servidor ? 'Probamos tus datos con Tilopay antes de guardarlos.' : 'El servidor de pagos de Glow todavía no está publicado: guardamos tus datos y se activan cuando lo esté.'}</p>`);
    const off = $('#pf-off'); if (off) off.onclick = () => { S.saveTenant({ id: tid, pagos: { ...(T().pagos || {}), enLinea: false } }); closeSheet(); toast('Pagos en línea desconectados'); ajustes(); };
    $('#pf-ok').onclick = async () => {
      const d = { key: $('#tp-k').value.trim(), apiuser: $('#tp-u').value.trim(), password: $('#tp-p').value.trim() };
      if (d.key.length < 6 || d.apiuser.length < 3 || d.password.length < 4) return toast('Pega la llave, el usuario y la contraseña de API completos', 'x');
      const b = $('#pf-ok'); b.textContent = 'Probando con Tilopay…';
      if (servidor) { const r = await PG.probar(d); if (!r.ok) { b.innerHTML = `${ic('check', 17)} Probar y guardar`; return toast('Tilopay no aceptó esos datos: ' + (r.error || 'revísalos'), 'x'); } }
      if (!N.activa()) { b.innerHTML = `${ic('check', 17)} Probar y guardar`; return toast('Primero activa la nube de tu negocio: los datos de pago solo se guardan ahí, cifrados.', 'x'); }
      try { await N.guardarPrivado(tid, 'pagos', { ...d, proveedor: 'tilopay', actualizado: S.iso(new Date()) }); }
      catch (e) { b.innerHTML = `${ic('check', 17)} Probar y guardar`; return toast('No pudimos guardar: ' + e.message, 'x'); }
      S.saveTenant({ id: tid, pagos: { ...(T().pagos || {}), enLinea: true, proveedor: 'tilopay', desde: S.iso(new Date()) } });
      closeSheet(); toast('Listo: tus clientes ya pueden abonar con tarjeta', 'check'); ajustes(); };
  }
  /* Conectar el Yappy Comercial del negocio (Botón de Pago Yappy) en 3 pasos guiados. El ID y la clave van a privado: solo el negocio y el servidor los leen. */
  function conectarYappy() {
    const t = T(); const dom = 'https://somosglowapp.com'; const nombreBtn = (/glow/i.test(t.nombre) ? `Citas ${t.nombre}` : `Citas ${t.nombre} · Glow`).slice(0, 40);
    const esId = v => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim());
    const esClave = v => { const x = v.trim(); if (x.length < 24 || !/^[A-Za-z0-9+/=]+$/.test(x)) return false; try { return atob(x).includes('.'); } catch (e) { return false; } };
    const copiar = (txt, b) => navigator.clipboard?.writeText(txt).then(() => { b.textContent = '✓ Copiado'; setTimeout(() => b.textContent = 'Copiar', 1500); }).catch(() => toast('Mantén presionado para copiar', 'x'));
    const fila = (txt, id) => `<div class="row" style="gap:6px;margin:6px 0 2px"><code style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:8px 10px;border-radius:10px;background:var(--surf);border:1px solid var(--line)">${esc(txt)}</code><button class="btn sm ghost" type="button" data-cp="${id}" style="flex:none">Copiar</button></div>`;
    const paso = (n, titulo, cuerpo) => `<div class="card flat" style="margin-top:10px;padding:14px"><div class="row" style="gap:10px;align-items:flex-start"><span class="av r" style="width:26px;height:26px;flex:none;font-size:13px;background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff">${n}</span><div class="g sm"><b>${titulo}</b><div style="margin-top:6px">${cuerpo}</div></div></div></div>`;
    sheet(`<h2>Conectar Yappy</h2><p class="mut sm" style="margin:4px 0 0">Tus clientes pagan el abono con Yappy y el dinero cae directo en tu Yappy Comercial. Toma 5 minutos y se hace una sola vez.</p>
      ${paso(1, 'Abre tu Yappy Comercial en el navegador', `<span class="mut">Desde la computadora o el navegador del celular (en la app de Yappy no aparece esta opción).</span><a class="btn sm w" href="https://comercial.yappy.com.pa" target="_blank" rel="noopener" style="margin-top:8px;background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff">Abrir Yappy Comercial</a><div class="mut" style="margin-top:8px">Ve a <b>Productos → Botón de Pago → Crear botón de pago</b>.</div>`)}
      ${paso(2, 'Llena el formulario así', `Nombre del botón:${fila(nombreBtn, 'n')}Dirección del sitio web (URL):${fila(dom, 'u')}<div class="mut" style="margin-top:6px">Cuenta: elige la cuenta donde quieres recibir el dinero. Correo: el de tu negocio. Luego toca <b>Generar clave secreta</b>.</div>`)}
      ${paso(3, 'Pega aquí el ID y la clave', `<div class="mut" style="margin-bottom:8px">Cópialos con el iconito azul de Yappy. La clave se muestra una sola vez: no cierres Yappy hasta terminar.</div>
        <div class="field" style="margin:0 0 8px"><label>ID del comercio</label><div class="row" style="gap:6px"><input id="yp-id" class="g" autocomplete="off" spellcheck="false" placeholder="8cca6818-…"><button class="btn sm ghost" type="button" data-pg="yp-id" style="flex:none">Pegar</button></div></div>
        <div class="field" style="margin:0"><label>Clave secreta</label><div class="row" style="gap:6px"><input id="yp-k" class="g" type="password" autocomplete="new-password" spellcheck="false"><button class="btn sm ghost" type="button" data-pg="yp-k" style="flex:none">Pegar</button></div></div>`)}
      <button class="btn w" id="yp-ok" style="margin-top:14px">${ic('check', 17)} Probar y conectar</button>
      ${t.pagos?.yappy ? '<button class="btn ghost w" id="yp-off" style="margin-top:8px">Desconectar Yappy</button>' : ''}
      <p class="xs dim c" style="margin-top:10px">Glow no ve ni toca tu dinero: solo recibe el aviso de Yappy para confirmar la cita.</p>`);
    $$('.sheet [data-cp]').forEach(b => b.onclick = () => copiar(b.dataset.cp === 'u' ? dom : nombreBtn, b));
    /* Pegado inteligente: si pegan la clave en el campo del ID (o al revés), la ponemos donde va */
    const ubicar = (v, donde) => { v = v.trim(); if (esId(v)) $('#yp-id').value = v; else if (esClave(v)) $('#yp-k').value = v; else $('#' + donde).value = v; };
    $$('.sheet [data-pg]').forEach(b => b.onclick = async () => { try { ubicar(await navigator.clipboard.readText(), b.dataset.pg); toast('Pegado', 'check'); } catch (e) { $('#' + b.dataset.pg).focus(); toast('Mantén presionado el campo y toca Pegar', 'x'); } });
    ['yp-id', 'yp-k'].forEach(id => $('#' + id).addEventListener('paste', e => { const v = (e.clipboardData || window.clipboardData)?.getData('text') || ''; if (v) { e.preventDefault(); ubicar(v, id); } }));
    const off = $('#yp-off'); if (off) off.onclick = () => { S.saveTenant({ id: tid, pagos: { ...(T().pagos || {}), yappy: false } }); closeSheet(); toast('Yappy desconectado'); ajustes(); };
    $('#yp-ok').onclick = async () => {
      const d = { merchantId: $('#yp-id').value.trim(), clave: $('#yp-k').value.trim() }; const b = $('#yp-ok');
      if (!esId(d.merchantId)) return toast('Revisa el ID del comercio: cópialo con el iconito azul de Yappy', 'x');
      if (!esClave(d.clave)) return toast('La clave secreta no se ve completa: cópiala de nuevo con el iconito azul', 'x');
      if (!N.activa()) return toast('Primero activa la nube de tu negocio: los datos de cobro solo se guardan ahí.', 'x');
      b.disabled = true; b.textContent = 'Probando con Yappy…';
      const r = await PG.probarYappy(d);
      if (!r.ok) { b.disabled = false; b.innerHTML = `${ic('check', 17)} Probar y conectar`; return toast('Yappy no aceptó esos datos. Revisa que la dirección del botón sea exactamente ' + dom, 'x'); }
      try { await N.guardarPrivado(tid, 'yappy', { ...d, dominio: r.dominio || dom, actualizado: S.iso(new Date()) }); }
      catch (e) { b.disabled = false; b.innerHTML = `${ic('check', 17)} Probar y conectar`; return toast('No pudimos guardar: ' + e.message, 'x'); }
      S.saveTenant({ id: tid, pagos: { ...(T().pagos || {}), yappy: true, yappyDesde: S.iso(new Date()) }, ...(T().deposito?.activo ? {} : { deposito: { ...(T().deposito || {}), activo: true, modo: 'opcional' } }) });
      closeSheet(); confetti(); toast('¡Yappy conectado! Tus clientes ya pueden abonar con Yappy', 'check'); ajustes(); };
  }
  function ficha(cid) {
    const c = S.client(cid); const t = T(); const bs = S.bookings(tid).filter(b => b.cid === cid).sort((a, b) => b.inicio.localeCompare(a.inicio));
    const comp = bs.filter(b => b.estado === 'completada'); const fav = cuenta(comp.flatMap(b => b.items))[0]; const favM = cuenta(comp.map(b => b.staffId))[0];
    const paq = S.cpackages(tid).filter(k => k.cid === cid);
    sheet(`<div class="row">${avatar(c, 'lg r')}<div class="g"><h2>${esc(c.nombre)}${c.membresia ? '' : ''}</h2><div class="mut sm">${esc(c.tel)}${c.creado ? ` · cliente desde ${S.parse(c.creado).toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</div></div><button class="ico" data-ec>${ic('edit')}</button></div>${premioBanner(S.premiosDe(tid, cid))}
      <div class="grid g3" style="margin-top:14px"><div class="kpi"><div class="l">Visitas</div><div class="v">${comp.length}</div></div><div class="kpi"><div class="l">Gastó</div><div class="v">${S.money(comp.reduce((a, b) => a + b.total, 0))}</div></div><div class="kpi"><div class="l">Sellos</div><div class="v">${c.sellos || 0}/${t.fidelidad?.meta || 12}</div></div></div>
      <div class="card flat" style="margin-top:12px">${c.invitadoPor && S.client(c.invitadoPor) ? `<div class="stat-line"><span class="mut">Llegó invitado por</span><span>${esc(S.client(c.invitadoPor).nombre)}</span></div>` : ''}${S.clients(tid).some(x => x.invitadoPor === cid) ? `<div class="stat-line"><span class="mut">Amigos que ha traído</span><span>${S.clients(tid).filter(x => x.invitadoPor === cid).length}</span></div>` : ''}${fav ? `<div class="stat-line"><span class="mut">Servicio favorito</span><span>${esc(S.service(fav[0])?.nombre)}</span></div>` : ''}${favM ? `<div class="stat-line"><span class="mut">Su profesional</span><span>${esc(S.member(favM[0])?.nombre)}</span></div>` : ''}<div class="stat-line"><span class="mut">Plantones</span><span>${bs.filter(b => b.estado === 'no-show').length}</span></div>${c.membresia ? (() => { const s = S.socio(c); return `<div class="stat-line"><span class="mut">Membresía</span><span>${esc(c.membresia)}${s ? (s.quedan === null ? '' : ` · quedan ${s.quedan}`) + (s.vence ? ` · hasta ${esc(S.fechaTxt(s.vence))}` : '') : ' · vencida'}</span></div>`; })() : ''}${paq.map(k => `<div class="stat-line"><span class="mut">${esc(k.nombre)}</span><span>${k.restantes}/${k.total}</span></div>`).join('')}${c.etiquetas ? `<div class="stat-line"><span class="mut">Etiquetas</span><span>${esc(c.etiquetas)}</span></div>` : ''}${c.notas ? `<div class="sm" style="margin-top:8px">${esc(c.notas)}</div>` : ''}</div>
      <div class="grid g3" style="margin-top:12px"><a class="btn ghost sm" target="_blank" href="${wa(c.tel, `Hola ${c.nombre.split(' ')[0]} 👋`)}">${ic('wa', 16)} Escribir</a><button class="btn ghost sm" data-vp>${ic('gift', 15)} Vender paquete</button><button class="btn sm" data-nc>${ic('cal', 15)} Agendar</button></div>
      ${S.clubOn(t) || c.membresia ? `<button class="btn ghost sm w" style="margin-top:8px" data-club>${ic('star', 15)} ${c.membresia ? 'Renovar o quitar membresía' : 'Activar membresía'}</button>` : ''}
      ${c.vetado ? `<div class="card flat sm" style="margin-top:12px;border-color:var(--bad)">No puede reservar solo. Recepción sí lo puede agendar.</div>` : ''}<div class="row wrapx" style="gap:8px;margin-top:8px"><button class="btn ghost sm" data-veto>${c.vetado ? 'Dejar que reserve otra vez' : `No dejar que reserve solo${bs.filter(b => b.estado === 'no-show').length ? ` (faltó ${bs.filter(b => b.estado === 'no-show').length})` : ''}`}</button><button class="btn ghost sm" data-unir>Unir con otra ficha</button></div>
      <h3 style="margin:18px 0 6px">Fotos antes / después</h3><div class="grid g4" id="f-fotos">${(c.fotos || []).map(f => `<div style="aspect-ratio:1;border-radius:12px;background:url(${f}) center/cover"></div>`).join('')}<label style="aspect-ratio:1;border-radius:12px;border:1.5px dashed var(--line2);display:grid;place-items:center;cursor:pointer;margin:0">${ic('plus')}<input type="file" accept="image/*" id="f-ff" hidden></label></div><p class="xs dim">Solo las ve tu equipo. Pide permiso al cliente antes de tomarlas.</p>
      <h3 style="margin:18px 0 6px">Historial</h3>${bs.slice(0, 15).map(b => `<div class="li"><div class="g"><div class="sm b">${b.items.map(i => esc(S.service(i)?.nombre)).join(' + ')}</div><div class="xs mut">${S.parse(b.inicio).toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' })} · ${esc(S.member(b.staffId)?.nombre)} · ${S.money(b.total)}</div></div><span class="pill ${b.estado === 'completada' ? 'ok' : b.estado === 'no-show' ? 'bad' : ''}">${b.estado}</span></div>`).join('') || '<p class="mut sm">Sin visitas todavía.</p>'}`);
    $$('.sheet [data-canje]').forEach(x => x.onclick = () => canjear(x.dataset.canje));
    $('[data-ec]').onclick = () => editCliente(cid);
    $('#f-ff').onchange = async e => { try { const f = await leerImagen(e.target.files[0], 700, .72); S.saveClient({ id: cid, fotos: [...(S.client(cid).fotos || []), f].slice(-8) }); ficha(cid); toast('Foto guardada'); } catch (er) { toast('No se pudo guardar la foto', 'x'); } };
    $('[data-nc]').onclick = () => { nueva({ cliente: c }); };
    $('[data-veto]').onclick = () => { S.saveClient({ id: c.id, vetado: !c.vetado }); ficha(c.id); toast(c.vetado ? 'Ya puede reservar otra vez' : 'Listo: ya no puede reservar solo', 'check'); };
    $('[data-unir]').onclick = () => unir(c.id);
    $('[data-club]') && ($('[data-club]').onclick = () => club(cid));
    $('[data-vp]').onclick = () => { const ks = S.packages(tid).filter(k => k.activo); if (!ks.length) return toast('Crea un paquete en Servicios y productos', 'gift');
      sheet(`<h2>Vender paquete a ${esc(c.nombre.split(' ')[0])}</h2>${ks.map(k => `<button class="card flat w" style="text-align:left;margin-bottom:8px;cursor:pointer;width:100%" data-k="${k.id}"><div class="b">${esc(k.nombre)}</div><div class="xs mut">${k.sesiones} visitas · ${S.money(k.precio)} + ITBMS</div></button>`).join('')}`);
      $$('.sheet [data-k]').forEach(x => x.onclick = () => { S.venderPaquete(tid, { pkgId: x.dataset.k, cid, metodo: 'Yappy' }); closeSheet(); toast('Paquete vendido'); confetti(); }); };
  }

  /** Unir fichas repetidas. Sin cid: revisa toda la lista. Con cid: el dueño busca la otra ficha. */
  function unir(cid = '') {
    const cita = c => S.bookings(tid).filter(b => b.cid === c.id).length, linea = c => `<div class="g"><div class="b sm">${esc(c.nombre)}</div><div class="xs mut">${esc(c.tel || 'sin teléfono')} · ${cita(c)} cita${cita(c) === 1 ? '' : 's'} · ${c.sellos || 0} sellos</div></div>`;
    if (!cid) { const gs = S.repetidos(tid); sheet(`<h2>Fichas repetidas</h2><p class="mut sm">${gs.length ? 'Parecen la misma persona. Al unirlas se juntan sus citas, sellos, notas y fotos. Revisa cada una: puede ser una mamá y su hija con el mismo número.' : 'No hay fichas repetidas. Todo en orden.'}</p>${gs.slice(0, 40).map((g, i) => `<div class="card flat" style="margin-top:10px">${g.map(c => `<div class="row" style="padding:6px 0">${linea(c)}</div>`).join('')}<button class="btn ghost sm" style="margin-top:6px" data-ug="${i}">Unir estas ${g.length}</button></div>`).join('')}`);
      $$('.sheet [data-ug]').forEach(x => x.onclick = () => { if (!x.dataset.ok) { x.dataset.ok = 1; x.textContent = '¿Es la misma persona? Toca otra vez'; return; } const g = gs[+x.dataset.ug].slice().sort((a, b) => cita(b) - cita(a)); S.unirClientes(tid, g[0].id, g.slice(1).map(c => c.id)); toast('Fichas unidas', 'check'); unir(); }); return; }
    const yo = S.client(cid); sheet(`<h2>Unir con otra ficha</h2><p class="mut sm">Queda la de <b>${esc(yo.nombre)}</b> y recibe todo lo de la otra. No se puede deshacer.</p><div class="field"><label>Busca la ficha repetida</label><input id="un-q" placeholder="Nombre o teléfono" autocomplete="off"></div><div id="un-l"></div>`);
    $('#un-q').oninput = e => { const q = e.target.value.toLowerCase().trim(), l = q.length < 2 ? [] : S.clients(tid).filter(c => c.id !== cid && (c.nombre + ' ' + c.tel).toLowerCase().includes(q)).slice(0, 8); $('#un-l').innerHTML = l.map(c => `<div class="row" style="padding:8px 0">${linea(c)}<button class="btn ghost sm" data-un="${c.id}">Unir</button></div>`).join('');
      $$('#un-l [data-un]').forEach(x => x.onclick = () => { if (!x.dataset.ok) { x.dataset.ok = 1; x.textContent = '¿Seguro?'; return; } S.unirClientes(tid, cid, [x.dataset.un]); toast('Fichas unidas', 'check'); ficha(cid); }); };
  }
  /** El dueño cobra el mes y activa, renueva o quita la membresía de un cliente. */
  function club(cid) {
    const c = S.client(cid), ms = (T().membresias || []).filter(m => m.activa || m.id === c.membresiaId); let mid = (ms.find(m => m.id === c.membresiaId) || ms[0])?.id, met = 'Yappy';
    if (!ms.length) return toast('Crea una membresía en Servicios y productos', 'star');
    const pinta = () => { const m = ms.find(x => x.id === mid), s = S.socio(c), sigue = s && s.m.id === mid;
      sheet(`<h2>Membresía de ${esc(c.nombre.split(' ')[0])}</h2>${ms.map(x => `<button class="card flat w" style="text-align:left;margin-top:8px;cursor:pointer;width:100%;${x.id === mid ? 'border-color:var(--brand)' : ''}" data-m="${x.id}"><div class="row sp"><span class="b">${esc(x.nombre)}</span><span>${S.money(x.precio)}/mes</span></div><div class="xs mut">${esc(x.incluye)}</div></button>`).join('')}
        <label style="margin-top:14px">Cómo pagó este mes</label><div class="row wrapx">${METODOS.map(k => `<button class="chip ${k === met ? 'on' : ''}" data-met="${k}">${k}</button>`).join('')}</div>
        <button class="btn w" style="margin-top:14px" id="cl-ok">Cobré ${S.money(m.precio * (1 + S.ITBMS))} · ${sigue ? 'renovar un mes' : 'activar'}</button>${c.membresia ? '<button class="btn ghost sm w" style="margin-top:8px" id="cl-no">Quitar membresía</button>' : ''}<p class="xs dim c" style="margin-top:8px">Incluye ${S.impTxt()}. Queda registrada en la caja de hoy. Te avisamos 3 días antes de que venza.</p>`);
      $$('.sheet [data-m]').forEach(x => x.onclick = () => { mid = x.dataset.m; pinta(); }); $$('.sheet [data-met]').forEach(x => x.onclick = () => { met = x.dataset.met; pinta(); });
      $('#cl-ok').onclick = () => { const r = S.activarMembresia(tid, { cid, mid, metodo: met }); closeSheet(); toast(`Membresía activa hasta el ${S.fechaTxt(r.membresiaVence)}`, 'star'); confetti(); };
      $('#cl-no') && ($('#cl-no').onclick = e => { if (!e.currentTarget.dataset.ok) { e.currentTarget.dataset.ok = 1; e.currentTarget.textContent = '¿Seguro? Toca otra vez para quitarla'; return; } S.quitarMembresia(cid); closeSheet(); toast('Membresía quitada'); }); };
    pinta();
  }

  /* ================= SERVICIOS Y PRODUCTOS ================= */
  function catalogo() {
    const t = T(); let body = '';
    if (st.tab === 'servicios') { const svs = S.services(tid); const cats = [...new Set(svs.map(s => s.cat))];
      body = `<p class="mut sm" style="margin-top:-6px">Tus servicios, tus precios. Puedes poner un precio distinto para cada profesional.</p>${cats.map(k => `<h3 class="in" style="margin:16px 0 8px">${esc(k)}</h3><div class="col stagger">${svs.filter(s => s.cat === k).map(s => { const ps = Object.entries(s.precios || {}).filter(([, v]) => v !== '' && v != null); return `<div class="svc" data-s="${s.id}"><div class="g"><div class="b">${esc(s.nombre)}</div><div class="xs mut">${durL(s.dur)}${ps.length ? ' · ' + ps.map(([m, v]) => esc(S.member(m)?.nombre || '') + ' ' + S.money(+v)).join(', ') : ''}${s.oculto ? ' · oculto' : ''}</div></div><div class="b">${s.desde ? 'desde ' : ''}${S.money(s.precio)}</div>${ic('edit', 18)}</div>`; }).join('')}</div>`).join('')}
        <h3 style="margin:22px 0 8px">Extras (se agregan al reservar)</h3><div class="row wrapx">${S.extrasDe(tid).map(e => `<button class="chip" data-xe="${e.id}">${esc(e.nombre)} · ${S.money(e.precio)} · ${e.dur} min</button>`).join('')}<button class="chip" data-xe="">+ Nuevo extra</button></div>`; }
    if (st.tab === 'productos') { const ps = S.products(tid);
      body = `<div class="card flat pad0"><table class="t"><thead><tr><th>Producto</th><th>Precio</th><th>Stock</th><th class="hide-m">Vendidos</th><th class="hide-m">Margen</th></tr></thead><tbody>${ps.map(p => `<tr data-p="${p.id}" style="cursor:pointer"><td class="b">${esc(p.nombre)}</td><td>${S.money(p.precio)}</td><td><span class="pill ${p.stock <= (p.minimo || 0) ? 'bad' : 'ok'}">${p.stock}</span></td><td class="hide-m">${p.vendidos || 0}</td><td class="hide-m">${p.costo ? Math.round((1 - p.costo / p.precio) * 100) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div><p class="xs dim">Cuando el stock llega al mínimo, te avisamos en Inicio.</p>`; }
    if (st.tab === 'paquetes' && !S.tiene(t, 'paquetes')) body = `<div class="card glass" style="max-width:560px"><span class="pill br">${ic('lock', 13)} Plan Pro</span><h3 style="margin:10px 0 6px">Paquetes prepago y membresías</h3><p class="mut sm">Vende paquetes de visitas por adelantado y membresías mensuales con visitas incluidas, a tu manera. Está en los planes Pro y Business.</p><a class="btn" href="#/s/${t.slug}/panel/plan">Ver mi plan</a></div>`;
    else if (st.tab === 'paquetes') { const ks = S.packages(tid); const mem = t.membresias || [];
      body = `<h3 style="margin-bottom:8px">Paquetes (prepago)</h3><div class="grid g2 rsp">${ks.map(k => `<div class="card flat" data-k="${k.id}" style="cursor:pointer"><div class="row sp"><div class="b">${esc(k.nombre)}</div><span class="pill ${k.activo ? 'ok' : ''}">${k.activo ? 'activo' : 'pausado'}</span></div><div class="xs mut" style="margin-top:4px">${k.sesiones} visitas de ${esc(S.service(k.servicio)?.nombre || '')} · válido ${k.dias} días</div><div class="b" style="margin-top:6px">${S.money(k.precio)}</div><div class="xs mut">${S.cpackages(tid).filter(x => x.pkgId === k.id).length} vendidos</div></div>`).join('')}<button class="card flat c" data-k="" style="cursor:pointer;border-style:dashed">${ic('plus')} Nuevo paquete</button></div>
        <div class="card flat row sp" style="margin:22px 0 12px"><div><div class="b">Membresías para tus clientes</div><div class="xs mut">${S.clubOn(t) ? 'Encendidas: tus clientes las ven en tu app.' : 'Apagadas: nadie las ve hasta que las enciendas.'}</div></div><div class="switch ${S.clubOn(t) ? 'on' : ''}" data-a="clubonoff" role="switch" aria-label="Membresías para tus clientes"></div></div>
        <div class="grid g2 rsp">${mem.map(m => `<div class="card flat" data-mb="${m.id}" style="cursor:pointer"><div class="row sp"><div class="b">${esc(m.nombre)}</div><span class="pill ${m.activa ? 'ok' : ''}">${m.activa ? 'activa' : 'pausada'}</span></div><div class="sm mut" style="margin-top:4px">${esc(m.incluye)}</div><div class="b" style="margin-top:6px">${S.money(m.precio)}/mes</div><div class="xs mut">${m.usos ? m.usos + ' visitas al mes' : 'Sin límite de visitas'} · ${S.clients(tid).filter(c => S.socio(c)?.m.id === m.id).length} miembros</div></div>`).join('')}<button class="card flat c" data-mb="" style="cursor:pointer;border-style:dashed">${ic('plus')} Nueva membresía</button></div>`; }
    if (st.tab === 'disenos') { const ds = S.disenos(tid); const on = S.unasActivo(t);
      body = t.plan === 'Personal' ? `<div class="card glass c"><h3>Diseños de uñas</h3><p class="mut sm">Tus clientas escogen un diseño de tu catálogo o te mandan la foto de lo que quieren al reservar. Está en los planes Básico, Pro y Business.</p><button class="btn" data-a="subirplan">Quiero el plan Básico</button></div>`
        : `<p class="mut sm" style="margin-top:-6px">Tus clientas ven estos diseños en tu app y reservan el que les gusta. Al reservar un servicio de uñas también pueden subir la foto de su idea con la forma y el largo: tú y tu equipo la ven en la cita.</p>
        <div class="card flat row sp" style="margin-bottom:14px"><div><div class="b sm">Diseños y foto de referencia en tu app</div><div class="xs mut">${on ? 'Activo' : 'Apagado'}: ${on ? 'tus clientas los ven al reservar uñas' : 'no se muestran'}</div></div><div class="switch ${on ? 'on' : ''}" data-a="unasonoff"></div></div>
        ${on ? `<div class="card flat" style="margin-bottom:14px"><div class="row sp"><div><div class="b sm">Estudio de uñas</div><div class="xs mut">${t.unas?.estudio === false ? 'Apagado' : 'Activo: tus clientas arman su diseño en una mano y te llega en la cita'}</div></div><div class="switch ${t.unas?.estudio === false ? '' : 'on'}" data-a="estudioonoff" role="switch" aria-label="Estudio de uñas"></div></div>${t.unas?.estudio === false ? '' : `<div class="row wrapx" style="gap:8px;margin-top:12px"><button class="btn ghost sm" data-a="unasprecios">${t.unas?.precios ? 'Editar precios por largo y detalle' : 'Poner precios por largo y detalle'}</button><button class="btn ghost sm" data-a="unascrear">Crear un diseño para mi catálogo</button></div>`}</div>` : ''}
        <div class="grid g3 rsp">${ds.map(d => `<div class="card flat" data-dis="${d.id}" style="cursor:pointer;padding:0;overflow:hidden"><img src="${esc(d.foto)}" alt="${esc(d.nombre)}" style="width:100%;aspect-ratio:4/3;height:auto;object-fit:cover;display:block"><div style="padding:10px 12px"><div class="b sm">${esc(d.nombre)}</div><div class="xs mut">${esc(S.service(d.servicio)?.nombre || 'Sin servicio')} · +${S.money(d.precio)} · +${d.dur} min${d.ejemplo ? ' · ejemplo' : ''}</div></div></div>`).join('')}
          <button class="card flat c" data-dis="" style="cursor:pointer;min-height:180px;display:grid;place-items:center"><div>${ic('plus', 26)}<div class="b sm" style="margin-top:6px">Subir diseño</div><div class="xs mut">Foto de un trabajo tuyo</div></div></button></div>`; }
    layout(`${head(S.conCitas(T()) ? 'Servicios y productos' : 'Menú y productos', '', st.tab === 'servicios' ? `<button class="btn sm" data-a="svc">${ic('plus', 16)} Servicio</button>` : st.tab === 'productos' ? `<button class="btn sm" data-a="prod">${ic('plus', 16)} Producto</button>` : st.tab === 'disenos' && t.plan !== 'Personal' ? `<button class="btn sm" data-dis="">${ic('plus', 16)} Diseño</button>` : '')}${tabs([['servicios', 'Servicios'], ['productos', 'Productos'], ['paquetes', 'Paquetes y membresías'], ...(['unas', 'salon', 'spa', 'estetica'].includes(t.tipo) || S.disenos(tid).length ? [['disenos', 'Diseños de uñas']] : [])], st.tab, 'tab')}${body}`);
  }
  async function unasPrecios() {
    const U = await import('./unas.js'), p = T().unas?.precios || U.PRECIOS, fila = (g, k, n) => `<label class="row sp sm" style="gap:10px;padding:7px 0;border-bottom:1px solid var(--line)"><span>${n}</span><span class="row" style="gap:6px">+$<input type="number" min="0" max="200" step="0.5" data-up="${g}|${k}" value="${+p[g]?.[k] || 0}" style="width:86px;margin:0"></span></label>`;
    sheet(`<h2>Precios del estudio</h2><p class="mut sm" style="margin:4px 0 12px">Lo que sumas a tu servicio. La clienta ve un aproximado mientras arma su diseño; tú cobras el precio final.${T().unas?.precios ? '' : ' Estos son una sugerencia: cámbialos por los tuyos.'}</p><h3>Por largo</h3>${U.LARGOS.map(k => fila('largos', k, k)).join('')}<h3 style="margin-top:16px">Por detalle</h3>${U.DISENOS.filter(([k]) => k !== 'liso').map(([k, n]) => fila('disenos', k, n)).join('')}<button class="btn w" id="up-ok" style="margin-top:16px">Guardar precios</button>${T().unas?.precios ? '<button class="btn ghost w" id="up-no" style="margin-top:8px">No mostrar precios</button>' : ''}`);
    $('#up-ok').onclick = () => { const o = { largos: {}, disenos: {} }; $$('[data-up]').forEach(i => { const [g, k] = i.dataset.up.split('|'); o[g][k] = Math.max(0, Math.min(200, +i.value || 0)); }); S.guardar('tenants', { id: tid, unas: { ...(T().unas || {}), precios: o } }); closeSheet(); toast('Precios guardados', 'check'); catalogo(); };
    if ($('#up-no')) $('#up-no').onclick = () => { S.guardar('tenants', { id: tid, unas: { ...(T().unas || {}), precios: null } }); closeSheet(); catalogo(); };
  }
  async function unasCrear() { const U = await import('./unas.js'); U.estudio({ titulo: 'Diseño para tu catálogo', boton: 'Ponerle nombre y precio', precios: T().unas?.precios || null, listo: async L => { if (!L) return; const { piel, ...look } = L; editDiseno('', { foto: await U.foto(L), look: { ...look, piel }, forma: L.forma, precio: U.estimar(L, T().unas?.precios) || 5 }); } }); }
  function editDiseno(id, base = {}) {
    const d = id ? S.disenos(tid).find(x => x.id === id) : { id: S.uid('dz'), tid, nombre: '', servicio: (S.services(tid).find(S.esUnas) || S.services(tid)[0])?.id || '', precio: 5, dur: 10, forma: '', foto: '', orden: S.disenos(tid).length, creado: S.iso(new Date()), ...base };
    let foto = d.foto;
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} diseño</h2>
      <label style="cursor:pointer;display:block;margin:10px 0 14px"><div id="dz-ft" style="height:180px;border-radius:18px;border:1.5px dashed var(--line2);display:grid;place-items:center;${foto ? `background:url(${foto}) center/cover` : ''}">${foto ? '' : `<span class="sm mut">${ic('plus')} Foto del diseño</span>`}</div><input type="file" accept="image/*" id="dz-f" hidden></label>
      <div class="field"><label>Nombre</label><input id="dz-n" value="${esc(d.nombre)}" placeholder="Ej.: Francés con brillo"></div>
      <div class="field"><label>Servicio en el que se hace</label><select id="dz-s">${S.services(tid).map(x => `<option value="${x.id}" ${x.id === d.servicio ? 'selected' : ''}>${esc(x.nombre)} · ${S.money(x.precio)}</option>`).join('')}</select></div>
      <div class="grid g2"><div class="field"><label>Precio del diseño ($, se suma)</label><input id="dz-p" type="number" step="0.5" value="${d.precio}"></div><div class="field"><label>Minutos extra</label><input id="dz-d" type="number" step="5" value="${d.dur}"></div></div>
      <div class="field"><label>Forma (opcional)</label><select id="dz-fo"><option value="">Cualquiera</option>${S.FORMAS.map(f => `<option ${f === d.forma ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
      <p class="xs mut">Usa fotos de trabajos de tu salón. Tus clientas ven el precio del servicio más el del diseño, y la agenda aparta el tiempo completo.</p>
      <div class="row">${id ? `<button class="btn danger" id="dz-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="dz-ok">Guardar</button></div>`);
    $('#dz-f').onchange = async e => { try { foto = await leerImagen(e.target.files[0], 900, .75); const b = $('#dz-ft'); b.style.background = `url(${foto}) center/cover`; b.innerHTML = ''; } catch (er) { toast('No se pudo leer la foto', 'x'); } };
    $('#dz-ok').onclick = () => { const n = $('#dz-n').value.trim(); if (!n) return toast('Falta el nombre', 'x'); if (!foto) return toast('Sube la foto del diseño', 'x');
      S.saveDiseno({ ...d, nombre: n, foto, servicio: $('#dz-s').value, precio: Math.max(0, +$('#dz-p').value || 0), dur: Math.max(0, +$('#dz-d').value || 0), forma: $('#dz-fo').value, ejemplo: foto === d.foto ? !!d.ejemplo : false, look: foto === d.foto ? d.look || null : null }); closeSheet(); toast('Diseño guardado'); catalogo(); };
    if (id) $('#dz-del').onclick = () => { S.saveDiseno({ id, borrado: true }); closeSheet(); toast('Diseño eliminado'); catalogo(); };
  }
  const DIAS_L = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  function filaClase([d, h, p]) {
    return `<div class="grid cl-row" style="grid-template-columns:1.2fr 1fr 1.2fr;gap:6px;margin-top:6px"><select data-hd>${DIAS_L.map((n, i) => `<option value="${i}" ${+d === i ? 'selected' : ''}>${n}</option>`).join('')}</select><input data-hh type="time" value="${esc(h || '')}"><select data-hp>${S.staff(tid).map(m => `<option value="${m.id}" ${p === m.id ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select></div>`;
  }
  const filaOp = (o = {}) => `<div class="grid op-row" data-id="${o.id || ''}" style="grid-template-columns:1.6fr 1fr 1fr;gap:6px;margin-top:8px"><input data-on placeholder="Ej.: Largo" maxlength="40" value="${esc(o.op || '')}" aria-label="Nombre del precio"><input data-od type="number" min="5" step="5" inputmode="numeric" placeholder="Min" value="${o.dur || ''}" aria-label="Minutos"><input data-op type="number" min="0" step="0.5" inputmode="decimal" placeholder="Precio" value="${o.precio ?? ''}" aria-label="Precio"></div>`;
  function editSvc(id) {
    const s = id ? S.service(id) : { id: S.uid('s'), tid, cat: S.services(tid)[0]?.cat || 'General', nombre: '', dur: 30, precio: 10, desde: false, precios: {}, desc: '' };
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} servicio</h2><div class="field"><label>Nombre</label><input id="s-n" value="${esc(s.nombre)}"></div><div class="field"><label>Descripción (opcional)</label><input id="s-ds" value="${esc(s.desc || '')}" placeholder="Qué incluye"></div><div class="field"><label>Categoría</label><input id="s-c" value="${esc(s.cat)}" list="dl-cat"><datalist id="dl-cat">${[...new Set(S.services(tid).map(x => x.cat))].map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
      <div class="grid g2"><div class="field"><label>Duración (min)</label><input id="s-d" type="number" step="5" value="${s.dur}"></div><div class="field"><label>Precio base (${S.pais().simbolo}, sin ${S.IMP})</label><input id="s-p" type="number" step="0.5" value="${s.precio}"></div></div>
      <div class="card flat" style="margin-bottom:12px"><div class="b sm">Varios precios</div><div class="xs mut">Por largo del cabello, tamaño o zona. El cliente escoge uno al reservar.</div><div class="grid xs mut" style="grid-template-columns:1.6fr 1fr 1fr;gap:6px;margin-top:10px"><span>Nombre</span><span>Minutos</span><span>Precio</span></div><div id="s-ops">${S.opcionesDe(s.id).map(filaOp).join('')}</div><button type="button" class="btn ghost sm" id="s-opm" style="margin-top:8px">${ic('plus', 15)} Agregar precio</button></div>
      <div class="field"><label>Minutos extra después (limpiar, preparar). El cliente no los ve</label><input id="s-pa" type="number" min="0" max="120" step="5" inputmode="numeric" value="${s.pausa || ''}" placeholder="0"></div>
      <label>Precio por profesional (vacío = precio base)</label><div class="grid g2" style="margin-bottom:10px">${S.staff(tid).map(m => `<div class="row">${avatar(m, 'r', 'width:30px;height:30px;font-size:11px')}<input data-pm="${m.id}" type="number" step="0.5" placeholder="${S.money(s.precio)}" value="${s.precios?.[m.id] ?? ''}"></div>`).join('')}</div>
      <div class="row sp" style="margin-bottom:10px"><span class="sm">Mostrar como "desde" (precio variable)</span><div class="switch ${s.desde ? 'on' : ''}" id="s-x"></div></div>
      <div class="row sp" style="margin-bottom:14px"><span class="sm">Ocultar en la app (solo recepción)</span><div class="switch ${s.oculto ? 'on' : ''}" id="s-o"></div></div>
      ${S.recursosDe(tid).length ? `<label>Sala o equipo que usa</label><div class="row wrapx" style="gap:6px;margin-bottom:14px">${S.recursosDe(tid).map(r => `<label class="chip" style="cursor:pointer"><input type="checkbox" data-rc="${r.id}" ${(s.recursos || []).includes(r.id) ? 'checked' : ''} style="margin-right:6px">${esc(r.nombre)}</label>`).join('')}</div>` : ''}
      <div class="card flat" style="margin-bottom:14px"><div class="row sp"><div><div class="b sm">Es una clase con cupos</div><div class="xs mut">Varias personas a la vez en horarios fijos (yoga, spinning, talleres)</div></div><div class="switch ${s.clase?.cupo ? 'on' : ''}" id="s-cl"></div></div>
        <div id="s-clx" style="${s.clase?.cupo ? '' : 'display:none'}"><div class="field" style="margin-top:10px"><label>Cupo por clase</label><input id="s-cu" type="number" min="2" value="${s.clase?.cupo || 10}"></div>
        <label>Horarios de la clase</label><div id="s-hs">${(s.clase?.horarios?.length ? s.clase.horarios : [[1, '18:00', S.staff(tid)[0]?.id]]).map(h => filaClase(h)).join('')}</div><button type="button" class="btn ghost sm" id="s-hm" style="margin-top:8px">${ic('plus', 15)} Otro horario</button></div></div>
      <div class="row">${id ? `<button class="btn danger" id="s-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="s-ok">Guardar</button></div>`);
    ['#s-x', '#s-o'].forEach(k => $(k).onclick = e => e.currentTarget.classList.toggle('on'));
    $('#s-cl').onclick = e => { e.currentTarget.classList.toggle('on'); $('#s-clx').style.display = e.currentTarget.classList.contains('on') ? '' : 'none'; };
    $('#s-opm').onclick = () => $('#s-ops').insertAdjacentHTML('beforeend', filaOp());
    $('#s-hm').onclick = () => $('#s-hs').insertAdjacentHTML('beforeend', filaClase([1, '18:00', S.staff(tid)[0]?.id]));
    $('#s-ok').onclick = () => { if (!$('#s-n').value.trim()) return toast('Falta el nombre', 'x'); const precios = {}; $$('[data-pm]').forEach(i => { if (i.value !== '') precios[i.dataset.pm] = +i.value; });
      const esCl = $('#s-cl').classList.contains('on'); const horarios = [...document.querySelectorAll('.cl-row')].map(r => [+r.querySelector('[data-hd]').value, r.querySelector('[data-hh]').value, r.querySelector('[data-hp]').value]).filter(h => h[1] && h[2]);
      if (esCl && !horarios.length) return toast('Agrega al menos un horario para la clase', 'x');
      const ops = [...document.querySelectorAll('.op-row')].map(r => ({ id: r.dataset.id, op: r.querySelector('[data-on]').value.trim(), dur: +r.querySelector('[data-od]').value || +$('#s-d').value || 30, precio: r.querySelector('[data-op]').value })).filter(o => o.op && o.precio !== '');
      if (ops.length === 1) return toast('Agrega al menos dos precios, o deja solo el precio base', 'x'); if (ops.length && esCl) return toast('Una clase con cupos lleva un solo precio', 'x');
      const recursos = $$('[data-rc]').filter(i => i.checked).map(i => i.dataset.rc);
      const base = { ...s, recursos, clase: esCl ? { cupo: Math.max(2, Math.round(+$('#s-cu').value || 10)), horarios } : null, nombre: $('#s-n').value.trim(), desc: $('#s-ds').value.trim(), cat: $('#s-c').value.trim() || 'General', dur: +$('#s-d').value || 30, pausa: Math.min(120, Math.max(0, Math.round(+$('#s-pa').value || 0))), precio: +$('#s-p').value || 0, desde: $('#s-x').classList.contains('on'), oculto: $('#s-o').classList.contains('on'), precios, ...(ops.length ? { opciones: true, desde: true, precio: Math.min(...ops.map(o => +o.precio)), dur: Math.min(...ops.map(o => o.dur)) } : { opciones: false }) }; S.saveService(base);
      S.opcionesDe(s.id).concat(S._col('services').filter(o => o.de === s.id && !o.borrado)).filter((o, k, l) => l.indexOf(o) === k && !ops.some(x => x.id === o.id)).forEach(o => S.saveService({ id: o.id, borrado: true }));
      ops.forEach(o => S.saveService({ id: o.id || S.uid('s'), tid, de: s.id, op: o.op, nombre: `${base.nombre} · ${o.op}`, dur: o.dur, precio: +o.precio, cat: base.cat, desc: base.desc, oculto: base.oculto, recursos, pausa: base.pausa, precios: {}, desde: false, clase: null, orden: base.orden })); closeSheet(); toast('Servicio guardado'); };
    if (id) $('#s-del').onclick = () => { S.opcionesDe(id).forEach(o => S.saveService({ id: o.id, borrado: true })); S.saveService({ id, borrado: true }); closeSheet(); toast('Servicio eliminado'); };
  }
  function editExtra(id) {
    const t = T(); const e = id ? t.extras.find(x => x.id === id) : { id: S.uid('e'), nombre: '', precio: 3, dur: 5 };
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} extra</h2><div class="field"><label>Nombre</label><input id="x-n" value="${esc(e.nombre)}"></div><div class="grid g2"><div class="field"><label>Precio</label><input id="x-p" type="number" value="${e.precio}"></div><div class="field"><label>Minutos extra</label><input id="x-d" type="number" value="${e.dur}"></div></div><div class="row">${id ? `<button class="btn danger" id="x-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="x-ok">Guardar</button></div>`);
    $('#x-ok').onclick = () => { const n = { ...e, nombre: $('#x-n').value.trim(), precio: +$('#x-p').value || 0, dur: +$('#x-d').value || 0 }; if (!n.nombre) return; S.saveTenant({ id: tid, extras: id ? t.extras.map(x => x.id === id ? n : x) : [...(t.extras || []), n] }); closeSheet(); toast('Extra guardado'); };
    if (id) $('#x-del').onclick = () => { S.saveTenant({ id: tid, extras: t.extras.filter(x => x.id !== id) }); closeSheet(); };
  }
  function editProd(id) {
    const p = id ? S.product(id) : { id: S.uid('p'), tid, nombre: '', precio: 10, costo: 5, stock: 10, minimo: 3, emoji: '🧴', vendidos: 0 };
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} producto</h2><div class="grid" style="grid-template-columns:70px 1fr;gap:10px"><div class="field"><label>Ícono</label><input id="p-e" value="${esc(p.emoji || '🧴')}" style="text-align:center;font-size:20px"></div><div class="field"><label>Nombre</label><input id="p-n" value="${esc(p.nombre)}"></div></div>
      <div class="grid g2"><div class="field"><label>Precio de venta</label><input id="p-p" type="number" step="0.5" value="${p.precio}"></div><div class="field"><label>Costo</label><input id="p-c" type="number" step="0.5" value="${p.costo || 0}"></div></div>
      <div class="grid g2"><div class="field"><label>Stock</label><input id="p-s" type="number" value="${p.stock}"></div><div class="field"><label>Avisarme al llegar a</label><input id="p-m" type="number" value="${p.minimo || 0}"></div></div>
      <div class="row">${id ? `<button class="btn danger" id="p-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="p-ok">Guardar</button></div>`);
    $('#p-ok').onclick = () => { if (!$('#p-n').value.trim()) return; S.guardar('products', { ...p, emoji: $('#p-e').value || '🧴', nombre: $('#p-n').value.trim(), precio: +$('#p-p').value || 0, costo: +$('#p-c').value || 0, stock: +$('#p-s').value || 0, minimo: +$('#p-m').value || 0 }); closeSheet(); toast('Producto guardado'); };
    if (id) $('#p-del').onclick = () => { S.guardar('products', { id, borrado: true }); closeSheet(); };
  }
  function editPaq(id) {
    const k = id ? S.packages(tid).find(x => x.id === id) : { id: S.uid('k'), tid, nombre: '', servicio: S.services(tid)[0]?.id, sesiones: 5, precio: 50, dias: 120, activo: true };
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} paquete</h2><div class="field"><label>Nombre</label><input id="k-n" value="${esc(k.nombre)}" placeholder="Ej.: 5 cortes"></div><div class="field"><label>Servicio</label><select id="k-s">${S.services(tid).map(s => `<option value="${s.id}" ${s.id === k.servicio ? 'selected' : ''}>${esc(s.nombre)} · ${S.money(s.precio)}</option>`).join('')}</select></div>
      <div class="grid g3"><div class="field"><label>Visitas</label><input id="k-v" type="number" value="${k.sesiones}"></div><div class="field"><label>Precio</label><input id="k-p" type="number" value="${k.precio}"></div><div class="field"><label>Válido (días)</label><input id="k-d" type="number" value="${k.dias}"></div></div>
      <div class="row sp" style="margin-bottom:14px"><span class="sm">Activo (se ofrece en la app)</span><div class="switch ${k.activo ? 'on' : ''}" id="k-a"></div></div><button class="btn w" id="k-ok">Guardar</button>`);
    $('#k-a').onclick = e => e.currentTarget.classList.toggle('on');
    $('#k-ok').onclick = () => { S.guardar('packages', { ...k, nombre: $('#k-n').value.trim() || 'Paquete', servicio: $('#k-s').value, sesiones: +$('#k-v').value || 1, precio: +$('#k-p').value || 0, dias: +$('#k-d').value || 90, activo: $('#k-a').classList.contains('on') }); closeSheet(); toast('Paquete guardado'); };
  }
  function editMem(id) {
    const t = T(); const m = id ? t.membresias.find(x => x.id === id) : { id: S.uid('b'), nombre: '', precio: 30, incluye: '', activa: true };
    sheet(`<h2>${id ? 'Editar' : 'Nueva'} membresía</h2><div class="field"><label>Nombre</label><input id="mb-n" value="${esc(m.nombre)}" placeholder="Ej.: Club Corte"></div><div class="field"><label>Precio mensual</label><input id="mb-p" type="number" value="${m.precio}"></div><div class="grid g2"><div class="field"><label>Visitas incluidas al mes</label><input id="mb-u" type="number" min="0" inputmode="numeric" value="${m.usos || ''}" placeholder="Vacío = sin límite"></div><div class="field"><label>% de descuento en lo demás</label><input id="mb-d" type="number" min="0" max="100" inputmode="numeric" value="${m.desc || ''}" placeholder="0"></div></div>
      <label>Servicios incluidos (ninguno marcado = todos)</label><div class="row wrapx" style="max-height:150px;overflow:auto;margin-bottom:12px">${S.services(tid).map(s => `<button type="button" class="chip ${(m.servicios || []).includes(s.id) ? 'on' : ''}" data-ms="${s.id}">${esc(s.nombre)}</button>`).join('')}</div>
      <div class="field"><label>Qué incluye (lo que lee el cliente)</label><textarea id="mb-i" rows="2">${esc(m.incluye)}</textarea></div>
      <div class="row sp" style="margin-bottom:14px"><span class="sm">Activa</span><div class="switch ${m.activa ? 'on' : ''}" id="mb-a"></div></div><button class="btn w" id="mb-ok">Guardar</button>`);
    $('#mb-a').onclick = e => e.currentTarget.classList.toggle('on'); $$('.sheet [data-ms]').forEach(x => x.onclick = () => x.classList.toggle('on'));
    $('#mb-ok').onclick = () => { const n = { ...m, usos: Math.max(0, Math.round(+$('#mb-u').value || 0)), desc: Math.min(100, Math.max(0, +$('#mb-d').value || 0)), servicios: $$('.sheet [data-ms].on').map(x => x.dataset.ms), nombre: $('#mb-n').value.trim() || 'Membresía', precio: +$('#mb-p').value || 0, incluye: $('#mb-i').value.trim(), activa: $('#mb-a').classList.contains('on') }; S.saveTenant({ id: tid, membresias: id ? t.membresias.map(x => x.id === id ? n : x) : [...(t.membresias || []), n] }); closeSheet(); toast('Membresía guardada'); };
  }

  /* ================= OFERTAS Y REGALOS ================= */
  function promos() {
    const t = T(); let body = '';
    if (st.ptab === 'vendibles') { const ps = S.promos(tid), vs = S.vouchers(tid).filter(v => v.tipo !== 'premio'); const ing = vs.reduce((a, v) => a + v.precio, 0), pend = vs.filter(v => v.estado === 'activo').length;
      body = `${anuncio()}<div class="grid g4 stagger" style="margin-top:12px"><div class="kpi"><div class="l">Cupones vendidos</div><div class="v" data-n="${vs.length + ps.reduce((a, p) => a + Math.max(0, (p.vendidos || 0) - vs.filter(v => v.pid === p.id).length), 0)}">0</div></div><div class="kpi"><div class="l">Cobrado por promos</div><div class="v grad-t" data-n="${ps.reduce((a, p) => a + (p.vendidos || 0) * p.precio, 0)}" data-pre="$">0</div></div><div class="kpi"><div class="l">Por canjear</div><div class="v">${pend}</div></div><div class="kpi"><div class="l">Promos activas</div><div class="v">${ps.filter(S.promoDisponible).length}</div></div></div>
        <p class="mut sm" style="margin:14px 0 10px">El cliente compra la promo en tu app, recibe un cupón con código y QR, y lo canjea al llegar. Cuando se acaban los cupos, se cierra sola.</p>
        <div class="grid g3 rsp">${ps.map(p => { const q = p.cupos - (p.vendidos || 0); return `<div class="promo" data-pv="${p.id}" style="max-width:none;min-width:0"><div class="row sp"><span class="pill ${S.promoDisponible(p) ? 'ok' : ''}">${S.promoDisponible(p) ? 'Activa' : q <= 0 ? 'Agotada' : 'Pausada'}</span><span class="xs mut">${p.vence ? 'hasta ' + p.vence.slice(8) + '/' + p.vence.slice(5, 7) : ''}</span></div><div class="b" style="margin-top:8px">${esc(p.titulo)}</div><div class="row" style="gap:8px;align-items:baseline;margin-top:4px"><b style="font-size:22px">${S.money(p.precio)}</b><s class="xs dim">${S.money(p.normal)}</s></div><div class="bar-c"><i style="width:${Math.min(100, (p.vendidos || 0) / p.cupos * 100)}%"></i></div><div class="row sp xs" style="margin-top:6px"><span>${p.vendidos || 0} de ${p.cupos} vendidas</span><b>${S.money((p.vendidos || 0) * p.precio)}</b></div></div>`; }).join('')}<button class="card flat c" data-pv="" style="cursor:pointer;border-style:dashed;min-height:150px">${ic('plus', 26)}<div class="b" style="margin-top:6px">Nueva promo</div><div class="xs mut">Precio, cupos y fecha</div></button></div>
        ${vs.length ? `<h3 style="margin:20px 0 10px">Últimos cupones</h3><div class="card flat pad0"><table class="t"><thead><tr><th>Código</th><th>Cliente</th><th>Promo</th><th>Estado</th></tr></thead><tbody>${vs.slice(-12).reverse().map(v => `<tr><td class="b">${esc(v.codigo)}</td><td>${esc(S.client(v.cid)?.nombre || '')}</td><td class="sm">${esc(S.promo(v.pid)?.titulo || v.titulo || '')}</td><td>${v.estado === 'pendiente' ? `<button class="btn sm" data-actv="${v.id}">Cobrar ${S.money(v.precio)} y activar</button>` : `<span class="pill ${v.estado === 'activo' ? 'br' : 'ok'}">${v.estado === 'activo' ? 'Por canjear' : 'Canjeado'}</span>`}</td></tr>`).join('')}</tbody></table></div>` : ''}`; }
    if (st.ptab === 'ofertas') body = `<p class="mut sm" style="margin-top:-6px">Se muestran arriba en tu app y se aplican solas al reservar.</p><div class="grid g2 rsp">${S.offers(tid).map(o => `<div class="offer" data-of="${o.id}" style="cursor:pointer;min-width:0"><span class="tag">${o.tipo === 'pct' ? '-' + o.valor + '%' : '-' + S.money(o.valor)}</span><div class="b" style="padding-right:60px">${esc(o.titulo)}</div><p class="sm mut" style="margin:6px 0">${esc(o.desc)}</p><div class="row sp"><span class="xs mut">${S.diasOferta(o) ? S.diasOferta(o) + ' · ' : ''}${o.vence ? 'Vence ' + o.vence : 'Sin vencimiento'}</span><span class="pill ${o.activa && (!o.vence || o.vence >= S.ymd(new Date())) ? 'ok' : ''}">${o.activa && (!o.vence || o.vence >= S.ymd(new Date())) ? 'activa' : 'inactiva'}</span></div></div>`).join('')}<button class="card flat c" data-of="" style="cursor:pointer;border-style:dashed">${ic('plus')} Nueva oferta</button></div>`;
    if (st.ptab === 'cupones') body = `${invitaPanel(t)}<h3 style="margin:20px 0 10px">Cupones</h3><div class="card flat pad0"><table class="t"><thead><tr><th>Código</th><th>Descuento</th><th>Usos</th><th class="hide-m">Vence</th></tr></thead><tbody>${S.coupons(tid).map(c => `<tr data-cu="${c.id}" style="cursor:pointer"><td class="b">${esc(c.codigo)}<div class="xs mut">${esc(c.nota || '')}</div></td><td>${c.tipo === 'pct' ? c.valor + '%' : S.money(c.valor)}</td><td>${c.usos || 0}${c.max ? '/' + c.max : ''}</td><td class="hide-m mut">${c.vence || '—'}</td></tr>`).join('')}</tbody></table></div>`;
    if (st.ptab === 'regalos') { const gs = S.giftcards(tid); body = `<div class="grid g3 stagger"><div class="kpi"><div class="l">Vendidas</div><div class="v">${gs.length}</div></div><div class="kpi"><div class="l">Valor vendido</div><div class="v">${S.money(gs.reduce((a, g) => a + g.monto, 0))}</div></div><div class="kpi"><div class="l">Saldo pendiente</div><div class="v">${S.money(gs.reduce((a, g) => a + g.saldo, 0))}</div></div></div>
      <div class="card flat pad0" style="margin-top:12px"><table class="t"><thead><tr><th>Código</th><th>Para</th><th>Saldo</th><th class="hide-m">De</th></tr></thead><tbody>${gs.slice().reverse().map(g => `<tr><td class="b">${esc(g.codigo)}</td><td>${esc(g.para)}</td><td>${g.estado === 'pendiente' ? `<button class="btn sm" data-actg="${g.id}">Cobrar ${S.money(g.monto)} y activar</button>` : `${S.money(g.saldo)} <span class="xs mut">/ ${S.money(g.monto)}</span>`}</td><td class="hide-m mut">${esc(g.de || '')}</td></tr>`).join('')}</tbody></table></div>`; }
    layout(`${head('Ofertas y regalos', '', st.ptab === 'vendibles' ? `<button class="btn ghost sm" data-a="canjear">${ic('qr', 16)} Canjear cupón</button><button class="btn sm" data-pv="">${ic('plus', 16)} Promo</button>` : st.ptab === 'cupones' ? `<button class="btn sm" data-cu="">${ic('plus', 16)} Cupón</button>` : st.ptab === 'regalos' ? `<button class="btn sm" data-a="vregalo">${ic('gift', 16)} Vender tarjeta</button>` : '')}${tabs([['vendibles', 'Promos con cupos'], ['ofertas', 'Ofertas'], ['cupones', 'Invita a un amigo y cupones'], ['regalos', 'Tarjetas de regalo']], st.ptab, 'ptab')}${body}`);
  }
  function anuncio() {
    if (!S.ANUNCIOS) return '';
    const t = T(), on = S.destacado(t);
    return `<div class="card glass"><div class="row wrapx"><div class="ico" style="background:var(--grad);color:var(--ink);border:0;width:48px;height:48px">${ic('bolt', 22)}</div><div class="g" style="min-width:200px"><div class="b">${on ? 'Tu negocio está destacado en Glow' : 'Sal de primero en Glow'}</div><div class="xs mut">${on ? 'Apareces arriba en "Cerca de ti" con la etiqueta Destacado hasta el ' + t.destacado.hasta.slice(8) + '/' + t.destacado.hasta.slice(5, 7) + '.' : 'Los clientes cerca de ti te ven antes que a los demás, con tus promos y estrellas.'}</div></div><button class="btn ${on ? 'ghost' : ''} sm" data-a="destacar">${on ? 'Extender' : 'Anunciarme'}</button></div></div>`;
  }
  const PLU = Object.fromEntries(Object.entries(OFICIOS).map(([k, o]) => [k, o.n.toLowerCase()]));
  function destacar() {
    if (!S.ANUNCIOS) return;
    const t = T(); const P = [['Semana', 7, 15], ['Quincena', 15, 25], ['Mes', 30, 45]]; let sel = 0;
    const otros = S.destacadosDe(t.tipo).filter(x => x.id !== t.id);
    if (otros.length >= S.CUPOS_DEST && !S.destacado(t)) { const libre = otros.map(x => x.destacado.hasta).sort()[0]; return sheet(`<div class="c"><div style="font-size:40px">⏳</div><h2>Cupos llenos esta semana</h2><p class="mut">Solo hay ${S.CUPOS_DEST} lugares destacados por semana para ${PLU[t.tipo] || 'tu tipo de negocio'}, para que los clientes no vean solo anuncios. El próximo cupo se libera el ${libre.slice(8)}/${libre.slice(5, 7)}.</p><button class="btn w" data-x="1">Entendido</button></div>`), $('.sheet [data-x]').onclick = closeSheet; }
    sheet(`<h2>Anúnciate en Glow</h2><p class="mut sm">Sales de primero cuando un cliente busca negocios cerca. Siempre con la etiqueta <b>Destacado</b>, para que la gente confíe.</p><div class="pill br" style="margin-top:8px">Quedan ${Math.max(0, S.CUPOS_DEST - otros.length - (S.destacado(t) ? 1 : 0))} de ${S.CUPOS_DEST} cupos esta semana para ${PLU[t.tipo] || 'tu tipo de negocio'}</div>
      <div class="col" style="margin:14px 0">${P.map(([n, d, pr], i) => `<button class="svc ${i === 0 ? 'on' : ''}" data-pl="${i}"><div class="g"><div class="b">${n}</div><div class="xs mut">${d} días arriba en tu zona</div></div><b>${S.money(pr)}</b><div class="chk">${i === 0 ? ic('check', 15) : ''}</div></button>`).join('')}</div>
      <div class="card flat sm"><b>Qué incluye:</b> primer lugar en "Cerca de ti", tarjeta grande con tu portada, tus promos con cupos visibles y reporte de cuántos te vieron y reservaron.</div>
      <button class="btn w" id="ds-ok" style="margin-top:14px">Activar</button><p class="xs dim c">Demo: el pago es simulado.</p>`);
    $$('.sheet [data-pl]').forEach(x => x.onclick = () => { sel = +x.dataset.pl; $$('.sheet [data-pl]').forEach(y => { y.classList.toggle('on', y === x); y.querySelector('.chk').innerHTML = y === x ? ic('check', 15) : ''; }); });
    $('#ds-ok').onclick = () => { const base = S.destacado(t) ? S.parse(t.destacado.hasta + 'T12:00') : new Date(); S.guardar('tenants', { id: tid, destacado: { hasta: S.ymd(S.addDays(base, P[sel][1])), plan: P[sel][0] } }); closeSheet(); confetti(); toast('¡Listo! Ya sales de primero', 'bolt'); pintar(); };
  }
  function editPromo(id) {
    const sv = S.services(tid); const p = id ? S.promo(id) : { id: S.uid('p'), tid, titulo: '', desc: '', servicios: [sv[0]?.id], normal: sv[0]?.precio || 0, precio: Math.round((sv[0]?.precio || 0) * .75), cupos: 30, vendidos: 0, vence: S.ymd(S.addDays(new Date(), 15)), validez: 60, activa: true, creado: S.iso(new Date()) };
    sheet(`<h2>${id ? 'Editar' : 'Nueva'} promo con cupos</h2><p class="mut sm">Se vende en tu app. Cada compra genera un cupón con código.</p>
      <div class="field"><label>Servicio</label><select id="pv-s">${sv.map(x => `<option value="${x.id}" ${p.servicios[0] === x.id ? 'selected' : ''}>${esc(x.nombre)} · ${S.money(x.precio)}</option>`).join('')}</select></div>
      <div class="field"><label>Nombre de la promo</label><input id="pv-t" value="${esc(p.titulo)}" placeholder="Ej.: Corte + barba de lanzamiento"></div>
      <div class="field"><label>Descripción</label><input id="pv-d" value="${esc(p.desc)}" placeholder="Qué incluye y condiciones"></div>
      <div class="grid g3"><div class="field"><label>Precio normal</label><input id="pv-n" type="number" value="${p.normal}"></div><div class="field"><label>Precio promo</label><input id="pv-p" type="number" value="${p.precio}"></div><div class="field"><label>Cupos</label><input id="pv-c" type="number" value="${p.cupos}"></div></div>
      <div class="grid g2"><div class="field"><label>Se vende hasta</label><input id="pv-v" type="date" value="${p.vence}"></div><div class="field"><label>Días para usarlo</label><input id="pv-u" type="number" value="${p.validez}"></div></div>
      <div class="row sp" style="margin-bottom:14px"><span class="sm">Activa</span><div class="switch ${p.activa ? 'on' : ''}" id="pv-a"></div></div>
      <div class="row">${id ? `<button class="btn danger" id="pv-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="pv-ok">Guardar</button></div>`);
    $('#pv-a').onclick = e => e.currentTarget.classList.toggle('on');
    $('#pv-s').onchange = () => { const x = S.service($('#pv-s').value); $('#pv-n').value = x.precio; $('#pv-p').value = Math.round(x.precio * .75); if (!$('#pv-t').value) $('#pv-t').value = x.nombre; };
    $('#pv-ok').onclick = () => { const sid = $('#pv-s').value, n = +$('#pv-n').value, pr = +$('#pv-p').value, c = Math.max(1, +$('#pv-c').value || 1);
      if (!(pr > 0) || pr >= n) return toast('El precio promo debe ser menor al normal', 'x'); if (c < (p.vendidos || 0)) return toast('Ya vendiste ' + p.vendidos + ', los cupos no pueden ser menos', 'x');
      S.guardar('promos', { ...p, servicios: [sid], titulo: $('#pv-t').value.trim() || S.service(sid).nombre, desc: $('#pv-d').value.trim(), normal: n, precio: pr, cupos: c, vence: $('#pv-v').value, validez: +$('#pv-u').value || 60, activa: $('#pv-a').classList.contains('on') }); closeSheet(); toast('Promo guardada', 'gift'); };
    if (id) $('#pv-del').onclick = () => { S.guardar('promos', { id, borrado: true }); closeSheet(); };
  }
  const canjear = (cod = '') => canjearCupon(tid, cod);

  function editOferta(id) {
    const o = id ? S.offers(tid).find(x => x.id === id) : { id: S.uid('f'), tid, titulo: '', desc: '', tipo: 'pct', valor: 15, servicios: [], vence: S.ymd(S.addDays(new Date(), 14)), activa: true };
    sheet(`<h2>${id ? 'Editar' : 'Nueva'} oferta</h2><div class="field"><label>Título</label><input id="o-t" value="${esc(o.titulo)}" placeholder="Ej.: Martes de barba"></div><div class="field"><label>Descripción</label><input id="o-d" value="${esc(o.desc)}"></div>
      <div class="grid g3"><div class="field"><label>Tipo</label><select id="o-k"><option value="pct" ${o.tipo === 'pct' ? 'selected' : ''}>%</option><option value="monto" ${o.tipo === 'monto' ? 'selected' : ''}>$</option></select></div><div class="field"><label>Valor</label><input id="o-v" type="number" value="${o.valor}"></div><div class="field"><label>Vence</label><input id="o-f" type="date" value="${o.vence || ''}"></div></div>
      <label>Servicios</label><div class="row wrapx" style="margin-bottom:12px">${S.services(tid).map(s => `<button class="chip ${o.servicios?.includes(s.id) ? 'on' : ''}" data-os="${s.id}">${esc(s.nombre)}</button>`).join('')}</div>
      <label>Días de la semana</label><div class="row wrapx" style="margin-bottom:6px">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="chip ${o.dias?.includes(d) ? 'on' : ''}" data-od="${d}">${S.DIAS_CORTO[d]}</button>`).join('')}</div><p class="xs mut" style="margin:0 0 12px">Sin días marcados, aplica todos los días. Se cuenta el día de la cita, no el día en que reservan.</p>
      <div class="row sp" style="margin-bottom:14px"><span class="sm">Activa</span><div class="switch ${o.activa ? 'on' : ''}" id="o-a"></div></div><div class="row">${id ? `<button class="btn danger" id="o-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="o-ok">Guardar</button></div>`);
    $$('[data-os],[data-od]').forEach(x => x.onclick = () => x.classList.toggle('on')); $('#o-a').onclick = e => e.currentTarget.classList.toggle('on');
    $('#o-ok').onclick = () => { if (!$('#o-t').value.trim()) return toast('Falta el título', 'x'); S.guardar('offers', { ...o, titulo: $('#o-t').value.trim(), desc: $('#o-d').value.trim(), tipo: $('#o-k').value, valor: +$('#o-v').value || 0, vence: $('#o-f').value, servicios: $$('[data-os]').filter(x => x.classList.contains('on')).map(x => x.dataset.os), dias: $$('[data-od]').filter(x => x.classList.contains('on')).map(x => +x.dataset.od), activa: $('#o-a').classList.contains('on') }); closeSheet(); toast('Oferta guardada: ya se ve en tu app'); };
    if (id) $('#o-del').onclick = () => { S.guardar('offers', { id, borrado: true }); closeSheet(); };
  }
  function editCupon(id) {
    const c = id ? S.coupons(tid).find(x => x.id === id) : { id: S.uid('u'), tid, codigo: '', tipo: 'pct', valor: 10, activo: true, usos: 0, max: 0, vence: '', nota: '' };
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} cupón</h2><div class="field"><label>Código</label><input id="u-c" value="${esc(c.codigo)}" style="text-transform:uppercase" placeholder="VERANO15"></div>
      <div class="grid g3"><div class="field"><label>Tipo</label><select id="u-k"><option value="pct" ${c.tipo === 'pct' ? 'selected' : ''}>%</option><option value="monto" ${c.tipo === 'monto' ? 'selected' : ''}>$</option></select></div><div class="field"><label>Valor</label><input id="u-v" type="number" value="${c.valor}"></div><div class="field"><label>Máx. usos</label><input id="u-m" type="number" value="${c.max || 0}"></div></div>
      <div class="grid g2"><div class="field"><label>Vence</label><input id="u-f" type="date" value="${c.vence || ''}"></div><div class="field"><label>Nota</label><input id="u-n" value="${esc(c.nota || '')}"></div></div>
      <div class="row sp" style="margin-bottom:14px"><span class="sm">Activo</span><div class="switch ${c.activo ? 'on' : ''}" id="u-a"></div></div><div class="row">${id ? `<button class="btn danger" id="u-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="u-ok">Guardar</button></div>`);
    $('#u-a').onclick = e => e.currentTarget.classList.toggle('on');
    $('#u-ok').onclick = () => { const code = $('#u-c').value.trim().toUpperCase().replace(/\s+/g, ''); if (!code) return; S.guardar('coupons', { ...c, codigo: code, tipo: $('#u-k').value, valor: +$('#u-v').value || 0, max: +$('#u-m').value || 0, vence: $('#u-f').value, nota: $('#u-n').value, activo: $('#u-a').classList.contains('on') }); closeSheet(); toast('Cupón guardado'); };
    if (id) $('#u-del').onclick = () => { S.guardar('coupons', { id, borrado: true }); closeSheet(); };
  }

  /* ================= MARKETING ================= */
  function marketing() {
    const t = T(); const hoy = new Date(); const lim = S.iso(S.addDays(hoy, -45)); const mesC = String(hoy.getMonth() + 1).padStart(2, '0'); const link = location.href.split('#')[0] + '#/s/' + t.slug;
    const ultMap = {}; S.bookings(tid).forEach(b => { if (b.estado === 'completada' && (!ultMap[b.cid] || b.inicio > ultMap[b.cid])) ultMap[b.cid] = b.inicio; });
    const futuro = new Set(S.bookings(tid).filter(b => b.estado === 'confirmada' && b.inicio >= S.iso(hoy)).map(b => b.cid));
    const inact = S.clients(tid).filter(c => ultMap[c.id] && ultMap[c.id] < lim);
    const ciclo = t.avisos?.tetoca || 21; const toca = S.clients(tid).filter(c => { const u = ultMap[c.id]; if (!u || futuro.has(c.id)) return false; const d = (hoy - S.parse(u)) / 864e5; return d >= ciclo && d < ciclo + 14; });
    const cumple = S.clients(tid).filter(c => (c.cumple || '').slice(5, 7) === mesC);
    const ocup = Array.from({ length: 7 }, (_, i) => { const d = S.addDays(hoy, i + 1); const m = S.metricas(tid, S.ymd(d), S.ymd(S.addDays(d, 1))); return [d, m.ocupacion]; }).filter(([d]) => (t.horario[d.getDay()] || []).length).sort((a, b) => a[1] - b[1]);
    const flojo = ocup[0];
    const res = S.bookings(tid).filter(b => b.estado === 'completada' && b.inicio >= S.iso(S.addDays(hoy, -3))).map(b => S.client(b.cid)).filter((c, i, a) => c && a.indexOf(c) === i);
    const camp = [
      [ic('cal', 24), '«Ya te toca»', `${toca.length} clientes ya pasaron ${ciclo} días desde su última visita y no tienen cita.`, toca, c => `Hola ${c.nombre.split(' ')[0]} 👋 ¡Ya te toca! Aparta tu hora en ${t.nombre} en 10 segundos 👉 ${link}`],
      [ic('clock', 24), 'Recupera a los que no vuelven', `${inact.length} clientes no vienen hace más de 45 días.`, inact, c => `Hola ${c.nombre.split(' ')[0]} 👋 ¡Te extrañamos en ${t.nombre}! ${S.cuponValido(tid, 'VUELVE10') ? 'Esta semana tienes 10% con el código VUELVE10. ' : ''}Reserva aquí 👉 ${link}`],
      [ic('gift', 24), 'Cumpleañeros del mes', `${cumple.length} clientes cumplen años este mes.`, cumple, c => `¡Feliz cumpleaños, ${c.nombre.split(' ')[0]}! 🎉 En ${t.nombre} queremos celebrarlo contigo. Aparta tu cita de cumpleaños 👉 ${link}`],
      [ic('chart', 24), `Llena tu día flojo${flojo ? ': ' + DIAS[flojo[0].getDay()] + ' ' + flojo[0].getDate() : ''}`, flojo ? `Ese día va al ${Math.round(flojo[1] * 100)}% de ocupación.` : 'Tu semana está llena.', S.clients(tid).filter(c => ultMap[c.id]).slice(0, 25), c => `Hola ${c.nombre.split(' ')[0]} ✦ Tenemos espacios el ${flojo ? fechaL(flojo[0]) : 'esta semana'}. Aparta el tuyo 👉 ${link}`],
      [ic('star', 24), 'Pide reseñas en Google', `${res.length} clientes atendidos en los últimos 3 días.`, res, c => `Hola ${c.nombre.split(' ')[0]}, gracias por venir a ${t.nombre} 💛 ¿Nos regalas 1 minuto para dejar tu reseña en Google? Nos ayuda muchísimo 🙏`],
    ];
    layout(`${head('Marketing', 'Campañas listas para enviar por WhatsApp, una por una, para cuidar tu número.')}${anuncio()}<div style="height:12px"></div>
      <div class="grid g2 rsp stagger">${camp.map(([e, ti, d, l], i) => `<div class="card tilt flat"><div class="pop"><div class="ic-g">${e}</div><h3 style="margin:8px 0 4px">${ti}</h3><p class="mut sm" style="margin:0 0 14px">${d}</p><button class="btn sm" data-camp="${i}" ${l.length ? '' : 'disabled'}>${ic('wa', 16)} Preparar ${l.length} mensajes</button></div></div>`).join('')}
        <div class="card flat"><div class="ic-g">${ic('copy', 30)}</div><h3 style="margin:8px 0 4px">QR y link para tu local</h3><p class="mut sm" style="margin:0 0 14px">Para el mostrador, el espejo, la bio de Instagram y tu WhatsApp Business.</p><div class="row wrapx"><button class="btn ghost sm" data-a="copiar">${ic('copy', 15)} Copiar link</button><button class="btn sm" data-a="compartir">${ic('qr', 15)} Ver QR</button></div></div></div>
      <div class="card flat in3" style="margin-top:12px"><h3>${ic('bell', 18)} Lista de espera</h3>${S.waitlist(tid).length ? S.waitlist(tid).slice(-8).reverse().map(w => `<div class="li"><div class="g"><div class="sm b">${esc(w.nombre)}</div><div class="xs mut">Quiere ${fechaL(S.parse(w.fecha + 'T00:00'))} · ${w.items.map(i => esc(S.service(i)?.nombre)).join(' + ')}</div></div><a class="btn ghost sm" target="_blank" href="${wa(w.tel, `Hola ${w.nombre}, se liberó un espacio en ${t.nombre} 🎉 ¿Lo apartamos? 👉 ${link}`)}">${ic('wa', 15)} Avisar</a></div>`).join('') : '<p class="mut sm">Cuando un día esté lleno, tus clientes pueden anotarse aquí.</p>'}</div>`);
    $$('[data-camp]').forEach(b => b.onclick = () => { const [, ti, , l, msg] = camp[+b.dataset.camp]; let i = 0;
      const paso = () => { if (i >= l.length) { closeSheet(); toast('Campaña completada'); return; } const c = l[i];
        sheet(`<div class="row sp"><h2>${ti}</h2><span class="pill">${i + 1} / ${l.length}</span></div><div class="row" style="margin:14px 0">${avatar(c, 'r')}<div class="g"><div class="b">${esc(c.nombre)}</div><div class="xs mut">${esc(c.tel)}</div></div></div>
          <textarea id="m-t" rows="5">${esc(msg(c))}</textarea><div class="row" style="margin-top:12px"><button class="btn ghost" id="m-s">Saltar</button><a class="btn g" id="m-e" target="_blank" href="${wa(c.tel, msg(c))}">${ic('wa', 17)} Abrir WhatsApp y enviar</a></div><p class="xs dim c" style="margin-top:8px">Se abre WhatsApp con el mensaje listo; tú lo envías.</p>`);
        $('#m-t').oninput = () => $('#m-e').href = wa(c.tel, $('#m-t').value);
        $('#m-e').onclick = () => { S.msg(tid, { cid: c.id, tipo: 'Campaña: ' + ti, texto: $('#m-t').value, canal: 'WhatsApp (manual)' }); i++; setTimeout(paso, 600); }; $('#m-s').onclick = () => { i++; paso(); }; };
      paso(); });
  }

  /* ================= MENSAJES ================= */
  function mensajes() {
    const t = T(); const a = t.avisos || {}; const hoy = S.ymd(new Date()); const sem = S.iso(S.addDays(new Date(), -7));
    S.procesarAuto(tid);
    S.outbox(tid).filter(m => m.canal === 'Panel' && !m.visto).forEach(m => S.guardar('outbox', { id: m.id, visto: true }));
    const todos = S.outbox(tid); const act = FLUJOS.filter(f => S.flujoActivo(t, f.k)).length;
    const cuenta = k => todos.filter(m => m.flujo === k).length;
    const paraChip = p => `<span class="pill" style="font-size:11px">${PARA[p]}</span>`;
    const ajuste = g => g === 'Citas' ? `<div class="row sp" style="margin:10px 0 2px"><span class="sm mut">Recordatorio del día</span><select data-ant style="width:auto;padding:8px">${[30, 60, 120, 180].map(m => `<option value="${m}" ${(a.antes || 120) === m ? 'selected' : ''}>${m < 60 ? m + ' min' : m / 60 + ' h'} antes</option>`).join('')}</select></div>`
      : g === 'Recuperar clientes' ? `<div class="row sp" style="margin:10px 0 2px"><span class="sm mut">«Te toca» después de</span><select data-tt style="width:auto;padding:8px">${[14, 21, 28, 35].map(m => `<option value="${m}" ${(a.tetoca || 21) === m ? 'selected' : ''}>${m} días</option>`).join('')}</select></div><div class="row sp" style="margin:6px 0 2px"><span class="sm mut">Máximo por día (cuida tu número)</span><select data-tope style="width:auto;padding:8px">${[10, 25, 50, 100].map(m => `<option value="${m}" ${(t.autoTope || 25) === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>` : '';
    const flujos = `<div class="grid g2 rsp stagger">${GRUPOS.map(g => `<div class="card flat"><h3 style="margin:0 0 6px">${g}</h3>${FLUJOS.filter(f => f.g === g).map(f => `<div class="li" style="align-items:center"><div class="g"><div class="row" style="gap:6px;flex-wrap:wrap"><span class="sm b">${esc(f.n)}</span>${paraChip(f.para)}</div><div class="xs mut">${esc(f.cuando)}${cuenta(f.k) ? ` · ${cuenta(f.k)} enviados` : ''}</div></div><button class="btn ghost sm" data-ed="${f.k}" aria-label="Editar mensaje">${ic('edit', 15)}</button>${f.fijo ? '<span class="xs dim" style="width:46px;text-align:center">Siempre</span>' : `<div class="switch ${S.flujoActivo(t, f.k) ? 'on' : ''}" data-fl="${f.k}" role="switch" aria-label="${esc(f.n)}"></div>`}</div>`).join('')}${ajuste(g)}</div>`).join('')}</div>`;
    const fil = st.mfil || ''; const ms = todos.filter(m => !fil || m.flujo === fil).slice().reverse().slice(0, 80);
    const hist = `<div class="card flat"><div class="row sp wrapx" style="gap:8px"><h3 style="margin:0">Historial</h3><select data-mf style="width:auto;padding:8px"><option value="">Todos los mensajes</option>${FLUJOS.map(f => `<option value="${f.k}" ${fil === f.k ? 'selected' : ''}>${esc(f.n)} · ${PARA[f.para]}</option>`).join('')}</select></div>
      <div style="max-height:62vh;overflow:auto;margin-top:8px">${ms.map(m => `<div class="li" style="align-items:flex-start"><div class="ico" style="width:34px;height:34px">${ic(m.canal === 'WhatsApp' ? 'wa' : m.canal === 'Equipo' ? 'user' : 'bell', 16)}</div><div class="g"><div class="row sp"><span class="xs b">${esc(m.tipo || '')}${m.para ? ' · ' + PARA[m.para] : ''}</span><span class="xs dim">${m.fecha.slice(5, 16).replace('T', ' ')}</span></div><div class="xs mut">${m.para === 'equipo' && m.staffId ? esc(S.member(m.staffId)?.nombre || '') + ': ' : m.cid ? esc(S.client(m.cid)?.nombre || '') + ': ' : ''}${esc(m.texto)}</div></div></div>`).join('') || '<div class="empty">Aún no hay mensajes</div>'}</div></div>`;
    const tab = st.mtab || 'flujos';
    const u = S.usoMensajes(tid); const barra = (us, li) => { const p = li ? Math.min(100, Math.round(us / li * 100)) : 100; return `<div style="height:8px;border-radius:6px;background:var(--line,rgba(0,0,0,.08));overflow:hidden;margin-top:6px"><i style="display:block;height:100%;width:${p}%;background:${p >= 100 ? 'var(--bad,#E5484D)' : p >= 80 ? '#F5A524' : 'var(--brand)'}"></i></div>`; };
    const cupo = `<div class="card flat" style="margin-bottom:12px"><div class="row sp wrapx" style="gap:8px"><h3 style="margin:0">Mensajes de WhatsApp este mes</h3><span class="pill">Plan ${u.plan}</span></div>
      <div class="grid g2 rsp" style="margin-top:10px;gap:14px"><div><div class="row sp"><span class="sm">Recordatorios y confirmaciones</span><span class="sm b">${u.wa.usado} / ${u.wa.limite}</span></div>${barra(u.wa.usado, u.wa.limite)}<div class="xs mut" style="margin-top:4px">Nunca se cortan. Pasado el límite: $9 por cada 500 extra.</div></div>
      <div><div class="row sp"><span class="sm">Campañas automáticas</span><span class="sm b">${u.camp.limite ? u.camp.usado + ' / ' + u.camp.limite : 'Plan Pro'}</span></div>${u.camp.limite ? barra(u.camp.usado, u.camp.limite) : ''}<div class="xs mut" style="margin-top:4px">${u.camp.limite ? 'Al llegar al límite se pausan hasta el próximo mes ($12 por 100 más).' : 'Te toca, te extrañamos y cumpleaños salen solos en el plan Pro.'}</div></div></div></div>`;
    layout(`${head('Automatizaciones', 'Glow les escribe a tus clientes, a tu equipo y a ti en el momento justo. Tú decides qué se envía y con qué palabras.')}<div class="card flat" id="wa-off" style="margin-bottom:12px;border-color:var(--warn)" ${T().demo || funciones.avisos !== false ? 'hidden' : ''}><b>Los WhatsApp de tu negocio todavía están apagados</b><p class="sm mut" style="margin:4px 0 0">Tus clientes reservan normal, pero aún no reciben confirmaciones ni recordatorios. Escríbenos para encenderlos.</p></div>${cupo}
      <div class="grid g3 in" style="margin-bottom:14px"><div class="kpi"><div class="l">Automatizaciones activas</div><div class="v">${act} de ${FLUJOS.length}</div></div><div class="kpi"><div class="l">Mensajes hoy</div><div class="v">${todos.filter(m => m.fecha.startsWith(hoy)).length}</div></div><div class="kpi"><div class="l">Últimos 7 días</div><div class="v">${todos.filter(m => m.fecha >= sem).length}</div></div></div>
      <div class="seg in" style="margin-bottom:14px"><button class="${tab === 'flujos' ? 'on' : ''}" data-mt="flujos">Qué se envía</button><button class="${tab === 'hist' ? 'on' : ''}" data-mt="hist">Historial</button></div>
      ${tab === 'flujos' ? flujos : hist}
      <p class="xs dim c" style="margin-top:14px">En esta demo los mensajes quedan en la cola de Glow. Al conectar el WhatsApp oficial de tu negocio, salen solos con estas mismas palabras.</p>`);
    $$('[data-mt]', el).forEach(b => b.onclick = () => { st.mtab = b.dataset.mt; mensajes(); });
    $$('[data-fl]', el).forEach(s => s.onclick = () => { const k = s.dataset.fl; const on = !s.classList.contains('on'); s.classList.toggle('on', on); const au = T().auto || {}; const av = { ...(T().avisos || {}) }; if (k === 'rec24') av.h24 = on; if (k === 'gracias') av.gracias = on; S.saveTenant({ id: tid, avisos: av, auto: { ...au, [k]: { ...(au[k] || {}), on } } }); toast(on ? 'Activada' : 'Pausada'); });
    $$('[data-ed]', el).forEach(b => b.onclick = () => editarFlujo(b.dataset.ed));
    $('[data-ant]', el) && ($('[data-ant]', el).onchange = e => S.saveTenant({ id: tid, avisos: { ...T().avisos, antes: +e.target.value } }));
    $('[data-tt]', el) && ($('[data-tt]', el).onchange = e => S.saveTenant({ id: tid, avisos: { ...T().avisos, tetoca: +e.target.value } }));
    $('[data-tope]', el) && ($('[data-tope]', el).onchange = e => S.saveTenant({ id: tid, autoTope: +e.target.value }));
    $('[data-mf]', el) && ($('[data-mf]', el).onchange = e => { st.mfil = e.target.value; mensajes(); });
  }
  function editarFlujo(k) {
    const f = flujo(k); const t = T(); const usadas = Object.keys(VARIABLES).filter(v => f.t.includes('{' + v + '}') || ['nombre', 'negocio', 'link'].includes(v));
    const ej = { nombre: 'María', cliente: 'María González', negocio: t.nombre, fecha: 'jueves 10 de diciembre', hora: '3:00 pm', profesional: (S.staff(tid)[0]?.nombre || 'Ana').split(' ')[0], servicio: S.services(tid)[0]?.nombre || 'Corte', codigo: 'AB-12CD', link: S.linkNegocio(t), link_cita: S.linkNegocio(t) + '?cita=AB-12CD', link_confirmar: S.linkNegocio(t) + '?confirmar=AB-12CD', link_resena: S.linkNegocio(t) + '?resena=AB-12CD', premio: t.fidelidad?.premio || 'un servicio gratis', faltan: 2, sellos: 2, meta: t.fidelidad?.meta || 12, cupon: 'PROMO-7K2PQ', promo: 'Corte + barba', vence: 'lunes 14 de diciembre', citas: 18, ventas: '$342', noshow: 1, nuevos: 3, stock: 2, producto: 'Cera mate', origen: 'app' };
    sheet(`<h2>${esc(f.n)}</h2><p class="mut sm" style="margin:4px 0 12px">${esc(f.cuando)} · para: ${PARA[f.para]}</p>
      <div class="field"><label>Mensaje</label><textarea id="fl-t" rows="5">${esc(S.textoFlujo(t, k))}</textarea></div>
      <p class="xs mut" style="margin:6px 0">Toca para agregar un dato que Glow llena solo:</p><div class="row wrapx" style="gap:6px">${usadas.map(v => `<button class="chip" data-var="${v}" title="${esc(VARIABLES[v])}">{${v}}</button>`).join('')}</div>
      <label style="margin-top:14px">Así lo verá</label><div class="card flat" id="fl-prev" style="white-space:pre-wrap;font-size:14px;background:var(--surf)"></div>
      <div class="row" style="gap:8px;margin-top:14px"><button class="btn ghost" id="fl-r">Restaurar original</button><button class="btn w" id="fl-ok">${ic('check', 16)} Guardar</button></div>`);
    const ta = $('#fl-t'); const prev = () => $('#fl-prev').textContent = rellenar(ta.value, ej); prev(); ta.oninput = prev;
    $$('[data-var]').forEach(b => b.onclick = () => { const p = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, p) + '{' + b.dataset.var + '}' + ta.value.slice(ta.selectionEnd ?? p); ta.focus(); prev(); });
    const guardar = txt => { const au = T().auto || {}; S.saveTenant({ id: tid, auto: { ...au, [k]: { ...(au[k] || {}), texto: txt } } }); closeSheet(); toast('Mensaje guardado'); mensajes(); };
    $('#fl-ok').onclick = () => { if (!ta.value.trim()) return toast('Escribe el mensaje', 'x'); guardar(ta.value.trim() === f.t ? '' : ta.value.trim()); };
    $('#fl-r').onclick = () => guardar('');
  }

  /* ================= ASISTENTE IA (plan Pro) ================= */
  function asistente() {
    const t = T(); const cfg = A.config(t);
    if (!A.esPro(t)) {
      layout(`${head('Asistente IA', 'Agenda solo por WhatsApp, Instagram y Facebook, las 24 horas.')}
        <div class="card glass tilt in2"><div class="pop"><span class="pill br">Plan Pro</span><h2 style="margin:12px 0 6px">Tu recepcionista que nunca duerme</h2>
        <p class="mut">Responde a tus clientes en WhatsApp, Instagram y Facebook, les da precios y horarios, y les agenda la cita en tu agenda sin que tú toques el celular. También cambia y cancela citas, y te pasa la conversación cuando alguien pide hablar con una persona.</p>
        <div class="stat-line"><span>Tu plan actual</span><b>${t.plan} · ${S.money(S.mensualidad(t))}/mes${t.cobro?.precioEspecial ? ' (precio especial)' : ''}</b></div><div class="stat-line"><span>Plan Pro</span><b>${S.money(S.PRECIOS.Pro)}/mes</b></div>
        <button class="btn w" data-pro style="margin-top:14px">${ic('spark', 17)} Quiero el plan Pro</button></div></div>`);
      $('[data-pro]', el).onclick = () => { S.msg('glow', { canal: 'Panel', estado: 'entregado', tipo: 'Solicitud de plan Pro', texto: `${t.nombre} quiere pasar al plan Pro.` }); toast('¡Listo! Glow te contacta para activarlo'); };
      return;
    }
    const chs = S.chats(tid).slice().sort((a, b) => (b.actualizado || '').localeCompare(a.actualizado || ''));
    const porIA = S.bookings(tid).filter(b => b.nota === 'Agendada por el asistente');
    const tab = st.atab || 'probar'; const can = st.acan || 'whatsapp';
    const icCanal = k => ({ whatsapp: ic('wa', 15), instagram: ic('camera', 15), facebook: ic('globe', 15), telefono: ic('bell', 15) }[k] || ic('spark', 15));
    const conectado = k => !!(t.canales || {})[k]?.conectado || (k === 'whatsapp' && !!t.whatsapp?.conectado);
    const canales = `<div class="grid g3 rsp stagger">${Object.entries(A.CANALES).map(([k, l]) => `<div class="card flat"><div class="row sp"><b>${icCanal(k)} ${l}</b><span class="pill ${conectado(k) ? 'ok' : 'warn'}">${conectado(k) ? 'Conectado' : 'Por conectar'}</span></div>
      <p class="xs mut" style="margin:8px 0 0">${k === 'whatsapp' ? 'Con el WhatsApp Business oficial de tu negocio.' : k === 'instagram' ? 'Mensajes directos de tu cuenta de Instagram profesional.' : 'Mensajes de tu página de Facebook (Messenger).'} ${k === 'whatsapp' ? (conectado(k) ? `Número ${esc(t.whatsapp?.numero || '')} conectado: los recordatorios salen desde él y el asistente contesta solo.` : 'Tu número sigue funcionando en tu teléfono.') : 'Escríbenos por WhatsApp y lo conectamos contigo.'}</p>${k === 'whatsapp' && !conectado(k) ? `<button class="btn sm w" data-a="wa-con" style="margin-top:10px">${ic('wa', 15)} Conectar WhatsApp</button>` : ''}</div>`).join('')}</div>`;
    const probar = `<div class="card flat" style="max-width:560px"><div class="row wrapx" style="gap:6px;margin-bottom:10px">${Object.entries(A.CANALES).map(([k, l]) => `<button class="chip ${can === k ? 'on' : ''}" data-can="${k}">${icCanal(k)} ${l}</button>`).join('')}<button class="chip" data-a="reiniciar">Reiniciar prueba</button></div>
      <div id="ia-chat" class="col" style="gap:8px;min-height:260px;max-height:52vh;overflow:auto;padding:8px;border-radius:16px;background:var(--surf)">${(() => { const ch = S.chats(tid).find(c => c.clave === 'prueba-' + can); return ch ? ch.msgs.map(m => `<div class="bub ${m.de === 'cliente' ? 'yo' : 'ia'}" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(m.t)}</div>`).join('') : `<p class="xs mut c" style="margin:auto">Escribe como si fueras un cliente. Prueba: «Hola», «¿cuánto cuesta el corte?», «quiero cita mañana en la tarde», «quiero cancelar».</p>`; })()}</div>
      <form id="ia-f" class="row" style="gap:8px;margin-top:10px"><input id="ia-in" placeholder="Escribe un mensaje…" autocomplete="off"><button class="btn" aria-label="Enviar">${ic('next', 16)}</button></form></div>`;
    const convs = `<div class="card flat">${chs.filter(c => !String(c.clave).startsWith('prueba-')).length ? chs.filter(c => !String(c.clave).startsWith('prueba-')).map(c => { const u = c.msgs[c.msgs.length - 1]; return `<div class="li" data-ch="${c.id}" style="cursor:pointer"><div class="ico" style="width:36px;height:36px">${icCanal(c.canal)}</div><div class="g"><div class="row sp"><span class="sm b">${esc(c.contacto.nombre || c.contacto.handle || c.contacto.tel || 'Cliente')}</span><span class="pill ${c.estado === 'humano' ? 'warn' : ''}" style="font-size:11px">${c.estado === 'humano' ? 'Te necesita' : 'Asistente'}</span></div><div class="xs mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(u?.t || '')}</div></div></div>`; }).join('') : '<div class="empty">Cuando tus clientes escriban por WhatsApp, Instagram o Facebook, sus conversaciones aparecen aquí.</div>'}</div>`;
    const ajustes = `<div class="card flat" style="max-width:560px"><div class="row sp"><span class="b">Asistente encendido</span><div class="switch ${cfg.activo ? 'on' : ''}" data-act role="switch" aria-label="Asistente encendido"></div></div>
      <div class="field" style="margin-top:12px"><label>Nombre del asistente</label><input id="ia-n" value="${esc(cfg.nombre)}" placeholder="Ej.: Sofi"></div>
      <div class="field"><label>Tono</label><select id="ia-t">${[['cercano', 'Cercano y alegre'], ['formal', 'Formal y profesional'], ['breve', 'Breve y directo']].map(([k, l]) => `<option value="${k}" ${cfg.tono === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Lo que debe saber de tu negocio</label><textarea id="ia-i" rows="4" placeholder="Ej.: Hay parqueo gratis. No hacemos tintes los sábados. Los niños menores de 5 años solo con Carlos.">${esc(cfg.instrucciones)}</textarea></div>
      <button class="btn w" data-a="guardar-ia">${ic('check', 16)} Guardar</button></div>`;
    layout(`${head('Asistente IA', 'Responde y agenda solo por WhatsApp, Instagram y Facebook, las 24 horas.')}
      <div class="grid in" style="grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px"><div class="kpi"><div class="l">Chats</div><div class="v">${chs.filter(c => !String(c.clave).startsWith('prueba-')).length}</div></div><div class="kpi"><div class="l">Citas agendadas</div><div class="v grad-t">${porIA.length}</div></div><div class="kpi"><div class="l">Te necesitan</div><div class="v">${chs.filter(c => c.estado === 'humano').length}</div></div></div>
      ${canales}
      <div class="seg in ia-tabs" style="margin:16px 0 12px">${[['probar', 'Probarlo'], ['llamadas', 'Llamadas'], ['conv', 'Conversaciones'], ['ajustes', 'Ajustes']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-at="${k}">${l}</button>`).join('')}</div>
      ${tab === 'probar' ? probar : tab === 'llamadas' ? LL.tarjeta(t) : tab === 'conv' ? convs : ajustes}`);
    $('[data-a="llamar"]', el) && ($('[data-a="llamar"]', el).onclick = () => LL.probar(T()));
    const box = $('#ia-chat', el); if (box) box.scrollTop = box.scrollHeight;
    $$('[data-at]', el).forEach(b => b.onclick = () => { st.atab = b.dataset.at; asistente(); });
    $$('[data-can]', el).forEach(b => b.onclick = () => { st.acan = b.dataset.can; asistente(); });
    $('[data-a="reiniciar"]', el) && ($('[data-a="reiniciar"]', el).onclick = () => { const ch = S.chats(tid).find(c => c.clave === 'prueba-' + can); if (ch) S.saveChat({ id: ch.id, msgs: [], paso: 'inicio', datos: {}, estado: 'ia', contacto: { nombre: '', tel: can === 'whatsapp' ? '6' + String(Math.random()).slice(2, 9) : '', handle: 'prueba-' + can } }); asistente(); });
    const f = $('#ia-f', el); if (f) f.onsubmit = e => { e.preventDefault(); const v = $('#ia-in', el).value.trim(); if (!v) return;
      const contacto = can === 'whatsapp' ? { tel: 'prueba-' + can, nombre: '' } : { handle: 'prueba-' + can, nombre: can === 'instagram' ? 'Cliente de Instagram' : 'Cliente de Facebook' };
      let ch = S.chats(tid).find(c => c.clave === 'prueba-' + can);
      if (!ch) { ch = S.saveChat({ id: S.uid('ch'), tid, canal: can, clave: 'prueba-' + can, contacto: { nombre: '', tel: can === 'whatsapp' ? '6' + String(Math.random()).slice(2, 9) : '', handle: 'prueba-' + can }, msgs: [], paso: 'inicio', datos: {}, estado: 'ia', creado: S.iso(new Date()) }); }
      A.responder(tid, can, { ...ch.contacto, tel: ch.contacto.tel, handle: ch.contacto.handle, clave: 'prueba-' + can }, v); st.atab = 'probar'; asistente(); setTimeout(() => $('#ia-in', el)?.focus(), 50); };
    $$('[data-ch]', el).forEach(x => x.onclick = () => verChat(x.dataset.ch));
    $('[data-a="wa-con"]', el) && ($('[data-a="wa-con"]', el).onclick = async e => {
      if (!WA.disponible(t)) return sheet(`<h2>Conectar tu WhatsApp</h2><p class="mut">Cuando tu cuenta de Glow esté activa, tocas este botón, entras con tu Facebook, eliges el número de tu negocio y escaneas un código desde WhatsApp Business. Tarda unos 2 minutos.</p>
        <div class="stat-line"><span>Tu número</span><b>Sigue en tu teléfono</b></div><div class="stat-line"><span>Recordatorios</span><b>Salen desde tu número</b></div><div class="stat-line"><span>Asistente IA</span><b>Contesta y agenda solo</b></div>
        <p class="xs dim" style="margin-top:10px">Meta cobra aparte los mensajes que envía tu negocio fuera de una conversación abierta (recordatorios). Lo agregas en tu cuenta de Meta al conectar.</p>`);
      const b = e.currentTarget; b.disabled = true; const txt = b.innerHTML; b.textContent = 'Conectando…';
      try { const r = await WA.conectar(t); S.saveTenant({ id: tid, whatsapp: { conectado: true, numero: r.numero || '', desde: S.iso(new Date()) }, asistente: { ...A.config(T()), activo: true } }); toast('¡WhatsApp conectado! El asistente ya contesta'); asistente(); }
      catch (err) { toast(err.message); b.disabled = false; b.innerHTML = txt; } });
    $('[data-act]', el) && ($('[data-act]', el).onclick = e => { const on = !e.target.classList.contains('on'); e.target.classList.toggle('on', on); S.saveTenant({ id: tid, asistente: { ...A.config(T()), activo: on } }); toast(on ? 'Asistente encendido' : 'Asistente apagado'); });
    $('[data-a="guardar-ia"]', el) && ($('[data-a="guardar-ia"]', el).onclick = () => { S.saveTenant({ id: tid, asistente: { ...A.config(T()), nombre: $('#ia-n', el).value.trim() || 'Glow', tono: $('#ia-t', el).value, instrucciones: $('#ia-i', el).value.trim() } }); toast('Asistente guardado'); });
  }
  function verChat(id) {
    const c = S.chat(id); if (!c) return;
    sheet(`<h2>${esc(c.contacto.nombre || c.contacto.handle || c.contacto.tel || 'Cliente')}</h2><p class="xs mut" style="margin:2px 0 10px">${A.CANALES[c.canal] || 'Teléfono'} · ${c.estado === 'humano' ? 'Esperando a una persona' : 'Lo atiende el asistente'}</p>
      <div class="col" style="gap:8px;max-height:46vh;overflow:auto;padding:8px;border-radius:16px;background:var(--surf)">${c.msgs.map(m => `<div class="bub ${m.de === 'cliente' ? 'ia' : 'yo'}" style="white-space:pre-wrap;overflow-wrap:anywhere">${m.de === 'humano' ? '<b>Tú:</b> ' : ''}${esc(m.t)}</div>`).join('')}</div>
      ${c.canal === 'telefono' ? (c.contacto.tel ? `<div class="grid g2" style="margin-top:10px"><a class="btn" href="tel:+${esc(String(c.contacto.tel).replace(/\D/g, ''))}">Llamar</a><a class="btn ghost" target="_blank" rel="noopener" href="${wa(c.contacto.tel, `Hola, te escribimos de ${T().nombre} por tu llamada.`)}">${ic('wa', 16)} WhatsApp</a></div>` : '') : `<form id="h-f" class="row" style="gap:8px;margin-top:10px"><input id="h-in" placeholder="Responder como persona…"><button class="btn" aria-label="Enviar">${ic('next', 16)}</button></form>`}
      ${c.canal !== 'telefono' && c.estado === 'humano' ? `<button class="btn ghost w" id="h-ia" style="margin-top:8px">Devolver al asistente</button>` : ''}`);
    $('#h-f').onsubmit = e => { e.preventDefault(); const v = $('#h-in').value.trim(); if (!v) return; A.responderHumano(id, v); verChat(id); };
    $('#h-ia') && ($('#h-ia').onclick = () => { A.devolverAIA(id); closeSheet(); toast('El asistente vuelve a atender'); });
  }

  /* ================= REPORTES ================= */
  function reportes() {
    const hoy = new Date(); const per = { semana: [S.addDays(hoy, -6), 'Últimos 7 días'], mes: [new Date(hoy.getFullYear(), hoy.getMonth(), 1), 'Este mes'], pasado: [new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1), 'Mes pasado'], tres: [S.addDays(hoy, -89), 'Últimos 90 días'] }[st.per];
    const desde = S.ymd(per[0]); const hasta = st.per === 'pasado' ? S.ymd(new Date(hoy.getFullYear(), hoy.getMonth(), 1)) : S.ymd(S.addDays(hoy, 1));
    const vs = S.sales(tid).filter(v => v.fecha >= desde && v.fecha < hasta); const bs = S.bookings(tid).filter(b => b.inicio >= desde && b.inicio < hasta);
    const m = S.metricas(tid, desde, hasta); const gas = S.expenses(tid).filter(x => x.fecha >= desde && x.fecha < hasta);
    const ing = vs.reduce((a, v) => a + v.sub, 0), g = gas.reduce((a, x) => a + x.monto, 0), com = S.staff(tid).reduce((a, mm) => a + vs.filter(v => v.staffId === mm.id).reduce((x, v) => x + (v.servicios ?? v.sub) + (v.cubierto || 0), 0) * mm.comision / 100, 0);
    const porM = S.staff(tid).map(mm => { const v = vs.filter(x => x.staffId === mm.id); const b = bs.filter(x => x.staffId === mm.id); const r = S.reviews(tid).filter(x => x.staffId === mm.id); return [mm, v.reduce((a, x) => a + S.baseCom(x), 0), b.filter(x => x.estado === 'completada').length, v.reduce((a, x) => a + (x.propina || 0), 0), r.length ? r.reduce((a, x) => a + x.estrellas, 0) / r.length : 0]; });
    const porS = cuenta(bs.filter(b => b.estado === 'completada').flatMap(b => b.items)).slice(0, 8);
    const canales = cuenta(bs.map(b => b.origen)); const metodos = METODOS.map(k => [k, vs.reduce((a, v) => a + S.porMetodo(v, k), 0)]); const totM = Math.max(1, metodos.reduce((a, x) => a + x[1], 0));
    const nuevos = S.clients(tid).filter(c => c.creado >= desde && c.creado < hasta).length;
    layout(`${head('Reportes', per[1], `<button class="btn ghost sm" data-a="xls">${ic('copy', 15)} Exportar ventas</button>`)}${tabs([['semana', '7 días'], ['mes', 'Este mes'], ['pasado', 'Mes pasado'], ['tres', '90 días']], st.per, 'per')}
      <div class="grid g4 stagger"><div class="kpi"><div class="l">Ventas (sin ${S.IMP})</div><div class="v grad-t" data-n="${ing}" data-pre="${S.pais().simbolo}">0</div></div><div class="kpi"><div class="l">Gastos</div><div class="v" data-n="${g}" data-pre="$">0</div></div><div class="kpi"><div class="l">Comisiones equipo</div><div class="v" data-n="${com}" data-pre="$">0</div></div><div class="kpi"><div class="l">Ganancia estimada</div><div class="v" data-n="${ing - g - com}" data-pre="$">0</div></div>
        <div class="kpi"><div class="l">Citas atendidas</div><div class="v" data-n="${m.completadas}">0</div></div><div class="kpi"><div class="l">Ticket promedio</div><div class="v" data-n="${m.ticket}" data-pre="$" data-dec="2">0</div></div><div class="kpi"><div class="l">No vinieron</div><div class="v" data-n="${m.noshow}">0</div><div class="xs mut">${m.citas ? Math.round(m.noshow / m.citas * 100) : 0}%</div></div><div class="kpi"><div class="l">Clientes nuevos</div><div class="v" data-n="${nuevos}">0</div></div></div>
      <div class="card flat pad0 in2" style="margin-top:12px"><table class="t"><thead><tr><th>Profesional</th><th>Vendió</th><th>Servicios</th><th class="hide-m">Propinas</th><th class="hide-m">Comisión</th><th class="hide-m">★</th></tr></thead><tbody>${porM.map(([mm, v, n, p, r]) => `<tr><td><div class="row">${avatar(mm, 'r', 'width:30px;height:30px;font-size:11px')}<b>${esc(mm.nombre)}</b></div></td><td>${S.money(v)}</td><td>${n}</td><td class="hide-m">${S.money(p)}</td><td class="hide-m">${S.money(v * mm.comision / 100)}</td><td class="hide-m">${r ? r.toFixed(1) : '—'}</td></tr>`).join('')}</tbody></table></div>
      <div class="grid g3 rsp" style="margin-top:12px"><div class="card flat in3"><h3>Servicios más vendidos</h3>${porS.map(([sid, n]) => `<div class="stat-line"><span>${esc(S.service(sid)?.nombre)}</span><b>${n}</b></div>`).join('')}</div>
        <div class="card flat in3"><h3>¿De dónde vienen tus citas?</h3>${canales.map(([k, n]) => `<div class="stat-line"><span>${{ app: 'Tu app', instagram: 'Instagram', whatsapp: 'WhatsApp', google: 'Google', 'recepción': 'Recepción', 'sin cita': 'Sin cita' }[k] || esc(k)}</span><b>${n}</b></div>`).join('')}</div>
        <div class="card flat in4"><h3>Cómo te pagan</h3>${metodos.map(([k, v]) => `<div style="margin:8px 0"><div class="row sp sm"><span>${k}</span><b>${S.money(v)}</b></div><div style="height:6px;border-radius:9px;background:var(--card2);margin-top:4px"><div style="height:100%;width:${v / totM * 100}%;background:var(--grad);border-radius:9px"></div></div></div>`).join('')}</div></div>
      <div class="card flat in4" style="margin-top:12px"><div class="row sp"><h3>Gastos</h3><button class="btn ghost sm" data-a="gasto">${ic('plus', 15)} Gasto</button></div>${gas.length ? gas.slice().reverse().map(x => `<div class="stat-line"><span>${esc(x.concepto)} <span class="xs mut">· ${esc(x.cat)} · ${x.fecha}</span></span><b>${S.money(x.monto)}</b></div>`).join('') : '<p class="mut sm">Sin gastos en este periodo.</p>'}</div>`);
  }

  /* ================= EQUIPO ================= */
  function equipo() {
    const mes = S.ymd(new Date()).slice(0, 7); const t = T();
    layout(`${head('Equipo', 'Fotos, horarios, comisiones, sucursal y acceso con PIN', `<button class="btn sm" data-a="mem">${ic('plus', 16)} Agregar</button>`)}
      <div class="grid g3 rsp stagger">${S.staff(tid).map(m => { const v = S.sales(tid).filter(x => x.staffId === m.id && x.fecha.startsWith(mes)).reduce((a, x) => a + S.baseCom(x), 0); const r = S.reviews(tid).filter(x => x.staffId === m.id); return `<div class="card tilt" data-m="${m.id}" style="cursor:pointer"><div class="row pop">${avatar(m, 'lg r')}<div class="g"><h3>${esc(m.nombre)}</h3><div class="xs mut">${esc(m.rol)}${(t.sucursales || []).length > 1 ? ' · ' + esc((t.sucursales.find(s => s.id === (m.sucursal || 'principal')) || {}).nombre || '') : ''}</div>${r.length ? `<div class="xs">${estrellas(r.reduce((a, x) => a + x.estrellas, 0) / r.length, 12)}</div>` : ''}</div></div>
        <div class="grid g2" style="margin-top:14px"><div><div class="xs mut">Vendió este mes</div><div class="b">${S.money(v)}</div></div><div><div class="xs mut">Comisión ${m.comision}%</div><div class="b">${S.money(v * m.comision / 100)}</div></div></div></div>`; }).join('')}</div>
      <p class="xs dim" style="margin-top:12px">Cada persona entra a la app del equipo con su PIN: <a href="#/s/${t.slug}/equipo">${location.host}${location.pathname}#/s/${t.slug}/equipo</a></p>`);
  }
  const permisosHtml = (k, x) => `<label>Qué puede hacer</label><div class="card flat" style="margin-bottom:14px;padding:6px 14px">${S.PERMISOS[k].map(([c, l]) => `<div class="row sp" style="padding:8px 0"><span class="sm">${l}</span><div class="switch ${S.permite(x, c) ? 'on' : ''}" data-pe="${c}" role="switch" aria-label="${l}"></div></div>`).join('')}</div>`;
  const leePermisos = () => Object.fromEntries($$('.sheet [data-pe]').map(x => [x.dataset.pe, x.classList.contains('on')]));
  function permisosRec() { sheet(`<h2>Recepción</h2>${permisosHtml('recepcion', { permisos: T().permisosRec })}<button class="btn w" id="pr-ok">Guardar</button>`); $$('.sheet [data-pe]').forEach(x => x.onclick = () => x.classList.toggle('on')); $('#pr-ok').onclick = () => { S.saveTenant({ id: tid, permisosRec: leePermisos() }); closeSheet(); toast('Permisos de recepción guardados', 'check'); }; }
  function editMem2(id) {
    const t = T(); const m = id ? S.member(id) : { id: S.uid('m'), tid, nombre: '', rol: 'Profesional', color: ['#7C5CFF', '#2EC5FF', '#3DDC97', '#FF5C8A'][Math.floor(Math.random() * 4)], pin: String(1000 + Math.floor(Math.random() * 8999)), servicios: null, comision: 40, bloqueos: [], libres: [], sucursal: 'principal', bio: '', galeria: [] };
    let foto = m.foto || '', gal = [...(m.galeria || [])];
    const pintaG = () => { $('#m-gal').innerHTML = gal.map((g, i) => `<div style="position:relative;aspect-ratio:1;border-radius:12px;background:url(${g}) center/cover"><button class="ico" data-rg="${i}" style="position:absolute;top:4px;right:4px;width:26px;height:26px">${ic('x', 14)}</button></div>`).join('') + `<label style="aspect-ratio:1;border-radius:12px;border:1.5px dashed var(--line2);display:grid;place-items:center;cursor:pointer;margin:0">${ic('plus')}<input type="file" accept="image/*" id="m-gf" hidden multiple></label>`;
      $$('[data-rg]').forEach(b => b.onclick = () => { gal.splice(+b.dataset.rg, 1); pintaG(); }); $('#m-gf').onchange = async e => { for (const f of [...e.target.files].slice(0, 6 - gal.length)) gal.push(await leerImagen(f, 700, .72)); pintaG(); }; };
    sheet(`<h2>${id ? 'Editar' : 'Nuevo'} integrante</h2><div class="row" style="margin:10px 0 14px"><label style="cursor:pointer;margin:0"><div id="m-ft">${avatar({ ...m, foto }, 'lg r', 'width:76px;height:76px')}</div><input type="file" accept="image/*" id="m-f" hidden></label><div class="xs mut">Toca la foto para cambiarla</div></div>
      <div class="grid g2"><div class="field"><label>Nombre</label><input id="m-n" value="${esc(m.nombre)}"></div><div class="field"><label>Cargo</label><input id="m-r" value="${esc(m.rol)}"></div></div>
      <div class="field"><label>Presentación (se ve en la app)</label><input id="m-b" value="${esc(m.bio || '')}" placeholder="Especialista en…"></div>
      <div class="grid g3"><div class="field"><label>PIN</label><input id="m-p" inputmode="numeric" maxlength="4" value="${esc(m.pin)}"></div><div class="field"><label>Comisión %</label><input id="m-c" type="number" value="${m.comision}"></div><div class="field"><label>Color</label><input id="m-k" type="color" value="${m.color}" style="height:50px;padding:6px"></div></div>
      ${(t.sucursales || []).length > 1 ? `<div class="field"><label>Sucursal</label><select id="m-su">${t.sucursales.map(s => `<option value="${s.id}" ${(m.sucursal || 'principal') === s.id ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}</select></div>` : ''}
      <label>Servicios que hace</label><div class="row wrapx" style="margin-bottom:12px">${S.services(tid).map(s => `<button class="chip ${!m.servicios || m.servicios.includes(s.id) ? 'on' : ''}" data-ms="${s.id}">${esc(s.nombre)}</button>`).join('')}</div>
      <label>Sus trabajos (galería)</label><div class="grid g4" id="m-gal" style="margin-bottom:12px"></div>
      <div class="field"><label>Día libre (no recibe citas)</label><input id="m-l" type="date"></div>${(m.libres || []).length ? `<div class="xs mut" style="margin:-6px 0 12px">Libres: ${m.libres.join(', ')}</div>` : ''}
      ${permisosHtml('equipo', m)}<div class="row">${id ? `<button class="btn danger" id="m-del">${ic('trash', 16)}</button>` : ''}<button class="btn g" id="m-ok">Guardar</button></div>`);
    pintaG();
    $('#m-f').onchange = async e => { foto = await leerImagen(e.target.files[0], 500, .8); $('#m-ft').innerHTML = avatar({ foto }, 'lg r', 'width:76px;height:76px'); };
    $$('[data-ms]').forEach(x => x.onclick = () => x.classList.toggle('on')); $$('.sheet [data-pe]').forEach(x => x.onclick = () => x.classList.toggle('on'));
    $('#m-ok').onclick = () => { const sv = $$('[data-ms]').filter(x => x.classList.contains('on')).map(x => x.dataset.ms); const libres = [...(m.libres || [])]; if ($('#m-l').value) libres.push($('#m-l').value);
      if (!$('#m-n').value.trim()) return toast('Falta el nombre', 'x');
      if (!id && S.staff(tid).length >= S.limitePros(T())) { toast(`Tu plan ${T().plan} incluye hasta ${S.limitePros(T())} profesional${S.limitePros(T()) > 1 ? 'es' : ''}. Sube de plan en Mi plan Glow.`, 'lock'); return; }
      try { S.saveStaff({ ...m, permisos: leePermisos(), foto, galeria: gal, nombre: $('#m-n').value.trim(), rol: $('#m-r').value, bio: $('#m-b').value.trim(), pin: $('#m-p').value.replace(/\D/g, '').slice(0, 4).padEnd(4, '0'), comision: +$('#m-c').value || 0, color: $('#m-k').value, sucursal: $('#m-su')?.value || m.sucursal || 'principal', servicios: sv.length === S.services(tid).length ? null : sv, libres }); closeSheet(); toast('Guardado'); } catch (e) { toast('Las fotos son muy pesadas: usa menos', 'x'); } };
    if (id) $('#m-del').onclick = () => { if (S.staff(tid).length < 2) return toast('Debe quedar al menos 1 persona', 'x'); S.saveStaff({ id, borrado: true }); closeSheet(); toast('Eliminado'); };
  }

  /* ================= AJUSTES ================= */
  /* ================= MI PLAN GLOW: lo que el negocio le paga a Glow (prototipo: tarjeta o transferencia ACH; Glow no cobra por Yappy) ================= */
  function cobroDe(t) { return t.cobro || (t.demo ? { alta: S.ymd(new Date()), inst: 'propia', instPagada: '', proximo: S.ymd(S.addDays(new Date(), 9)), avisos: {}, ejemplo: true } : { inst: 'propia', avisos: {} }); } /* sin instalación pagada (22 dic): un negocio sin cobro guardado solo debe la mensualidad */
  function porPagar(t) { const c = cobroDe(t), tt = { ...t, cobro: c };
    return !c.instPagada && S.cuotaInst(tt) > 0 ? { concepto: 'instalacion', monto: S.cuotaInst(tt), txt: 'Instalación ' + S.INST_NOMBRE[c.inst || 'propia'] } : { concepto: 'mensualidad', monto: c.pagos ? S.mensualidad(tt) : S.primerMes(tt), txt: 'Mensualidad ' + t.plan }; }
  /* Suscripción como Netflix o Spotify: al pagar con tarjeta queda suscrito y se cobra solo cada mes; la cancela cuando quiera. */
  const suscrito = c => !!(c.auto && c.tarjeta && !c.cancelada);
  const textoSuscripcion = (t, pp) => `Al suscribirte aceptas que Glow cobre ${S.money(S.mensualidad(t))} al mes a esta tarjeta${pp.monto < S.mensualidad(t) ? ` (el primer mes, ${S.money(pp.monto)})` : ''}, cada 30 días, hasta que canceles. Cancelas cuando quieras desde Mi plan Glow y sigues usando Glow hasta el final del mes pagado.`;
  function suscripcionHtml(t, c, tt) {
    const precio = S.money(c.pagos ? S.mensualidad(tt) : S.primerMes(tt)); const fin = c.proximo ? S.fechaTxt(c.proximo) : '';
    if (c.cancelada) return `<div class="card flat" style="margin-top:10px;padding:12px"><div class="sm b">Suscripción cancelada</div><div class="xs mut">No se te cobrará más.${fin ? ` Sigues usando Glow hasta el ${esc(fin)}.` : ''} Si cambias de idea, te suscribes de nuevo con un toque.</div></div>`;
    if (suscrito(c)) return `<div class="card flat" style="margin-top:10px;padding:12px"><div class="row sp"><div><div class="sm b">Suscripción activa</div><div class="xs mut">${esc(c.tarjeta)}${fin ? ` · se renueva el ${esc(fin)} por ${precio}` : ''}. Te llega el comprobante por WhatsApp.</div></div></div>
      <div class="row wrapx" style="gap:8px;margin-top:10px"><a class="btn ghost sm" href="${AYUDA(t.nombre)}" target="_blank" rel="noopener">Cambiar tarjeta</a><button class="btn ghost sm" data-a="cancelarsub">Cancelar suscripción</button></div></div>`;
    return '';
  }
  function cancelarSuscripcion() {
    const t = T(); const c = cobroDe(t); const fin = c.proximo ? S.fechaTxt(c.proximo) : 'el final del mes pagado';
    sheet(`<h2>¿Cancelar tu suscripción?</h2><p class="mut sm" style="margin:6px 0 14px">No se te cobrará más. Tu app sigue funcionando hasta el <b>${esc(fin)}</b>; después se pausa la reserva en línea y tus datos se guardan 90 días por si vuelves.</p>
      <button class="btn w" id="cs-no">Seguir con Glow</button><button class="btn ghost w" id="cs-si" style="margin-top:8px;color:var(--bad)">Sí, cancelar mi suscripción</button>`);
    $('#cs-no').onclick = closeSheet;
    $('#cs-si').onclick = async () => {
      S.guardar('tenants', { id: tid, cobro: { ...cobroDe(T()), auto: false, cancelada: S.ymd(new Date()) } });
      if (N.activa()) await N.guardarPrivado(tid, 'cobro', { token: '', canceladaEn: new Date().toISOString() }).catch(() => {});
      closeSheet(); toast('Suscripción cancelada. No se te cobrará más.', 'check'); miPlan(); };
  }
  function miPlan() {
    const t = T(), c = cobroDe(t), tt = { ...t, cobro: c }; const e = t.cobro ? S.estadoCobro(t) : { l: c.ejemplo ? 'Ejemplo de la demo' : 'Sin activar' };
    const pausa = t.estado === 'pausado' ? `<div class="card in" style="margin-bottom:12px;border:2px solid var(--bad)"><div class="b">Tu app está en pausa</div><div class="sm mut" style="margin-top:4px">${c.cancelada ? 'Tu suscripción terminó.' : 'No pudimos cobrar tu mensualidad.'} Tus clientes no pueden reservar en línea hasta que te suscribas de nuevo. Tus datos siguen guardados.</div></div>` : '';
    const P = S.PLANES.find(p => p.k === t.plan) || S.PLANES[1]; const pp = porPagar(t); const pagos = S.pagos(tid).slice().reverse();
    layout(`${head('Mi plan Glow', 'Tu plan, tus pagos y tus recibos')}${pausa}
      <div class="card glass in2"><div class="row sp" style="align-items:flex-start"><div><div class="xs mut">Tu plan</div><h2 style="margin:2px 0">${esc(t.plan)}</h2><div class="sm mut">${esc(P.d)}</div></div><div style="text-align:right"><div style="font-size:30px;font-weight:800">${S.money(P.p)}</div><div class="xs mut">al mes</div></div></div>
        <hr><div class="stat-line"><span>Estado</span><b>${S.faltaTarjeta(t) ? 'Falta activar tu prueba' : esc(e.l)}</b></div>
        <div class="stat-line"><span>Próximo cobro</span><b>${c.proximo ? fechaL(S.parse(c.proximo + 'T00:00')) : 'Cuando tu app quede en línea + ' + S.PRUEBA_DIAS + ' días'}</b></div>
        ${!c.pagos && S.primerMes(tt) < P.p ? `<div class="stat-line"><span>Tu primer mes, a mitad de precio</span><b>${S.money(S.primerMes(tt))}</b></div>` : ''}
        ${!S.cuotaInst(tt) ? '' : `<div class="stat-line"><span>Instalación</span><b>${S.INST_NOMBRE[c.inst || 'propia']}${S.cuotaInst(tt) ? ' · ' + (c.instPagada ? 'pagada' : 'pendiente') : ''}</b></div>`}
        ${suscripcionHtml(t, c, tt)}
        ${S.faltaTarjeta(t) ? `<button class="btn w" data-a="activarprueba" style="margin-top:12px">${ic('lock', 17)} Activar mis 15 días gratis</button><p class="xs mut c" style="margin:6px 0 0">Tu página de reservas se abre cuando verificas tu tarjeta ($1 que se descuenta de tu primer mes).</p>` : ''}
        <div style="margin-top:12px">${t.capacitacion ? CAP.resumen(t.capacitacion) : '<button class="btn ghost w" data-a="capglow">Agendar mi capacitación</button>'}</div>
        ${(suscrito(c) && pp.concepto === 'mensualidad' && !['atrasado'].includes(e.k)) || (S.faltaTarjeta(t) && pp.concepto === 'mensualidad') ? '' /* antes de activar hay un solo camino: la prueba (ahí mismo se puede pagar el mes) */ : `<button class="btn w" data-a="pagarglow" style="margin-top:14px">${ic('lock', 17)} ${pp.concepto === 'mensualidad' && !suscrito(c) ? `Suscribirme · ${S.money(pp.monto)}${pp.monto < P.p ? ' el primer mes' : ' al mes'}` : `Pagar ${S.money(pp.monto)} · ${esc(pp.txt)}`}</button>
        ${pp.concepto === 'mensualidad' && !suscrito(c) ? `<p class="xs mut c" style="margin:8px 0 0">${esc(textoSuscripcion(t, pp))}</p>` : ''}`}
        ${c.ejemplo ? '<p class="xs mut c" style="margin:8px 0 0">Negocio de ejemplo: los pagos son de prueba.</p>' : ''}</div>
      ${N.activa() ? `<h3 style="margin:22px 0 8px">Datos para tu factura</h3><div class="card flat" id="fx"><p class="xs mut" style="margin:0 0 10px">Con estos datos te emitimos la factura electrónica de cada mensualidad. Solo los ve el equipo de Glow.</p>
        <div class="field"><label>Nombre o razón social</label><input id="fx-n" placeholder="${esc(t.nombre)}"></div>
        <div class="grid g2"><div class="field"><label>RUC o cédula</label><input id="fx-r" placeholder="Ej.: 8-123-456"></div><div class="field"><label>DV (si tienes RUC)</label><input id="fx-d" inputmode="numeric" maxlength="2" placeholder="00"></div></div>
        <div class="field"><label>Correo para recibir la factura</label><input id="fx-c" type="email" inputmode="email" placeholder="tucorreo@gmail.com"></div>
        <button class="btn ghost w" data-a="guardarfx">${ic('check', 16)} Guardar datos de factura</button></div>` : ''}
      <a class="btn ghost w" href="${AYUDA(t.nombre)}" target="_blank" rel="noopener" style="margin-top:12px">${ic('wa', 16)} ¿Dudas con tu plan o tu pago? Escríbenos</a>
      <h3 style="margin:22px 0 8px">Cambiar de plan</h3><div class="grid g2 rsp">${S.PLANES.map(p => `<div class="card flat" style="${p.k === t.plan ? 'border:2px solid var(--brand)' : ''}"><div class="row sp"><div class="b">${p.k}</div><div class="b">${S.money(p.p)}<span class="xs mut">/mes</span></div></div><div class="xs mut" style="margin:4px 0 10px">${esc(p.d)} · ${p.pros ? 'hasta ' + p.pros + ' profesional' + (p.pros > 1 ? 'es' : '') : 'profesionales ilimitados'}</div>${p.k === t.plan ? '<span class="pill br">Tu plan</span>' : `<button class="btn ghost sm" data-plan2="${p.k}">${p.p > P.p ? 'Subir' : 'Bajar'} a ${p.k}</button>`}</div>`).join('')}</div>
      <p class="xs mut" style="margin-top:8px">Si subes de plan pagas solo la diferencia en tu próximo cobro. No hay contrato: puedes cancelar cuando quieras y llevarte tus datos.</p>
      <h3 style="margin:22px 0 8px">Pagos y recibos</h3><div class="card flat">${pagos.length ? pagos.map(p => `<div class="li" data-rec="${p.id}" style="cursor:pointer"><div class="g"><div class="sm b">${p.concepto === 'instalacion' ? 'Instalación' : 'Mensualidad'}</div><div class="xs mut">${esc(p.fecha.slice(0, 10))} · ${esc(p.metodo)}</div></div><b>${S.money(p.monto)}</b></div>`).join('') : '<div class="empty">Aún no hay pagos.</div>'}</div>`);
    if (N.activa()) cargarFactura();
  }
  async function cargarFactura() { const f = await N.leerPrivado(tid, 'facturacion'); if (!f || !$('#fx')) return; $('#fx-n').value = f.nombre || ''; $('#fx-r').value = f.ruc || ''; $('#fx-d').value = f.dv || ''; $('#fx-c').value = f.correo || ''; }
  async function guardarFactura() {
    const f = { nombre: $('#fx-n').value.trim(), ruc: $('#fx-r').value.trim().toUpperCase(), dv: $('#fx-d').value.replace(/\D/g, '').slice(0, 2), correo: $('#fx-c').value.trim().toLowerCase(), actualizado: new Date().toISOString() };
    if (!f.ruc) return toast('Escribe tu RUC o cédula', 'x');
    if (f.correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.correo)) return toast('Revisa el correo', 'x');
    try { await N.guardarPrivado(tid, 'facturacion', f); toast('Datos de factura guardados', 'check'); } catch (e) { toast('No se pudo guardar. Intenta de nuevo', 'x'); }
  }
  /* Funciones del servidor que dependen de claves (p. ej. el Yappy de Glow para la mensualidad) */
  let funciones = {}; fetch(`${PG.servidor()}/negocios/funciones?tid=${encodeURIComponent(tid)}&slug=${encodeURIComponent(T().slug)}`).then(r => r.json()).then(j => { funciones = j || {}; const d = document.getElementById('wa-off'); if (d) d.hidden = funciones.avisos !== false; }).catch(() => {});
  function pagarGlow() {
    const t = T(); const pp = porPagar(t);
    const sub = pp.concepto === 'mensualidad';
    const conYappy = PG.real(t) && funciones.yappyGlow; const conPayPal = PG.real(t) && !!funciones.paypal;
    const trasYappy = () => { closeSheet(); confetti(); toast('Pago recibido por Yappy Te enviamos el comprobante', 'check'); setTimeout(() => { miPlan(); if (!T().capacitacion) setTimeout(capGlow, 900); }, 1500); };
    pagoSheet({ monto: pp.monto, a: 'GLOW APP', concepto: pp.txt, metodos: [...(conYappy ? ['Tarjeta', 'Yappy'] : ['Tarjeta']), ...(conPayPal ? ['PayPal'] : []), 'ACH'], tel: t.tel || '', guardar: false,
      paypalReal: conPayPal ? () => CK.pagarPayPal({ tid, glow: pp.concepto, clientId: funciones.paypal, monto: pp.monto, a: 'GLOW APP', concepto: pp.concepto === 'mensualidad' ? 'Mensualidad Glow · plan ' + t.plan : pp.txt, alPagar: () => { closeSheet(); confetti(); toast('Pago recibido por PayPal Te enviamos el comprobante', 'check'); setTimeout(() => { miPlan(); if (!T().capacitacion) setTimeout(capGlow, 900); }, 1500); } }) : null,
      yappyReal: conYappy ? () => CK.pagarYappy({ glow: pp.concepto, tid, monto: pp.monto, a: 'GLOW APP', concepto: pp.concepto === 'mensualidad' ? 'Mensualidad Glow · plan ' + t.plan : pp.txt, tel: t.tel || '', listo: ['¡Pago recibido!', 'Gracias. Tu plan de Glow sigue activo.'], alPagar: trasYappy }) : null,
      enLinea: PG.real(t) ? () => CK.pagarAqui({ datos: { tipo: 'glow', tid, c: pp.concepto, suscribir: sub }, respaldo: { ruta: '/cobros/enlace', datos: { tid, c: pp.concepto, guardar: sub } }, monto: pp.monto, a: 'GLOW APP', concepto: sub ? 'Suscripción Glow · plan ' + t.plan : pp.txt, suscripcion: sub, nota: sub ? { txt: `Suscribirme por ${S.money(pp.monto)}${pp.monto < S.mensualidad(t) ? '' : ' al mes'}`, sub: pp.monto < S.mensualidad(t) ? `Después, ${S.money(S.mensualidad(t))} al mes` : `Se renueva cada 30 días por ${S.money(S.mensualidad(t))}`, auto: `el cobro de ${S.money(S.mensualidad(t))} cada 30 días hasta que canceles` } : null }) : null, onPagado: (m, ex = {}) => {
      if (!t.cobro) S.guardar('tenants', { id: tid, cobro: cobroDe(t) });
      S.registrarPago(tid, { concepto: pp.concepto, monto: pp.monto, metodo: m, nota: cobroDe(T()).ejemplo ? 'Pago de prueba (demo)' : '' });
      if (sub && m !== 'ACH') S.guardar('tenants', { id: tid, cobro: { ...T().cobro, auto: true, cancelada: null, tarjeta: 'Visa •••• 4242 (ejemplo)' } });
      if (m === 'ACH') toast('Gracias. Te confirmamos el pago al verlo en la cuenta', 'check'); else { confetti(); toast('Pago recibido Te enviamos el recibo', 'check'); }
      miPlan(); if (!T().capacitacion) setTimeout(capGlow, 900); } });
  }
  /* Activar la prueba: tarjeta verificada con $1 (Tilopay la guarda para cobrar el día 15) o pagar ya el primer mes (Yappy, PayPal, tarjeta). */
  function activarPrueba() {
    const t = T(); const c = cobroDe(t); const fin = c.prueba ? S.fechaTxt(c.prueba) : 'el día 15';
    sheet(`<h2>Activa tus 15 días gratis</h2><p class="mut sm" style="margin:6px 0 14px">Tu página de reservas se abre apenas verifiques tu tarjeta. Hoy no se cobra tu plan.</p>
      <div class="card flat" style="margin-bottom:10px"><div class="b sm">Con tarjeta (recomendado)</div><div class="xs mut" style="margin-top:4px">Se aparta <b>$1</b> para verificarla y se descuenta de tu primer mes. El <b>${esc(fin)}</b> se cobra tu plan ${esc(t.plan)} (${S.money(S.mensualidad(t))}, primer mes ${S.money(Math.max(1, S.primerMes(t) - 1))}). Cancelas cuando quieras desde Mi plan Glow, antes de esa fecha, y no se te cobra nada más.</div>
        <button class="btn w" id="ap-t" style="margin-top:10px">${ic('lock', 16)} Verificar mi tarjeta · $1</button></div>
      <div class="card flat"><div class="b sm">Prefiero pagar mi primer mes ya</div><div class="xs mut" style="margin-top:4px">Con Yappy, PayPal o tarjeta. Tus 15 días gratis se suman: tu próximo cobro llega en 45 días.</div>
        <button class="btn ghost w" id="ap-p" style="margin-top:10px">Pagar mi primer mes</button></div>`);
    $('#ap-p').onclick = () => { closeSheet(); pagarGlow(); };
    $('#ap-t').onclick = () => {
      if (!PG.real(t)) { S.guardar('tenants', { id: tid, cobro: { ...cobroDe(T()), verificada: S.iso(new Date()), credito: 1, auto: true, cancelada: null, tarjeta: 'Visa •••• 4242 (ejemplo)' } }); closeSheet(); confetti(); toast('Prueba activada Tu página ya recibe reservas', 'check'); return miPlan(); }
      CK.pagarAqui({ datos: { tipo: 'glow', tid, c: 'verificacion', suscribir: true }, respaldo: { ruta: '/cobros/enlace', datos: { tid, c: 'verificacion', guardar: true } }, monto: 1, a: 'GLOW APP', concepto: 'Verificación de tarjeta · se descuenta de tu primer mes', suscripcion: true,
        nota: { txt: 'Activar mis 15 días gratis por $1', sub: `Desde el ${esc(fin)}, ${S.money(S.mensualidad(t))} al mes (el primer mes, $1 menos)`, auto: `el cobro de ${S.money(S.mensualidad(t))} cada 30 días desde el ${esc(fin)} hasta que canceles` } });
    };
  }
  function capGlow() { sheet(`<h2>¡Gracias por tu pago!</h2><p class="mut sm">Escoge el día de tu capacitación.</p>${CAP.html(tid)}`); CAP.bind(document.querySelector('.sheet'), tid, () => setTimeout(() => { closeSheet(); miPlan(); }, 1200)); }
  function recibo(id) {
    const p = S.pagos(tid).find(x => x.id === id); if (!p) return; const t = T();
    sheet(`<div class="c"><img src="img/glow-logo-dark.png" alt="Glow" style="height:26px"><h2 style="margin:12px 0 2px">Comprobante de pago</h2><div class="xs mut">N.º ${esc(p.id.toUpperCase())}</div></div>
      <div class="card flat" style="margin-top:14px"><div class="stat-line"><span>Negocio</span><b>${esc(t.nombre)}</b></div><div class="stat-line"><span>Concepto</span><b>${p.concepto === 'instalacion' ? 'Instalación' : 'Mensualidad plan ' + esc(t.plan)}</b></div><div class="stat-line"><span>Fecha</span><b>${esc(p.fecha.slice(0, 10))}</b></div><div class="stat-line"><span>Método</span><b>${esc(p.metodo)}</b></div><div class="stat-line"><span>Monto</span><b>${S.money(p.monto)}</b></div></div>
      <p class="xs mut c" style="margin-top:10px">Recibido por GLOW APP. Este comprobante no es una factura fiscal.${p.nota ? ' ' + esc(p.nota) + '.' : ''}</p>`);
  }
  /* Servicio a domicilio: zonas con recargo y tiempo de traslado. Se guarda al instante. */
  function domAjuste(t) {
    const d = t.domicilio || {}; const on = S.domicilioDe(t);
    return `<div class="card flat in row sp wrapx" style="margin-bottom:12px"><div><h3>Servicio a domicilio</h3><p class="xs mut" style="margin:2px 0 0">${on ? `${d.solo ? 'Solo a domicilio' : 'En el local y a domicilio'} · ${d.zonas.length} zona${d.zonas.length > 1 ? 's' : ''}` : 'Apagado. Actívalo si vas a la casa de tus clientes: escogen su zona, pagan el recargo y te dejan la dirección.'}</p></div><button class="btn ghost sm" data-a="domicilio">${on ? 'Editar' : 'Activar'}</button></div>`;
  }
  /* Salas y equipos + fichas y consentimientos: para spas, clínicas estéticas, fisioterapia, tatuajes… */
  /* País, moneda, impuesto y zona horaria del negocio (multipaís) */
  function paisAjuste(t) { const c = S.confPais(t); return `<div class="card flat in row sp wrapx" style="margin-bottom:12px"><div><h3>País y moneda</h3><p class="xs mut" style="margin:2px 0 0">${esc(c.nombre)} · ${esc(c.moneda)} (${esc(S.money(1250))}) · ${esc(S.impTxt())} · hora de ${esc(c.tz.split('/').pop().replace(/_/g, ' ').replace(/^Panama$/, 'Panamá').replace(/^Bogota$/, 'Bogotá').replace(/^Mexico City$/, 'Ciudad de México'))}</p></div><button class="btn ghost sm" data-a="pais">Cambiar</button></div>`; }
  function paisSheet() {
    const t = T(); const c = S.confPais(t);
    sheet(`<h2>País y moneda</h2><p class="mut sm">Cambia la moneda, el impuesto y la hora de tus recordatorios. Los precios que ya tienes no se convierten: revísalos después.</p>
      <div class="field" style="margin-top:12px"><label>País</label><select id="p-p">${Object.entries(S.PAISES).map(([k, p]) => `<option value="${k}" ${k === c.codigo ? 'selected' : ''}>${esc(p.nombre)} · ${p.moneda}</option>`).join('')}</select></div>
      <div class="grid g2"><div class="field"><label>Impuesto</label><input id="p-i" value="${esc(c.impuesto)}"></div><div class="field"><label>Tasa %</label><input id="p-t" type="number" step="0.5" min="0" max="30" value="${+(c.tasa * 100).toFixed(2)}"></div></div>
      <p class="xs mut">Pusimos la tasa general del país. Confírmala con tu contador: algunos servicios tienen otra tasa o están exentos.</p><button class="btn w" id="p-ok" style="margin-top:12px">Guardar</button>`);
    $('#p-p').onchange = e => { const p = S.PAISES[e.target.value]; $('#p-i').value = p.impuesto; $('#p-t').value = +(p.tasa * 100).toFixed(2); };
    $('#p-ok').onclick = () => { const k = $('#p-p').value, p = S.PAISES[k]; const tasa = Math.min(0.3, Math.max(0, (+$('#p-t').value || 0) / 100));
      S.guardar('tenants', { id: tid, pais: k, tz: p.tz, moneda: p.moneda, impuesto: { nombre: $('#p-i').value.trim().slice(0, 20) || p.impuesto, tasa } }); S.usarPais(T()); closeSheet(); toast(`Listo: ${p.nombre}, ${p.moneda}`, 'check'); ajustes(); };
  }
  function masAjustes(t) {
    const rs = S.recursosDe(tid), fs = (t.fichas || []);
    return `<div class="grid g2 rsp" style="margin-bottom:12px"><div class="card flat in row sp wrapx"><div><h3>Salas y equipos</h3><p class="xs mut" style="margin:2px 0 0">${rs.length ? rs.map(r => esc(r.nombre) + (r.cantidad > 1 ? ' ×' + r.cantidad : '')).join(' · ') : 'Camillas, salas o máquinas que se comparten: Glow no deja reservar dos citas a la vez en el mismo equipo.'}</p></div><button class="btn ghost sm" data-a="recursos">${rs.length ? 'Editar' : 'Agregar'}</button></div>
      <div class="card flat in row sp wrapx"><div><h3>Fichas y consentimientos</h3><p class="xs mut" style="margin:2px 0 0">${fs.length ? fs.map(f => esc(f.nombre)).join(' · ') : 'Preguntas y firma del cliente al reservar: alergias, embarazo, lesiones, autorización del tratamiento.'}</p></div><button class="btn ghost sm" data-a="fichas">${fs.length ? 'Editar' : 'Crear'}</button></div></div>`;
  }
  function recursos() {
    const rs = (T().recursos || []).length ? T().recursos : [{ id: S.uid('r'), nombre: '', cantidad: 1 }];
    const fila = r => `<div class="grid rc-row" data-id="${r.id}" style="grid-template-columns:2fr 1fr;gap:8px;margin-top:8px"><input data-rn placeholder="Ej.: Camilla, Sala de masajes, Láser" value="${esc(r.nombre || '')}"><input data-rq type="number" min="0" value="${r.cantidad ?? 1}" placeholder="Cantidad"></div>`;
    sheet(`<h2>Salas y equipos</h2><p class="mut sm">Pon cuántos tienes de cada uno. Luego, en cada servicio, marca cuál usa: Glow no deja reservar más citas a la vez de las que caben. Para quitar uno, pon cantidad 0.</p>
      <div class="grid xs mut" style="grid-template-columns:2fr 1fr;gap:8px;margin-top:12px"><span>Nombre</span><span>Cantidad</span></div><div id="rc-l">${rs.map(fila).join('')}</div>
      <button class="btn ghost sm" id="rc-m" style="margin-top:10px">${ic('plus', 15)} Otro</button><button class="btn w" id="rc-ok" style="margin-top:14px">Guardar</button>`);
    $('#rc-m').onclick = () => $('#rc-l').insertAdjacentHTML('beforeend', fila({ id: S.uid('r'), nombre: '', cantidad: 1 }));
    $('#rc-ok').onclick = () => { const lista = [...document.querySelectorAll('.rc-row')].map(r => ({ id: r.dataset.id, nombre: r.querySelector('[data-rn]').value.trim().slice(0, 60), cantidad: Math.max(0, Math.round(+r.querySelector('[data-rq]').value || 0)) })).filter(r => r.nombre && r.cantidad > 0);
      S.guardar('tenants', { id: tid, recursos: lista }); closeSheet(); toast('Salas y equipos guardados. Ahora marca en cada servicio cuál usa.', 'check'); ajustes(); };
  }
  function fichas(editar = null) {
    const t = T(); const fs = t.fichas || [];
    if (editar === null) { const sh = sheet(`<h2>Fichas y consentimientos</h2><p class="mut sm">El cliente las llena y firma con el dedo al reservar. Las ves en cada cita.</p>
      ${fs.map(f => `<div class="li"><div class="g"><div class="b sm">${esc(f.nombre)}</div><div class="xs mut">${(f.preguntas || []).length} preguntas · ${(f.servicios || []).length ? (f.servicios.length + ' servicios') : 'todos los servicios'}${f.primeraVez ? ' · solo la primera vez' : ''}</div></div><button class="btn ghost sm" data-fed="${f.id}">Editar</button></div>`).join('')}
      <div class="xs mut" style="margin:14px 0 6px">Crear desde una plantilla</div><div class="row wrapx" style="gap:6px">${Object.entries(S.PLANTILLAS_FICHA).map(([k, p]) => `<button class="chip" data-fp="${k}">${esc(p.nombre)}</button>`).join('')}<button class="chip" data-fp="">En blanco</button></div>`); sh.onclick = e => { const b = e.target.closest('[data-fed],[data-fp]'); if (!b) return; if (b.dataset.fed) return fichas(fs.find(f => f.id === b.dataset.fed));
        const p = S.PLANTILLAS_FICHA[b.dataset.fp]; fichas({ id: S.uid('f'), nombre: p?.nombre || 'Ficha del cliente', preguntas: (p?.preguntas || [['', 'texto']]).map(([texto, tipo]) => ({ texto, tipo })), consentimiento: p?.consentimiento || '', servicios: [], primeraVez: false, nueva: true }); }; return; }
    const f = editar; const fila = p => `<div class="grid fq-row" style="grid-template-columns:3fr 1fr;gap:6px;margin-top:6px"><input data-ft value="${esc(p.texto || '')}" placeholder="Pregunta"><select data-fy><option value="texto" ${p.tipo !== 'sino' ? 'selected' : ''}>Respuesta</option><option value="sino" ${p.tipo === 'sino' ? 'selected' : ''}>Sí / No</option></select></div>`;
    sheet(`<h2>${f.nueva ? 'Nueva ficha' : 'Editar ficha'}</h2><div class="field"><label>Nombre</label><input id="fi-n" value="${esc(f.nombre)}"></div>
      <label>Preguntas</label><div id="fi-q">${(f.preguntas || []).map(fila).join('')}</div><button class="btn ghost sm" id="fi-qm" style="margin-top:8px">${ic('plus', 15)} Pregunta</button>
      <div class="field" style="margin-top:12px"><label>Texto del consentimiento</label><textarea id="fi-c" rows="4">${esc(f.consentimiento || '')}</textarea></div>
      <label>¿En qué servicios? (ninguno marcado = todos)</label><div class="row wrapx" style="gap:6px;margin-bottom:12px">${S.services(tid).filter(s => !s.borrado).map(s => `<label class="chip" style="cursor:pointer"><input type="checkbox" data-fs="${s.id}" ${(f.servicios || []).includes(s.id) ? 'checked' : ''} style="margin-right:6px">${esc(s.nombre)}</label>`).join('')}</div>
      <label class="row sm" style="gap:10px;cursor:pointer;margin-bottom:14px"><input type="checkbox" id="fi-1" ${f.primeraVez ? 'checked' : ''} style="width:20px;height:20px">Pedirla solo la primera vez que reserva</label>
      <div class="row">${f.nueva ? '' : `<button class="btn danger" id="fi-del">${ic('trash', 16)}</button>`}<button class="btn g" id="fi-ok">Guardar</button></div>`);
    $('#fi-qm').onclick = () => $('#fi-q').insertAdjacentHTML('beforeend', fila({ texto: '', tipo: 'texto' }));
    $('#fi-ok').onclick = () => { const n = { id: f.id, nombre: $('#fi-n').value.trim().slice(0, 80) || 'Ficha del cliente', preguntas: [...document.querySelectorAll('.fq-row')].map(r => ({ texto: r.querySelector('[data-ft]').value.trim().slice(0, 160), tipo: r.querySelector('[data-fy]').value })).filter(p => p.texto).slice(0, 30),
        consentimiento: $('#fi-c').value.trim().slice(0, 1200), servicios: $$('[data-fs]').filter(i => i.checked).map(i => i.dataset.fs), primeraVez: $('#fi-1').checked };
      if (!n.preguntas.length && !n.consentimiento) return toast('Agrega una pregunta o el texto del consentimiento', 'x');
      S.guardar('tenants', { id: tid, fichas: f.nueva ? [...fs, n] : fs.map(x => x.id === f.id ? n : x) }); closeSheet(); toast('Ficha guardada: tus clientes la firmarán al reservar', 'check'); ajustes(); };
    if (!f.nueva) $('#fi-del').onclick = () => { S.guardar('tenants', { id: tid, fichas: fs.filter(x => x.id !== f.id) }); closeSheet(); toast('Ficha eliminada'); ajustes(); };
  }
  function domicilio() {
    const t = T(); const d = t.domicilio || {}; const zs = (d.zonas || []).length ? d.zonas : [{ nombre: '', recargo: 5, traslado: 30 }];
    const fila = z => `<div class="grid dz-row" style="grid-template-columns:2fr 1fr 1fr;gap:8px;margin-top:8px"><input data-zn placeholder="Zona (ej.: San Francisco)" value="${esc(z.nombre || '')}"><input data-zr type="number" min="0" step="0.5" placeholder="Recargo $" value="${z.recargo ?? ''}"><input data-zt type="number" min="0" step="5" placeholder="Traslado min" value="${z.traslado ?? ''}"></div>`;
    sheet(`<h2>Servicio a domicilio</h2><p class="mut sm">Tus clientes escogen la zona al reservar: el recargo se suma a su total y el tiempo de traslado queda bloqueado en tu agenda.</p>
      <label class="row sm" style="gap:10px;margin-top:12px;cursor:pointer"><input type="checkbox" id="d-on" ${d.activo ? 'checked' : ''} style="width:20px;height:20px">Activar servicio a domicilio</label>
      <label class="row sm" style="gap:10px;margin-top:8px;cursor:pointer"><input type="checkbox" id="d-solo" ${d.solo ? 'checked' : ''} style="width:20px;height:20px">Solo trabajo a domicilio (no tengo local)</label>
      <div class="grid xs mut" style="grid-template-columns:2fr 1fr 1fr;gap:8px;margin-top:14px"><span>Zona</span><span>Recargo $</span><span>Traslado min</span></div><div id="d-zs">${zs.map(fila).join('')}</div>
      <button class="btn ghost sm" id="d-mas" style="margin-top:10px">${ic('plus', 15)} Otra zona</button><button class="btn w" id="d-ok" style="margin-top:14px">Guardar</button>`);
    $('#d-mas').onclick = () => $('#d-zs').insertAdjacentHTML('beforeend', fila({ nombre: '', recargo: '', traslado: 30 }));
    $('#d-ok').onclick = () => {
      const zonas = [...document.querySelectorAll('.dz-row')].map(r => ({ nombre: r.querySelector('[data-zn]').value.trim().slice(0, 60), recargo: Math.max(0, +r.querySelector('[data-zr]').value || 0), traslado: Math.max(0, Math.round(+r.querySelector('[data-zt]').value || 0)) })).filter(z => z.nombre);
      const activo = $('#d-on').checked; if (activo && !zonas.length) return toast('Agrega al menos una zona', 'pin');
      S.guardar('tenants', { id: tid, domicilio: { activo, solo: $('#d-solo').checked, zonas } }); closeSheet(); toast(activo ? 'Listo: tus clientes ya pueden reservar a domicilio' : 'Servicio a domicilio apagado', 'check'); ajustes(); };
  }
  function ajustes() {
    const t = T();
    layout(`${head('Ajustes', 'Tu marca, fotos, horario, sucursales y reglas. Todo se ve al instante en tu app.', `<a class="btn ghost sm" href="#/s/${t.slug}" target="_blank">${ic('link', 16)} Ver cómo queda</a><button class="btn sm" data-a="guardar">${ic('check', 18)} Guardar</button>`)}
      ${window.GlowTemporada?.modo ? `<div class="card flat in row sp" style="margin-bottom:12px"><div><div class="b">Adornos de Navidad y Año Nuevo</div><div class="xs mut">Luces y nieve en tu página y tu panel, con tus colores. Se quitan solos el 7 de enero.</div></div><div class="switch ${t.adornos !== false ? 'on' : ''}" data-a="adornos" role="switch" aria-label="Adornos de temporada"></div></div>` : ''}
      ${S.conCitas(t) ? `<div class="card flat in row sp" style="margin-bottom:12px"><div><div class="b">Permisos de recepción</div><div class="xs mut">Qué ve y qué puede hacer. Los de cada profesional están en Equipo.</div></div><button class="btn ghost sm" style="flex:none" data-a="permisosrec">Cambiar</button></div>` : ''}
      <div class="card flat in" style="margin-bottom:12px"><div class="row sp wrapx" style="margin-bottom:12px"><div><h3>Estilo de tu app</h3><p class="xs mut" style="margin:2px 0 10px">Así la ven tus clientes y la pantalla TV. Tu panel no cambia.</p></div><a class="btn ghost sm" href="#/s/${t.slug}" target="_blank">Ver en vivo</a></div><div class="estilos est5">${pickerEstilos(t.estilo || 'claro', t.nombre).replace('<div class="estilos">', '').replace(/<\/div>$/, '')}</div></div>
      ${domAjuste(t)}
      ${paisAjuste(t)}
      ${masAjustes(t)}
      <div class="grid g2 rsp">
      <div class="card flat in"><h3>Fotos</h3>
        <label style="margin-top:12px">Portada</label><label style="display:block;margin:0;cursor:pointer"><div id="a-por" style="height:140px;border-radius:18px;border:1.5px dashed var(--line2);display:grid;place-items:center;${t.portada ? `background:url(${t.portada}) center/cover` : 'background:var(--soft)'}">${t.portada ? '' : `<span class="mut sm">${ic('plus')} Subir foto de portada</span>`}</div><input type="file" accept="image/*" id="a-pf" hidden></label>
        <div class="row" style="margin-top:12px"><label style="margin:0;cursor:pointer"><div id="a-logo" style="width:76px;height:76px;border-radius:20px;border:1.5px dashed var(--line2);display:grid;place-items:center;${t.logo ? `background:#fff url(${t.logo}) center/contain no-repeat` : ''}">${t.logo ? '' : ic('plus')}</div><input type="file" accept="image/*" id="a-lf" hidden></label><div class="g"><div class="b sm">Logo</div><div class="xs mut">Cuadrado, fondo blanco o transparente</div></div>${t.portada || t.logo ? `<button class="btn ghost sm" data-a="quitarfotos">Quitar</button>` : ''}</div>
        <label style="margin-top:14px">Galería del local (hasta 8)</label><div class="grid g4" id="a-gal"></div></div>
      <div class="card flat in"><h3>Marca</h3><div class="field" style="margin-top:12px"><label>Nombre del negocio</label><input id="a-n" value="${esc(t.nombre)}"></div><div class="field"><label>Frase principal</label><input id="a-l" value="${esc(t.lema || '')}"></div>
        <div class="grid g2"><div class="field"><label>Color principal</label><input id="a-c" type="color" value="${t.color}" style="height:50px;padding:6px"></div><div class="field"><label>Color secundario</label><input id="a-c2" type="color" value="${t.color2}" style="height:50px;padding:6px"></div></div>
        <div class="field"><label>WhatsApp del negocio</label><input id="a-t" value="${esc(t.tel || '')}" placeholder="6000-0000"></div>
        <h3 style="margin-top:6px">Tu link</h3><div class="row" style="margin-top:8px"><input readonly value="${S.linkSalon(t.slug)}"><button class="ico" data-a="copiar">${ic('copy')}</button></div></div>
      ${t.demo ? '' : `<div class="card flat in2"><h3>Avisos por correo</h3><p class="xs mut" style="margin:4px 0 10px">Te llega un correo cuando un cliente agenda y cuando paga su abono. Puedes poner hasta 3, separados por coma. Déjalo vacío para apagarlos.</p><div class="row"><input id="a-correos" type="email" multiple inputmode="email" autocomplete="email" placeholder="tucorreo@gmail.com" aria-label="Correos para avisos"><button class="btn sm" data-a="correos">Guardar</button></div><div class="xs mut" id="a-correos-e" style="margin-top:6px">${t.avisosCorreo ? 'Activos' : 'Apagados'}</div></div>`}
      <div class="card flat in2"><h3>Horario</h3><div style="margin-top:10px">${[1, 2, 3, 4, 5, 6, 0].map(d => { const h = t.horario[d] || []; return `<div class="row" style="margin-bottom:8px"><div class="switch ${h.length ? 'on' : ''}" data-hd="${d}"></div><span style="width:40px" class="sm">${DIAS[d]}</span><input type="time" data-ha="${d}" value="${h[0]?.[0] || '09:00'}" ${h.length ? '' : 'disabled'} style="padding:9px"><input type="time" data-hb="${d}" value="${h[0]?.[1] || '18:00'}" ${h.length ? '' : 'disabled'} style="padding:9px"></div>`; }).join('')}</div>
        <h3 style="margin-top:14px">Feriados y cierres</h3><div id="a-cz" style="margin-top:8px">${(t.cierres || []).map((c, i) => `<div class="stat-line"><span>${c.fecha} · ${esc(c.motivo)}</span><button class="ico" data-rcz="${i}" style="width:28px;height:28px">${ic('x', 14)}</button></div>`).join('')}</div>${(t.temprano || []).map((c, i) => `<div class="stat-line"><span>${c.fecha} · cierra a las ${h12(c.hasta)}${c.motivo ? ' · ' + esc(c.motivo) : ''}</span><button class="ico" data-rtp="${i}" aria-label="Quitar" style="width:28px;height:28px">${ic('x', 14)}</button></div>`).join('')}<div class="row wrapx" style="margin-top:8px"><input type="date" id="a-czf" aria-label="Fecha" style="flex:1 1 130px"><select id="a-czh" aria-label="Cierre" style="flex:1 1 130px"><option value="">Todo el día</option>${Array.from({ length: 12 }, (_, i) => `<option value="${String(i + 10).padStart(2, '0')}:00">Hasta ${h12(String(i + 10).padStart(2, '0') + ':00')}</option>`).join('')}</select><input id="a-czm" placeholder="Motivo" style="flex:1 1 130px"><button class="btn ghost sm" data-a="addcz">${ic('plus', 15)}</button></div></div>
      <div class="card flat in2"><h3>Sucursales</h3><div style="margin-top:8px">${(t.sucursales || []).map((s, i) => `<div class="row" style="margin-bottom:8px"><input data-sn="${i}" value="${esc(s.nombre)}" placeholder="Nombre"><input data-sd="${i}" value="${esc(s.dir || '')}" placeholder="Dirección"></div>`).join('')}</div><button class="btn ghost sm" data-a="addsuc">${ic('plus', 15)} Agregar sucursal</button>
        <hr><div class="row sp" style="margin-bottom:14px"><div><div class="b sm">Aparecer en el marketplace de Glow</div><div class="xs mut">La gente te encuentra en el mapa y el buscador de Glow, gratis. Tu link sigue funcionando igual si lo apagas.</div></div><div class="switch ${t.mercado !== false ? 'on' : ''}" data-a="mercado"></div></div><div class="b sm">Tu local en el mapa</div><p class="xs mut" style="margin:4px 0 10px">${t.ubicExacta ? 'Ubicación exacta guardada. Waze y Maps llevan a tus clientes a tu puerta.' : 'Cuando estés en tu local, toca el botón. Así Waze lleva a tus clientes a tu puerta.'}</p><button class="btn ghost sm" data-a="ubicar">${ic('globe', 15)} ${t.ubicExacta ? 'Actualizar' : 'Estoy en mi local: guardar ubicación'}</button>
        ${t.plan !== 'Personal' ? `<div class="card flat" style="margin-top:16px"><div class="b">Abonos en línea</div><div class="xs mut">Opcional. El dinero va directo a tu cuenta; Glow no lo toca.</div>
          <div class="row sp" style="margin-top:12px"><div><div class="b sm">Yappy</div><div class="xs mut">${t.pagos?.yappy ? 'Conectado: tus clientes abonan con Yappy y te llega a tu Yappy Comercial.' : 'Tus clientes abonan con Yappy y te llega a tu Yappy Comercial. Toma 5 minutos.'}</div></div><button class="btn sm ${t.pagos?.yappy ? 'ghost' : ''}" data-a="yp" style="flex:none;margin-left:10px">${t.pagos?.yappy ? 'Ajustar' : 'Conectar'}</button></div>
          <div class="row sp" style="margin-top:12px"><div><div class="b sm">Tarjeta (Tilopay)</div><div class="xs mut">${t.pagos?.enLinea ? 'Conectado: abonan con Visa o Mastercard.' : 'Necesitas una cuenta de Tilopay.'}</div></div><button class="btn sm ghost" data-a="pf" style="flex:none;margin-left:10px">${t.pagos?.enLinea ? 'Ajustar' : 'Conectar'}</button></div></div>` : ''}
        <h3 style="margin-top:16px">Reglas de reserva</h3>${t.plan === 'Personal' ? `<div class="card flat" style="margin:12px 0"><div class="sm b">Abono para separar citas</div><div class="xs mut">Está en los planes Básico, Pro y Business: tus clientes abonan al reservar y faltan menos.</div></div>` : `<div class="row sp" style="margin:12px 0"><div><div class="sm b">Abono para separar la cita</div><div class="xs mut">${S.depositoEnLinea(t) ? 'Se descuenta del total y el dinero va directo a tu cuenta' : 'Se pide en la app cuando conectes arriba tu Yappy o tu tarjeta; mientras tanto no se cobra'}</div></div><div class="switch ${t.deposito?.activo ? 'on' : ''}" id="a-dep"></div></div>
        <div class="grid g2"><div class="field"><label>¿Cómo lo pides?</label><select id="a-dm"><option value="opcional" ${t.deposito?.modo !== 'obligatorio' ? 'selected' : ''}>Opcional: el cliente escoge</option><option value="obligatorio" ${t.deposito?.modo === 'obligatorio' ? 'selected' : ''}>Obligatorio para reservar</option></select></div>
        ${S.abonoAvanzado(t) ? `<div class="field"><label>Tipo de abono</label><select id="a-dt"><option value="fijo" ${t.deposito?.tipo !== 'pct' ? 'selected' : ''}>Monto fijo</option><option value="pct" ${t.deposito?.tipo === 'pct' ? 'selected' : ''}>Porcentaje del total</option></select></div>` : '<div class="field"><label>Tipo de abono</label><input value="Monto fijo" disabled></div>'}</div>
        <div class="grid g2"><div class="field"><label>Monto fijo ($)</label><input id="a-dmo" type="number" step="1" min="1" value="${t.deposito?.monto || 5}"></div>${S.abonoAvanzado(t) ? `<div class="field"><label>Porcentaje (%)</label><input id="a-dp" type="number" min="5" max="100" value="${t.deposito?.pct || 20}"></div>` : ''}</div>
        ${S.abonoAvanzado(t) ? `<div class="field"><label>¿A quién se lo pides?</label><select id="a-da"><option value="todos" ${t.deposito?.a !== 'nuevos' ? 'selected' : ''}>A todos</option><option value="nuevos" ${t.deposito?.a === 'nuevos' ? 'selected' : ''}>Solo a clientes nuevos y a quien ya faltó</option></select></div>` : '<p class="xs mut" style="margin-top:-4px">Con Pro o Business puedes cobrar un porcentaje y pedirlo solo a clientes nuevos o a quien ya faltó.</p>'}
        <div class="xs mut" style="margin:6px 0 4px">Cómo te pueden pagar</div><div class="row wrapx" style="gap:6px;margin-bottom:12px">${['Yappy', 'Tarjeta'].map(k => `<button class="chip ${(t.deposito?.metodos || ['Yappy', 'Tarjeta']).includes(k) ? 'on' : ''}" data-met="${k}" type="button">${k === 'Tarjeta' ? 'Tarjeta de crédito o débito' : k}</button>`).join('')}</div>`}
        <div class="field"><label>Política de cancelación</label><textarea id="a-p" rows="2">${esc(t.politica)}</textarea></div><div class="field"><label>El cliente cambia o cancela solo hasta (horas antes · 0 = siempre)</label><input id="a-ch" type="number" min="0" max="72" value="${S.horasCambio(t)}"></div>
        <div class="row sp" style="margin:12px 0"><div class="sm b">Fila sin cita en la app</div><div class="switch ${t.fila ? 'on' : ''}" id="a-fila"></div></div></div>
      <div class="card flat in3"><h3>Tu tipo de negocio</h3><p class="xs mut" style="margin:4px 0 12px">Cambia las palabras, lo que ves en tu panel y cómo te encuentran tus clientes. No borra nada.</p>
        <div class="field"><label for="a-tipo">Tipo</label><select id="a-tipo">${RAMOS.map(([g, n]) => `<optgroup label="${n}">${Object.entries(OFICIOS).filter(([, o]) => o.g === g).map(([k, o]) => `<option value="${k}" ${t.tipo === k ? 'selected' : ''}>${esc(o.n)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <label>¿Cómo atiendes?</label><div class="of-m" style="margin-bottom:12px">${[['citas', 'Con cita', 'Agenda y recordatorios'], ['fidelidad', 'Sin cita', 'Solo tarjeta de sellos'], ['ambos', 'Las dos', 'Agenda y sellos en caja']].map(([k, n, x]) => `<button type="button" class="${S.modoDe(t) === k ? 'on' : ''}" data-a="modoneg" data-md="${k}"><b>${n}</b><span>${x}</span></button>`).join('')}</div>
        ${S.modoDe(t) === 'fidelidad' ? '' : `<div class="row sp"><div class="sm b">Dar tarjeta de fidelidad</div><button type="button" class="switch ${S.daSellos(t) ? 'on' : ''}" role="switch" aria-checked="${S.daSellos(t)}" aria-label="Dar tarjeta de fidelidad" data-a="fidon"></button></div>`}</div>
      <div class="card flat in3"><h3>Fidelidad</h3><div class="grid g2" style="margin-top:12px"><div class="field"><label>Sellos para premio</label><input id="a-fm" type="number" value="${t.fidelidad?.meta || 12}"></div><div class="field"><label>Tipo de regalo</label><select id="a-pt">${[['servicio', 'Un servicio gratis'], ['descuento', 'Descuento en su visita'], ['producto', 'Un producto gratis'], ['otro', 'Otro (lo escribo yo)']].map(([k, l]) => `<option value="${k}" ${(t.fidelidad?.premioTipo || 'otro') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
        <div class="grid g2"><div class="field" id="a-pr-w"></div><div class="field"><label>Así lo verá el cliente</label><input id="a-fp" value="${esc(t.fidelidad?.premio || '')}" placeholder="Ej.: Corte clásico gratis"></div></div>
        <div class="grid g3"><div class="field"><label>Sellos de regalo (1.ª vez)</label><select id="a-fr">${[0, 1, 2, 3].map(n => `<option value="${n}" ${(t.fidelidad?.regalo ?? 2) === n ? 'selected' : ''}>${n ? n + ' de regalo' : 'Sin regalo'}</option>`).join('')}</select></div>
          <div class="field"><label>Cada sello es</label><select id="a-fs">${[['logo', 'Mi logo'], ['iniciales', 'Mis iniciales'], ['icono', 'Ícono'], ['estrella', 'Estrella']].map(([k, l]) => `<option value="${k}" ${(t.fidelidad?.sello || 'logo') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label>Fondo (diseño Simple)</label><select id="a-ff">${[['marca', 'Mis colores'], ['oscuro', 'Oscuro'], ['claro', 'Claro'], ['portada', 'Mi portada']].map(([k, l]) => `<option value="${k}" ${(t.fidelidad?.fondo || 'marca') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
        <div class="field"><label>Mensaje al completar la tarjeta (opcional)</label><textarea id="a-fx" rows="3" placeholder="Ej.: {nombre}, gracias por elegirnos {meta} veces. Eres parte de nuestra familia 💛">${esc(t.fidelidad?.frase || '')}</textarea><div class="xs mut" style="margin:4px 0 0 4px">Usa {nombre}, {negocio}, {meta} y {premio}. Si lo dejas vacío, Glow usa uno de sus mensajes cálidos.</div></div>
        <label>Diseño de la tarjeta</label><div class="dz-pick" style="margin-bottom:12px">${Object.entries(DISENOS).map(([k, v]) => { const sel = (t.fidelidad?.diseno || DISENO_TIPO[t.tipo] || 'simple') === k; return `<button type="button" class="dz-op ${sel ? 'on' : ''}" data-dz="${k}"><div class="dz-mini">${tarjetaFid({ ...t, fidelidad: { ...(t.fidelidad || {}), diseno: k } }, { nombre: 'Cliente', n: 4 })}</div><div class="b sm">${v.n}</div><div class="xs mut">${v.d}</div></button>`; }).join('')}</div>
        <button class="btn ghost sm" type="button" data-a="verpremio" style="margin-bottom:10px">${ic('gift', 15)} Ver la felicitación</button>
        <div id="a-fprev" style="max-width:380px;margin:4px auto 12px">${tarjetaFid(t, { nombre: 'Cliente de ejemplo', n: 4, regalo: 2 })}</div>
        <div class="grid g2"><div class="field"><label>Invita a un amigo: % de descuento para el amigo</label><input id="a-rp" type="number" min="0" value="${t.referidos?.pct ?? 10}"></div><div class="field"><label>Sellos de regalo para cada uno</label><input id="a-rs" type="number" min="1" max="3" value="${t.referidos?.sellos ?? 1}"></div></div></div>
      <div class="card flat in3"><h3>Seguridad</h3><p class="mut sm">Cambia el PIN del dueño en Equipo → ${esc(S.staff(tid)[0]?.nombre)}. Entras con tu correo y contraseña; el PIN protege tu panel si prestas el celular.</p><button class="btn ghost sm" data-a="salir">${ic('logout', 15)} Salir del panel</button></div>
      </div>`);
    let gal = [...(t.galeria || [])];
    const pintaG = () => { $('#a-gal').innerHTML = gal.map((g, i) => `<div style="position:relative;aspect-ratio:1;border-radius:12px;background:url(${g}) center/cover"><button class="ico" data-rg="${i}" style="position:absolute;top:4px;right:4px;width:26px;height:26px">${ic('x', 14)}</button></div>`).join('') + (gal.length < 8 ? `<label style="aspect-ratio:1;border-radius:12px;border:1.5px dashed var(--line2);display:grid;place-items:center;cursor:pointer;margin:0">${ic('plus')}<input type="file" accept="image/*" id="a-gf" hidden multiple></label>` : '');
      $$('[data-rg]').forEach(b => b.onclick = () => { gal.splice(+b.dataset.rg, 1); guardarFoto({ galeria: gal }); pintaG(); });
      const gf = $('#a-gf'); if (gf) gf.onchange = async e => { for (const f of [...e.target.files].slice(0, 8 - gal.length)) gal.push(await leerImagen(f, 900, .72)); guardarFoto({ galeria: gal }); pintaG(); }; };
    pintaG();
    $('#a-pf').onchange = async e => { const d = await leerImagen(e.target.files[0], 1400, .75); guardarFoto({ portada: d }); ajustes(); };
    $('#a-lf').onchange = async e => { const d = await leerImagen(e.target.files[0], 400, .85); guardarFoto({ logo: d }); ajustes(); };
    $$('[data-hd]').forEach(s => s.onclick = () => { s.classList.toggle('on'); const d = s.dataset.hd; $$(`[data-ha="${d}"],[data-hb="${d}"]`).forEach(i => i.disabled = !s.classList.contains('on')); });
    ['#a-dep', '#a-fila'].forEach(k => { const x = $(k); if (x) x.onclick = e => e.currentTarget.classList.toggle('on'); }); $$('[data-met]').forEach(b => b.onclick = () => b.classList.toggle('on'));
    const prRef = () => { const tt = T(), k = $('#a-pt')?.value; if (!k) return; const f0 = tt.fidelidad || {}; const w = $('#a-pr-w');
      w.innerHTML = k === 'servicio' ? `<label>¿Cuál servicio?</label><select id="a-prr">${S.services(tid).map(x => `<option value="${x.id}" ${f0.premioRef === x.id ? 'selected' : ''}>${esc(x.nombre)} (${S.money(x.precio)})</option>`).join('')}</select>`
        : k === 'descuento' ? `<label>¿Cuánto descuento?</label><select id="a-prr">${[10, 15, 20, 25, 30, 50].map(n => `<option value="${n}" ${+f0.premioRef === n ? 'selected' : ''}>${n}% en su próxima visita</option>`).join('')}</select>`
        : k === 'producto' ? `<label>¿Cuál producto?</label><select id="a-prr">${S.products(tid).map(x => `<option value="${x.id}" ${f0.premioRef === x.id ? 'selected' : ''}>${esc(x.nombre)} (${S.money(x.precio)})</option>`).join('') || '<option value="">Agrega productos en Servicios y productos</option>'}</select>`
        : `<label>&nbsp;</label><div class="sm mut" style="padding:12px 4px">Escribe el regalo a la derecha</div>`;
      const auto = () => { const r = $('#a-prr')?.value; const txt = k === 'servicio' ? (S.service(r)?.nombre || '') + ' gratis' : k === 'descuento' ? r + '% de descuento en tu visita' : k === 'producto' ? (S.products(tid).find(x => x.id === r)?.nombre || '') + ' de regalo' : null; if (txt) { $('#a-fp').value = txt; $('#a-fp').dispatchEvent(new Event('input')); } };
      if ($('#a-prr')) $('#a-prr').onchange = auto; if (k !== 'otro' && !f0.premioTipo) auto(); };
    if ($('#a-pt')) { prRef(); $('#a-pt').onchange = () => { prRef(); const k = $('#a-pt').value; if (k !== 'otro') $('#a-prr')?.onchange(); else $('#a-fp').focus(); }; }
    ['#a-fm', '#a-fp', '#a-fr', '#a-fs', '#a-ff'].forEach(k => { const el2 = $(k); if (el2) el2.oninput = el2.onchange = () => { const tt = T(); $('#a-fprev').innerHTML = tarjetaFid({ ...tt, fidelidad: { ...(tt.fidelidad || {}), meta: Math.max(3, +$('#a-fm').value || 12), premio: $('#a-fp').value, regalo: +$('#a-fr').value, sello: $('#a-fs').value, fondo: $('#a-ff').value } }, { nombre: 'Cliente de ejemplo', n: 4, regalo: +$('#a-fr').value }); }; });
    ['#a-c', '#a-c2'].forEach(k => $(k).oninput = () => setBrand({ color: $('#a-c').value, color2: $('#a-c2').value }));
    if ($('#a-correos')) N.leerPrivado(tid, 'correos').then(p => { const i = $('#a-correos'); if (i && !i.value && p?.para) i.value = p.para; }).catch(() => {});
    $$('[data-rtp]').forEach(b => b.onclick = () => { S.saveTenant({ id: tid, temprano: T().temprano.filter((_, i) => i !== +b.dataset.rtp) }); ajustes(); });
    $$('[data-rcz]').forEach(b => b.onclick = () => { S.saveTenant({ id: tid, cierres: T().cierres.filter((_, i) => i !== +b.dataset.rcz) }); ajustes(); });
  }
  function guardarFoto(o) { try { S.saveTenant({ id: tid, ...o }); toast('Foto guardada'); } catch (e) { toast('La foto es muy pesada para la demo', 'x'); } }
  function guardarAjustes() {
    const t = T(); const horario = {}; [0, 1, 2, 3, 4, 5, 6].forEach(d => { horario[d] = $(`[data-hd="${d}"]`).classList.contains('on') ? [[$(`[data-ha="${d}"]`).value, $(`[data-hb="${d}"]`).value]] : []; });
    const sucursales = (t.sucursales || []).map((s, i) => ({ ...s, nombre: $(`[data-sn="${i}"]`)?.value || s.nombre, dir: $(`[data-sd="${i}"]`)?.value || s.dir }));
    S.saveTenant({ id: t.id, nombre: $('#a-n').value.trim() || t.nombre, lema: $('#a-l').value, color: $('#a-c').value, color2: $('#a-c2').value, tel: $('#a-t').value, horario, sucursales,
      deposito: $('#a-dep') ? { ...(T().deposito || {}), activo: $('#a-dep').classList.contains('on'), modo: $('#a-dm').value, tipo: $('#a-dt')?.value || 'fijo', monto: Math.max(1, +$('#a-dmo').value || 5), pct: +($('#a-dp')?.value) || T().deposito?.pct || 20, a: $('#a-da')?.value || 'todos', metodos: $$('[data-met].on').map(b => b.dataset.met).length ? $$('[data-met].on').map(b => b.dataset.met) : ['Yappy'] } : T().deposito, politica: $('#a-p').value, cancelHoras: Math.max(0, Math.min(72, Math.round(+$('#a-ch').value || 0))), fila: $('#a-fila').classList.contains('on'),
      tipo: $('#a-tipo')?.value || t.tipo,
      fidelidad: { ...(t.fidelidad || {}), revisada: true, meta: Math.max(3, +$('#a-fm').value || 12), premio: $('#a-fp').value, regalo: +$('#a-fr').value, sello: $('#a-fs').value, fondo: $('#a-ff').value, frase: $('#a-fx').value.trim(), premioTipo: $('#a-pt').value, premioRef: $('#a-prr')?.value || '' }, referidos: { ...(t.referidos || {}), pct: Math.max(0, +$('#a-rp').value || 0), sellos: Math.min(3, Math.max(1, +$('#a-rs').value || 1)) } });
    toast('Ajustes guardados'); confetti([$('#a-c2').value, $('#a-c').value, '#0F1420']);
  }

  function compartir() {
    const t = T(); const link = S.linkSalon(t.slug); const q = qrcode(0, 'M'); q.addData(link + (link.includes('?') ? '&' : '?') + 'via=qr'); q.make();
    sheet(`<div class="c"><h2>${S.conCitas(t) ? 'Tu app de reservas' : 'Tu tarjeta de sellos'}</h2><p class="mut sm">${S.conCitas(t) ? 'Ponlo en tu bio, tu WhatsApp y en el mostrador.' : 'Imprime este código y ponlo en la caja. Tu cliente lo escanea y abre su tarjeta.'}</p>
      <div class="qr" style="margin:14px 0;border:1px solid var(--line)">${q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }).replace('<svg ', '<svg style="width:220px;height:220px" ')}</div>
      <div class="b">${esc(t.nombre)}</div><div class="xs mut" style="margin-bottom:14px">${S.conCitas(t) ? 'Escanea y reserva en segundos' : 'Escanea y abre tu tarjeta'}</div>
      <div class="row"><input readonly value="${link}"><button class="ico" data-a="copiar">${ic('copy')}</button></div>
      <div class="grid g2" style="margin-top:12px"><a class="btn ghost" target="_blank" href="${wa('', S.conCitas(t) ? `Reserva tu cita en ${t.nombre} aquí: ${link}` : `Abre tu tarjeta de sellos de ${t.nombre} aquí: ${link}`)}">${ic('wa', 17)} Enviar</a><button class="btn" data-a="cartel">Imprimir cartel</button></div></div>`);
    $('.sheet [data-a=cartel]').onclick = imprimirCartel;
    $('.sheet [data-a=copiar]').onclick = copiar;
  }
  function imprimirCartel() { import('./cartel.js').then(C => C.imprimir(T())); }
  function copiar() { const link = S.linkSalon(T().slug); navigator.clipboard?.writeText(link).then(() => toast('Link copiado'), () => toast(link, 'link')); }
  function mas() {
    const t = T();
    sheet(`<h2>Más</h2><div class="grid g3" style="margin-top:14px">${secciones(T()).filter(([k]) => !(S.conCitas(T()) ? ['inicio', 'agenda', S.conSellos(T()) ? 'sellos' : 'caja', 'clientes'] : ['inicio', 'caja', 'clientes']).includes(k) && (!T().modoInicio || BASICO.includes(k))).map(([k, i, l]) => `<a class="card flat c" href="#/s/${t.slug}/panel/${k}" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic(i)}</div><div class="xs b">${l}</div></a>`).join('')}
      <a class="card flat c" href="#/s/${t.slug}" target="_blank" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('link')}</div><div class="xs b">Ver mi app</div></a><a class="card flat c" href="#/s/${t.slug}/recepcion" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('bell')}</div><div class="xs b">Recepción</div></a><a class="card flat c" href="#/s/${t.slug}/accesos" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('qr')}</div><div class="xs b">Accesos y QR</div></a><a class="card flat c" href="#/s/${t.slug}/tv" target="_blank" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('play')}</div><div class="xs b">Pantalla TV</div></a><a class="card flat c" href="#/s/${t.slug}/equipo" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('scissors')}</div><div class="xs b">App del equipo</div></a>
      <a class="card flat c" href="#/guia" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('book')}</div><div class="xs b">Guía</div></a><a class="card flat c" href="#/videos" style="text-decoration:none;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('play')}</div><div class="xs b">Videos</div></a><button class="card flat c" data-a="ayuda" style="cursor:pointer;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('spark')}</div><div class="xs b">Ayuda de Glow</div></button><button class="card flat c" data-a="salir" style="cursor:pointer;padding:14px 8px"><div class="ico" style="margin:0 auto 8px">${ic('logout')}</div><div class="xs b">Salir</div></button></div>`);
    $('.sheet [data-a=ayuda]').onclick = () => { closeSheet(); setTimeout(() => AYU.abrir('panel', T().nombre), 320); };
    $('.sheet [data-a=salir]').onclick = () => { sessionStorage.removeItem(key); candado.olvidar(key); closeSheet(); location.hash = '#/'; };
    $$('.sheet a').forEach(a => a.addEventListener('click', closeSheet));
  }
  function gasto() {
    sheet(`<h2>Registrar gasto</h2><div class="field"><label>Concepto</label><input id="x-c" placeholder="Ej.: productos, luz, alquiler" autofocus></div><div class="grid g2"><div class="field"><label>Monto</label><input id="x-m" type="number" step="0.01"></div><div class="field"><label>Categoría</label><select id="x-k">${['Insumos', 'Fijo', 'Marketing', 'Equipo', 'Otros'].map(k => `<option>${k}</option>`).join('')}</select></div></div><div class="grid g2"><div class="field"><label>Fecha</label><input id="x-f" type="date" value="${S.ymd(new Date())}"></div><div class="field"><label>Pagado con</label><select id="x-e"><option value="">Banco, tarjeta o Yappy</option><option value="1">Efectivo de la caja</option></select></div></div><button class="btn w" id="x-ok">Guardar</button>`);
    $('#x-ok').onclick = () => { const m = +$('#x-m').value; if (!$('#x-c').value.trim() || !m) return toast('Completa concepto y monto', 'x'); S.guardar('expenses', { tid, concepto: $('#x-c').value.trim(), monto: m, cat: $('#x-k').value, fecha: $('#x-f').value, ...($('#x-e').value ? { efectivo: true } : {}) }); closeSheet(); toast('Gasto registrado'); };
  }

  const sellos = () => { let vivo = sec; import('./sellos.js').then(m => { if (sec === vivo && document.body.contains(el)) m.pagina({ el, tid, layout, head, compartir }); }); };
  const vistas = { sellos, vivo, agenda, fila, caja, clientes, catalogo, promos, marketing, mensajes, asistente, reportes, equipo, plan: miPlan, ajustes };
  const BLOQ = { caja: 'caja', fila: 'fila', promos: 'promos', marketing: 'marketing', reportes: 'reportes' };
  /* Pantalla cuando el plan no incluye esa sección: qué hace y qué plan la tiene. Nunca un error. */
  function bloqueado(f, titulo) {
    const t = T(); const plan = S.planPara(f); const P = S.PLANES.find(p => p.k === plan);
    const suma = Object.entries(S.FUNCION).filter(([, [pl]]) => S.rango(pl) > S.rango(t.plan) && S.rango(pl) <= S.rango(plan)).map(([, [, txt]]) => txt);
    layout(`${head(titulo)}<div class="card glass in2" style="max-width:560px"><span class="pill br">${ic('lock', 13)} Plan ${plan}</span><h2 style="margin:12px 0 6px">${esc(S.FUNCION[f][1])}</h2>
      <p class="mut">Tu plan ${esc(t.plan)} no lo incluye. Con ${plan} (${S.money(P.p)} al mes) también tienes:</p>
      <div class="col" style="gap:6px;margin:12px 0">${suma.map(x => `<div class="row sm" style="gap:8px;align-items:flex-start"><span style="color:var(--brand)">${ic('spark', 16)}</span>${esc(x)}</div>`).join('')}</div>
      <a class="btn w" href="#/s/${t.slug}/panel/plan">Ver mi plan y cambiarlo</a><p class="xs mut c" style="margin-top:8px">Si subes de plan pagas solo la diferencia en tu próximo cobro.</p></div>`);
  }
  function pintar() { const f = BLOQ[sec]; if (f && !S.tiene(T(), f)) { bloqueado(f, (SECC0.find(x => x[0] === sec) || [])[2] || ''); el.onclick = onClick; return; } (!S.conCitas(T()) && (sec === 'inicio' || SOLO_CITAS.includes(sec)) ? sellos : sec === 'inicio' ? inicio : vistas[sec] || inicio)(); el.onclick = onClick; }
  function onClick(e) {
    if (e.target.closest('a[target="_blank"]')) return; /* el botón de WhatsApp de una fila no abre la ficha */
    const vt = e.target.closest('[data-venta]'); if (vt) return CB.venta(vt.dataset.venta, otraVez);
    const x = e.target.closest('[data-avisos],[data-plan2],[data-rec],[data-dis],[data-dz],[data-vd],[data-vk],[data-fe],[data-est],[data-a],[data-nav],[data-dd],[data-b],[data-slot],[data-cob],[data-c],[data-seg],[data-s],[data-m],[data-tab],[data-ptab],[data-per],[data-xe],[data-p],[data-k],[data-mb],[data-of],[data-cu],[data-qok],[data-pv],[data-actg],[data-actv]'); if (!x) return;
    if (x.dataset.avisos != null) { AV.activar(T(), 'panel').then(() => inicio()); return; }
    if (x.dataset.actg) { if (!dosToquesD(x, '¿Ya la cobraste? Toca otra vez')) return; S.activarRegalo(x.dataset.actg); toast('Tarjeta de regalo activada', 'gift'); return promos(); }
    if (x.dataset.actv) { if (!dosToquesD(x, '¿Ya lo cobraste? Toca otra vez')) return; S.activarVoucher(x.dataset.actv); toast('Cupón activado', 'check'); return promos(); }
    if (x.closest('.ev[data-b]')) return;
    if (x.dataset.dz) { const tt = T(); S.guardar('tenants', { id: tid, fidelidad: { ...(tt.fidelidad || {}), diseno: x.dataset.dz } }); toast('Tarjeta: ' + DISENOS[x.dataset.dz].n + '', 'gift'); const y = scrollY; ajustes(); scrollTo(0, y); return; }
    if (x.dataset.vd !== undefined) { const hoy = S.ymd(new Date()); st.vdia = x.dataset.vd === '0' ? hoy : S.ymd(S.addDays(S.parse(st.vdia + 'T00:00'), +x.dataset.vd)); if (st.vdia > hoy) st.vdia = hoy; return vivo(); }
    if (x.dataset.vk) { st.vdia = x.dataset.vk; return vivo(); }
    if (x.dataset.fe) { const [k, id] = x.dataset.fe.split(':'); if (k === 'b' && S.booking(id)) return cita(id); return; }
    if (x.dataset.est) { S.guardar('tenants', { id: tid, estilo: x.dataset.est }); toast('Estilo: ' + ESTILOS[x.dataset.est].n + '', 'spark'); return ajustes(); }
    vibrar(8); const d = x.dataset;
    if (d.nav) { if (d.nav === 'mas') return mas(); location.hash = `#/s/${T().slug}/panel/${d.nav}`; return; }
    if (d.dd !== undefined) { st.dia = d.dd === '0' ? S.ymd(new Date()) : S.ymd(S.addDays(S.parse(st.dia + 'T00:00'), +d.dd)); return agenda(); }
    if (d.tab) { st.tab = d.tab; return catalogo(); } if (d.ptab) { st.ptab = d.ptab; return promos(); } if (d.per) { st.per = d.per; return reportes(); }
    if (d.b) return cita(d.b);
    if (d.slot) { const [m, h] = d.slot.split('|'); return nueva({ m, h }); }
    if (d.cob) return cobrar(d.cob);
    if (d.c) return ficha(d.c);
    if (d.seg) { st.seg = d.seg; return clientes(); }
    if (d.dis !== undefined) return editDiseno(d.dis || null);
    if (d.rec) return recibo(d.rec);
    if (d.plan2) { const cabe = S.cabeEnPlan(T(), d.plan2); if (!cabe.ok) return toast(cabe.txt, 'lock'); if (!x.dataset.ok) { x.dataset.ok = 1; x.textContent = '¿Confirmas? Toca otra vez'; return setTimeout(() => { if (x.isConnected) miPlan(); }, 3000); } const antes = T().plan; S.guardar('tenants', { id: tid, plan: d.plan2 }); S.msg('glow', { canal: 'Panel', estado: 'entregado', tipo: 'Cambio de plan', texto: `${T().nombre} cambió de ${antes} a ${d.plan2}.` }); toast(`Listo: ahora tienes ${d.plan2}. ${S.PRECIOS[d.plan2] > S.PRECIOS[antes] ? 'La diferencia se cobra en tu próximo pago.' : 'Tu próximo cobro ya va con el precio nuevo.'}`, 'check'); return miPlan(); }
    if (d.s) return editSvc(d.s); if (d.xe !== undefined) return editExtra(d.xe || null); if (d.p) return editProd(d.p);
    if (d.k !== undefined && sec === 'catalogo') return editPaq(d.k || null); if (d.mb !== undefined) return editMem(d.mb || null);
    if (d.pv !== undefined) return editPromo(d.pv || null);
    if (d.of !== undefined) return editOferta(d.of || null); if (d.cu !== undefined) return editCupon(d.cu || null);
    if (d.m) return editMem2(d.m);
    if (d.qok) { const q = S.queue(tid).find(z => z.id === d.qok); S.guardar('queue', { id: q.id, estado: 'listo' }); const c = S.upsertClient(tid, { nombre: q.nombre, tel: q.tel || '' }); const ahora = new Date();
      const b = S.saveBooking({ id: S.uid('b'), tid, cid: c.id, items: [q.servicio], staffId: q.staffId, inicio: S.iso(ahora), dur: S.service(q.servicio)?.dur || 30, total: S.precio(q.servicio, q.staffId), estado: 'en curso', origen: 'sin cita', nota: 'Fila #' + q.numero, pago: { deposito: 0, pagado: 0, metodo: '' }, creado: S.iso(ahora), codigo: 'F-' + q.numero, avisos: {} }); return cobrar(b.id); }
    const a = d.a;
    if (a === 'guardarfx') return guardarFactura();
    if (a === 'pagarglow') return pagarGlow();
    if (a === 'activarprueba') return activarPrueba();
    if (a === 'capglow') return capGlow();
    if (a === 'cancelarsub') return cancelarSuscripcion();
    if (a === 'compartir') { e.preventDefault(); S.guardar('tenants', { id: tid, compartido: true }); compartir(); } if (a === 'copiar') copiar(); if (a === 'domicilio') domicilio(); if (a === 'recursos') recursos(); if (a === 'pais') paisSheet(); if (a === 'fichas') fichas(); if (a === 'ventasant') CB.anteriores(tid, otraVez); if (a === 'repetidos') unir(); if (a === 'permisosrec') permisosRec(); if (a === 'nueva') nueva(); if (a === 'bloquear') AG.bloquear(tid, '', { elegir: true, dia: st.dia }); if (a === 'svc') editSvc(); if (a === 'arbol') { confetti(['#FF7A59', '#FFB547', '#FFF1DC']); vibrar(20); } if (a === 'adornos') { const on = T().adornos === false; S.saveTenant({ id: tid, adornos: on }); toast(on ? 'Adornos puestos' : 'Adornos quitados. Vuelven en Ajustes', on ? 'gift' : 'x'); dispatchEvent(new Event('glow:adornos')); return sec === 'ajustes' ? ajustes() : inicio(); }
    if (a === 'clubonoff') { const on = !S.clubOn(T()); S.saveTenant({ id: tid, club: on }); catalogo(); toast(on ? ((T().membresias || []).some(m => m.activa) ? 'Membresías encendidas' : 'Encendidas. Ahora toca una membresía y actívala') : 'Membresías apagadas', 'star'); return; } if (a === 'estudioonoff') { S.guardar('tenants', { id: tid, unas: { ...(T().unas || {}), estudio: T().unas?.estudio === false } }); return catalogo(); } if (a === 'unasprecios') return unasPrecios(); if (a === 'unascrear') return unasCrear(); if (a === 'unasonoff') { S.guardar('tenants', { id: tid, unas: { ...(T().unas || {}), activo: !S.unasActivo(T()) } }); toast(S.unasActivo(T()) ? 'Diseños activos en tu app' : 'Diseños ocultos en tu app'); catalogo(); } if (a === 'subirplan') { S.msg('glow', { canal: 'Panel', estado: 'entregado', tipo: 'Solicitud de cambio de plan', texto: `${T().nombre} quiere pasar del plan Personal al Básico para usar los diseños de uñas.` }); toast('¡Listo! Glow te contacta para activarlo'); } if (a === 'prod') editProd(); if (a === 'mem') editMem2(); if (a === 'guardar') guardarAjustes();
    if (a === 'ayuda') { e.preventDefault(); return AYU.abrir('panel', T().nombre); }
    if (a === 'modo') { e.preventDefault(); S.guardar('tenants', { id: tid, modoInicio: !T().modoInicio }); toast(T().modoInicio ? 'Modo inicio: solo lo esencial' : 'Ahora ves todo el sistema', 'spark'); return pintar(); }
    if (a === 'modoneg') { const md = x.dataset.md; if (md === 'fidelidad' && S.activas(tid).some(b => b.inicio >= S.iso(new Date())) && !dosToquesD(x, 'Tienes citas pendientes. Toca otra vez')) return; S.guardar('tenants', { id: tid, modo: md, ...(md === 'citas' ? {} : { fidelidad: { ...(T().fidelidad || {}), activa: true } }) }); toast(md === 'citas' ? 'Trabajas con citas' : md === 'ambos' ? 'Citas y sellos en caja' : 'Solo tarjeta de sellos', 'check'); const y = scrollY; ajustes(); scrollTo(0, y); return; }
    if (a === 'fidon') { S.guardar('tenants', { id: tid, fidelidad: { ...(T().fidelidad || {}), activa: !S.daSellos(T()) } }); const y = scrollY; ajustes(); scrollTo(0, y); return; }
    if (a === 'verpremio') { const tt = T(); celebrarPremio({ ...tt, fidelidad: { ...(tt.fidelidad || {}), frase: $('#a-fx')?.value.trim() || '' } }, { nombre: 'María', demo: true }); }
    if (a === 'canjear') canjear(); if (a === 'destacar') destacar();
    if (a === 'buscar') return buscador();
    if (a === 'ncli') editCliente(); if (a === 'importar') importar(); if (a === 'venta') cobrar(null); if (a === 'gasto') gasto();
    if (a === 'exportar') csv('clientes-' + T().slug, [['Nombre', 'WhatsApp', 'Correo', 'Cumpleaños', 'Sellos', 'Membresía', 'Etiquetas', 'Notas'], ...S.clients(tid).map(c => [c.nombre, c.tel, c.email, c.cumple, c.sellos, c.membresia || '', c.etiquetas || '', c.notas || ''])]);
    if (a === 'xls') csv('ventas-' + T().slug, [['Fecha', 'Cliente', 'Profesional', 'Concepto', 'Subtotal', S.IMP, 'Propina', 'Total', 'Método'], ...S.sales(tid).map(v => [v.fecha.replace('T', ' '), S.client(v.cid)?.nombre || '', S.member(v.staffId)?.nombre || '', v.concepto || (S.booking(v.bid)?.items || []).map(i => S.service(i)?.nombre).join(' + '), v.sub, v.itbms, v.propina || 0, v.total, v.metodo])]);
    if (a === 'qadd') { sheet(`<h2>Agregar a la fila</h2><div class="field"><label>Nombre</label><input id="qa-n" autofocus></div><div class="field"><label>Servicio</label><select id="qa-s">${S.agendables(tid).map(s => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('')}</select></div><button class="btn w" id="qa-ok">Agregar</button>`); $('#qa-ok').onclick = () => { if (!$('#qa-n').value.trim()) return; S.unirseFila(tid, { nombre: $('#qa-n').value.trim(), tel: '', servicio: $('#qa-s').value }); closeSheet(); toast('Agregado a la fila'); }; }
    if (a === 'vregalo') { sheet(`<h2>Vender tarjeta de regalo</h2><div class="grid g2"><div class="field"><label>Monto</label><input id="vg-m" type="number" value="25"></div><div class="field"><label>Método</label><select id="vg-k">${METODOS.map(k => `<option>${k}</option>`).join('')}</select></div></div><div class="field"><label>Para</label><input id="vg-p"></div><div class="field"><label>De</label><input id="vg-d"></div><button class="btn w" id="vg-ok">Vender</button>`);
      $('#vg-ok').onclick = () => { const g = S.venderRegalo(tid, { monto: +$('#vg-m').value || 0, para: $('#vg-p').value, de: $('#vg-d').value, metodo: $('#vg-k').value }); closeSheet(); toast('Tarjeta ' + g.codigo + ' creada'); }; }
    if (a === 'pf') return conectarPF();
    if (a === 'yp') return conectarYappy();
    if (a === 'cartel') return imprimirCartel();
    if (a === 'mercado') { x.classList.toggle('on'); const on = x.classList.contains('on'); S.saveTenant({ id: tid, mercado: on }); toast(on ? 'Ya apareces en el marketplace' : 'Ya no apareces en el marketplace'); return; }
    if (a === 'refsw') { x.classList.toggle('on'); S.saveTenant({ id: tid, referidos: { ...T().referidos, activo: x.classList.contains('on') } }); toast(x.classList.contains('on') ? 'Invita a un amigo activado' : 'Invita a un amigo pausado'); }
    if (a === 'quitarfotos') { S.saveTenant({ id: tid, portada: '', logo: '' }); ajustes(); }
    if (a === 'correos') { const l = $('#a-correos').value.split(/[,;\s]+/).filter(Boolean); if (l.length > 3) return toast('Máximo 3 correos', 'x'); const malo = l.find(c => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)); if (malo) return toast('Revisa este correo: ' + malo, 'x');
      x.disabled = true; N.guardarPrivado(tid, 'correos', { para: l.join(', '), ...(l.length && !T().avisosCorreo ? { desde: S.iso(new Date()) } : {}) }).then(() => { S.saveTenant({ id: tid, avisosCorreo: l.length > 0 }); toast(l.length ? 'Listo: te avisamos por correo' : 'Avisos por correo apagados', 'check'); ajustes(); }).catch(e => { x.disabled = false; toast('No se pudo guardar. Intenta de nuevo.', 'x'); }); return; }
    if (a === 'addcz') { const f = $('#a-czf').value; if (!f) return toast('Elige la fecha', 'cal'); const h = $('#a-czh').value; if (h) { S.saveTenant({ id: tid, temprano: [...(T().temprano || []).filter(c => c.fecha !== f), { fecha: f, hasta: h, motivo: $('#a-czm').value.trim() }] }); return ajustes(); } S.saveTenant({ id: tid, cierres: [...(T().cierres || []), { fecha: f, motivo: $('#a-czm').value || 'Cerrado' }] }); ajustes(); }
    if (a === 'addsuc' && (T().sucursales || []).length >= S.limiteSucursales(T())) { toast(T().plan === 'Business' ? 'Business incluye 3 sucursales; cada sucursal extra cuesta $25 al mes. Escríbenos para agregarla.' : 'Varias sucursales están en el plan Business.', 'lock'); return; }
    if (a === 'addsuc') { S.saveTenant({ id: tid, sucursales: [...(T().sucursales || []), { id: S.uid('su'), nombre: 'Nueva sucursal', dir: '' }] }); ajustes(); }
    if (a === 'ubicar') { if (!navigator.geolocation) return toast('Este equipo no da su ubicación', 'x'); x.disabled = true; x.textContent = 'Buscando…';
      navigator.geolocation.getCurrentPosition(p => { if (p.coords.accuracy > 150) { ajustes(); return toast('La señal es débil. Sal a la puerta e intenta otra vez', 'x'); } S.saveTenant({ id: tid, geo: [+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)], geoAprox: false, ubicExacta: true }); ajustes(); toast('Ubicación guardada', 'check'); }, () => { ajustes(); toast('Da permiso de ubicación en tu navegador e intenta otra vez', 'x'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); return; }
    if (a === 'salir') { sessionStorage.removeItem(key); candado.olvidar(key); location.hash = '#/'; }
    if (a === 'cierre') { const hoy = S.ymd(new Date()); const vs = S.sales(tid).filter(v => v.fecha.startsWith(hoy)); const tot = vs.reduce((a2, v) => a2 + v.cobrado, 0); const gas = S.expenses(tid).filter(z => z.fecha === hoy).reduce((a2, z) => a2 + z.monto, 0);
      sheet(`<div class="c"><h2>Cierre del día</h2><p class="mut sm">${fechaL(new Date())}</p><div style="font-size:44px;font-weight:800;margin:12px 0" class="grad-t">${S.money(tot)}</div></div>
        ${METODOS.map(k => `<div class="stat-line"><span>${k}</span><span>${S.money(vs.reduce((a2, v) => a2 + S.porMetodo(v, k), 0))}</span></div>`).join('')}
        <div class="stat-line"><span>${S.IMP} a declarar</span><span>${S.money(vs.reduce((a2, v) => a2 + v.itbms, 0))}</span></div><div class="stat-line"><span>Propinas del equipo</span><span>${S.money(vs.reduce((a2, v) => a2 + (v.propina || 0), 0))}</span></div><div class="stat-line"><span>Gastos del día</span><span>-${S.money(gas)}</span></div>
        ${CB.efectivoHtml(tid, hoy)}<h3 style="margin:18px 0 6px">Por profesional</h3>${S.staff(tid).map(m => `<div class="stat-line"><span>${esc(m.nombre)}</span><span>${S.money(vs.filter(v => v.staffId === m.id).reduce((a2, v) => a2 + v.sub, 0))}</span></div>`).join('')}
        <button class="btn w" style="margin-top:16px" data-imprimir>Imprimir resumen</button>`); CB.montaEfectivo(tid, hoy, caja); }
  }
  let pend = false; /* hubo cambios mientras una hoja estaba abierta (p. ej. al cobrar): repintar al cerrarla */
  const alCerrar = () => { if (pend) { pend = false; setTimeout(alCambiar); } };
  document.addEventListener('glow:hoja', alCerrar);
  const alCambiar = () => {
    if (!sessionStorage.getItem(key)) return;
    if (document.querySelector('.sheet') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || $('.ev.drag')) { pend = true; return; }
    const y = scrollY; pintar(); quieto(el); scrollTo(0, y);
    const n = S.bookings(tid).filter(b => b.origen === 'app').sort((a, b) => b.creado.localeCompare(a.creado))[0];
    if (n && n.id !== window.__ultimaGlow && n.creado >= S.iso(new Date(Date.now() - 60000))) { window.__ultimaGlow = n.id; toast(`Nueva reserva: ${S.client(n.cid)?.nombre} · ${h12(n.inicio.slice(11))}`, 'bell'); }
    const ll = S.outbox(tid).filter(m => m.canal === 'Panel' && !m.visto && m.tipo === 'Llegada').pop();
    if (ll && ll.id !== window.__ultimaLl) { window.__ultimaLl = ll.id; toast('' + ll.texto, 'bell'); }
  };
  const off = S.onChange(alCambiar);
  if (!sessionStorage.getItem(key) && candado.recordado(key, S.staff(tid)[0]?.pin)) sessionStorage.setItem(key, 1);
  sessionStorage.getItem(key) ? pintar() : gate();
  return () => { off(); document.body.classList.remove('pn'); document.removeEventListener('keydown', atajo); document.removeEventListener('glow:hoja', alCerrar); el.onclick = null; };
}
