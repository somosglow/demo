import * as S from './store.js';
import { $, $$, esc, ic, ini, toast, tilt, setBrand, contar, confetti, vibrar, sheet, closeSheet, leerImagen , pickerEstilos } from './ui.js';

const PRECIO = { Esencial: 35, Pro: 79, Negocio: 149 };
const PALETAS = [['#FF7A59', '#FFB547'], ['#FF5C8A', '#FFB3C7'], ['#7C5CFF', '#B9A8FF'], ['#2EC5FF', '#9BE7FF'], ['#3DDC97', '#B8F5D9'], ['#E8C26E', '#F7E3B0'], ['#FFFFFF', '#9AA3B5'], ['#FF3B3B', '#FF9A6B']];

export function render(el, [sub]) {
  setBrand(null); document.title = 'Glow · Panel';
  if (sub === 'nuevo') return nuevo(el);
  if (sub === 'anuncios') return anuncios(el);
  const pintar = () => {
    const ts = S.tenants(); const act = ts.filter(t => t.estado === 'activo');
    const mrr = act.reduce((a, t) => a + (PRECIO[t.plan] || 0), 0);
    const mes = S.ymd(new Date()).slice(0, 7);
    const citasMes = ts.reduce((a, t) => a + S.bookings(t.id).filter(b => b.inicio.startsWith(mes)).length, 0);
    const app = ts.reduce((a, t) => a + S.bookings(t.id).filter(b => b.inicio.startsWith(mes) && b.origen === 'app').length, 0);
    el.innerHTML = `<header class="top"><div class="wide in-top"><a class="logo" href="#/"><img src="img/glow-logo-dark.png" style="height:26px" alt="Glow"></a><span class="pill br">Panel maestro</span><div class="g"></div><a class="btn sm" href="#/glow/nuevo">${ic('plus', 16)} Nuevo negocio</a></div></header>
    <main class="wide" style="padding:22px 20px 80px">
      <div class="seg in" style="margin-bottom:14px;width:max-content"><a class="on" href="#/glow">Negocios</a><a href="#/glow/anuncios">Anuncios</a></div>
      <h1 class="in" style="font-size:32px">Todos los negocios</h1><p class="mut in">Cada salón es un espacio separado dentro de Glow. Tú ves todo; cada dueño solo ve lo suyo.</p>
      <div class="grid g4 stagger" style="margin-top:16px">
        <div class="kpi"><div class="l">Ingreso mensual (MRR)</div><div class="v grad-t" data-n="${mrr}" data-pre="$">0</div><div class="xs mut">meta $20,000</div></div>
        <div class="kpi"><div class="l">Negocios activos</div><div class="v" data-n="${act.length}">0</div></div>
        <div class="kpi"><div class="l">Citas este mes</div><div class="v" data-n="${citasMes}">0</div></div>
        <div class="kpi"><div class="l">Reservas por app</div><div class="v" data-n="${app}">0</div><div class="xs mut">sin llamadas ni chats</div></div>
      </div>
      <div class="card flat in2" style="margin-top:12px"><div class="row sp"><div class="sm">Camino a $20,000/mes</div><div class="b sm">${Math.round(mrr / 200)}%</div></div><div style="height:10px;border-radius:9px;background:var(--line);margin-top:10px;overflow:hidden"><div style="height:100%;width:${Math.min(100, mrr / 200)}%;background:var(--grad);border-radius:9px;animation:grow 1.2s both"></div></div><div class="xs mut" style="margin-top:8px">≈ ${Math.ceil((20000 - mrr) / 79)} negocios más en plan Pro para llegar.</div></div>
      <div class="card flat pad0 in3" style="margin-top:12px"><table class="t"><thead><tr><th>Negocio</th><th class="hide-m">Plan</th><th>Citas</th><th>Estado</th><th></th></tr></thead><tbody>
        ${ts.map(t => `<tr><td><div class="row"><div class="av" style="--c:linear-gradient(135deg,${t.color2},${t.color});width:36px;height:36px;font-size:12px">${esc(ini(t.nombre))}</div><div><div class="b">${esc(t.nombre)} ${t.demo ? '<span class="pill warn">ejemplo</span>' : ''}</div><div class="xs mut">${esc(S.TIPOS[t.tipo] || '')} · ${esc(t.zona)}</div></div></div></td>
          <td class="hide-m"><span class="pill ${t.plan === 'Pro' ? 'br' : ''}">${t.plan} · $${PRECIO[t.plan]}</span></td><td>${S.bookings(t.id).filter(b => b.inicio.startsWith(mes)).length}</td>
          <td><button class="pill ${t.estado === 'activo' ? 'ok' : 'bad'}" data-est="${t.id}" style="cursor:pointer">${t.estado}</button></td>
          <td><div class="row"><a class="ico" title="App del cliente" href="#/s/${t.slug}">${ic('user', 17)}</a><a class="ico" title="Panel del dueño" href="#/s/${t.slug}/panel">${ic('chart', 17)}</a></div></td></tr>`).join('')}
      </tbody></table></div>
      <div class="row" style="margin-top:16px;justify-content:space-between;flex-wrap:wrap"><p class="xs dim">Versión demo: los negocios viven en este navegador. En la versión real, cada uno queda en la base de datos de Glow con seguridad por negocio.</p><button class="btn ghost sm" data-a="reset">Reiniciar datos de ejemplo</button></div>
    </main>`;
    tilt(el); contar(el);
  };
  el.onclick = e => {
    const x = e.target.closest('[data-est],[data-a]'); if (!x) return;
    if (x.dataset.est) { const t = S.tenant(x.dataset.est); S.saveTenant({ id: t.id, estado: t.estado === 'activo' ? 'suspendido' : 'activo' }); toast(t.estado === 'activo' ? 'Negocio suspendido' : 'Negocio activado'); }
    if (x.dataset.a === 'reset') { if (!x.dataset.ok) { x.dataset.ok = 1; x.textContent = 'Toca otra vez para borrar todo'; return; } S.reset(); toast('Datos de ejemplo reiniciados'); }
  };
  const off = S.onChange(pintar); pintar();
  return () => { off(); el.onclick = null; };
}

function nuevo(el) {
  const d = { nombre: '', tipo: 'barberia', zona: '', tel: '', equipo: '', color: PALETAS[0][0], color2: PALETAS[0][1], plan: 'Pro', logo: '', portada: '', servicios: null, clientes: '', estilo: '' }; let paso = 0;
  const pasos = ['Tu negocio', 'Tu estilo', 'Servicios y precios', 'Equipo y plan', 'Tus clientes'];
  const pinta = () => {
    setBrand({ color: d.color, color2: d.color2 });
    if (!d.servicios || d._tipo !== d.tipo) { d.servicios = S.plantilla(d.tipo); d._tipo = d.tipo; }
    el.innerHTML = `<header class="top"><div class="wrap in-top">${paso ? `<button class="ico" data-a="atras">${ic('back')}</button>` : `<a class="ico" href="#/">${ic('x')}</a>`}<div class="g"><div class="b">Crea tu app · ${pasos[paso]}</div><div class="steps" style="margin-top:6px">${pasos.map((_, i) => `<i class="${i <= paso ? 'on' : ''}"></i>`).join('')}</div></div></div></header>
    <main class="wrap" style="padding-bottom:120px">${[p0, p1, p2, p3, p4][paso]()}</main>
    <div class="dock"><div style="max-width:560px;margin:0 auto"><button class="btn w" data-a="sig">${paso === 4 ? ic('bolt', 18) + ' Crear mi app' : 'Continuar ' + ic('next', 16)}</button></div></div>`;
    tilt(el); enlazar();
  };
  const p0 = () => `<h1 class="in" style="font-size:32px;margin:22px 0 6px">¿Cómo se llama tu negocio?</h1><p class="mut in">En pocos minutos tienes tu app lista para compartir.</p>
    <div class="in2" style="margin-top:18px"><div class="field"><label>Nombre</label><input id="d-n" value="${esc(d.nombre)}" placeholder="Ej.: Barbería Los Reyes"></div>
    <label>Tipo de negocio</label><div class="grid g2" style="margin-bottom:14px">${Object.entries(S.TIPOS).map(([k, v]) => `<button class="chip ${d.tipo === k ? 'on' : ''}" data-tipo="${k}" style="justify-content:center;padding:12px">${v}</button>`).join('')}</div>
    <div class="field"><label>Zona / dirección</label><input id="d-z" value="${esc(d.zona)}" placeholder="Ej.: San Francisco, Panamá"></div><div class="field"><label>WhatsApp del negocio</label><input id="d-t" type="tel" value="${esc(d.tel)}" placeholder="6000-0000"></div></div>`;
  const p1 = () => `<h1 class="in" style="font-size:32px;margin:22px 0 6px">Tu estilo</h1><p class="mut in">Tus colores, tu logo y tu foto de portada. Todo se puede cambiar después.</p>
    <h3 style="margin:18px 0 8px">Estilo de tu app</h3><p class="xs mut" style="margin:-4px 0 10px">Cómo la ven tus clientes. Puedes cambiarlo cuando quieras.</p>${pickerEstilos(d.estilo || S.estiloDe(d.tipo), d.nombre || 'Tu negocio')}<h3 style="margin:20px 0 0">Colores</h3><div class="grid in2" style="margin:18px 0;grid-template-columns:repeat(4,1fr)">${PALETAS.map(([a, b], i) => `<button class="card tilt" data-pal="${i}" style="aspect-ratio:1;padding:0;cursor:pointer;background:linear-gradient(135deg,${b},${a});border:${d.color === a ? '3px solid #0F1420' : '1px solid var(--line)'}"></button>`).join('')}</div>
    <div class="grid g2 in3"><div class="field"><label>Color principal</label><input id="d-c" type="color" value="${d.color}" style="height:50px;padding:6px"></div><div class="field"><label>Secundario</label><input id="d-c2" type="color" value="${d.color2}" style="height:50px;padding:6px"></div></div>
    <div class="grid g2 in3"><label style="cursor:pointer;margin:0"><div style="height:110px;border-radius:18px;border:1.5px dashed var(--line2);display:grid;place-items:center;${d.logo ? `background:#fff url(${d.logo}) center/contain no-repeat` : ''}">${d.logo ? '' : `<span class="sm mut">${ic('plus')} Logo</span>`}</div><input type="file" accept="image/*" id="d-lf" hidden></label>
      <label style="cursor:pointer;margin:0"><div style="height:110px;border-radius:18px;border:1.5px dashed var(--line2);display:grid;place-items:center;${d.portada ? `background:url(${d.portada}) center/cover` : ''}">${d.portada ? '' : `<span class="sm mut">${ic('plus')} Portada</span>`}</div><input type="file" accept="image/*" id="d-pf" hidden></label></div>
    <div class="cover in4" style="margin-top:14px;padding:18px;${d.portada ? `background:linear-gradient(180deg,rgba(10,12,18,.1),rgba(10,12,18,.7)),url(${d.portada}) center/cover` : ''}"><div class="row" style="position:relative;z-index:1">${d.logo ? `<div class="av" style="background:#fff url(${d.logo}) center/contain no-repeat"></div>` : `<div class="av" style="--c:#fff;color:var(--brand)">${esc(ini(d.nombre || 'Tu negocio'))}</div>`}<div class="g"><div class="b">${esc(d.nombre || 'Tu negocio')}</div><div class="xs" style="opacity:.85">${esc(S.TIPOS[d.tipo])}</div></div><span class="btn sm" style="background:#fff;color:#0F1420">Reservar</span></div></div>`;
  const p2 = () => `<h1 class="in" style="font-size:30px;margin:22px 0 6px">Tus servicios y precios</h1><p class="mut in">Te pusimos una lista típica de ${esc(S.TIPOS[d.tipo].toLowerCase())}. Cambia nombres, minutos y precios a los tuyos (sin ITBMS), borra o agrega.</p>
    <div class="col in2" style="margin-top:14px;gap:8px">${d.servicios.map((x, i) => `<div class="card flat" style="padding:10px"><div class="row"><input data-sv="${i}|nombre" value="${esc(x.nombre)}" placeholder="Servicio" style="padding:10px"><button class="ico" data-del="${i}" style="width:36px;height:36px">${ic('trash', 16)}</button></div>
      <div class="grid" style="margin-top:8px;gap:8px;grid-template-columns:1.3fr 1fr 1fr"><input data-sv="${i}|cat" value="${esc(x.cat)}" placeholder="Categoría" style="padding:9px;font-size:13px"><div class="row" style="gap:4px"><input data-sv="${i}|dur" type="number" step="5" value="${x.dur}" style="padding:9px;font-size:13px"><span class="xs mut">min</span></div><div class="row" style="gap:4px"><span class="xs mut">$</span><input data-sv="${i}|precio" type="number" step="0.5" value="${x.precio}" style="padding:9px;font-size:13px"></div></div></div>`).join('')}</div>
    <button class="btn ghost w" data-a="addsv" style="margin-top:10px">${ic('plus', 16)} Agregar servicio</button>`;
  const p3 = () => `<h1 class="in" style="font-size:30px;margin:22px 0 6px">¿Quién atiende?</h1><p class="mut in">Nombres separados por coma. Cada uno tendrá su acceso con PIN y su propio precio si quieres.</p>
    <div class="field in2" style="margin-top:18px"><label>Equipo</label><input id="d-e" value="${esc(d.equipo)}" placeholder="Ej.: Carlos, Andrés, María"></div>
    <label class="in3">Plan de Glow</label><div class="col in3">${[['Esencial', 'App, recordatorios, caja, fidelidad, fila y TV'], ['Pro', 'Todo + IA en WhatsApp, depósitos, ofertas, regalos, paquetes, membresías y campañas'], ['Negocio', 'Todo + varias sucursales y profesionales ilimitados']].map(([p, x]) => `<button class="card ${d.plan === p ? 'glass' : 'flat'}" data-plan="${p}" style="cursor:pointer;text-align:left;${d.plan === p ? 'border:2px solid var(--brand)' : ''}"><div class="row sp"><div class="b">${p}</div><div style="font-size:22px;font-weight:800">$${PRECIO[p]}<span class="xs mut">/mes</span></div></div><div class="xs mut">${x}</div></button>`).join('')}</div>`;
  const p4 = () => `<h1 class="in" style="font-size:30px;margin:22px 0 6px">Trae a tus clientes</h1><p class="mut in">Opcional: pega tu lista (de tu libreta, Excel o WhatsApp). Una persona por línea: <b>nombre, teléfono</b>. Así desde el día 1 tienes tu base para campañas.</p>
    <textarea id="d-cl" rows="8" class="in2" style="margin-top:14px" placeholder="María Pérez, 6123-4567&#10;José Ríos, 6987-6543">${esc(d.clientes)}</textarea><input type="file" id="d-cf" accept=".csv,.txt" style="margin-top:10px">
    <p class="xs dim">Puedes saltarte este paso y hacerlo luego en Clientes → Importar lista.</p>`;
  const listo = (t, n) => {
    el.innerHTML = `<main class="wrap c" style="padding-top:50px"><div class="orb tilt in" style="width:200px"><div class="ring"></div><div class="core"></div><div class="glyph" style="font-size:44px">${esc(ini(t.nombre))}</div></div>
      <h1 class="in2" style="font-size:34px">¡${esc(t.nombre)} ya tiene su app!</h1><p class="mut in2">${S.services(t.id).length} servicios, ${S.staff(t.id).length} en el equipo${n ? ` y ${n} clientes importados` : ''}. PIN del dueño: <b>${S.staff(t.id)[0]?.pin}</b></p>
      <div class="col in3" style="margin-top:20px"><a class="btn w" href="#/s/${t.slug}">${ic('user', 18)} Ver la app de mis clientes</a><a class="btn ghost w" href="#/s/${t.slug}/panel">${ic('chart', 18)} Ir a mi panel</a><a class="btn ghost w" href="#/glow">Volver al panel Glow</a></div></main>`;
    tilt(el); confetti([t.color2, t.color, '#0F1420']);
  };
  const leer = () => { const v = k => $(k)?.value;
    if (paso === 0) { d.nombre = (v('#d-n') || '').trim(); d.zona = v('#d-z') || ''; d.tel = v('#d-t') || ''; }
    if (paso === 1) { d.color = v('#d-c') || d.color; d.color2 = v('#d-c2') || d.color2; }
    if (paso === 2) $$('[data-sv]').forEach(i => { const [n, k] = i.dataset.sv.split('|'); d.servicios[+n][k] = ['dur', 'precio'].includes(k) ? +i.value || 0 : i.value; });
    if (paso === 3) d.equipo = v('#d-e') || '';
    if (paso === 4) d.clientes = v('#d-cl') || ''; };
  const enlazar = () => {
    const lf = $('#d-lf'), pf = $('#d-pf'), cf = $('#d-cf');
    if (lf) lf.onchange = async e => { leer(); d.logo = await leerImagen(e.target.files[0], 400, .85); pinta(); };
    if (pf) pf.onchange = async e => { leer(); d.portada = await leerImagen(e.target.files[0], 1400, .75); pinta(); };
    if (cf) cf.onchange = async e => { const f = e.target.files[0]; if (f) $('#d-cl').value = await f.text(); };
  };
  el.onclick = e => {
    const x = e.target.closest('[data-a],[data-tipo],[data-pal],[data-plan],[data-del],[data-est]'); if (!x) return; vibrar(8); leer();
    if (x.dataset.est) { d.estilo = x.dataset.est; return pinta(); }
    if (x.dataset.tipo) { d.tipo = x.dataset.tipo; return pinta(); }
    if (x.dataset.pal) { [d.color, d.color2] = PALETAS[+x.dataset.pal]; return pinta(); }
    if (x.dataset.plan) { d.plan = x.dataset.plan; return pinta(); }
    if (x.dataset.del) { d.servicios.splice(+x.dataset.del, 1); return pinta(); }
    if (x.dataset.a === 'addsv') { d.servicios.push({ cat: d.servicios[0]?.cat || 'Servicios', nombre: '', dur: 30, precio: 10 }); pinta(); $$('[data-sv$="|nombre"]').pop()?.focus(); return; }
    if (x.dataset.a === 'atras') { paso--; return pinta(); }
    if (x.dataset.a === 'sig') {
      if (paso === 0 && d.nombre.length < 2) return toast('Escribe el nombre del negocio', 'store');
      if (paso === 2) { d.servicios = d.servicios.filter(z => z.nombre.trim()); if (!d.servicios.length) return toast('Agrega al menos un servicio', 'scissors'); }
      if (paso < 4) { paso++; return pinta(); }
      const eq = d.equipo.split(',').map(z => z.trim()).filter(Boolean);
      try {
        const t = S.crearNegocio({ ...d, equipo: eq.length ? eq : ['Dueño'], servicios: d.servicios });
        S.saveTenant({ id: t.id, logo: d.logo, portada: d.portada, modoInicio: true });
        let n = 0; d.clientes.split(/\r?\n/).map(l => l.split(/[,;\t]/).map(z => z.trim())).filter(l => l[0]).forEach(([nombre, tel = '']) => { S.guardar('clients', { tid: t.id, nombre, tel, email: '', cumple: '', notas: '', etiquetas: 'importado', creado: S.iso(new Date()), sellos: 0, premios: 0 }); n++; });
        listo(S.tenant(t.id), n);
      } catch (err) { toast('No se pudo guardar (fotos muy pesadas para la demo)', 'x'); }
    }
  };
  el.oninput = e => { if (e.target.id === 'd-c' || e.target.id === 'd-c2') { leer(); setBrand({ color: d.color, color2: d.color2 }); } };
  pinta();
  return () => { el.onclick = null; el.oninput = null; };
}

/* ===== Panel de anuncios de Glow: 2 cupos por semana para cada tipo de negocio ===== */
const PLANES_AD = { Semana: 15, Quincena: 25, Mes: 45 };
const TIPOS_AD = [['barberia', 'Barberías', '✂️'], ['salon', 'Salones', '💇'], ['unas', 'Uñas', '💅'], ['spa', 'Spa', '🌿'], ['estetica', 'Estética', '✨']];
function anuncios(el) {
  const pintar = () => {
    let ads = {}; try { ads = JSON.parse(localStorage.getItem('glow.ads') || '{}'); } catch (e) {}
    const hoy = S.ymd(new Date()); const ts = S.tenants().filter(t => t.estado === 'activo');
    const activos = ts.filter(S.destacado); const ing = activos.reduce((a, t) => a + (PLANES_AD[t.destacado.plan] || 15), 0);
    const V = activos.reduce((a, t) => a + (ads[t.id]?.v || 0), 0), C = activos.reduce((a, t) => a + (ads[t.id]?.c || 0), 0);
    const cuposTot = TIPOS_AD.length * S.CUPOS_DEST;
    const fmt = d => d.slice(8) + '/' + d.slice(5, 7);
    el.innerHTML = `<header class="top"><div class="wide in-top"><a class="logo" href="#/"><img src="img/glow-logo-dark.png" style="height:26px" alt="Glow"></a><span class="pill br">Panel maestro</span><div class="g"></div><a class="btn ghost sm" href="#/" target="_blank">${ic('globe', 16)} Ver Glow como cliente</a></div></header>
    <main class="wide" style="padding:22px 20px 80px">
      <div class="seg in" style="margin-bottom:14px;width:max-content"><a href="#/glow">Negocios</a><a class="on" href="#/glow/anuncios">Anuncios</a></div>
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
