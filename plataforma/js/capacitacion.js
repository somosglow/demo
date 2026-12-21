import * as S from './store.js';
import { esc, ic, toast } from './ui.js';
import * as PG from './pagos.js';

/* Selector de día y hora para la capacitación, al terminar el pago (link de pago y Mi plan Glow). */
/** Link fijo de videollamada de Glow (Google Meet de somosglowapp@gmail.com) para demos y capacitaciones. */
export const MEET = 'https://meet.google.com/men-wcwc-job';
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const h12 = h => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };

export function html(tid) {
  const t = S.tenant(tid); const modo = S.modoCapacitacion(t); const ds = S.horasCapacitacion();
  return `<div class="card flat" id="cap" style="margin-top:14px;text-align:left"><div class="b">📅 Agenda tu capacitación</div>
    <div class="xs mut" style="margin:4px 0 10px">${modo === 'En tu local' ? 'Vamos a tu local a dejar todo instalado y a enseñarle a tu equipo. Dura unas 2 horas.' : 'Por videollamada: te dejamos todo configurado y te enseñamos a usarlo. Dura 1 hora.'}</div>
    <div class="scroll-x" style="gap:6px">${ds.map((d, i) => { const f = S.parse(d.fecha + 'T00:00'); return `<button class="chip ${i === 0 ? 'on' : ''}" data-capd="${d.fecha}" ${d.horas.length ? '' : 'disabled'} style="flex:none;flex-direction:column;padding:8px 12px;line-height:1.2"><span class="xs">${DIA[f.getDay()]}</span><b>${f.getDate()}</b></button>`; }).join('')}</div>
    <div class="row wrapx" id="cap-h" style="gap:6px;margin-top:10px"></div>
    <button class="btn w" id="cap-ok" style="margin-top:12px" disabled>Confirmar capacitación</button></div>`;
}

export function bind(root, tid, onListo) {
  const ds = S.horasCapacitacion(); let fecha = ds.find(d => d.horas.length)?.fecha, hora = '';
  const horas = () => { const d = ds.find(x => x.fecha === fecha); const box = root.querySelector('#cap-h'); hora = '';
    box.innerHTML = d?.horas.length ? d.horas.map(h => `<button class="chip" data-caph="${h}">${h12(h)}</button>`).join('') : '<span class="xs mut">Ese día ya está lleno.</span>';
    root.querySelector('#cap-ok').disabled = true; };
  root.querySelectorAll('[data-capd]').forEach(b => { b.classList.toggle('on', b.dataset.capd === fecha); b.onclick = () => { fecha = b.dataset.capd; root.querySelectorAll('[data-capd]').forEach(x => x.classList.toggle('on', x === b)); horas(); }; });
  root.querySelector('#cap-h').addEventListener('click', e => { const b = e.target.closest('[data-caph]'); if (!b) return; hora = b.dataset.caph; root.querySelectorAll('[data-caph]').forEach(x => x.classList.toggle('on', x === b)); root.querySelector('#cap-ok').disabled = false; });
  root.querySelector('#cap-ok').onclick = () => { if (!fecha || !hora) return; S.agendarCapacitacion(tid, { fecha, hora }); toast('Capacitación agendada ✦ Te llega la confirmación por correo', 'cal');
    // el servidor confirma por correo y le avisa a Wander (espera a que la nube guarde la fecha)
    if (PG.real(S.tenant(tid))) setTimeout(() => fetch(PG.servidor() + '/negocios/capacitacion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid }) }).catch(() => {}), 5000);
    const c = S.tenant(tid).capacitacion; root.querySelector('#cap').innerHTML = resumen(c); onListo && onListo(c); };
  horas();
}

export const resumen = c => c ? `<div class="row" style="gap:10px;align-items:center">${ic('cal', 22)}<div><div class="b sm">Capacitación: ${esc(S.fechaTxt(c.fecha))}, ${h12(c.hora)}</div><div class="xs mut">${esc(c.modo)} · te llega la confirmación por correo</div>${c.modo === 'Videollamada' ? `<a class="xs" style="color:var(--brand);font-weight:600" href="${MEET}" target="_blank" rel="noopener">Entrar a la videollamada (Google Meet)</a>` : ''}</div></div>` : '';
