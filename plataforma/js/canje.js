import * as S from './store.js';
import { $, esc, ic, toast, sheet, closeSheet, confetti, vibrar } from './ui.js';

/* Canjear un cupón (promo comprada o premio de fidelidad): escanear el QR o escribir el código,
   ver el cupón para confirmar que es el correcto y entregarlo. Al entregarlo desaparece de la app del cliente. */
export function canjear(tid, codigoInicial = '') {
  const scan = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
  sheet(`<h2>Canjear cupón</h2><p class="mut sm">Escanea el QR del cliente o escribe su código.</p>
    ${scan ? `<button class="btn w" id="cj-scan" style="margin:8px 0 12px">${ic('qr', 18)} Escanear QR</button><div id="cj-cam" class="cj-cam" hidden><video playsinline muted></video><i class="cj-marco"></i></div>` : ''}
    <div class="field"><label>${scan ? 'O escribe el código' : 'Código del cupón'}</label><input id="cj-c" value="${esc(codigoInicial)}" placeholder="PROMO-XXXXX o PREMIO-XXXX" autocomplete="off" style="text-transform:uppercase;font-size:19px;letter-spacing:.06em"></div>
    <button class="btn ghost w" id="cj-ok">Buscar cupón</button>`);
  let stream = null; const parar = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
  const buscar = code => { parar(); verificar(tid, code); };
  $('#cj-ok').onclick = () => buscar($('#cj-c').value); $('#cj-c').onkeydown = e => { if (e.key === 'Enter') buscar($('#cj-c').value); };
  if (codigoInicial) return buscar(codigoInicial);
  if (scan) $('#cj-scan').onclick = async () => {
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { return toast('No se pudo abrir la cámara. Escribe el código.', 'x'); }
    const box = $('#cj-cam'); box.hidden = false; const v = box.querySelector('video'); v.srcObject = stream; await v.play(); $('#cj-scan').hidden = true;
    const det = new BarcodeDetector({ formats: ['qr_code'] });
    const loop = async () => { if (!stream || !document.body.contains(v)) return parar(); try { const r = await det.detect(v); const txt = r[0]?.rawValue; if (txt && /^(PROMO|PREMIO)-/i.test(txt)) { vibrar(30); return buscar(txt); } } catch (e) {} requestAnimationFrame(loop); };
    loop();
  };
}

function verificar(tid, code) {
  const c0 = String(code || '').trim().toUpperCase(); if (!c0) return toast('Escribe el código', 'qr');
  const v = S.vouchers(tid).find(x => x.codigo.toUpperCase() === c0);
  if (!v) { const g = S.giftcards(tid).find(x => x.codigo.toUpperCase() === c0); if (g) { closeSheet(); return toast(`Tarjeta de regalo con saldo ${S.money(g.saldo)}. Úsala al cobrar.`, 'gift'); } return toast('No existe ese cupón. Revisa el código.', 'x'); }
  const c = S.client(v.cid) || {}; const t = S.tenant(tid); const premio = v.tipo === 'premio'; const titulo = premio ? v.titulo : (S.promo(v.pid)?.titulo || v.titulo || 'Promo');
  const vencido = v.vence && v.vence < S.ymd(new Date()); const usado = v.estado === 'canjeado';
  const f = s => { const d = S.parse(s.length === 10 ? s + 'T12:00' : s); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); };
  sheet(`<div class="cj-cupon ${premio ? 'premio' : ''} ${usado || vencido ? 'off' : ''}">
      <div class="row sp"><span class="xs b" style="letter-spacing:.08em;text-transform:uppercase">${premio ? '🎁 Premio de fidelidad' : '🏷️ Promo comprada'}</span><span class="pill ${usado ? '' : vencido ? 'bad' : 'ok'}">${usado ? 'Ya usado' : vencido ? 'Vencido' : 'Válido'}</span></div>
      <h2 style="margin:10px 0 2px">${esc(titulo)}</h2><div class="sm">${esc(c.nombre || '')}${c.tel ? ' · ' + esc(c.tel) : ''}</div>
      <div class="cj-cod">${v.codigo}</div>
      <div class="stat-line"><span class="mut">${premio ? 'Ganado' : 'Comprado'}</span><b>${f(v.creado)}${premio ? '' : ' · ' + S.money(v.precio) + ' (' + esc(v.metodo) + ')'}</b></div>
      ${v.vence ? `<div class="stat-line"><span class="mut">Válido hasta</span><b>${f(v.vence)}</b></div>` : ''}
      ${usado ? `<div class="stat-line"><span class="mut">Usado el</span><b>${f(v.canjeado)} ${v.canjeado.slice(11, 16)}</b></div>` : ''}
    </div>
    ${usado || vencido ? `<button class="btn ghost w" style="margin-top:14px" data-x>Cerrar</button>` : `<button class="btn w" style="margin-top:14px" id="cj-conf">${ic('check', 18)} Confirmar y entregar</button><p class="xs mut c" style="margin-top:8px">Al confirmar, el cupón se marca como usado y desaparece de la app de ${esc((c.nombre || 'el cliente').split(' ')[0])}.</p>`}`);
  $('.sheet [data-x]') && ($('.sheet [data-x]').onclick = closeSheet);
  $('#cj-conf') && ($('#cj-conf').onclick = () => { try { S.canjearVoucher(tid, v.codigo); closeSheet(); confetti([t.color, t.color2, '#fff']); vibrar([20, 40, 20]); toast(`${premio ? '🎁 Premio' : 'Cupón'} entregado a ${(c.nombre || '').split(' ')[0]} ✓`, 'check'); } catch (e) { toast(e.message, 'x'); } });
}
