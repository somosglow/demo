/* Voy apurado: dices qué necesitas y sale quién te atiende primero, con la hora ya libre en su agenda.
   Los negocios de ejemplo se miran aquí; los reales los revisa el servidor, porque su agenda no está en este celular. */
import * as S from './store.js';
import * as MK from './mercado.js';
import { esc, ic, sheet, h12, closeSheet } from './ui.js';
import { servidor } from './pagos.js';
export const COSAS = [['Corte', /corte|fade|degrad/], ['Barba', /barba/], ['Uñas', /uñ|unas|manicur|pedicur|acr[ií]lic|gel\b|shellac|esmalt/], ['Peinado', /secado|blower|peinad|planch/], ['Color', /color|tinte|mechas|balayage/], ['Cejas y pestañas', /ceja|pesta/], ['Masaje', /masaj/], ['Facial', /facial|limpieza de cutis|hidrafacial/], ['Depilación', /depil|cera\b/]];
const ANIMAL = ['mascotas', 'veterinaria', 'autolavado', 'taller'];
const sirve = (t, re) => MK.servicios(t).filter(s => re.test((s.nombre + ' ' + (s.cat || '')).toLowerCase())).sort((a, b) => /^(corte|manicure|masaje|facial|barba)/i.test(b.nombre) - /^(corte|manicure|masaje|facial|barba)/i.test(a.nombre))[0];
export const desdeDom = t => { const d = S.domicilioDe(t); return d ? Math.min(...d.zonas.map(z => +z.recargo || 0)) : 0; };
const viaje = t => Math.max(0, ...(S.domicilioDe(t)?.zonas || []).map(z => +z.traslado || 0));
/** Quién puede atender ese día, el más pronto primero. lista: [{ t, d }] */
export async function libres(lista, re, { casa = false, dia = 0 } = {}) {
  const f = S.addDays(new Date(), dia), fecha = S.ymd(f);
  const c = lista.filter(x => S.conCitas(x.t) && !ANIMAL.includes(x.t.tipo) && (!casa || S.domicilioDe(x.t))).map(x => ({ ...x, sv: sirve(x.t, re) })).filter(x => x.sv).sort((a, b) => !!a.t.demo - !!b.t.demo || a.d - b.d);
  const out = [], pide = [];
  for (const x of c) { if (x.t.demo) { const sl = S.slots(x.t.id, [x.sv.id], null, f, 15, casa ? viaje(x.t) : 0)[0]; if (sl) out.push({ ...x, hora: sl.hora, pro: sl.staffId, quien: S.member(sl.staffId)?.nombre || '' }); } else if (pide.length < 6) pide.push(x); }
  let falla = false; if (pide.length) try {
    const r = await fetch(servidor() + '/mercado/ahora', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fecha, casa, pares: pide.map(x => [x.t.id, x.sv.id]) }), signal: AbortSignal.timeout?.(12000) }); const j = await r.json(); if (!r.ok || !j.ok) throw new Error(j.error || r.status);
    j.libres.forEach(l => { const x = pide.find(y => y.t.id === l.tid); if (x) out.push({ ...x, hora: l.hora, pro: l.pro, quien: l.quien }); });
  } catch (e) { falla = true; console.warn('apurado', e.message); }
  /* la hora manda; si dos empatan, el que está más cerca. Los reales van antes que los ejemplos */
  return { fecha, falla, l: out.sort((a, b) => !!a.t.demo - !!b.t.demo || a.hora.localeCompare(b.hora) || a.d - b.d) };
}
export const enlace = (x, fecha, casa) => `#/s/${x.t.slug}?svc=${encodeURIComponent(x.sv.id)}` + (casa ? `&casa=1&pro=${encodeURIComponent(x.pro)}` : `&dia=${fecha}&hora=${x.hora}&pro=${encodeURIComponent(x.pro)}`);
/** negocios(): [{ t, d }] con la distancia. llevar(t): abre el mapa hacia ese negocio (opcional). */
export function abrir({ negocios, km, logo, llevar = null }) {
  const todos = negocios(), hay = COSAS.filter(([, re]) => todos.some(x => S.conCitas(x.t) && !ANIMAL.includes(x.t.tipo) && sirve(x.t, re))), hayCasa = todos.some(x => S.domicilioDe(x.t));
  const st = { q: null, casa: false, dia: 0 }; let n = 0;
  const s = sheet(`<div class="ap"><h2>¿Vas apurado?</h2><p class="mut sm" style="margin:4px 0 0">Dinos qué necesitas y te mostramos quién te atiende primero.</p>
    ${hayCasa ? `<div class="mp-modo ap-donde" role="group" aria-label="Dónde"><button data-ap-casa="0" aria-pressed="true" class="on">Voy al local</button><button data-ap-casa="1" aria-pressed="false">Que vengan a mí</button></div>` : ''}
    <div class="ap-cosas">${hay.map(([k]) => `<button class="chip" data-ap="${esc(k)}">${esc(k)}</button>`).join('')}</div><div class="ap-res" role="status"></div></div>`);
  const res = s.querySelector('.ap-res'); if (!hay.length) res.innerHTML = '<p class="mut sm">Todavía no hay negocios con citas cerca de ti.</p>';
  const DIA = ['Hoy', 'Mañana', 'Pasado mañana'];
  async function busca() {
    if (!st.q) return; const m = ++n; res.innerHTML = `<div class="ap-esp"><span class="mg-spin"></span> Revisando agendas…</div>`; const re = COSAS.find(([k]) => k === st.q)[1], r = await libres(todos, re, st); if (m !== n || !s.isConnected) return;
    const otro = st.dia < 2 ? `<button class="btn ghost sm" data-ap-dia="${st.dia + 1}">Ver ${DIA[st.dia + 1].toLowerCase()}</button>` : '';
    res.innerHTML = r.l.length ? `<div class="ap-l">${r.l.slice(0, 8).map((x, i) => `<article class="ap-c">${logo(x.t, 'ex-logo')}<div class="g" style="min-width:0"><div class="ap-h"><b>${DIA[st.dia]} ${h12(x.hora)}</b>${i === 0 ? '<span class="pill ok">El más pronto</span>' : ''}${x.t.demo ? '<span class="pill">ejemplo</span>' : ''}</div><div class="b sm">${esc(x.t.nombre)}</div><div class="xs mut">${esc(x.sv.nombre)} · ${S.money(x.sv.precio)}${st.casa ? ` + desde ${S.money(desdeDom(x.t))} por ir` : ''} · con ${esc(String(x.quien).split(' ')[0])} · ${km(x.d)}</div>
      <div class="row" style="gap:8px;margin-top:8px"><a class="btn sm" href="${enlace(x, r.fecha, st.casa)}">Reservar</a>${llevar && !st.casa ? `<button class="btn ghost sm" data-ap-ir="${esc(x.t.id)}">Llévame</button>` : ''}</div></div></article>`).join('')}</div>${st.casa ? '<p class="xs mut" style="margin:10px 0 0">El costo por ir a tu casa depende de tu zona. Lo ves antes de confirmar y puedes cambiar de profesional.</p>' : ''}${otro ? `<div style="margin-top:12px">${otro}</div>` : ''}`
      : `<p class="sm" style="margin:14px 0 10px">${r.falla ? 'No pudimos revisar las agendas. Intenta de nuevo en un momento.' : `${DIA[st.dia]} no quedan espacios para ${esc(st.q.toLowerCase())}${st.casa ? ' a domicilio' : ''}.`}</p>${otro}`;
  }
  s.addEventListener('click', e => {
    const q = e.target.closest('[data-ap]'), c = e.target.closest('[data-ap-casa]'), d = e.target.closest('[data-ap-dia]'), ir = e.target.closest('[data-ap-ir]');
    if (q) { st.q = q.dataset.ap; st.dia = 0; s.querySelectorAll('[data-ap]').forEach(b => b.classList.toggle('on', b === q)); busca(); }
    if (c) { st.casa = c.dataset.apCasa === '1'; st.dia = 0; s.querySelectorAll('[data-ap-casa]').forEach(b => { b.classList.toggle('on', b === c); b.setAttribute('aria-pressed', b === c); }); busca(); }
    if (d) { st.dia = +d.dataset.apDia; busca(); }
    if (ir) { const x = todos.find(y => y.t.id === ir.dataset.apIr); closeSheet(); llevar(x.t); }
    if (e.target.closest('a[href^="#/s/"]')) closeSheet();
  });
}
