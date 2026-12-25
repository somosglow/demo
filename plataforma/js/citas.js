/* Glow · una cita ya hecha, vista desde recepción o el panel: cambiarla de día, hora o profesional, cancelarla, buscarla. */
import * as S from './store.js';
import { $, $$, esc, ic, h12, fechaL, durL, toast, sheet, closeSheet, wa, avatar } from './ui.js';
import { calendario, cerradoEn } from './agendar.js';

const VIVAS = ['confirmada', 'pendiente'];
export const seMueve = b => !!b && VIVAS.includes(b.estado) && !S.esClase(b.items?.[0]);
const servicios = b => (b.items || []).map(i => S.service(i)?.nombre).filter(Boolean).join(' + ');
/** Horas en que cabe esta misma cita ese día. Sin profesional fijo, prefiere al que ya la tenía. */
export function espacios(tid, b, dia, mid = '') {
  const suyo = S.member(b.staffId), pros = mid ? [S.member(mid)] : [suyo, ...S.staff(tid).filter(m => m.id !== b.staffId && S.puede(m, b.items))].filter(Boolean), n = new Date(), min = dia === S.ymd(n) ? n.getHours() * 60 + n.getMinutes() : -1, out = [];
  for (let a = 0; a + b.dur <= 1440; a += 15) { if (a <= min) continue; const ini = `${dia}T${S.fromMin(a)}`, m = pros.find(m => S.libre(tid, m.id, ini, b.dur, b.id, b.items)); if (m && !(ini === b.inicio && m.id === b.staffId)) out.push({ hora: S.fromMin(a), m: m.id }); }
  return out;
}
/** Hoja «Cambiar la cita»: día, profesional y hora, con aviso opcional al cliente. */
export function cambiar(tid, bid, alListo = () => {}) {
  const b = S.booking(bid), t = S.tenant(tid); if (!seMueve(b)) return toast('Esa cita ya no se puede mover', 'x'); const c = S.client(b.cid) || {}, hoy = S.ymd(new Date());
  const st = { dia: b.inicio.slice(0, 10) < hoy ? hoy : b.inicio.slice(0, 10), m: S.member(b.staffId) ? b.staffId : '', op: null }; let mes = st.dia.slice(0, 7);
  sheet(`<h2>Cambiar la cita</h2><p class="mut sm"><b>${esc(S.nombreCita(b) || c.nombre || '')}</b> · ${esc(servicios(b))}<br>Ahora: ${esc(fechaL(S.parse(b.inicio)).toLowerCase())},  ${h12(b.inicio.slice(11))} con ${esc(S.member(b.staffId)?.nombre || '')}.</p>
    <div class="field"><label>Con quién</label><select id="cc-m"><option value="">Con quien esté libre</option>${S.staff(tid).filter(m => m.id === b.staffId || S.puede(m, b.items)).map(m => `<option value="${m.id}" ${m.id === st.m ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select></div>
    <label>Día</label><div id="cc-c"></div><label style="margin-top:12px">Hora <span class="xs mut" id="cc-f"></span></label><div class="row wrapx" id="cc-h" style="gap:6px;max-height:190px;overflow:auto"></div>
    ${S.delGrupo(b).length ? '<p class="xs mut" style="margin-top:10px">Esta visita tiene más servicios. Aquí cambias solo este; los otros se cambian aparte.</p>' : ''}
    ${c.tel ? `<label class="row" style="margin:14px 0 0;color:var(--txt)"><input type="checkbox" id="cc-a" checked style="width:auto"> Avisarle al cliente del cambio</label>` : ''}<div class="sm b" id="cc-r" style="margin:12px 0;min-height:20px"></div><button class="btn w" id="cc-ok" disabled>${ic('check', 17)} Guardar el cambio</button>`);
  const elige = op => { st.op = op; $$('#cc-h .chip').forEach(x => x.classList.toggle('on', x.dataset.h === op?.hora)); $('#cc-ok').disabled = !op; $('#cc-r').textContent = op ? `${fechaL(S.parse(st.dia + 'T00:00'))} a las ${h12(op.hora)} con ${S.member(op.m).nombre}` : ''; };
  const horas = () => { const hs = espacios(tid, b, st.dia, st.m); $('#cc-f').textContent = '· ' + fechaL(S.parse(st.dia + 'T00:00')); $('#cc-h').innerHTML = hs.map(h => `<button type="button" class="chip" data-h="${h.hora}">${h12(h.hora)}</button>`).join('') || '<span class="sm mut">Sin espacios ese día. Prueba otro día u otra persona.</span>'; $$('#cc-h [data-h]').forEach(x => x.onclick = () => elige(hs.find(h => h.hora === x.dataset.h))); elige(null); };
  const cal = () => { $('#cc-c').innerHTML = calendario({ mes, dia: st.dia, cerrado: cerradoEn(t) }); $$('#cc-c [data-cm]').forEach(x => x.onclick = () => { mes = x.dataset.cm; cal(); }); $$('#cc-c [data-cd]').forEach(x => x.onclick = () => { st.dia = x.dataset.cd; cal(); horas(); }); };
  $('#cc-m').onchange = e => { st.m = e.target.value; horas(); }; cal(); horas();
  $('#cc-ok').onclick = () => { if (!st.op) return; const avisar = !!$('#cc-a')?.checked, r = S.moverCita(bid, `${st.dia}T${st.op.hora}`, st.op.m, { avisar }); if (!r) { toast('Ese espacio se acaba de ocupar', 'x'); return horas(); } closeSheet(); toast(`Cita cambiada a ${fechaL(S.parse(st.dia + 'T00:00'))}, ${h12(st.op.hora)}${avisar ? '. Le avisamos' : ''}`, 'cal'); alListo(); };
}
/** Ficha corta de la cita para recepción. puede = { cancelar, mover, cobrar } */
export function ver(tid, bid, { puede = {}, cobrar = null, alListo = () => {} } = {}) {
  const b = S.booking(bid); if (!b) return; const c = S.client(b.cid) || {}, m = S.member(b.staffId), t = S.tenant(tid), viva = VIVAS.includes(b.estado), hoy = b.inicio.slice(0, 10) === S.ymd(new Date());
  sheet(`<div class="row">${avatar(c.nombre ? c : { nombre: 'Cliente' }, 'lg r')}<div class="g"><h2>${esc(S.nombreCita(b) || 'Cliente')}</h2><div class="mut sm">${esc(c.tel || 'Sin teléfono')}</div></div><span class="pill">${esc(b.estado)}</span></div>
    <div class="card flat" style="margin:14px 0"><div class="b">${fechaL(S.parse(b.inicio))} · ${h12(b.inicio.slice(11))}</div><div class="mut sm">${esc(servicios(b))} · ${durL(b.dur)} · con ${esc(m?.nombre || '')}</div><div class="row sp" style="margin-top:8px"><span class="xs mut">Código ${esc(b.codigo || '')}</span><b>${S.money(b.total)}</b></div>${b.pago?.pagado ? `<div class="xs" style="color:var(--ok)">Ya pagó ${S.money(b.pago.pagado)}</div>` : ''}${b.nota ? `<div class="sm" style="margin-top:6px">${esc(b.nota)}</div>` : ''}${c.notas ? `<div class="sm" style="margin-top:6px">${esc(c.notas)}</div>` : ''}</div>
    <div class="grid g2">${seMueve(b) && puede.mover !== false ? `<button class="btn" style="grid-column:1/-1" data-cv="mover">${ic('cal', 16)} Cambiar día u hora</button>` : ''}${viva && hoy ? `<button class="btn ok" data-cv="llego">${ic('check', 16)} Llegó</button>` : ''}${['llegó', 'en curso'].includes(b.estado) && cobrar ? `<button class="btn" data-cv="cobrar">${ic('cash', 16)} Cobrar</button>` : ''}${c.tel ? `<a class="btn ghost" target="_blank" href="${wa(c.tel, `Hola ${(c.nombre || '').split(' ')[0]}, te escribimos de ${t.nombre} por tu cita del ${fechaL(S.parse(b.inicio))} a las ${h12(b.inicio.slice(11))}.`)}">${ic('wa', 16)} WhatsApp</a><a class="btn ghost" href="tel:${esc(String(c.tel).replace(/[^+\d]/g, ''))}">${ic('bell', 16)} Llamar</a>` : ''}${viva && puede.cancelar !== false ? `<button class="btn danger" data-cv="cancelar">${ic('x', 16)} Cancelar</button>` : ''}</div>`);
  $$('.sheet [data-cv]').forEach(x => x.onclick = () => { const k = x.dataset.cv; if (k === 'mover') return cambiar(tid, bid, alListo); if (k === 'cobrar') { closeSheet(); return cobrar(bid); }
    if (k === 'cancelar' && !x.dataset.ok) { x.dataset.ok = 1; const h = x.innerHTML; x.textContent = '¿Seguro? Toca otra vez'; return setTimeout(() => { delete x.dataset.ok; x.innerHTML = h; }, 3000); }
    S.estado(bid, k === 'cancelar' ? 'cancelada' : 'llegó'); closeSheet(); toast(k === 'cancelar' ? 'Cita cancelada. Le avisamos al cliente' : 'Llegada registrada', k === 'cancelar' ? 'x' : 'check'); alListo(); });
}
/** Buscar las próximas citas por nombre, teléfono o código: para cuando el cliente llama. */
export function buscar(tid, abrir) {
  const hoy = S.ymd(new Date()), plano = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  sheet(`<h2>Buscar una cita</h2><div class="field"><label>Nombre, teléfono o código</label><input id="bc-q" autocomplete="off" placeholder="Ej.: Ana o 6123-4567"></div><div id="bc-r"></div>`);
  const todas = S.activas(tid).filter(b => b.inicio >= hoy).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const pinta = () => { const q = plano($('#bc-q').value).trim(), num = q.replace(/\D/g, ''); const l = q.length < 2 ? [] : todas.filter(b => { const c = S.client(b.cid) || {}; return plano(c.nombre).includes(q) || plano(b.para).includes(q) || plano(b.codigo).includes(q) || (num.length >= 4 && String(c.tel || '').replace(/\D/g, '').includes(num)); }).slice(0, 25);
    $('#bc-r').innerHTML = q.length < 2 ? '<p class="sm mut">Escribe al menos dos letras.</p>' : l.length ? `<div class="card flat pad0 agl">${l.map(b => `<button class="agl-f" data-bc="${b.id}"><span class="agl-h"><b>${h12(b.inicio.slice(11))}</b><small>${esc(fechaL(S.parse(b.inicio)).split(' ').slice(0, 2).join(' '))}</small></span><i style="background:${S.member(b.staffId)?.color || 'var(--line2)'}"></i><span class="g"><b>${esc(S.nombreCita(b))}</b><small>${esc(servicios(b))}</small><small>con ${esc(S.member(b.staffId)?.nombre || '')}</small></span></button>`).join('')}</div>` : '<p class="sm mut">No hay citas próximas con ese dato.</p>';
    $$('#bc-r [data-bc]').forEach(x => x.onclick = () => abrir(x.dataset.bc)); };
  $('#bc-q').oninput = pinta; pinta(); setTimeout(() => $('#bc-q')?.focus(), 250);
}
