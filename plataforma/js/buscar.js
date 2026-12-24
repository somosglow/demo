/* "Pregúntale a Glow": un solo lugar para buscar clientes y citas, saltar a cualquier pantalla y hacer preguntas del negocio.
   Todo se calcula en el equipo del dueño con sus propios datos: responde al instante, no gasta y no manda nada afuera. */
import * as S from './store.js';
import { $, $$, esc, ic, h12, fechaL, sheet, closeSheet, avatar } from './ui.js';

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const pl = (n, uno, dos) => `${n} ${n === 1 ? uno : dos}`;

/** Período del que habla la pregunta: [desde, hasta (sin incluir), cómo se dice]. */
export function periodo(q, ahora = new Date()) {
  const d = (n, b = ahora) => S.ymd(S.addDays(b, n)); const y = ahora.getFullYear(), m = ahora.getMonth(); const lun = S.addDays(ahora, -((ahora.getDay() + 6) % 7));
  if (/\bpasado manana\b/.test(q)) return [d(2), d(3), 'pasado mañana'];
  if (/\bmanana\b/.test(q)) return [d(1), d(2), 'mañana'];
  if (/\b(anteayer|antier)\b/.test(q)) return [d(-2), d(-1), 'anteayer'];
  if (/\bayer\b/.test(q)) return [d(-1), d(0), 'ayer'];
  if (/semana pasada/.test(q)) return [d(-7, lun), d(0, lun), 'la semana pasada'];
  if (/semana/.test(q)) return [d(0, lun), d(7, lun), 'esta semana'];
  if (/mes pasado/.test(q)) return [S.ymd(new Date(y, m - 1, 1)), S.ymd(new Date(y, m, 1)), 'el mes pasado'];
  if (/\bmes\b/.test(q)) return [S.ymd(new Date(y, m, 1)), S.ymd(new Date(y, m + 1, 1)), 'este mes'];
  if (/\bano\b/.test(q)) return [`${y}-01-01`, `${y + 1}-01-01`, 'este año'];
  const dow = DIAS.findIndex(x => new RegExp('\\b' + x + '\\b').test(q));
  if (dow >= 0) { const atras = /pasado|vendi|hice|cobre|gane|vino|vinieron/.test(q); const dif = atras ? -(((ahora.getDay() - dow + 7) % 7) || 7) : (dow - ahora.getDay() + 7) % 7; return [d(dif), d(dif + 1), `el ${fechaL(S.addDays(ahora, dif)).toLowerCase()}`]; }
  return [d(0), d(1), 'hoy'];
}

/** Responde preguntas del negocio con sus datos. Devuelve { t: respuesta, s: detalle, ir | cita | cliente | nueva } o null si no es una pregunta conocida. */
export function responder(tid, texto, ahora = new Date()) {
  const q = norm(texto); if (q.length < 4 || /^(nuev[ao]|agendar|crear|anotar|cobrar) /.test(q + ' ') && !/clientes? nuevos/.test(q)) return null; const [a, b, dicho] = periodo(q, ahora); const en = x => x >= a && x < b; const D = dicho[0].toUpperCase() + dicho.slice(1);
  const vs = () => S.sales(tid).filter(v => en(v.fecha)); const nom = id => S.client(id)?.nombre || 'Cliente';
  const svc = S.agendables(tid).filter(s => !s.clase).map(s => [s, norm(s.nombre)]).sort((x, y) => y[1].length - x[1].length).find(([, n]) => q.includes(n) || n.split(' ').some(p => p.length > 4 && q.includes(p)))?.[0];
  const pro = S.staff(tid).find(m => new RegExp('\\b' + norm(m.nombre).split(' ')[0] + '\\b').test(q));
  if (/\b(hueco|espacio|libre|disponible|disponibilidad|cabe|cupo)/.test(q)) {
    const s = svc || S.agendables(tid).find(x => !x.clase); if (!s) return null; const fijo = /hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo/.test(q);
    for (let i = 0; i < (fijo ? 1 : 14); i++) { const f = S.addDays(S.parse(a + 'T00:00'), i); const h = S.slots(tid, [s.id], pro?.id || null, f)[0];
      if (h) { const n = new Set(S.slots(tid, [s.id], pro?.id || null, f).map(x => x.hora)).size; return { t: `${h12(h.hora)} · ${i || !fijo ? fechaL(f) : D}`, s: `Primer espacio para ${s.nombre} con ${S.member(h.staffId)?.nombre || ''}. ${n === 1 ? 'Es el último horario' : `Hay ${n} horarios`} ese día.`, nueva: { d: S.ymd(f), h: h.hora, m: h.staffId, s: s.id } }; } }
    return { t: `Sin espacio ${fijo ? dicho : 'en los próximos 14 días'}`, s: `${s.nombre}${pro ? ' con ' + pro.nombre : ''}: agenda llena o día cerrado.`, ir: 'agenda' };
  }
  if (/\b(mejor|top|quien vende|mas vende|mas vendido|mas pedido|estrella)/.test(q)) {
    const c = new Map(); const porSvc = /servicio/.test(q); vs().forEach(v => { const k = porSvc ? S.booking(v.bid)?.items?.[0] : v.staffId; if (k) c.set(k, (c.get(k) || 0) + v.sub); }); const g = [...c].sort((x, y) => y[1] - x[1])[0];
    return g ? { t: (porSvc ? S.service(g[0]) : S.member(g[0]))?.nombre || '—', s: `Lo que más vendió ${dicho}: ${S.money(g[1])}`, ir: 'reportes' } : { t: 'Todavía no hay ventas', s: D, ir: 'reportes' };
  }
  if (/\b(vendi|venta|ventas|hice|cobre|cobrado|gane|ingreso|ingresos|facture|dinero|plata)/.test(q)) {
    const l = vs().filter(v => !pro || v.staffId === pro.id); const tot = l.reduce((x, v) => x + v.cobrado, 0);
    return { t: S.money(tot), s: `${D}${pro ? ' con ' + pro.nombre : ''}: ${pl(l.length, 'cobro', 'cobros')}${l.length ? ` · promedio ${S.money(tot / l.length)}` : ''}`, ir: 'reportes' };
  }
  if (/\b(propina)/.test(q)) return { t: S.money(vs().reduce((x, v) => x + (v.propina || 0), 0)), s: `Propinas ${dicho}`, ir: 'reportes' };
  if (/\b(gaste|gasto|gastos)\b/.test(q)) return { t: S.money(S.expenses(tid).filter(g => en(g.fecha)).reduce((x, g) => x + g.monto, 0)), s: `Gastos ${dicho}`, ir: 'reportes' };
  if (/\b(no vuelve|no vuelven|no ha vuelto|perdido|perdidos|inactivo|inactivos|dejaron de venir)/.test(q)) {
    const lim = S.iso(S.addDays(ahora, -45)); const u = new Map(); S.bookings(tid).forEach(x => { if (x.estado === 'completada' && x.inicio > (u.get(x.cid) || '')) u.set(x.cid, x.inicio); }); const n = [...u.values()].filter(x => x < lim).length;
    return { t: pl(n, 'cliente', 'clientes'), s: 'No vuelven hace más de 45 días. Puedes invitarlos desde Marketing.', ir: 'marketing' };
  }
  if (/\b(cumple|cumplen|cumpleanos)/.test(q)) { const mm = S.pad(ahora.getMonth() + 1); const l = S.clients(tid).filter(c => (c.cumple || '').slice(5, 7) === mm); return { t: pl(l.length, 'cumpleaños', 'cumpleaños'), s: 'Este mes' + (l.length ? ': ' + l.slice(0, 4).map(c => c.nombre).join(', ') : ''), ir: 'clientes' }; }
  if (/\b(no vino|no vinieron|plantaron|plantones|faltaron)/.test(q)) { const l = S.bookings(tid).filter(x => x.estado === 'no-show' && en(x.inicio)); return { t: pl(l.length, 'plantón', 'plantones'), s: D + (l.length ? ': ' + l.slice(0, 4).map(x => nom(x.cid)).join(', ') : ''), ir: 'agenda' }; }
  if (/clientes? nuevos?/.test(q)) return { t: pl(S.clients(tid).filter(c => en(c.creado || '')).length, 'cliente nuevo', 'clientes nuevos'), s: D, ir: 'clientes' };
  if (/\b(siguiente|proxima|proximo|quien sigue|viene ahora)\b/.test(q)) { const y = S.iso(ahora); const x = S.activas(tid).filter(z => z.inicio >= y && ['confirmada', 'pendiente'].includes(z.estado) && (!pro || z.staffId === pro.id)).sort((m, n) => m.inicio.localeCompare(n.inicio))[0]; return x ? { t: `${nom(x.cid)} · ${h12(x.inicio.slice(11))}`, s: `${fechaL(S.parse(x.inicio))} · ${x.items.map(i => S.service(i)?.nombre).filter(Boolean).join(' + ')} con ${S.member(x.staffId)?.nombre || ''}`, cita: x.id } : { t: 'No hay más citas agendadas', s: '', ir: 'agenda' }; }
  if (/\b(cita|citas|agenda|reserva|reservas|tengo)\b/.test(q)) { const l = S.activas(tid).filter(x => en(x.inicio) && (!pro || x.staffId === pro.id)).sort((x, y) => x.inicio.localeCompare(y.inicio)); return { t: pl(l.length, 'cita', 'citas'), s: `${D}${pro ? ' con ' + pro.nombre : ''}${l.length ? ` · primera ${h12(l[0].inicio.slice(11))}, última ${h12(l[l.length - 1].inicio.slice(11))}` : ''}`, ir: 'agenda' }; }
  return null;
}

const EJEMPLOS = ['¿Cuánto vendí hoy?', '¿Quién sigue?', 'Espacio mañana', 'Ventas este mes', '¿Quién vende más este mes?', 'Clientes que no vuelven'];

/** Abre el buscador. `h`: { secc: [[clave, icono, nombre]], ir, cita, ficha, nueva, acciones: [[nombre, icono, función, palabras]] } */
export function abrir(tid, h) {
  sheet(`<div class="bq"><div class="bq-c">${ic('search', 20)}<input id="bq" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Busca o pregunta" aria-label="Busca un cliente o pregunta por tu negocio"></div><div id="bq-r" aria-live="polite"></div></div>`);
  const inp = $('#bq'), caja = $('#bq-r'); let acc = [], sel = 0;
  const fila = (icono, t, s, f, extra = '') => { acc.push(f); return `<button class="bq-f ${extra}" data-bq="${acc.length - 1}">${icono}<span class="g"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${ic('next', 15)}</button>`; };
  const pintar = () => {
    acc = []; sel = 0; const q = norm(inp.value); let o = '';
    if (!q) o = `<div class="xs mut" style="margin:14px 4px 8px">Prueba con</div><div class="bq-ej">${EJEMPLOS.map(x => `<button class="chip" data-ej="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="xs mut" style="margin:16px 4px 6px">Rápido</div>` + h.acciones.map(([n, i, f]) => fila(`<span class="bq-i">${ic(i, 18)}</span>`, n, '', f)).join('');
    else {
      const r = responder(tid, inp.value);
      if (r) o += `<button class="bq-resp" data-bq="${acc.push(() => r.cita ? h.cita(r.cita) : r.nueva ? h.nueva(r.nueva) : h.ir(r.ir)) - 1}"><b>${esc(r.t)}</b><span>${esc(r.s)}</span><em>${r.cita ? 'Ver la cita' : r.nueva ? 'Agendar aquí' : 'Ver detalle'} ${ic('next', 14)}</em></button>`;
      const dig = q.replace(/\D/g, ''); const pal = q.split(' ');
      const cs = q.length < 2 ? [] : S.clients(tid).filter(c => { const n = norm(c.nombre); return pal.every(p => n.includes(p)) || (dig.length > 3 && String(c.tel || '').replace(/\D/g, '').includes(dig)); }).slice(0, 6);
      const y = S.iso(new Date());
      o += cs.map(c => { const px = S.activas(tid).filter(b => b.cid === c.id && b.inicio >= y).sort((m, n) => m.inicio.localeCompare(n.inicio))[0]; return fila(avatar(c, 'r', 'width:36px;height:36px;font-size:12px'), esc(c.nombre), esc(px ? `Próxima cita: ${fechaL(S.parse(px.inicio))}, ${h12(px.inicio.slice(11))}` : c.tel || ''), () => h.ficha(c.id)); }).join('');
      o += h.acciones.filter(([n, , , k]) => norm(n + ' ' + (k || '')).includes(q)).map(([n, i, f]) => fila(`<span class="bq-i">${ic(i, 18)}</span>`, n, 'Acción', f)).join('');
      o += h.secc.filter(([, , n]) => norm(n).includes(q)).slice(0, 5).map(([k, i, n]) => fila(`<span class="bq-i">${ic(i, 18)}</span>`, esc(n), 'Ir a la pantalla', () => h.ir(k))).join('');
      if (!acc.length) o = `<div class="empty">No encontré “${esc(inp.value)}”.<br><span class="xs">Busca por nombre o teléfono, o pregunta por ventas, citas o espacios libres.</span></div>`;
    }
    caja.innerHTML = o; marcar();
  };
  const marcar = () => $$('[data-bq]', caja).forEach(b => b.classList.toggle('sel', +b.dataset.bq === sel && !!inp.value));
  const usar = n => { const f = acc[n]; if (!f) return; closeSheet(); setTimeout(f, 60); };
  let t = null; inp.oninput = () => { clearTimeout(t); t = setTimeout(pintar, 70); };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const n = sel; clearTimeout(t); if (!n) pintar(); usar(n); } if (['ArrowDown', 'ArrowUp'].includes(e.key) && acc.length) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + acc.length) % acc.length; marcar(); $('.sel', caja)?.scrollIntoView({ block: 'nearest' }); } };
  caja.onclick = e => { const j = e.target.closest('[data-ej]'); if (j) { inp.value = j.dataset.ej; pintar(); return; } const b = e.target.closest('[data-bq]'); if (b) usar(+b.dataset.bq); };
  pintar(); setTimeout(() => inp.focus(), 80);
}
