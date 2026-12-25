import * as S from './store.js';
import * as N from './nube.js';
import { OFICIOS, GRUPOS, FICHAS, icoTipo } from './oficios.js';
import { img3d, objeto3d } from './tres.js';
import { VERSION as TERMINOS } from './terminos.js';
import { $, $$, esc, ic, ini, toast, tilt, setBrand, contar, confetti, vibrar, sheet, closeSheet, leerImagen , pickerEstilos, wa } from './ui.js';

const PRECIO = S.PRECIOS;
const NAV = act => `<div class="seg in" style="margin-bottom:14px;width:max-content;max-width:100%;overflow:auto">${[['', 'Negocios'], ['cobros', 'Cobros'], ['aliados', 'Aliados'], ['prospectos', 'Prospectos'], ['mensajes', 'Mensajes'], ...(S.ANUNCIOS ? [['anuncios', 'Anuncios']] : [])].map(([k, l]) => `<a class="${act === k ? 'on' : ''}" href="#/glow${k ? '/' + k : ''}">${l}</a>`).join('')}</div>`;

const PALETAS = [['#FF7A59', '#FFB547'], ['#FF5C8A', '#FFB3C7'], ['#7C5CFF', '#B9A8FF'], ['#2EC5FF', '#9BE7FF'], ['#3DDC97', '#B8F5D9'], ['#E8C26E', '#F7E3B0'], ['#FFFFFF', '#9AA3B5'], ['#FF3B3B', '#FF9A6B']];

export function render(el, [sub]) {
  setBrand(null); document.title = 'Glow · Panel';
  if (sub === 'nuevo' || sub === 'crear') return nuevo(el);
  if (sub === 'anuncios') return anuncios(el);
  if (sub === 'cobros') return cobros(el);
  if (sub === 'aliados') return aliadosP(el);
  if (sub === 'prospectos') { let off = null, vivo = true; import('./prospectos.js').then(P => { if (vivo) off = P.render(el, NAV); }); return () => { vivo = false; off && off(); }; }
  if (sub === 'mensajes') { let off = null, vivo = true; import('./mensajes.js').then(P => { if (vivo) off = P.render(el, NAV); }); return () => { vivo = false; off && off(); }; }
  const pintar = () => {
    const ts = S.tenants().filter(t => !(N.activa() && t.demo)); const act = ts.filter(t => t.estado === 'activo');
    const mrr = act.reduce((a, t) => a + S.mensualidad(t), 0);
    const mes = S.ymd(new Date()).slice(0, 7);
    const citasMes = ts.reduce((a, t) => a + S.bookings(t.id).filter(b => b.inicio.startsWith(mes)).length, 0);
    const app = ts.reduce((a, t) => a + S.bookings(t.id).filter(b => b.inicio.startsWith(mes) && b.origen === 'app').length, 0);
    el.innerHTML = `<header class="top"><div class="wide in-top"><a class="logo" href="#/"><img src="img/glow-logo-dark.png" style="height:26px" alt="Glow"></a><span class="pill br">Panel maestro</span><div class="g"></div><a class="btn sm" href="#/glow/nuevo">${ic('plus', 16)} Nuevo negocio</a></div></header>
    <main class="wide" style="padding:22px 20px 80px">
      ${NAV('')}
      ${tuDia(ts)}
      <h1 class="in" style="font-size:32px">Todos los negocios</h1><p class="mut in">Cada salón es un espacio separado dentro de Glow. Tú ves todo; cada dueño solo ve lo suyo.</p>
      <div class="grid g4 stagger" style="margin-top:16px">
        <div class="kpi"><div class="l">Ingreso mensual (MRR)</div><div class="v grad-t" data-n="${mrr}" data-pre="$">0</div><div class="xs mut">meta $20,000</div></div>
        <div class="kpi"><div class="l">Negocios activos</div><div class="v" data-n="${act.length}">0</div></div>
        <div class="kpi"><div class="l">Citas este mes</div><div class="v" data-n="${citasMes}">0</div></div>
        <div class="kpi"><div class="l">Reservas por app</div><div class="v" data-n="${app}">0</div><div class="xs mut">sin llamadas ni chats</div></div>
      </div>
      <div class="card flat in2" style="margin-top:12px"><div class="row sp"><div class="sm">Camino a $20,000/mes</div><div class="b sm">${Math.round(mrr / 200)}%</div></div><div style="height:10px;border-radius:9px;background:var(--line);margin-top:10px;overflow:hidden"><div style="height:100%;width:${Math.min(100, mrr / 200)}%;background:var(--grad);border-radius:9px;animation:grow 1.2s both"></div></div><div class="xs mut" style="margin-top:8px">≈ ${Math.ceil((20000 - mrr) / 79)} negocios más en plan Pro para llegar.</div></div>
      <div class="card flat pad0 in3" style="margin-top:12px"><table class="t"><thead><tr><th>Negocio</th><th class="hide-m">Plan</th><th>Instalación</th><th>Citas</th><th>Estado</th><th></th></tr></thead><tbody>
        ${ts.map(t => `<tr><td><div class="row"><div class="av" style="--c:linear-gradient(135deg,${t.color2},${t.color});width:36px;height:36px;font-size:12px">${esc(ini(t.nombre))}</div><div><div class="b">${esc(t.nombre)} ${t.demo ? '<span class="pill warn">ejemplo</span>' : ''}</div><div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · ${esc(t.zona)}${!t.demo ? ` · código <b style="letter-spacing:.1em" data-inv="${t.id}">${esc(t.invitacion || '…')}</b>` : ''}</div></div></div></td>
          <td class="hide-m"><span class="pill ${t.plan === 'Pro' ? 'br' : ''}">${t.plan} · $${S.mensualidad(t)}${t.cobro?.precioEspecial ? " (especial)" : ""}</span></td><td>${(() => { if (t.demo) return '<span class="xs mut">—</span>'; const v = S.avanceInst(t); return `<button class="pill ${v.hechos === v.total ? 'ok' : v.parado >= 2 ? 'bad' : ''}" data-inst="${t.id}" style="cursor:pointer" title="${esc(v.sig)}">${v.hechos === v.total ? 'En línea' : v.hechos + '/' + v.total + (v.parado >= 2 ? ' · parada ' + v.parado + ' d' : '')}</button>`; })()}</td><td>${S.bookings(t.id).filter(b => b.inicio.startsWith(mes)).length}</td>
          <td><button class="pill ${t.estado === 'activo' ? 'ok' : 'bad'}" data-est="${t.id}" style="cursor:pointer">${t.estado}</button></td>
          <td><div class="row"><a class="ico" title="App del cliente" href="#/s/${t.slug}">${ic('user', 17)}</a><a class="ico" title="Panel del dueño" href="#/s/${t.slug}/panel">${ic('chart', 17)}</a></div></td></tr>`).join('')}
      </tbody></table></div>
      ${N.activa() ? '' : `<div class="row" style="margin-top:16px;justify-content:space-between;flex-wrap:wrap"><p class="xs dim">Versión demo: los negocios viven en este navegador. En la versión real, cada uno queda en la base de datos de Glow con seguridad por negocio.</p><button class="btn ghost sm" data-a="reset">Reiniciar datos de ejemplo</button></div>`}
    </main>`;
    tilt(el); contar(el);
    // el código de invitación vive en privado/acceso: el equipo de Glow lo trae aparte
    if (N.activa()) el.querySelectorAll('[data-inv]').forEach(async b => { if (b.textContent !== '…') return; const a = await N.leerPrivado(b.dataset.inv, 'acceso'); b.textContent = a?.invitacion || '—'; });
  };
  el.onclick = e => {
    const ins = e.target.closest('[data-inst]'); if (ins) return hojaInst(ins.dataset.inst);
    const x = e.target.closest('[data-est],[data-a]'); if (!x) return;
    if (x.dataset.est) { const t = S.tenant(x.dataset.est); S.saveTenant({ id: t.id, estado: t.estado === 'activo' ? 'suspendido' : 'activo' }); toast(t.estado === 'activo' ? 'Negocio suspendido' : 'Negocio activado'); }
    if (x.dataset.a === 'reset') { if (!x.dataset.ok) { x.dataset.ok = 1; x.textContent = 'Toca otra vez para borrar todo'; return; } S.reset(); toast('Datos de ejemplo reiniciados'); }
  };
  const off = S.onChange(pintar); pintar();
  return () => { off(); el.onclick = null; };
}

/* Lo que Wander tiene que hacer hoy, en un solo lugar. */
function tuDia(ts) {
  const h = S.ymd(new Date()); const reales = ts.filter(t => !t.demo);
  const pros = S._col('prospectos').filter(p => p.tid === 'glow' && !['Activo', 'No interesado'].includes(p.estado));
  const toques = pros.filter(p => p.proximo && p.proximo <= h).length, sinPaso = pros.filter(p => !p.proximo).length;
  const paradas = reales.filter(t => { const v = S.avanceInst(t); return v.hechos && v.hechos < v.total && v.parado >= 2; });
  const cob = reales.map(t => [t, S.estadoCobro(t)]).filter(([, e]) => ['pronto', 'atrasado'].includes(e.k));
  const com = S._col('comisiones').filter(c => c.estado === 'pendiente');
  const sem = S.iso(S.addDays(new Date(), -7)); const alertas = S.outbox('glow').filter(o => o.fecha >= sem && /Revisión|⚠️/.test((o.tipo || '') + (o.texto || ''))).slice(-4).reverse();
  const it = [
    toques || sinPaso ? ['wa', `${toques} toques de prospectos para hoy${sinPaso ? ` · ${sinPaso} sin próximo paso` : ''}`, '#/glow/prospectos'] : null,
    ...paradas.map(t => ['scissors', `Instalación de ${t.nombre} parada hace ${S.avanceInst(t).parado} días: sigue «${S.avanceInst(t).sig}»`, '']),
    ...cob.map(([t, e]) => ['bell', `${t.nombre}: ${e.l.toLowerCase()}`, '#/glow/cobros']),
    com.length ? ['store', `${com.length} comisión${com.length === 1 ? '' : 'es'} de aliados por pagar`, '#/glow/aliados'] : null,
    ...alertas.map(o => ['bell', o.texto, '']),
  ].filter(Boolean);
  return `<div class="card flat in" style="margin-bottom:14px"><div class="row sp"><h3 style="margin:0">Tu día</h3><span class="xs mut">${it.length ? it.length + ' pendiente' + (it.length === 1 ? '' : 's') : 'Todo al día'}</span></div>
    ${it.length ? it.map(([i, tx, href]) => `<${href ? `a href="${href}"` : 'div'} class="li" style="align-items:center;text-decoration:none;color:inherit"><div class="ico" style="width:32px;height:32px">${ic(i, 16)}</div><div class="g sm">${esc(tx)}</div>${href ? '<span class="xs mut">Abrir</span>' : ''}</${href ? 'a' : 'div'}>`).join('') : '<p class="sm mut" style="margin:8px 0 0">No hay toques, cobros ni instalaciones pendientes. Buen momento para agregar prospectos.</p>'}</div>`;
}

function hojaInst(tid) {
  const pinta = () => { const t = S.tenant(tid); const inst = t.inst || {}; const v = S.avanceInst(t);
    sheet(`<div class="row sp"><h2>Instalación · ${esc(t.nombre)}</h2><span class="pill">${v.hechos}/${v.total}</span></div><p class="sm mut" style="margin:6px 0 12px">Cada paso que marques le llega al dueño por WhatsApp${t.tel ? '' : ' (agrega su WhatsApp en Ajustes del negocio para que le lleguen)'} y queda en su panel.</p>
      ${S.pasosInst(t).map(([k, l]) => `<label class="li" style="cursor:pointer;align-items:center"><input type="checkbox" data-paso="${k}" ${inst[k] ? 'checked' : ''} style="width:20px;height:20px"><div class="g"><div class="sm ${inst[k] ? 'b' : ''}">${l}</div><div class="xs mut">${inst[k] ? 'Hecho el ' + inst[k].slice(8, 10) + '/' + inst[k].slice(5, 7) : 'Pendiente'}</div></div></label>`).join('')}`);
    $$('.sheet [data-paso]').forEach(c => c.onchange = () => { S.pasoInstalacion(tid, c.dataset.paso, c.checked); toast(c.checked ? 'Avisado al dueño' : 'Paso desmarcado'); pinta(); }); };
  pinta();
}

/** Registro público: manda el negocio recién armado al servidor, que lo crea a nombre del dueño. */
async function registrar(tid) {
  const token = await N.idToken(); if (!token) throw new Error('Inicia sesión con tu correo para crear tu app');
  const docs = Object.fromEntries(['services', 'staff', 'products', 'coupons', 'packages', 'clients'].map(c => [c, S._col(c).filter(x => x.tid === tid)]));
  const PG = await import('./pagos.js');
  const r = await fetch(PG.servidor() + '/negocios/crear', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, tenant: S.tenant(tid), docs, acepto: { version: TERMINOS }, fuente: (() => { try { return JSON.parse(localStorage.getItem('glowFuente') || 'null'); } catch (e) { return null; } })() }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.tid) throw new Error(j.error || 'No pudimos crear tu app. Intenta de nuevo.'); return j;
}

function nuevo(el) {
  const publico = !location.hash.startsWith('#/glow');
  const d = { pais: S.paisDelNavegador(), nombre: '', tipo: 'barberia', zona: '', tel: '', equipo: [{ nombre: '', sids: null, comision: 40 }], impAparte: false, mismoServ: true, comDistinta: false, comision: 40, color: PALETAS[0][0], color2: PALETAS[0][1], plan: 'Pro', inst: 'propia', logo: '', portada: '', servicios: null, clientes: '', estilo: '' }; let paso = 0;
  // leer fotos con IA solo se ofrece si el servidor tiene la clave (si no, el botón no aparece)
  let ia = false; import('./pagos.js').then(PG => fetch(PG.servidor() + '/negocios/funciones')).then(r => r.json()).then(j => { if (j.ia) { ia = true; if (paso === 2 || paso === 4) pinta(); } }).catch(() => {});
  if (publico) try { const b = JSON.parse(localStorage.getItem('glow.borrador') || 'null'); if (b && Date.now() - b.t < 14 * 864e5 && b.d?.nombre) { Object.assign(d, b.d); paso = Math.min(4, b.paso || 0); setTimeout(() => toast('Seguimos donde te quedaste', 'check'), 400); } } catch (e) {}
  const pq = publico && new URLSearchParams(location.search).get('plan'); if (pq && S.PLANES.some(P => P.k === pq)) d.plan = pq; // plan escogido en la página
  const tq = publico && new URLSearchParams(location.search).get('tipo'); if (tq && OFICIOS[tq] && d.tipo !== tq) { d.tipo = tq; d.estilo = ''; d.fid = null; } // oficio escogido en la página
  if (publico && N.activa() && !d.tel) N.perfil().then(p => { if (!p?.tel || d.tel) return; d.tel = p.tel; const i = $('#d-t'); if (i && !i.value) i.value = p.tel; }).catch(() => {}); // el WhatsApp que dio al crear su cuenta
  const pasos = ['Tu negocio', 'Tu estilo', 'Servicios y precios', 'Equipo y plan', 'Tus clientes'];
  /* Cada oficio trae su sistema: al escogerlo se cargan sus servicios, su forma de trabajar, su premio y su ficha */
  const O = () => OFICIOS[d.tipo] || OFICIOS.otro; const soloTarjeta = () => (d.modo || O().modo) === 'fidelidad';
  const cargarOficio = () => { const o = O(); d.modo = o.modo || 'citas'; d.fid = { activa: o.fid !== false, meta: o.p?.[0] || 10, premio: o.p?.[1] || 'Servicio gratis', regalo: d.modo === 'citas' ? 2 : o.p?.[2] ?? 1 }; d.conFicha = !!o.f && (!!o.salud || ['tatuajes', 'mascotas', 'veterinaria', 'taller', 'depilacion'].includes(d.tipo)); if (!pq) d.plan = d.modo === 'fidelidad' ? plMin(d.equipo.length) : d.plan === 'Personal' ? 'Pro' : d.plan; cargarLista(); };
  const cargarLista = () => { const o = O(); d.servicios = soloTarjeta() ? (o.m || []).map(([nombre, precio]) => ({ cat: 'Menú', nombre, dur: 0, precio })) : S.plantilla(d.tipo).length ? S.plantilla(d.tipo) : S.plantilla('otro'); d.equipo.forEach(m => m.sids = null); d._tipo = d.tipo; d._modo = d.modo; };
  /* el objeto 3D del oficio sobrevive a los repintados: se mueve la misma caja, no se crea otra */
  let e3 = null, e3caja = null, e3tipo = '';
  const escena = () => { const h = $('#of-3d'); if (!h) return; if (!e3) { e3caja = document.createElement('div'); e3caja.className = 'of-3d-in'; h.append(e3caja); e3 = objeto3d(e3caja, { tipo: d.tipo, zoom: 1.02 }); } else { h.append(e3caja); if (e3tipo !== d.tipo) e3.cambiar(d.tipo); } e3tipo = d.tipo; };
  const pinta = () => {
    setBrand({ color: d.color, color2: d.color2 });
    if (!d.fid || d._tipo !== d.tipo) cargarOficio(); pasos[2] = soloTarjeta() ? 'Tu tarjeta' : 'Servicios y precios';
    el.innerHTML = `<header class="top"><div class="wrap in-top">${paso ? `<button class="ico" data-a="atras">${ic('back')}</button>` : `<a class="ico" href="#/">${ic('x')}</a>`}<div class="g"><div class="b">Crea tu app · ${pasos[paso]}</div><div class="steps" style="margin-top:6px">${pasos.map((_, i) => `<i class="${i <= paso ? 'on' : ''}"></i>`).join('')}</div></div></div></header>
    <main class="wrap" style="padding-bottom:120px">${[p0, p1, p2, p3, p4][paso]()}</main>
    <div class="dock"><div style="max-width:560px;margin:0 auto"><button class="btn w" data-a="sig">${paso === 4 ? ic('bolt', 18) + ' Crear mi app' : 'Continuar ' + ic('next', 16)}</button>${paso === 1 ? '<button class="btn ghost w sm" data-a="sig" style="margin-top:6px;border:0">Saltar, lo hago después</button>' : ''}</div></div>`;
    tilt(el); enlazar(); guardarBorrador(); escena();
    if (paso === 0 && !d.nombre) setTimeout(() => $('#d-n')?.focus(), 300);
  };
  const ZONAS = ['San Francisco', 'Obarrio', 'Bella Vista', 'El Cangrejo', 'Costa del Este', 'Punta Pacífica', 'Albrook', 'Condado del Rey', 'Clayton', 'Vía España', 'Vía Argentina', 'Los Pueblos', 'Brisas del Golf', 'San Miguelito', 'Villa Lucre', 'Juan Díaz', 'Tocumen', 'Pedregal', 'Arraiján', 'Vista Alegre', 'La Chorrera', 'Coronado', 'Chame', 'David', 'Santiago', 'Colón', 'Penonomé', 'Las Tablas', 'Chitré', 'Boquete'];
  const sub = n => `<p class="xs mut in" style="margin:2px 0 0">Paso ${n} de 5 · ${['toma menos de 10 minutos', 'todo se puede cambiar después', 'lo puedes ajustar después', 'casi listo', 'último paso'][n - 1]}</p>`;
  const grupo = () => d._g || OFICIOS[d.tipo]?.g || 'belleza';
  const p0 = () => `<h1 class="in" style="font-size:32px;margin:18px 0 0">Empecemos por lo básico</h1>${sub(1)}
    <div class="in2" style="margin-top:18px"><div class="field"><label>Nombre de tu negocio</label><input id="d-n" value="${esc(d.nombre)}" placeholder="Ej.: Barbería Los Reyes" autocomplete="organization" enterkeyhint="next"></div>
    <label id="of-l">¿Qué tipo de negocio es?</label>
    <div class="of-g" role="tablist" aria-labelledby="of-l">${GRUPOS.map(([k, n]) => `<button type="button" role="tab" aria-selected="${grupo() === k}" class="${grupo() === k ? 'on' : ''}" data-grupo="${k}">${n}</button>`).join('')}</div>
    <div class="of-t">${Object.entries(OFICIOS).filter(([, o]) => o.g === grupo()).map(([k, o]) => `<button type="button" class="${d.tipo === k ? 'on' : ''}" aria-pressed="${d.tipo === k}" data-tipo="${k}">${img3d(k, 76)}<span>${esc(o.n)}</span></button>`).join('')}</div>
    ${OFICIOS[d.tipo]?.g === grupo() ? `<div class="of-s"><div class="of-v"><div class="of-3d" id="of-3d"></div><div class="g"><b>Sistema para ${esc(O().n.toLowerCase())}</b><ul>${(O().nota || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      <div class="xs mut" style="margin:14px 0 6px">¿Cómo atiendes?</div><div class="of-m">${[['citas', 'Con cita', 'Agenda y recordatorios'], ['fidelidad', 'Sin cita', 'Solo tarjeta de sellos'], ['ambos', 'Las dos', 'Agenda y sellos en caja']].map(([k, n, t]) => `<button type="button" class="${d.modo === k ? 'on' : ''}" aria-pressed="${d.modo === k}" data-modo="${k}"><b>${n}</b><span>${t}</span></button>`).join('')}</div></div>` : ''}
    <div class="field"><label>País</label><select id="d-pa">${Object.entries(S.PAISES).map(([k, p]) => `<option value="${k}" ${k === d.pais ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></div>
    <div class="field"><label>¿Dónde queda?</label><input id="d-z" list="d-zl" value="${esc(d.zona)}" placeholder="${d.pais === 'PA' ? 'Ej.: San Francisco' : 'Ciudad y barrio'}" autocomplete="address-level2" enterkeyhint="next"><datalist id="d-zl">${d.pais === 'PA' ? ZONAS.map(z => `<option value="${z}, Panamá">`).join('') : ''}</datalist></div>
    <div class="field"><label>WhatsApp del negocio</label><input id="d-t" type="tel" inputmode="tel" value="${esc(d.tel)}" placeholder="6000-0000" autocomplete="tel-national" maxlength="16" enterkeyhint="done"><div class="xs mut" style="margin-top:4px">${soloTarjeta() ? 'Para escribirte lo importante de tu cuenta.' : 'Aquí te avisamos de cada cita nueva.'}</div></div></div>`;
  const vista = () => `<div class="cover in" style="margin-top:14px;padding:18px;${d.portada ? `background:linear-gradient(180deg,rgba(10,12,18,.1),rgba(10,12,18,.7)),url(${d.portada}) center/cover` : ''}"><div class="row" style="position:relative;z-index:1">${d.logo ? `<div class="av" style="background:#fff url(${d.logo}) center/contain no-repeat"></div>` : `<div class="av" style="--c:#fff;color:var(--brand)">${esc(ini(d.nombre || 'Tu negocio'))}</div>`}<div class="g"><div class="b">${esc(d.nombre || 'Tu negocio')}</div><div class="xs" style="opacity:.85">${esc(S.TIPOS[d.tipo])}</div></div><span class="btn sm" style="background:#fff;color:#0F1420">${soloTarjeta() ? 'Mi tarjeta' : 'Reservar'}</span></div></div>
    <p class="xs mut c" style="margin:6px 0 0">Así te ven tus clientes</p>`;
  const p1 = () => `<h1 class="in" style="font-size:32px;margin:18px 0 0">Tu marca</h1>${sub(2)}${vista()}
    <label class="card in2" style="margin-top:16px;display:flex;align-items:center;gap:12px;cursor:pointer;${d.logo ? '' : 'border:2px dashed var(--brand)'}"><span style="flex:none;width:56px;height:56px;border-radius:16px;display:grid;place-items:center;${d.logo ? `background:#fff url(${d.logo}) center/contain no-repeat;border:1px solid var(--line)` : 'background:var(--grad);color:var(--ink)'}">${d.logo ? '' : ic('camera', 24)}</span><span class="g"><b>${d.logo ? 'Cambiar logo' : 'Sube tu logo'}</b><span class="xs mut" style="display:block">${d.logo ? 'Tomamos tus colores de tu logo ✓' : 'Tomamos tus colores de ahí, automático'}</span></span><input type="file" accept="image/*" id="d-lf" hidden></label>
    <h3 style="margin:18px 0 8px">Colores</h3><div class="row in2" style="gap:8px;flex-wrap:wrap">${PALETAS.map(([a, b], i) => `<button data-pal="${i}" aria-label="Colores ${i + 1}" style="width:40px;height:40px;border-radius:50%;cursor:pointer;padding:0;background:${a};border:${d.color === a ? '3px solid #17140F' : '1px solid var(--line)'}"></button>`).join('')}</div>
    <details class="in2" style="margin-top:8px"><summary class="xs mut" style="cursor:pointer">Escoger mis colores exactos</summary><div class="grid g2" style="margin-top:8px"><div class="field"><label>Principal</label><input id="d-c" type="color" value="${d.color}" style="height:46px;padding:6px"></div><div class="field"><label>Secundario</label><input id="d-c2" type="color" value="${d.color2}" style="height:46px;padding:6px"></div></div></details>
    <h3 style="margin:18px 0 8px">Estilo de tu app</h3>${pickerEstilos(d.estilo || S.estiloDe(d.tipo), d.nombre || 'Tu negocio')}
    <label class="card flat in3" style="margin-top:14px;display:flex;align-items:center;gap:12px;cursor:pointer"><span class="ico" style="flex:none">${ic('plus', 18)}</span><span class="g"><b>${d.portada ? 'Cambiar foto de portada' : 'Foto de portada'}</b> <span class="xs mut">(opcional) · tu local o tu mejor trabajo</span></span><input type="file" accept="image/*" id="d-pf" hidden></label>`;
  /* Saca 2 colores de marca del logo: los más frecuentes que no sean blanco, negro ni gris */
  const coloresDeLogo = src => new Promise(ok => { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 48); const px = x.getImageData(0, 0, 48, 48).data; const cubos = {};
    for (let i = 0; i < px.length; i += 4) { const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]]; if (a < 200) continue; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 40 || mx < 40 || mn > 225) continue; const k = [r, g, b].map(v => v >> 5).join(','); (cubos[k] ||= { n: 0, r: 0, g: 0, b: 0 }); const q = cubos[k]; q.n++; q.r += r; q.g += g; q.b += b; }
    const hex = q => '#' + [q.r, q.g, q.b].map(v => Math.round(v / q.n).toString(16).padStart(2, '0')).join(''); const top = Object.values(cubos).sort((a, b) => b.n - a.n);
    if (!top.length) return ok(null); const p1 = top[0]; const p2 = top.find(q => Math.abs(q.r / q.n - p1.r / p1.n) + Math.abs(q.g / q.n - p1.g / p1.n) + Math.abs(q.b / q.n - p1.b / p1.n) > 90) || null;
    ok([hex(p1), p2 ? hex(p2) : null]); } catch (e) { ok(null); } }; im.onerror = () => ok(null); im.src = src; });
  /* Borrador: si el dueño se sale a mitad, al volver sigue donde iba */
  const BOR = 'glow.borrador';
  const guardarBorrador = () => { if (!publico) return; try { localStorage.setItem(BOR, JSON.stringify({ d, paso, t: Date.now() })); } catch (e) { try { localStorage.setItem(BOR, JSON.stringify({ d: { ...d, logo: '', portada: '' }, paso, t: Date.now() })); } catch (x) {} } };
  /* Premio de la tarjeta de sellos (para todos los que la usan) */
  const premioCard = () => `<div class="card flat in2" style="margin-top:14px"><div class="row sp"><div><b>Tarjeta de fidelidad</b><div class="xs mut">Vive en el celular de tu cliente. Suma un sello por ${esc((O().por || 'cada visita').replace(/^cada /, 'cada '))}.</div></div>${soloTarjeta() ? '' : `<button type="button" class="switch ${d.fid.activa ? 'on' : ''}" role="switch" aria-checked="${d.fid.activa}" aria-label="Usar tarjeta de fidelidad" data-fidon="1"></button>`}</div>
    ${d.fid.activa || soloTarjeta() ? `<div class="field" style="margin-top:14px"><label for="d-fp">¿Qué gana al completarla?</label><input id="d-fp" value="${esc(d.fid.premio)}" maxlength="60" placeholder="Ej.: Café gratis"></div>
    <label>¿Con cuántos sellos?</label><div class="of-n">${[5, 6, 8, 10, 12].map(n => `<button type="button" class="${+d.fid.meta === n ? 'on' : ''}" aria-pressed="${+d.fid.meta === n}" data-meta="${n}">${n}</button>`).join('')}</div>
    <label style="margin-top:12px">Sellos de regalo al empezar</label><div class="of-n">${[0, 1, 2].map(n => `<button type="button" class="${+d.fid.regalo === n ? 'on' : ''}" aria-pressed="${+d.fid.regalo === n}" data-regalo="${n}">${n || 'Ninguno'}</button>`).join('')}</div>` : ''}</div>`;
  const fichaCard = () => !O().f || soloTarjeta() ? '' : `<div class="card flat in2" style="margin-top:12px"><div class="row sp"><div><b>${esc(S.PLANTILLAS_FICHA[O().f].nombre)}</b><div class="xs mut">Tu ${esc(S.voz({ tipo: d.tipo }, 'cliente').toLowerCase())} responde y firma una sola vez, antes de su primera cita. Solo lo ve tu equipo.</div></div><button type="button" class="switch ${d.conFicha ? 'on' : ''}" role="switch" aria-checked="${d.conFicha}" aria-label="Pedir la ficha" data-fichaon="1"></button></div>
    ${d.conFicha ? `<ul class="of-q">${S.PLANTILLAS_FICHA[O().f].preguntas.map(([q]) => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}</div>`;
  const pTarjeta = () => `<h1 class="in" style="font-size:30px;margin:18px 0 0">Tu tarjeta de sellos</h1>${sub(3)}${premioCard()}
    <h3 style="margin:22px 0 4px">Lo que vendes <span class="xs mut">(opcional)</span></h3><p class="xs mut" style="margin:0 0 10px">Tus clientes lo ven como tu menú. Los precios son ejemplos: pon los tuyos.</p>
    <div class="col">${d.servicios.map((x, i) => `<div class="row" style="gap:8px"><input class="g" aria-label="Producto ${i + 1}" data-sv="${i}|nombre" value="${esc(x.nombre)}" placeholder="Producto"><span class="mut">$</span><input aria-label="Precio de ${esc(x.nombre || 'producto')}" data-sv="${i}|precio" type="number" step="0.25" min="0" value="${x.precio}" style="width:86px;flex:none"><button class="ico" aria-label="Quitar" data-del="${i}">${ic('trash', 16)}</button></div>`).join('')}</div>
    <button class="btn ghost w" data-a="addsv" style="margin-top:10px">${ic('plus', 16)} Agregar producto</button>`;
  const p2 = () => soloTarjeta() ? pTarjeta() : `<h1 class="in" style="font-size:30px;margin:18px 0 0">Tus servicios y precios</h1>${sub(3)}<p class="mut in" style="margin-top:8px">Te pusimos una lista típica de ${esc(S.TIPOS[d.tipo].toLowerCase())} con precios de ejemplo. Cambia nombres, minutos y precios a los tuyos, borra o agrega.</p>
    <div class="card flat in2" style="margin-top:14px"><div class="b sm">¿Le sumas ${esc(S.PAISES[d.pais]?.impuesto || 'impuesto')} a esos precios?</div><div class="seg" style="margin-top:10px"><button type="button" class="${d.impAparte ? '' : 'on'}" data-imp="0">No, son precios finales</button><button type="button" class="${d.impAparte ? 'on' : ''}" data-imp="1">Sí, va aparte</button></div><div class="xs mut" style="margin-top:8px">Lo cambias después en Ajustes. Si tienes duda, pregúntale a tu contador.</div></div>
    ${ia ? `<label class="card in2" style="margin-top:14px;display:flex;align-items:center;gap:12px;cursor:pointer;border:2px dashed var(--brand)"><span class="ico" style="flex:none;width:46px;height:46px;background:var(--grad);color:var(--ink);border:0">${ic('camera', 22)}</span><span class="g"><b>Toma o sube fotos de tu lista de precios</b><span class="xs mut" style="display:block">Si tiene varias páginas, escógelas todas (hasta 6). La leemos y llenamos tus servicios solos.</span></span><input type="file" id="d-foto" accept="image/*" multiple hidden></label>
    <p class="xs mut c in2" style="margin:8px 0 0">o escríbelos tú abajo</p>` : ''}
    <div class="col in2" style="margin-top:10px;gap:8px">${d.servicios.map((x, i) => `<div class="card flat" style="padding:10px"><div class="row"><input data-sv="${i}|nombre" value="${esc(x.nombre)}" placeholder="Servicio" style="padding:10px"><button class="ico" data-del="${i}" style="width:36px;height:36px">${ic('trash', 16)}</button></div>
      <div class="grid" style="margin-top:8px;gap:8px;grid-template-columns:1.3fr 1fr 1fr"><input data-sv="${i}|cat" value="${esc(x.cat)}" placeholder="Categoría" style="padding:9px;font-size:13px"><div class="row" style="gap:4px"><input data-sv="${i}|dur" type="number" step="5" value="${x.dur}" style="padding:9px;font-size:13px"><span class="xs mut">min</span></div><div class="row" style="gap:4px"><span class="xs mut">$</span><input data-sv="${i}|precio" type="number" step="0.5" value="${x.precio}" style="padding:9px;font-size:13px"></div></div></div>`).join('')}</div>
    <button class="btn ghost w" data-a="addsv" style="margin-top:10px">${ic('plus', 16)} Agregar servicio</button>${fichaCard()}${premioCard()}`;
  const plMin = n => n <= 1 ? 'Personal' : n <= 5 ? 'Básico' : n <= 12 ? 'Pro' : 'Business';
  const COLS = ['#FF7A59', '#7C5CFF', '#2EC5FF', '#3DDC97', '#FFB547', '#FF5C8A'];
  const totalSv = () => (d.servicios || []).length;
  const cuantos = m => m.sids ? m.sids.filter(i => i < totalSv()).length : totalSv();
  const seg = (k, opciones, val) => `<div class="seg" style="display:flex;gap:4px;margin-top:10px">${opciones.map(([v, t]) => `<button type="button" class="chip ${val === v ? 'on' : ''}" data-${k}="${v}" style="flex:1;justify-content:center">${t}</button>`).join('')}</div>`;
  const equipoHTML = () => { const n = d.equipo.length; const varios = n > 1;
    return `<div class="card flat in2" style="margin-top:16px;display:flex;align-items:center;justify-content:space-between;gap:10px"><div><b>¿Cuántas personas atienden?</b><div class="xs mut">Contándote a ti si también atiendes</div></div>
      <div class="row" style="gap:8px;flex:none"><button class="ico" data-a="eq-" style="width:40px;height:40px;font-size:20px" aria-label="Uno menos">−</button><b style="font-size:24px;min-width:28px;text-align:center">${n}</b><button class="ico" data-a="eq+" style="width:40px;height:40px;font-size:20px" aria-label="Uno más">+</button></div></div>
      <div class="card flat in2" style="margin-top:10px;padding:6px 12px">${d.equipo.map((m, i) => `<div class="row" style="gap:10px;padding:8px 0;${i ? 'border-top:1px solid var(--line)' : ''};align-items:center">
          <span class="av" style="flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:${COLS[i % COLS.length]}">${esc((m.nombre.trim()[0] || String(i + 1)).toUpperCase())}</span>
          <div class="g" style="min-width:0"><input data-eq="${i}|nombre" value="${esc(m.nombre)}" placeholder="${i === 0 ? 'Tu nombre o el de la persona 1' : ['Ej.: Andrés', 'Ej.: María', 'Ej.: José', 'Ej.: Ana', 'Ej.: Luis'][(i - 1) % 5]}" style="padding:10px;width:100%">
            ${!d.mismoServ && varios && !soloTarjeta() ? `<button type="button" class="xs" data-sv-p="${i}" style="all:unset;cursor:pointer;margin-top:6px;display:inline-flex;gap:6px;align-items:center;color:var(--brand);font-weight:700">${ic('scissors', 13)} ${cuantos(m) === totalSv() ? 'Hace todos los servicios' : `Hace ${cuantos(m)} de ${totalSv()} servicios`} ›</button>` : ''}</div>
          ${d.comDistinta && varios ? `<div class="row" style="gap:2px;flex:none"><input data-eq="${i}|comision" type="number" min="0" max="100" step="5" value="${m.comision}" style="width:58px;padding:9px 4px;text-align:center"><span class="xs mut">%</span></div>` : ''}
        </div>`).join('')}</div>
      ${varios && !soloTarjeta() ? `<div class="card flat in2" style="margin-top:10px"><b>¿Qué servicios hace cada uno?</b>${seg('ms', [['1', 'Todos hacen todo'], ['0', 'Cada uno lo suyo']], d.mismoServ ? '1' : '0')}
        ${d.mismoServ ? '' : '<div class="xs mut" style="margin-top:8px">Toca “Hace todos los servicios” debajo de cada nombre para escoger. Tus clientes solo verán con esa persona lo que hace.</div>'}</div>
      <div class="card flat in2" style="margin-top:10px"><b>Comisión del equipo</b><div class="xs mut">Lo que le toca a cada uno de lo que cobra. El panel te saca la cuenta de cuánto pagarle.</div>${seg('cd', [['0', 'Igual para todos'], ['1', 'Distinta por persona']], d.comDistinta ? '1' : '0')}
        ${d.comDistinta ? '' : `<div class="row" style="gap:8px;margin-top:10px;align-items:center"><input type="range" id="d-com" min="0" max="100" step="5" value="${d.comision}" class="g"><b id="d-comv" style="min-width:44px;text-align:right">${d.comision}%</b></div>`}</div>` : ''}`; };
  /* Hoja para escoger servicio por servicio lo que hace una persona */
  const hojaServicios = i => { const m = d.equipo[i]; let sel = new Set(m.sids ? m.sids.filter(k => k < totalSv()) : (d.servicios || []).map((_, k) => k));
    const cats = [...new Set((d.servicios || []).map(x => (x.cat || 'Servicios').trim()))];
    const pintaH = () => { $('#hs-l').innerHTML = cats.map(c => { const idx = d.servicios.map((x, k) => [x, k]).filter(([x]) => (x.cat || 'Servicios').trim() === c); const todos = idx.every(([, k]) => sel.has(k));
      return `<div style="margin-top:12px"><div class="row sp" style="align-items:center"><b class="sm">${esc(c)}</b><button type="button" class="chip ${todos ? 'on' : ''}" data-hc="${esc(c)}" style="padding:4px 10px">${todos ? '✓ Todos' : 'Todos'}</button></div>
        ${idx.map(([x, k]) => `<label class="row" style="gap:10px;padding:10px 2px;border-bottom:1px solid var(--line);cursor:pointer;align-items:center"><input type="checkbox" data-hk="${k}" ${sel.has(k) ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--brand);flex:none"><span class="g" style="text-align:left">${esc(x.nombre)}</span><span class="xs mut">${x.dur} min · $${x.precio}</span></label>`).join('')}</div>`; }).join('');
      $('#hs-n').textContent = `${sel.size} de ${totalSv()}`; };
    sheet(`<h2 style="margin:0">¿Qué hace ${esc(m.nombre.trim() || 'esta persona')}?</h2><div class="row sp" style="margin-top:6px;align-items:center"><span class="xs mut">Marcados: <b id="hs-n"></b></span><span class="row" style="gap:6px"><button class="chip" data-ht="1">Todos</button><button class="chip" data-ht="0">Ninguno</button></span></div>
      <div id="hs-l" style="max-height:52vh;overflow:auto;margin-top:4px"></div><button class="btn w" id="hs-ok" style="margin-top:14px">${ic('check', 17)} Listo</button>`);
    pintaH();
    $('.sheet').onclick = e => { const c = e.target.closest('[data-hc]'), t = e.target.closest('[data-ht]');
      if (c) { const ks = d.servicios.map((x, k) => [x, k]).filter(([x]) => (x.cat || 'Servicios').trim() === c.dataset.hc).map(([, k]) => k); const todos = ks.every(k => sel.has(k)); ks.forEach(k => todos ? sel.delete(k) : sel.add(k)); pintaH(); }
      if (t) { sel = new Set(t.dataset.ht === '1' ? d.servicios.map((_, k) => k) : []); pintaH(); } };
    $('.sheet').onchange = e => { const k = e.target.dataset.hk; if (k != null) { e.target.checked ? sel.add(+k) : sel.delete(+k); $('#hs-n').textContent = `${sel.size} de ${totalSv()}`; } };
    $('#hs-ok').onclick = () => { if (!sel.size) return toast('Escoge al menos un servicio', 'x'); m.sids = sel.size === totalSv() ? null : [...sel].sort((a, b) => a - b); closeSheet(); pinta(); };
  };
  const p3 = () => `<h1 class="in" style="font-size:30px;margin:18px 0 0">¿Quién atiende?</h1>${sub(4)}<p class="mut in" style="margin-top:8px">Cuántos trabajan, cómo se llaman y qué hace cada uno. Así tus clientes escogen con quién y solo ven los servicios que esa persona hace.</p>
    ${equipoHTML()}
    <label class="in3">Plan de Glow</label><div class="col in3">${S.PLANES.map(P => `<button class="card ${d.plan === P.k ? 'glass' : 'flat'}" data-plan="${P.k}" style="cursor:pointer;text-align:left;${d.plan === P.k ? 'border:2px solid var(--brand)' : ''}"><div class="row sp"><div class="b">${P.k}</div><div style="font-size:22px;font-weight:800">$${P.p}<span class="xs mut">/mes</span></div></div><div class="xs mut">${P.d} · ${P.pros ? 'hasta ' + P.pros + ' profesional' + (P.pros > 1 ? 'es' : '') : 'profesionales ilimitados'}</div></button>`).join('')}</div>
    <div class="card flat in3 sm" style="margin-top:14px"><b>15 días gratis, sin instalación.</b> Lo configuras tú con la guía en menos de 10 minutos y te ayudamos gratis por WhatsApp.</div>`;
  const lineasCl = () => d.clientes.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const hayContactos = () => 'contacts' in navigator && 'ContactsManager' in window;
  const p4 = () => { const n = lineasCl().length; const op = (k, icono, t, sub, extra = '') => `<label class="card flat" data-cl="${k}" style="cursor:pointer;display:flex;gap:12px;align-items:center;padding:14px;margin:0">${extra}<span class="ico" style="flex:none;width:42px;height:42px">${icono}</span><span class="g"><b>${t}</b><span class="xs mut" style="display:block">${sub}</span></span></label>`;
    return `<h1 class="in" style="font-size:30px;margin:18px 0 0">Trae a tus clientes</h1>${sub(5)}<p class="mut in" style="margin-top:8px">Opcional. Con tu lista desde el día 1 les mandas recordatorios y promociones. Escoge la forma más fácil:</p>
    ${n ? `<div class="pill ok in2" style="margin-top:12px">${ic('check', 14)} ${n} cliente${n === 1 ? '' : 's'} listo${n === 1 ? '' : 's'} para importar</div>` : ''}
    <div class="col in2" style="margin-top:14px;gap:8px">
      ${hayContactos() ? op('contactos', ic('users'), 'Escoger de mis contactos', 'Marca a tus clientes en tu celular') : ''}
      ${ia ? op('foto', ic('camera'), 'Foto de mi libreta o lista', 'La leemos y sacamos nombres y teléfonos', '<input type="file" id="d-clfoto" accept="image/*" multiple hidden>') : ''}
      ${op('archivo', ic('copy'), 'Subir archivo', 'Excel guardado como CSV, o contactos exportados (.vcf)', '<input type="file" id="d-cf" accept=".csv,.txt,.vcf,text/csv,text/vcard" hidden>')}
      ${op('escribir', ic('edit'), 'Escribir o pegar', 'Una persona por línea: nombre, teléfono')}
    </div>
    <textarea id="d-cl" rows="7" class="in2" style="margin-top:12px;${n || d.verCl ? '' : 'display:none'}" placeholder="María Pérez, 6123-4567&#10;José Ríos, 6987-6543">${esc(d.clientes)}</textarea>
    <p class="xs dim in3" style="margin-top:10px">¿Sin tiempo ahora? Toca <b>Crear mi app</b> y lo haces luego en Clientes → Importar.</p>
    ${publico ? `<label class="in3" style="display:flex;gap:10px;align-items:flex-start;margin-top:18px;cursor:pointer"><input type="checkbox" id="d-acepto" ${d.acepto ? 'checked' : ''} style="margin-top:3px;width:18px;height:18px;flex:none"><span class="sm">Acepto los <a href="#/terminos" target="_blank" rel="noopener">Términos del servicio</a> de Glow y cómo se cuidan los datos de mis clientes.</span></label>` : ''}`; };
  /* Agrega personas a la lista sin repetir (por teléfono o nombre) */
  const agregarCl = filas => { const ya = new Set(lineasCl().map(l => l.toLowerCase().replace(/\D/g, '') || l.toLowerCase())); let k = 0;
    const nuevas = filas.filter(([nm]) => nm && nm.trim().length > 1).map(([nm, tel = '']) => `${nm.trim()}, ${tel.trim()}`.replace(/, $/, '')).filter(l => { const key = l.toLowerCase().replace(/\D/g, '') || l.toLowerCase(); if (ya.has(key)) return false; ya.add(key); k++; return true; });
    d.clientes = [...lineasCl(), ...nuevas].join('\n'); d.verCl = true; pinta(); toast(k ? `Agregamos ${k} cliente${k === 1 ? '' : 's'}` : 'Esos clientes ya estaban en la lista', k ? 'check' : 'x'); };
  const desdeVcf = txt => txt.split(/END:VCARD/i).map(c => [(/^FN[^:]*:(.+)$/im.exec(c) || [])[1] || '', (/^TEL[^:]*:(.+)$/im.exec(c) || [])[1] || '']).filter(([nm]) => nm);
  const desdeCsv = txt => txt.split(/\r?\n/).map(l => l.split(/[,;\t]/).map(z => z.replace(/^"|"$/g, '').trim())).filter(l => l[0] && !/^nombre$/i.test(l[0]))
    .map(l => { const tel = l.find(z => /\d{3,}[\s-]?\d{3,}/.test(z)) || ''; const nm = l.filter(z => z && z !== tel && !/@/.test(z)).slice(0, 2).join(' '); return [nm, tel]; });
  const listo = (t, n) => {
    if (publico) sessionStorage.setItem('glow.dueno.' + t.id, 1); // acaba de crear su cuenta: entra directo a su panel, sin pedirle un PIN que apenas vio
    el.innerHTML = `<main class="wrap c" style="padding-top:50px">${t.logo ? `<div class="av lg" style="margin:0 auto 18px;background:#fff url(${t.logo}) center/contain no-repeat;border:1px solid var(--line)"></div>` : `<div class="av lg" style="margin:0 auto 18px">${esc(ini(t.nombre))}</div>`}
      <h1 class="in2" style="font-size:34px">${esc(t.nombre)} ya tiene su ${S.conCitas(t) ? 'app' : 'tarjeta'}</h1><p class="mut in2">${S.conCitas(t) ? `${S.services(t.id).length} servicios, ${S.staff(t.id).length} en el equipo` : `${esc(t.fidelidad.premio)} al juntar ${t.fidelidad.meta} sellos`}${n ? ` y ${n} clientes importados` : ''}.${publico ? '' : ` PIN del dueño: <b>${S.staff(t.id)[0]?.pin}</b>`}${t.invitacion && !publico ? `<br>Código para conectar la cuenta del dueño: <b style="letter-spacing:.15em">${esc(t.invitacion)}</b>` : ''}</p>
      ${publico ? `<div class="card flat in3" style="margin-top:14px"><div class="sm mut">Tu PIN para entrar al panel</div><div style="font-size:38px;font-weight:800;letter-spacing:.22em;margin:4px 0 4px .22em">${esc(S.staff(t.id)[0]?.pin || '')}</div><div class="xs mut">Tómale captura. Lo cambias cuando quieras en Equipo.</div></div>` : ''}
      <div class="card flat in3" style="margin-top:16px;text-align:left"><div class="b">${S.cuotaInst(t) ? 'Siguiente paso: la instalación ' + S.INST_NOMBRE[t.cobro.inst] : publico ? 'Último paso: activa tus ' + S.PRUEBA_DIAS + ' días gratis' : 'Tu prueba gratis de ' + S.PRUEBA_DIAS + ' días ya empezó'}</div>${publico && !S.cuotaInst(t) ? `<div class="sm mut" style="margin-top:4px">Tu página se abre a tus clientes cuando verificas tu tarjeta en tu panel ($1 que se descuenta de tu primer mes). Hoy no se cobra tu plan.</div><a class="btn w" style="margin-top:10px" href="#/s/${t.slug}/panel/plan">${ic('lock', 17)} Activar mi prueba</a>` : ''}<div class="sm mut" style="margin-top:4px">${S.cuotaInst(t) ? `Te escribimos por WhatsApp para dejar todo listo. La instalación es de ${S.money(S.cuotaInst(t))} con tarjeta o transferencia. Cuando tu app quede en línea tienes ${S.PRUEBA_DIAS} días gratis antes del primer cobro` : `Tu plan ${esc(t.plan)} se cobra desde el ${esc(S.fechaTxt(t.cobro.prueba))}`}${t.cobro?.mesGratis ? ', y tu primer mes es gratis' : ''}. Primer mes: ${S.money(S.primerMes(t))}.</div></div>
      <div class="col in3" style="margin-top:20px"><a class="btn w" href="#/s/${t.slug}">${ic('user', 18)} ${S.conCitas(t) ? 'Ver la app de mis clientes' : 'Ver mi tarjeta'}</a><a class="btn ghost w" href="#/s/${t.slug}/panel">${ic('chart', 18)} Ir a mi panel</a>${publico ? '' : '<a class="btn ghost w" href="#/glow">Volver al panel Glow</a>'}</div></main>`;
    tilt(el); confetti([t.color2, t.color, '#0F1420']);
  };
  const leer = () => { const v = k => $(k)?.value;
    if (paso === 0) { d.nombre = (v('#d-n') || '').trim(); d.zona = v('#d-z') || ''; d.pais = v('#d-pa') || d.pais; d.tel = v('#d-t') || ''; }
    if (paso === 1) { d.color = v('#d-c') || d.color; d.color2 = v('#d-c2') || d.color2; }
    if (paso === 2 && $('#d-fp')) d.fid.premio = v('#d-fp').trim() || d.fid.premio;
    if (paso === 2) $$('[data-sv]').forEach(i => { const [n, k] = i.dataset.sv.split('|'); d.servicios[+n][k] = ['dur', 'precio'].includes(k) ? +i.value || 0 : i.value; });
    if (paso === 3) $$('[data-eq]').forEach(i => { const [n, k] = i.dataset.eq.split('|'); d.equipo[+n][k] = k === 'comision' ? Math.min(100, Math.max(0, +i.value || 0)) : i.value; });
    if (paso === 4 && $('#d-cl')) d.clientes = v('#d-cl') || ''; };
  const enlazar = () => {
    const lf = $('#d-lf'), pf = $('#d-pf'), cf = $('#d-cf');
    if (lf) lf.onchange = async e => { leer(); d.logo = await leerImagen(e.target.files[0], 400, .85); const c = await coloresDeLogo(d.logo); if (c) { d.color = c[0]; if (c[1]) d.color2 = c[1]; toast('Tomamos los colores de tu logo', 'check'); } pinta(); };
    if (pf) pf.onchange = async e => { leer(); d.portada = await leerImagen(e.target.files[0], 1400, .75); pinta(); };
  };
  el.onclick = async e => {
    const x = e.target.closest('[data-a],[data-tipo],[data-grupo],[data-modo],[data-meta],[data-regalo],[data-fidon],[data-fichaon],[data-pal],[data-plan],[data-inst],[data-del],[data-est],[data-sv-p],[data-ms],[data-imp],[data-cd],[data-cl]'); if (!x) return; vibrar(8); leer();
    if (x.dataset.est) { d.estilo = x.dataset.est; return pinta(); }
    const quieta = () => { const y = scrollY; pinta(); scrollTo(0, y); };
    if (x.dataset.grupo) { d._g = x.dataset.grupo; return quieta(); }
    if (x.dataset.tipo) { d.tipo = x.dataset.tipo; d.estilo = ''; d._g = ''; cargarOficio(); return quieta(); }
    if (x.dataset.modo) { const antes = soloTarjeta(); d.modo = x.dataset.modo; if (d.modo !== 'citas') d.fid.activa = true; if (antes !== soloTarjeta()) cargarLista(); return quieta(); }
    if (x.dataset.meta) { d.fid.meta = +x.dataset.meta; return quieta(); } if (x.dataset.regalo) { d.fid.regalo = +x.dataset.regalo; return quieta(); }
    if (x.dataset.fidon) { d.fid.activa = !d.fid.activa; return quieta(); } if (x.dataset.fichaon) { d.conFicha = !d.conFicha; return quieta(); }
    if (x.dataset.pal) { [d.color, d.color2] = PALETAS[+x.dataset.pal]; return pinta(); }
    if (x.dataset.plan) { d.plan = x.dataset.plan; return pinta(); }
    if (x.dataset.a === 'eq+') { if (d.equipo.length >= 30) return; d.equipo.push({ nombre: '', sids: null, comision: d.comision }); d.plan = S.PLANES.find(P => P.k === d.plan && (P.pros || 99) >= d.equipo.length) ? d.plan : plMin(d.equipo.length); pinta(); $$('[data-eq$="|nombre"]').pop()?.focus(); return; }
    if (x.dataset.a === 'eq-') { if (d.equipo.length > 1) d.equipo.pop(); return pinta(); }
    if (x.dataset.cl === 'escribir') { d.verCl = true; pinta(); $('#d-cl')?.focus(); return; }
    if (x.dataset.cl === 'contactos') { e.preventDefault(); try { const cs = await navigator.contacts.select(['name', 'tel'], { multiple: true }); agregarCl(cs.map(c => [c.name?.[0] || '', c.tel?.[0] || ''])); } catch (err) {} return; }
    if (x.dataset.svP != null) return hojaServicios(+x.dataset.svP);
    if (x.dataset.imp) { leer(); d.impAparte = x.dataset.imp === '1'; return pinta(); }
    if (x.dataset.ms) { d.mismoServ = x.dataset.ms === '1'; return pinta(); }
    if (x.dataset.cd) { d.comDistinta = x.dataset.cd === '1'; if (!d.comDistinta) d.equipo.forEach(m => m.comision = d.comision); return pinta(); }
    if (x.dataset.inst) { d.inst = x.dataset.inst; return pinta(); }
    if (x.dataset.del) { d.servicios.splice(+x.dataset.del, 1); d.equipo.forEach(m => m.sids = null); return pinta(); }
    if (x.dataset.a === 'addsv') { d.servicios.push({ cat: d.servicios[0]?.cat || 'Servicios', nombre: '', dur: soloTarjeta() ? 0 : 30, precio: soloTarjeta() ? 0 : 10 }); pinta(); $$('[data-sv$="|nombre"]').pop()?.focus(); return; }
    if (x.dataset.a === 'atras') { paso--; return pinta(); }
    if (x.dataset.a === 'sig') {
      if (paso === 0 && d.nombre.length < 2) return toast('Escribe el nombre del negocio', 'store');
      if (paso === 2) { d.servicios = d.servicios.filter(z => z.nombre.trim()); if (!d.servicios.length && !soloTarjeta()) return toast('Agrega al menos un servicio', 'scissors'); }
      if (paso === 3) { d.equipo.forEach((m, i) => { m.nombre = m.nombre.trim() || (i === 0 ? 'Dueño' : 'Persona ' + (i + 1)); }); const P = S.PLANES.find(z => z.k === d.plan); if (P?.pros && d.equipo.length > P.pros) { d.plan = plMin(d.equipo.length); toast(`Con ${d.equipo.length} personas te toca el plan ${d.plan}`, 'check'); return pinta(); } }
      if (paso < 4) { paso++; return pinta(); }
      if (publico && !$('#d-acepto')?.checked) { $('#d-acepto')?.focus(); return toast('Acepta los Términos del servicio para crear tu app', 'x'); }
      const eq = d.equipo.map(m => m.nombre.trim()).filter(Boolean);
      try {
        let ref = ''; try { ref = localStorage.getItem('glow.ref') || ''; } catch (e) {}
        const t = S.crearNegocio({ ...d, fid: { ...d.fid, revisada: true }, equipo: eq.length ? eq : ['Dueño'], servicios: d.servicios, ref });
        try { localStorage.removeItem('glow.ref'); } catch (e) {}
        S.saveTenant({ id: t.id, logo: d.logo, portada: d.portada, modoInicio: true, ...(d.impAparte ? {} : { impuesto: { ...t.impuesto, tasa: 0 } }) });
        const svs = S.services(t.id); S.staff(t.id).forEach((m, i) => { const q = d.equipo[i]; if (!q) return; // qué hace cada uno y su comisión
          S.guardar('staff', { ...m, comision: d.comDistinta ? q.comision : d.comision, servicios: !d.mismoServ && q.sids ? q.sids.map(k => svs[k]?.id).filter(Boolean) : null }); });
        let n = 0; d.clientes.split(/\r?\n/).map(l => l.split(/[,;\t]/).map(z => z.trim())).filter(l => l[0]).forEach(([nombre, tel = '']) => { S.guardar('clients', { tid: t.id, nombre, tel, email: '', cumple: '', notas: '', etiquetas: 'importado', creado: S.iso(new Date()), sellos: 0, premios: 0 }); n++; });
        if (N.activa()) {
          if (!publico && await N.esAdmin()) N.subirTodo(t.id).catch(e => console.warn('nube', e)); // el equipo de Glow lo sube directo
          else { // registro público: el servidor lo da de alta a nombre del dueño (verifica su sesión)
            x.disabled = true; x.innerHTML = 'Creando tu app…';
            N.guardarPerfil({ tel: d.tel, pais: d.pais });
            const r = await registrar(t.id).catch(e => ({ error: e.message }));
            if (r.error) { x.disabled = false; x.innerHTML = ic('bolt', 18) + ' Crear mi app'; S.borrarNegocio?.(t.id); return toast(r.error, 'x'); }
            if (r.slug !== t.slug || r.invitacion) S.saveTenant({ id: t.id, slug: r.slug, invitacion: r.invitacion });
            await N.abrirNegocio(t.id).catch(() => {});
          }
        }
        try { localStorage.removeItem('glow.borrador'); } catch (e) {}
        listo(S.tenant(t.id), n);
      } catch (err) { toast('No se pudo guardar (fotos muy pesadas para la demo)', 'x'); }
    }
  };
  el.onkeydown = e => { if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return; e.preventDefault(); const ins = $$('main input:not([type=file]):not([type=color]):not([type=range]):not([type=checkbox])'); const i = ins.indexOf(e.target); if (i >= 0 && i < ins.length - 1) ins[i + 1].focus(); else e.target.blur(); };
  el.oninput = e => { if (e.target.id === 'd-acepto') { d.acepto = e.target.checked; return; } if (e.target.id === 'd-t') { const v = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = v.length > 4 ? v.slice(0, 4) + '-' + v.slice(4) : v; return; }
    if (e.target.id === 'd-com') { d.comision = +e.target.value; d.equipo.forEach(m => m.comision = d.comision); $('#d-comv').textContent = d.comision + '%'; return; }
    if (e.target.dataset.eq?.endsWith('|nombre')) { const av = e.target.closest('.row')?.querySelector('.av'); if (av) av.textContent = (e.target.value.trim()[0] || String(+e.target.dataset.eq.split('|')[0] + 1)).toUpperCase(); }
    if (e.target.id === 'd-c' || e.target.id === 'd-c2') { leer(); setBrand({ color: d.color, color2: d.color2 }); } };
  /* Foto de la lista de precios: la IA la lee en el servidor y llena los servicios; el dueño revisa y corrige */
  el.onchange = async e => {
    if (e.target.id === 'd-cf' && e.target.files?.[0]) { const txt = await e.target.files[0].text(); return agregarCl(/BEGIN:VCARD/i.test(txt) ? desdeVcf(txt) : desdeCsv(txt)); }
    if (e.target.id === 'd-clfoto' && e.target.files?.length) {
      const lbl = e.target.closest('label'); const g = lbl.querySelector('.g'); const antes = g.innerHTML; g.innerHTML = '<b>Leyendo tu lista…</b><span class="xs mut" style="display:block">Toma unos segundos</span>';
      try { const fs = [...e.target.files].slice(0, 6); const imagenes = await Promise.all(fs.map(f => leerImagen(f, fs.length > 3 ? 1300 : 1600, 0.8))); const PG = await import('./pagos.js');
        const r = await fetch(PG.servidor() + '/negocios/leer-clientes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ imagenes, token: await N.idToken().catch(() => '') }) }); const j = await r.json().catch(() => ({}));
        if (j.error === 'sin-ia') throw new Error('La lectura de fotos se activa muy pronto. Por ahora usa otra opción.');
        if (!r.ok || !j.clientes?.length) throw new Error(j.error || 'No pudimos leer la foto.');
        agregarCl(j.clientes.map(c => [c.nombre, c.tel])); } catch (err) { g.innerHTML = antes; toast(err.message, 'x'); }
      return; }
    if (e.target.id !== 'd-foto' || !e.target.files?.length) return;
    const archivos = [...e.target.files].slice(0, 6); if (e.target.files.length > 6) toast('Usaremos las primeras 6 fotos', 'x');
    const lbl = e.target.closest('label'); const antes = lbl.innerHTML;
    lbl.style.pointerEvents = 'none'; lbl.querySelector('.g').innerHTML = `<b>Leyendo ${archivos.length > 1 ? 'tus ' + archivos.length + ' páginas' : 'tu lista'}…</b><span class="xs mut" style="display:block">Toma unos segundos</span>`;
    try {
      const imagenes = await Promise.all(archivos.map(f => leerImagen(f, archivos.length > 3 ? 1300 : 1600, 0.8)));
      const PG = await import('./pagos.js');
      const r = await fetch(PG.servidor() + '/negocios/leer-precios', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ imagenes, tipo: d.tipo, token: await N.idToken().catch(() => '') }) });
      const j = await r.json().catch(() => ({}));
      if (j.error === 'sin-ia') throw new Error('La lectura de fotos se activa muy pronto. Por ahora escríbelos abajo.');
      if (!r.ok || !j.servicios?.length) throw new Error(j.error || 'No pudimos leer la foto. Intenta con otra o escríbelos abajo.');
      d.servicios = j.servicios; pinta(); toast(`Encontramos ${j.servicios.length} servicios. Revisa precios y minutos`, 'check');
    } catch (err) { lbl.innerHTML = antes; lbl.style.pointerEvents = ''; toast(err.message, 'x'); }
  };
  pinta();
  return () => { el.onclick = null; e3 && e3.destruir(); el.oninput = null; el.onchange = null; el.onkeydown = null; };
}

/* ===== Panel de anuncios de Glow: 2 cupos por semana para cada tipo de negocio ===== */
const PLANES_AD = { Semana: 15, Quincena: 25, Mes: 45 };
const TIPOS_AD = [['barberia', 'Barberías', ''], ['salon', 'Salones', ''], ['unas', 'Uñas', ''], ['spa', 'Spa', ''], ['estetica', 'Estética', ''], ['pestanas', 'Cejas y pestañas', ''], ['facial', 'Faciales', ''], ['tatuajes', 'Tatuajes', '']];
function anuncios(el) {
  const pintar = () => {
    let ads = {}; try { ads = JSON.parse(localStorage.getItem('glow.ads') || '{}'); } catch (e) {}
    const hoy = S.ymd(new Date()); const ts = S.tenants().filter(t => t.estado === 'activo' && !(N.activa() && t.demo));
    const activos = ts.filter(S.destacado); const ing = activos.reduce((a, t) => a + (PLANES_AD[t.destacado.plan] || 15), 0);
    const V = activos.reduce((a, t) => a + (ads[t.id]?.v || 0), 0), C = activos.reduce((a, t) => a + (ads[t.id]?.c || 0), 0);
    const cuposTot = TIPOS_AD.length * S.CUPOS_DEST;
    const fmt = d => d.slice(8) + '/' + d.slice(5, 7);
    el.innerHTML = `<header class="top"><div class="wide in-top"><a class="logo" href="#/"><img src="img/glow-logo-dark.png" style="height:26px" alt="Glow"></a><span class="pill br">Panel maestro</span><div class="g"></div><a class="btn ghost sm" href="#/" target="_blank">${ic('globe', 16)} Ver Glow como cliente</a></div></header>
    <main class="wide" style="padding:22px 20px 80px">
      ${NAV('anuncios')}
      <h1 class="in" style="font-size:32px">Anuncios destacados</h1><p class="mut in" style="max-width:680px">Los negocios pagan para salir primero en "Destacados cerca de ti" y en el mapa, siempre con la etiqueta <b>Destacado</b>. Hay ${S.CUPOS_DEST} cupos por semana para cada tipo de negocio, para que los clientes no vean solo anuncios.</p>
      <div class="grid g4 stagger" style="margin-top:16px">
        <div class="kpi"><div class="l">Ingreso por anuncios activos</div><div class="v grad-t" data-n="${ing}" data-pre="$">0</div><div class="xs mut">≈ ${S.money(ing * 4.3)} al mes si se mantienen</div></div>
        <div class="kpi"><div class="l">Cupos ocupados</div><div class="v">${activos.length}<span class="sm mut">/${cuposTot}</span></div><div class="xs mut">${cuposTot - activos.length} libres esta semana</div></div>
        <div class="kpi"><div class="l">Vistas</div><div class="v" data-n="${V}">0</div><div class="xs mut">veces que se mostraron</div></div>
        <div class="kpi"><div class="l">Clics</div><div class="v">${C}</div><div class="xs mut">${V ? (C / V * 100).toFixed(1) : '0'}% de las vistas</div></div>
      </div>
      <div class="grid rsp" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;margin-top:14px">
        ${TIPOS_AD.map(([k, n, e]) => { const occ = S.destacadosDe(k); const cand = ts.filter(t => t.tipo === k && !S.destacado(t));
          return `<div class="card flat in2"><div class="row sp"><h3>${e} ${n}</h3><span class="pill ${occ.length >= S.CUPOS_DEST ? 'bad' : 'ok'}">${occ.length}/${S.CUPOS_DEST} cupos</span></div>
            <div class="col" style="gap:8px;margin-top:12px">${Array.from({ length: S.CUPOS_DEST }, (_, i) => { const t = occ[i]; if (!t) return `<div class="ad-slot libre"><span class="xs mut">Cupo libre</span>${cand.length ? `<select data-asig="${k}" style="width:auto;padding:7px 10px;font-size:12.5px"><option value="">Dar a…</option>${cand.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>` : ''}</div>`;
              const a = ads[t.id] || { v: 0, c: 0 }; const dias = Math.max(0, Math.ceil((S.parse(t.destacado.hasta + 'T23:59') - new Date()) / 864e5));
              return `<div class="ad-slot"><div class="av" style="--c:linear-gradient(135deg,${t.color2},${t.color});width:38px;height:38px;font-size:12px">${esc(ini(t.nombre))}</div><div class="g" style="min-width:0"><div class="b sm">${esc(t.nombre)}</div><div class="xs mut">${t.destacado.plan} · ${S.money(PLANES_AD[t.destacado.plan] || 15)} · hasta ${fmt(t.destacado.hasta)} (${dias} d)</div><div class="xs mut">${a.v} vistas · ${a.c} clics</div></div><button class="ico" data-quitar="${t.id}" title="Quitar anuncio">${ic('x', 15)}</button></div>`; }).join('')}</div></div>`; }).join('')}
      </div>
      <div class="card flat in3" style="margin-top:12px"><h3>Precios</h3><div class="row wrapx" style="gap:10px;margin-top:10px">${Object.entries(PLANES_AD).map(([k, v]) => `<div class="kpi" style="min-width:150px"><div class="l">${k}</div><div class="v">${S.money(v)}</div></div>`).join('')}</div><p class="xs mut" style="margin-top:10px">El dueño lo compra desde su panel (Ofertas y regalos o Marketing → Anunciarme). Si los cupos de su tipo están llenos, le decimos cuándo se libera el próximo. Demo: el cobro es simulado; vistas y clics se cuentan en este navegador.</p></div>
    </main>`;
    tilt(el); contar(el);
    el.querySelectorAll('[data-asig]').forEach(sel => sel.onchange = () => { if (!sel.value) return; S.saveTenant({ id: sel.value, destacado: { hasta: S.ymd(S.addDays(new Date(), 7)), plan: 'Semana' } }); toast('Anuncio activado por una semana', 'bolt'); });
  };
  el.onclick = e => { const x = e.target.closest('[data-quitar]'); if (!x) return; if (!x.dataset.ok) { x.dataset.ok = 1; x.innerHTML = '¿Seguro?'; x.style.width = 'auto'; x.style.padding = '0 10px'; return; } S.saveTenant({ id: x.dataset.quitar, destacado: null }); toast('Anuncio quitado'); };
  const off = S.onChange(pintar); pintar();
  return () => { off(); el.onclick = null; };
}

/* ================= COBROS A LOS SALONES ================= */
const ESTC = { ok: 'ok', pronto: 'warn', atrasado: 'bad', instalar: 'warn', cancelada: 'bad', prueba: '', demo: '' };
function top(el, act, cuerpo) {
  el.innerHTML = `<header class="top"><div class="wide in-top"><a class="logo" href="#/"><img src="img/glow-logo-dark.png" style="height:26px" alt="Glow"></a><span class="pill br">Panel maestro</span><div class="g"></div><a class="btn sm" href="#/glow/nuevo">${ic('plus', 16)} Nuevo negocio</a></div></header>
    <main class="wide" style="padding:22px 20px 80px">${NAV(act)}${cuerpo}</main>`;
  tilt(el); contar(el);
}
function cobros(el) {
  const pintar = () => {
    S.procesarGlow();
    const ts = S.tenants().filter(t => t.cobro && !t.demo); const mes = S.ymd(new Date()).slice(0, 7);
    const cobrado = S.pagos().filter(p => p.fecha.startsWith(mes)).reduce((a, p) => a + p.monto, 0);
    const est = ts.map(t => [t, S.estadoCobro(t)]);
    const porCobrar = est.filter(([, e]) => ['pronto', 'atrasado', 'instalar'].includes(e.k)).reduce((a, [t, e]) => a + (e.k === 'instalar' ? S.cuotaInst(t) : t.cobro?.pagos ? S.mensualidad(t) : S.primerMes(t)), 0);
    const avisos = S.outbox('glow').slice(-8).reverse();
    top(el, 'cobros', `<h1 class="in" style="font-size:32px">Cobros a los salones</h1><p class="mut in">Mensualidades (15 días gratis, sin instalación). Glow les recuerda solo a los dueños 3 días antes, el día del cobro y si se atrasan.</p>
      <div class="grid g3 stagger" style="margin-top:16px"><div class="kpi"><div class="l">Cobrado este mes</div><div class="v grad-t" data-n="${cobrado}" data-pre="$">0</div></div><div class="kpi"><div class="l">Por cobrar</div><div class="v" data-n="${porCobrar}" data-pre="$">0</div></div><div class="kpi"><div class="l">Atrasados</div><div class="v" data-n="${est.filter(([, e]) => e.k === 'atrasado').length}">0</div></div></div>
      <div class="card flat pad0 in2" style="margin-top:12px">${ts.length ? `<table class="t"><thead><tr><th>Salón</th><th class="hide-m">Plan</th><th>Estado</th><th class="hide-m">Próximo cobro</th><th></th></tr></thead><tbody>${est.map(([t, e]) => `<tr><td><div class="b">${esc(t.nombre)}</div><div class="xs mut">${t.ref ? 'Vendido por ' + esc(S.aliado(t.ref)?.nombre || t.ref) : 'Venta directa'}${t.cobro.mesGratis ? ' · 1er mes gratis' : ''}</div></td><td class="hide-m">${t.plan} · $${S.mensualidad(t)}${t.cobro.precioEspecial ? ' <span class="pill br">especial</span>' : ''}</td><td><span class="pill ${ESTC[e.k]}">${e.l}</span></td><td class="hide-m">${t.cobro.proximo ? S.fechaTxt(t.cobro.proximo) : '—'}</td><td><div class="row" style="gap:6px;justify-content:flex-end">${!t.cobro.pagos ? `<button class="btn sm ${t.cobro.mitad ? '' : 'ghost'}" data-mitad="${t.id}" title="Oferta de cierre: primer mes a mitad de precio">${t.cobro.mitad ? '½ aplicada' : '½ 1er mes'}</button>` : ''}<button class="btn sm ghost" data-esp="${t.id}" title="Precio especial al mes, todo incluido">${t.cobro.precioEspecial ? '$' + t.cobro.precioEspecial + ' fijo' : 'Precio especial'}</button><button class="btn sm" data-pago="${t.id}" aria-label="Registrar pago">${ic('cash', 15)}<span class="hide-m"> Registrar pago</span></button></div></td></tr>`).join('')}</tbody></table>` : '<div class="empty" style="padding:24px">Cuando un salón cree su app (no los de ejemplo), aparece aquí para cobrarle.</div>'}</div>
      ${facturasHtml()}
      <div class="card flat in3" style="margin-top:12px"><h3 style="margin:0 0 6px">${ic('bell', 18)} Avisos de Glow</h3>${avisos.length ? avisos.map(m => `<div class="li"><div class="g"><div class="xs b">${esc(m.tipo)}</div><div class="xs mut">${esc(m.texto)}</div></div><span class="xs dim">${m.fecha.slice(5, 16).replace('T', ' ')}</span></div>`).join('') : '<p class="mut sm">Aquí ves salones nuevos, comisiones por pagar y atrasos.</p>'}</div>`);
    el.onclick = e => {
      const fm = e.target.closest('[data-fmes]'); if (fm) { const [y, m] = fMes.split('-').map(Number); const d = new Date(y, m - 1 + (+fm.dataset.fmes), 1); fMes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return pintar(); }
      const fc = e.target.closest('[data-fcopia]'); if (fc) return copiarFactura(fc.dataset.fcopia);
      const fh = e.target.closest('[data-fhecha]'); if (fh) return marcarFactura(fh.dataset.fhecha);
      if (e.target.closest('[data-fcsv]')) return csvFacturas();
      const es = e.target.closest('[data-esp]'); if (es) { const t = S.tenant(es.dataset.esp);
        sheet(`<h2>Precio especial</h2><p class="mut sm">Mensualidad fija para ${esc(t.nombre)}, con todas las funciones (plan Business). Vacío = precio normal del plan.</p><div class="field"><label>Precio al mes (USD)</label><input id="pe-v" type="number" min="1" step="1" inputmode="numeric" value="${t.cobro.precioEspecial || 20}"></div><button class="btn w" id="pe-ok">Guardar</button>`);
        $('#pe-ok').onclick = () => { const v = Math.round(Number($('#pe-v').value) * 100) / 100; const c = { ...S.tenant(t.id).cobro }; if (v > 0) c.precioEspecial = v; else delete c.precioEspecial;
          S.saveTenant({ id: t.id, cobro: c, ...(v > 0 ? { plan: 'Business' } : {}) }); closeSheet(); toast(v > 0 ? `${t.nombre}: $${v} al mes, todo incluido` : 'Volvió al precio del plan', 'check'); render(el, ['cobros']); }; return; }
      const m = e.target.closest('[data-mitad]'); if (m) { const t = S.tenant(m.dataset.mitad); S.saveTenant({ id: t.id, cobro: { ...t.cobro, mitad: !t.cobro.mitad } }); toast(t.cobro.mitad ? 'Quitamos la mitad de precio' : `Primer mes a mitad de precio para ${t.nombre}: ${S.money(S.primerMes(S.tenant(t.id)))}`, 'check'); return render(el, ['cobros']); }
      const b = e.target.closest('[data-pago]'); if (!b) return; pago(b.dataset.pago); };
  };
  /* Facturas: cada pago del mes con los datos de factura del salón, para emitirla en el Facturador Gratuito de la DGI */
  let fMes = S.ymd(new Date()).slice(0, 7); const fDatos = {};
  const MESN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mesTxt = ym => MESN[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
  const delMes = () => S.pagos().filter(p => p.fecha.startsWith(fMes) && !/demo|prueba/i.test(p.nota || '')).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const conceptoF = (p, t) => p.concepto === 'instalacion' ? 'Instalación Glow' : `Mensualidad Glow plan ${t?.plan || ''} · ${mesTxt(p.fecha.slice(0, 7))}`;
  const datosF = async tid => { if (!(tid in fDatos)) fDatos[tid] = N.activa() ? await N.leerPrivado(tid, 'facturacion') : null; return fDatos[tid]; };
  function facturasHtml() {
    const ps = delMes(); const falta = ps.filter(p => !p.factura).length;
    return `<div class="card flat in3" style="margin-top:12px"><div class="row sp wrapx"><div><h3 style="margin:0">${ic('copy', 18)} Facturas de ${mesTxt(fMes)}</h3><div class="xs mut">${ps.length ? `${ps.length} pago${ps.length > 1 ? 's' : ''} · ${falta ? falta + ' por facturar' : 'todas facturadas'}` : 'Sin pagos este mes'}</div></div>
      <div class="row"><button class="ico" data-fmes="-1" aria-label="Mes anterior">‹</button><button class="ico" data-fmes="1" aria-label="Mes siguiente">›</button>${ps.length ? `<button class="btn ghost sm" data-fcsv>Descargar para la contadora</button>` : ''}</div></div>
      ${ps.map(p => { const t = S.tenant(p.tid); return `<div class="li"><div class="g"><div class="sm b">${esc(t?.nombre || p.tid)}</div><div class="xs mut">${esc(p.fecha.slice(0, 10))} · ${esc(conceptoF(p, t))} · ${esc(p.metodo)}</div></div><b>${S.money(p.monto)}</b>
        <button class="btn ghost sm" data-fcopia="${p.id}">Copiar datos</button>${p.factura ? `<span class="pill ok" title="Factura ${esc(p.factura)}">Facturada</span>` : `<button class="btn sm" data-fhecha="${p.id}">Ya la emití</button>`}</div>`; }).join('')}
      <p class="xs mut" style="margin:10px 0 0">Copia los datos, emite la factura en el Facturador Gratuito de la DGI y márcala aquí. Si un salón no llenó sus datos, pídeselos: los pone en Mi plan Glow.</p></div>`;
  }
  async function copiarFactura(id) {
    const p = S.pagos().find(x => x.id === id); const t = S.tenant(p.tid); const f = await datosF(p.tid);
    const txt = [`Cliente: ${f?.nombre || t?.nombre || ''}`, `RUC/cédula: ${f?.ruc ? f.ruc + (f.dv ? ' DV ' + f.dv : '') : '⚠️ falta (pídeselo al salón)'}`, `Correo: ${f?.correo || '—'}`, `Concepto: ${conceptoF(p, t)}`, `Monto: ${S.money(p.monto)}`, `Pagado: ${p.fecha.slice(0, 10)} por ${p.metodo}`].join('\n');
    navigator.clipboard?.writeText(txt).then(() => toast(f?.ruc ? 'Datos copiados' : 'Copiado, pero falta el RUC del salón', f?.ruc ? 'check' : 'x'), () => sheet(`<h2>Datos de la factura</h2><pre style="white-space:pre-wrap">${esc(txt)}</pre>`));
  }
  function marcarFactura(id) {
    sheet(`<h2>Factura emitida</h2><p class="mut sm">Escribe el número de la factura que te dio el Facturador de la DGI.</p><div class="field"><label>N.º de factura</label><input id="fx-num" inputmode="numeric" autofocus></div><button class="btn w" id="fx-ok">${ic('check', 16)} Guardar</button>`);
    $('#fx-ok').onclick = () => { const n = $('#fx-num').value.trim(); if (!n) return toast('Escribe el número', 'x'); S.guardar('pagos', { id, factura: n, facturadaEn: new Date().toISOString() }); closeSheet(); toast('Marcada como facturada', 'check'); };
  }
  async function csvFacturas() {
    const ps = delMes(); const filas = [['Fecha', 'Salón', 'Razón social', 'RUC/cédula', 'DV', 'Correo', 'Concepto', 'Monto', 'Método', 'N.º factura']];
    for (const p of ps) { const t = S.tenant(p.tid); const f = await datosF(p.tid); filas.push([p.fecha.slice(0, 10), t?.nombre || '', f?.nombre || '', f?.ruc || '', f?.dv || '', f?.correo || '', conceptoF(p, t), p.monto, p.metodo, p.factura || '']); }
    const blob = new Blob(['\ufeff' + filas.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `glow-facturas-${fMes}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const pago = tid => { const t = S.tenant(tid); const inst = S.cuotaInst(t) > 0 && !t.cobro.instPagada; let met = 'Yappy';
    sheet(`<h2>Registrar pago</h2><p class="mut sm" style="margin:4px 0 12px">${esc(t.nombre)} · plan ${t.plan}</p>
      <div class="field"><label>Concepto</label><select id="pg-c">${S.cuotaInst(t) > 0 ? `<option value="instalacion" ${inst ? 'selected' : ''}>Instalación</option>` : ''}<option value="mensualidad" ${inst ? '' : 'selected'}>Mensualidad</option></select></div>
      <div class="field"><label>Monto</label><input id="pg-m" type="number" inputmode="decimal" value="${inst ? S.cuotaInst(t) : t.cobro?.pagos ? S.mensualidad(t) : S.primerMes(t)}"></div>
      <div class="row wrapx" style="margin:10px 0">${['Yappy', 'Tarjeta', 'Link de pago', 'Transferencia', 'Efectivo'].map(k => `<button class="chip g ${k === met ? 'on' : ''}" data-met="${k}">${k}</button>`).join('')}</div>
      ${t.ref ? `<p class="xs mut">Al registrar la mensualidad se crea la comisión de ${esc(S.aliado(t.ref)?.nombre || t.ref)}: ${S.aliado(t.ref)?.pct ?? S.COMISION_PCT}% del primer mes pagado y ${S.COMISION_REC}% de los siguientes ${S.COMISION_MESES} meses.</p>` : ''}
      <button class="btn w" id="pg-ok" style="margin-top:10px">${ic('check', 16)} Guardar pago</button>
      <a class="btn ghost w" id="pg-link" target="_blank" rel="noopener" style="margin-top:8px">${ic('wa', 16)} Mandarle el link de pago por WhatsApp</a><p class="xs mut c" style="margin-top:6px">El negocio abre el link y paga con tarjeta desde su celular. Cuando pague, el pago se registra solo.</p>`);
    const linkWa = () => { const pp = S.porPagarGlow(t, $('#pg-c').value); $('#pg-link').href = wa(t.tel || '', `Hola, ${t.nombre} 👋 Este es tu link para pagar la ${pp.txt.toLowerCase()} de Glow (${S.money(pp.monto)}). Puedes pagar con tarjeta de crédito o débito: ${S.linkPagoGlow(t, pp.concepto)}`); }; linkWa(); $('#pg-c').addEventListener('change', linkWa);
    $('#pg-c').onchange = e => $('#pg-m').value = e.target.value === 'instalacion' ? S.cuotaInst(t) : t.cobro?.pagos ? S.mensualidad(t) : S.primerMes(t);
    $$('[data-met]').forEach(x => x.onclick = () => { met = x.dataset.met; $$('[data-met]').forEach(y => y.classList.toggle('on', y === x)); });
    $('#pg-ok').onclick = () => { S.registrarPago(tid, { concepto: $('#pg-c').value, monto: +$('#pg-m').value, metodo: met }); closeSheet(); toast('Pago registrado (dueño avisado)'); }; };
  const off = S.onChange(pintar); pintar();
  return () => { off(); el.onclick = null; };
}
/* ================= ALIADOS ================= */
function aliadosP(el) {
  const pintar = () => {
    const as = S.aliados(); const pend = S.comisiones().filter(c => c.estado === 'pendiente');
    top(el, 'aliados', `<div class="row sp wrapx"><div><h1 class="in" style="font-size:32px">Aliados</h1><p class="mut in">Negocios que venden Glow con su link y ganan comisión. Cada uno tiene su propio panel.</p></div><button class="btn sm" data-a="nuevo">${ic('plus', 16)} Nuevo aliado</button></div>
      <div class="grid g2 rsp stagger" style="margin-top:14px">${as.map(a => { const ref = S.referidos(a.codigo); const v = ref.filter(t => t.cobro?.instPagada).length; const cm = S.comisiones(a.codigo); const p = cm.filter(c => c.estado === 'pendiente').reduce((x, c) => x + c.monto, 0);
        return `<div class="card flat"><div class="row sp"><h3 style="margin:0">${esc(a.nombre)}</h3><span class="pill br">${esc(a.codigo)}</span></div><div class="xs mut" style="margin:4px 0 10px">Comisión ${a.pct ?? S.COMISION_PCT}% por salón · ${esc(a.beneficio || '')}${a.invitacion && !a.demo ? `<br>Código para su cuenta: <b style="letter-spacing:.1em">${esc(a.invitacion)}</b>` : ''}</div>
          <div class="grid g3" style="gap:8px"><div class="kpi"><div class="l">Registrados</div><div class="v">${ref.length}</div></div><div class="kpi"><div class="l">Vendidos</div><div class="v">${v}</div></div><div class="kpi"><div class="l">Por pagarle</div><div class="v">${S.money(p)}</div></div></div>
          <div class="row wrapx" style="gap:8px;margin-top:10px"><a class="btn ghost sm" href="#/aliado/${a.codigo}">${ic('user', 15)} Su panel</a><button class="btn ghost sm" data-copy="${esc(S.linkAliado(a))}">${ic('copy', 15)} Copiar su link</button></div></div>`; }).join('')}</div>
      <h3 style="margin:22px 0 8px">Comisiones por pagar</h3><div class="card flat">${pend.length ? pend.map(c => `<div class="li"><div class="g"><div class="sm b">${esc(S.aliado(c.aliado)?.nombre || c.aliado)} · ${esc(c.concepto)}</div><div class="xs mut">${c.fecha.slice(0, 10)}</div></div><b>${S.money(c.monto)}</b><button class="btn sm" data-pc="${c.id}">Marcar pagada</button></div>`).join('') : '<p class="mut sm">No hay comisiones pendientes.</p>'}</div>`);
    el.onclick = e => { const x = e.target.closest('[data-a],[data-copy],[data-pc]'); if (!x) return;
      if (x.dataset.copy) navigator.clipboard?.writeText(x.dataset.copy).then(() => toast('Link copiado'), () => toast(x.dataset.copy));
      if (x.dataset.pc) { S.pagarComision(x.dataset.pc); toast('Comisión pagada (aliado avisado)'); }
      if (x.dataset.a === 'nuevo') nuevoAliado(); };
  };
  const nuevoAliado = () => { sheet(`<h2>Nuevo aliado</h2><div class="field"><label>Nombre del negocio</label><input id="al-n" placeholder="Ej.: Distribuidora Belleza Total"></div>
      <div class="grid g2"><div class="field"><label>Código (sin espacios)</label><input id="al-c" placeholder="BELLEZA"></div><div class="field"><label>PIN de su panel</label><input id="al-p" inputmode="numeric" maxlength="4" placeholder="4 números"></div></div>
      <div class="grid g2"><div class="field"><label>Comisión 1er mes %</label><input id="al-m" type="number" value="100"></div><div class="field"><label>WhatsApp</label><input id="al-t" inputmode="tel" placeholder="6000-0000"></div></div>
      <div class="field"><label>Beneficio para sus salones</label><input id="al-b" value="15 días gratis"></div><button class="btn w" id="al-ok">${ic('check', 16)} Crear aliado</button>`);
    $('#al-ok').onclick = () => { const cod = ($('#al-c').value || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const n = $('#al-n').value.trim(); const pin = ($('#al-p').value || '').replace(/\D/g, '');
      if (!n || !cod || pin.length !== 4) return toast('Completa nombre, código y un PIN de 4 números', 'x'); if (S.aliado(cod)) return toast('Ese código ya existe', 'x');
      S.saveAliado({ nombre: n, codigo: cod, pin, pct: +$('#al-m').value || S.COMISION_PCT, tel: $('#al-t').value, beneficio: $('#al-b').value }); closeSheet(); toast('Aliado creado'); }; };
  const off = S.onChange(pintar); pintar();
  return () => { off(); el.onclick = null; };
}
