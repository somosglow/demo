/* Pago DENTRO de Glow con el SDK V2 de Tilopay: el cliente escribe su tarjeta en el diseño de Glow, sin salir a otra página.
   Los campos de la tarjeta los toma el SDK y los manda del navegador directo a Tilopay: nunca pasan por el servidor de Glow.
   Si el banco pide verificación (3DS) aparece aquí mismo, en #responseTilopay. Al aprobar, el SDK vuelve a /pagos/retorno,
   donde el servidor consulta la orden en Tilopay antes de registrar nada.
   Si el SDK no carga (red, bloqueador), seguimos con la página de pago de Tilopay como respaldo. */
import * as PG from './pagos.js';
import { VERSION as TERMINOS } from './terminos.js';
import { $, $$, esc, ic, sheet, closeSheet, toast, casillaAcepto } from './ui.js';

const SDK = 'https://app.tilopay.com/sdk/v2/sdk_tpay.min.js';
/* 26 dic 2026, primer cobro en producción: con tarjetas reales el SDK carga piezas de otros sitios para cifrar (TokenEx) y para la verificación del
   banco (3DS) que la seguridad de esta página bloquea, y el pago moría sin llegar a Tilopay. En vez de abrir la seguridad, se paga en la página de
   Tilopay, que trae todo eso, y el cliente vuelve solo a Glow. DENTRO = true vuelve a usar el formulario de Glow. */
export const DENTRO = false;
/** Lo que respondió el banco, en español y con qué hacer. Si no se reconoce, un texto general: nunca inglés ni códigos. */
export function motivoBanco(m) {
  const t = String(m || '').toLowerCase(), es = [
    [/expired|vencid|expirad/, 'El banco dice que la tarjeta está vencida o que la fecha no coincide. Revisa mes y año, o usa otra tarjeta.'],
    [/insufficient|fondos|saldo|over.?limit|exceeds|l[ií]mite/, 'La tarjeta no tiene saldo suficiente o llegó a su límite. Prueba con otra.'],
    [/cvv|cvc|cv2|security code|c[oó]digo de seguridad/, 'El código de seguridad (CVV) no coincide. Revísalo e intenta de nuevo.'],
    [/invalid card|card number|n[uú]mero de tarjeta|no such (card|issuer)/, 'El número de tarjeta no es correcto. Revísalo e intenta de nuevo.'],
    [/3d|authentica|autentic|verif/, 'No se completó la verificación de tu banco. Intenta de nuevo y aprueba el pago cuando te lo pida.'],
    [/lost|stolen|pick.?up|restricted|blocked|not permitted|not allowed|bloquead|robad|perdid/, 'Tu banco no permite este pago con esa tarjeta. Llámalo o usa otra.'],
    [/cancel/, 'Cancelaste el pago.'], [/time.?out|expir[oó] la sesi|unavailable|system|issuer.*(down|inop)/, 'El banco no respondió a tiempo. Espera un minuto e intenta de nuevo.'],
    [/declin|do not hono|denied|rechaz|deneg|refused/, 'El banco no aprobó el pago. Usa otra tarjeta o llama a tu banco.']].find(([re]) => re.test(t));
  return es ? es[1] : 'El banco no aprobó el pago. Usa otra tarjeta o llama a tu banco.';
}
let cargando = null;
function cargarSDK() {
  if (window.Tilopay?.Init) return Promise.resolve(window.Tilopay);
  return cargando ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = SDK; s.async = true;
    const t = setTimeout(() => { cargando = null; no(new Error('El pago seguro tardó en cargar')); }, 15000);
    s.onload = () => { clearTimeout(t); window.Tilopay?.Init ? ok(window.Tilopay) : (cargando = null, no(new Error('No cargó el pago seguro'))); };
    s.onerror = () => { clearTimeout(t); cargando = null; s.remove(); no(new Error('No cargó el pago seguro')); };
    document.head.appendChild(s);
  });
}
/** Se llama al llegar a confirmar la cita: el SDK queda descargado antes de que el cliente toque pagar. */
export const precargar = () => { if (DENTRO) cargarSDK().catch(() => {}); };

/** Pide al servidor los datos del pago (reintenta si la cita todavía no llegó a la nube). */
async function pedir(datos, intentos = 5) {
  let ultimo = 'No pudimos preparar el pago';
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(PG.servidor() + '/pagos/sdk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.token) return j;
      ultimo = j.error || ultimo; if (r.status !== 404) break;
    } catch (e) { ultimo = 'Sin conexión. Intenta de nuevo.'; }
    await new Promise(z => setTimeout(z, 1000));
  }
  const e = new Error(ultimo); e.servidor = true; throw e;
}

const luhn = n => { let s = 0; for (let i = 0; i < n.length; i++) { let d = +n[n.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; } return n.length >= 13 && s % 10 === 0; };
const MARCA = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', 'american express': 'Amex' };

/** Lleva a la página segura de Tilopay. Si hay condiciones que leer (suscripción), primero se muestran y la persona decide continuar. */
async function enTilopay({ cab, m, respaldo, alCancelar, suscripcion, nota }) {
  let yendo = false;
  const ir = async () => {
    yendo = true;
    sheet(`${cab}<div class="card flat c" style="margin-top:16px" role="status"><div class="b sm">Abriendo la página segura de Tilopay…</div><div class="xs mut" style="margin-top:4px">Ahí pones tu tarjeta. Al terminar vuelves solo a Glow; no cierres la página.</div><div class="cargando" style="margin:12px auto 0"></div></div>`);
    /* si vuelve con «atrás», el celular muestra la página tal como quedó: se quita el aviso para que pueda seguir */
    addEventListener('pageshow', ev => { if (ev.persisted) { closeSheet(); alCancelar && alCancelar(); } }, { once: true });
    try { await PG.irAPagar(respaldo.ruta, respaldo.datos); } catch (e) { PG.reportar('tilopay-abrir', e); closeSheet(); throw e; }
  };
  if (!nota) return ir();
  sheet(`${cab}<p class="sm mut" style="margin:16px 0;line-height:1.5">${esc(nota)}</p>${casillaAcepto('tp-a', suscripcion ? ' y autorizo este cobro automático hasta que cancele.' : '.')}<button class="btn w" id="tp-ir" style="margin-top:14px">${ic('lock', 16)} ${suscripcion ? 'Aceptar y continuar' : `Pagar ${m}`}</button><p class="xs dim c" style="margin-top:10px">Pagas con Visa o Mastercard en la página segura de Tilopay.</p>`, { onClose: () => { if (!yendo && alCancelar) alCancelar(); } });
  $('#tp-ir').onclick = () => { if (!$('#tp-a').checked) { $('#tp-a').focus(); return toast('Marca que aceptas los Términos para continuar', 'x'); } respaldo = { ...respaldo, datos: { ...respaldo.datos, acepto: { version: TERMINOS } } }; ir().catch(e => { toast(e.message, 'x'); alCancelar && alCancelar(); }); };
}

/**
 * Abre el pago dentro de Glow.
 * @param {object} o  { datos: cuerpo para /pagos/sdk, respaldo: { ruta, datos } para la página de Tilopay, monto, a, concepto, alCancelar }
 */
export async function pagarAqui({ datos, respaldo, monto, a, concepto, alCancelar, suscripcion = false, nota = '' }) {
  const m = '$' + Number(monto).toFixed(2).replace(/\.00$/, '');
  const cab = `<div class="c"><div class="xs mut">${esc(concepto)}</div><div style="font-size:40px;font-weight:800;letter-spacing:-.03em;margin:4px 0 2px">${m}</div><div class="xs mut">Para ${esc(a)}</div></div>`;
  if (!DENTRO) return enTilopay({ cab, m, respaldo, alCancelar, suscripcion, nota });
  let cancelado = false;
  /* El SDK busca los campos al iniciar (Init): el formulario tiene que estar en pantalla ANTES de llamar a Init. */
  sheet(`${cab}<div id="tp-zona" style="margin-top:16px">
    <div id="tp-aviso"></div><div id="tp-modos"></div>
    <form class="payFormTilopay" id="tp-form" autocomplete="on" novalidate>
      <select id="tlpy_payment_method" name="tlpy_payment_method" hidden aria-hidden="true"></select>
      <select id="tlpy_saved_cards" name="tlpy_saved_cards" hidden aria-hidden="true"><option value=""></option></select>
      <div id="tp-card">
        <div class="field"><label for="tlpy_cc_number" style="display:flex;align-items:center;justify-content:space-between;gap:8px">Número de tarjeta
            <span id="tp-marcas" style="display:flex;gap:4px">${[['Visa', 'visa'], ['Mastercard', 'mastercard']].map(([k, f]) => `<img data-marca="${k}" src="img/tarjetas/${f}.svg" alt="${k}" width="34" height="22" style="display:block;border-radius:4px;transition:opacity .2s">`).join('')}</span></label>
          <input id="tlpy_cc_number" name="cardnumber" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456"></div>
        <div class="row" style="gap:10px">
          <div class="field g"><label for="tlpy_cc_expiration_date">Vence</label><input id="tlpy_cc_expiration_date" name="exp-date" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/AA"></div>
          <div class="field g"><label for="tlpy_cvv">Código (CVV)</label><input id="tlpy_cvv" name="cvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4"></div>
        </div>
      </div>
      <div id="tp-yappy" hidden><div class="field"><label for="tp-tel">Tu número de Yappy</label><input id="tp-tel" type="tel" inputmode="tel" placeholder="6000-0000"></div>
        <div class="xs mut" style="margin:-4px 0 8px">Se abre Yappy para que apruebes el pago y vuelves aquí.</div></div>
      <button class="btn w" id="tp-pagar" type="submit" style="margin-top:6px" disabled>Preparando el pago seguro…</button>
    </form>
    ${nota ? `<p class="xs mut c" style="margin:10px 4px 0;line-height:1.5">${esc(nota)}</p>` : ''}<div id="responseTilopay" style="margin-top:12px"></div>
    </div>`,
    { onClose: () => { cancelado = true; alCancelar && alCancelar(); } });

  let cfg, T, init;
  try {
    [cfg, T] = await Promise.all([pedir(datos), cargarSDK()]);
    if (cancelado || !$('#tlpy_cc_number')) return;
    init = await T.Init({
      token: cfg.token, currency: 'USD', language: 'es', amount: cfg.monto, orderNumber: cfg.orden, capture: 1, redirect: cfg.redirect, subscription: suscripcion ? 1 : 0, hashVersion: 'V2',
      billToEmail: cfg.email, billToFirstName: cfg.nombre, billToLastName: cfg.apellido, billToAddress: 'Ciudad de Panamá', billToAddress2: 'N/A', billToCity: 'Panamá', billToState: 'PA-8',
      billToZipPostCode: '0000', billToCountry: 'PA', billToTelephone: cfg.tel,
      shipToFirstName: cfg.nombre, shipToLastName: cfg.apellido, shipToAddress: 'Ciudad de Panamá', shipToAddress2: 'N/A', shipToCity: 'Panamá', shipToState: 'PA-8',
      shipToZipPostCode: '0000', shipToCountry: 'PA', shipToTelephone: cfg.tel, ...(cfg.webhook ? { webhook: cfg.webhook } : {}),
    });
    if (!init?.methods?.length) throw new Error(init?.message || 'Tilopay no devolvió métodos de pago');
  } catch (e) {
    if (cancelado) return;
    PG.reportar('sdk', e);
    if (e.servidor) { toast(e.message, 'x'); throw e; } // problema de la cita o del negocio: la página de Tilopay tampoco serviría
    $('#tp-zona') && ($('#tp-zona').innerHTML = `<div class="card flat c"><div class="b sm">Abriendo la página segura de Tilopay…</div><div class="cargando" style="margin:12px auto 0"></div></div>`);
    return PG.irAPagar(respaldo.ruta, respaldo.datos); // respaldo: página de Tilopay
  }
  if (cancelado) return;

  const tarjeta = init.methods.find(x => x.type === 'card') || init.methods[0];
  const yappy = init.methods.find(x => x.type === 'yappy');
  const prueba = String(init.environment || '').toUpperCase() !== 'PROD';
  $('#tlpy_payment_method').innerHTML = init.methods.map(x => `<option value="${esc(x.id)}">${esc(x.name || x.type)}</option>`).join('');
  if (prueba) $('#tp-aviso').innerHTML = `<div class="xs c" style="margin:-4px 0 12px;padding:6px 10px;border-radius:10px;background:rgba(245,166,35,.14);color:#9A6200">Modo prueba: no se cobra dinero real</div>`;
  if (yappy) $('#tp-modos').innerHTML = `<div class="seg" style="display:flex;gap:6px;margin-bottom:12px"><button type="button" class="chip on" data-tpm="card" style="flex:1">${ic('cash', 15)} Tarjeta</button><button type="button" class="chip" data-tpm="yappy" style="flex:1">${ic('bolt', 15)} Yappy</button></div>`;
  $('#tp-tel').value = String(cfg.tel || '').replace(/^507/, '');
  $('#tp-pagar').disabled = false; $('#tp-pagar').innerHTML = suscripcion ? `${ic('lock', 16)} Suscribirme · ${m} al mes` : `${ic('lock', 16)} Pagar ${m}`;

  const sel = $('#tlpy_payment_method'); let modo = 'card'; sel.value = tarjeta.id;
  const num = $('#tlpy_cc_number'), exp = $('#tlpy_cc_expiration_date'), cvv = $('#tlpy_cvv'), btn = $('#tp-pagar');
  $$('[data-tpm]').forEach(b => b.onclick = () => {
    modo = b.dataset.tpm; $$('[data-tpm]').forEach(x => x.classList.toggle('on', x === b));
    $('#tp-card').hidden = modo !== 'card'; $('#tp-yappy').hidden = modo !== 'yappy'; sel.value = (modo === 'yappy' ? yappy : tarjeta).id;
  });
  /* El SDK de Tilopay da formato a la tarjeta (4012 0000 …) y a la fecha (12 / 29): no tocamos esos campos, solo validamos los dígitos. */
  num.onchange = async () => { try { const t = await T.getCardType(); const k = MARCA[String(t?.message || t?.type || t || '').toLowerCase()] || ''; $$('[data-marca]').forEach(x => x.style.opacity = !k || x.dataset.marca === k ? '1' : '.3'); } catch (e) {} };
  cvv.oninput = () => { cvv.value = cvv.value.replace(/\D/g, '').slice(0, 4); };
  setTimeout(() => num.focus(), 250);

  $('#tp-form').onsubmit = async ev => {
    ev.preventDefault(); if (btn.disabled) return;
    if (modo === 'card') {
      const nd = num.value.replace(/\D/g, ''), ed = exp.value.replace(/\D/g, ''); const mm = ed.slice(0, 2), aa = ed.slice(-2); const vence = new Date(2000 + +aa, +mm, 1);
      if (!luhn(nd)) { num.focus(); return toast('Revisa el número de la tarjeta', 'x'); }
      if (!(+mm >= 1 && +mm <= 12) || !/^\d\d$/.test(aa || '') || ed.length !== 4 && ed.length !== 6 || vence <= new Date()) { exp.focus(); return toast('Revisa la fecha de vencimiento (MM/AA)', 'x'); }
      if (!/^\d{3,4}$/.test(cvv.value)) { cvv.focus(); return toast('Revisa el código de seguridad', 'x'); }
    } else {
      const tel = $('#tp-tel').value.replace(/\D/g, '').slice(-8);
      if (tel.length < 7) return toast('Revisa tu número de Yappy', 'x');
      try { await T.updateOptions({ phoneYappy: tel }); } catch (e) {}
    }
    btn.disabled = true; btn.innerHTML = 'Procesando el pago…';
    try {
      const r = await T.startPayment();
      if (r?.message) throw new Error(r.message); // si aprueba, el SDK nos lleva a confirmar el pago
      btn.innerHTML = 'Confirmando…';
    } catch (e) {
      PG.reportar('sdk-pago', e);
      btn.disabled = false; btn.innerHTML = `${ic('lock', 16)} Intentar de nuevo`;
      toast(e.message || 'El pago no se completó', 'x');
    }
  };
}

/* ---------- Yappy directo al Yappy Comercial del salón (Botón de Pago Yappy V2) ----------
   El cliente escribe su número, toca el botón oficial de Yappy y aprueba en su app. Yappy avisa al servidor de Glow
   (firma verificada con la clave del salón) y la app pregunta el estado hasta verlo pagado. */
let cargandoY = null;
function cargarYappy(cdn) {
  if (customElements.get('btn-yappy')) return Promise.resolve();
  return cargandoY ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.type = 'module'; s.src = cdn;
    const t = setTimeout(() => { cargandoY = null; no(new Error('Yappy tardó en cargar')); }, 15000);
    s.onload = () => customElements.whenDefined('btn-yappy').then(() => { clearTimeout(t); ok(); });
    s.onerror = () => { clearTimeout(t); cargandoY = null; s.remove(); no(new Error('No cargó Yappy')); };
    document.head.appendChild(s);
  });
}
export const CDN_YAPPY = 'https://bt-cdn.yappy.cloud/v1/cdn/web-component-btn-yappy.js';
export const precargarYappy = () => { cargarYappy(CDN_YAPPY).catch(() => {}); };

/**
 * @param {object} o { tid, bid, cita, monto, a, concepto, tel, alCancelar, alPagar }
 */
export function pagarYappy({ tid, bid, cita, gid, regalo, glow, monto, a, concepto, tel = '', listo = ['¡Abono recibido!', 'Tu cita quedó apartada.'], alCancelar, alPagar }) {
  const ruta = glow ? '/pagos/yappy/glow' : gid ? '/pagos/yappy/regalo' : '/pagos/yappy'; const consulta = glow ? 'glow=1' : gid ? `gid=${encodeURIComponent(gid)}` : `bid=${encodeURIComponent(bid)}`;
  const m = '$' + Number(monto).toFixed(2).replace(/\.00$/, '');
  let cerrado = false, sondeo = null;
  const fin = () => { cerrado = true; clearInterval(sondeo); };
  sheet(`<div class="c"><div class="xs mut">${esc(concepto)}</div><div style="font-size:40px;font-weight:800;letter-spacing:-.03em;margin:4px 0 2px">${m}</div><div class="xs mut">Para ${esc(a)}</div></div>
    <div id="yp-zona" style="margin-top:16px">
      <div class="field"><label for="yp-tel">Tu número de Yappy</label><input id="yp-tel" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="6000-0000" value="${esc(String(tel || '').replace(/^\+?507\s?/, ''))}"></div>
      <div id="yp-btn" style="min-height:48px;display:flex;justify-content:center;align-items:center"><div class="cargando"></div></div>
      <div class="xs mut c" id="yp-ayuda" style="margin-top:10px">Te llega la solicitud a tu app de Yappy. Apruébala y listo.</div>
    </div>`, { onClose: () => { fin(); alCancelar && alCancelar(); } });

  const exito = () => {
    fin(); PG.reportar('yappy-ok', { message: bid || gid || 'glow-' + tid });
    $('#yp-zona') && ($('#yp-zona').innerHTML = `<div class="card flat c"><div class="ico" style="margin:0 auto;width:56px;height:56px;border-radius:18px;background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff;border:0">${ic('check', 26)}</div><h3 style="margin:12px 0 4px">${esc(listo[0])}</h3><p class="sm mut" style="margin:0">${esc(listo[1])}</p></div>`);
    setTimeout(() => alPagar && alPagar(), 1400);
  };
  const preguntar = () => { // el aviso de Yappy llega al servidor; la app pregunta hasta verlo
    const t0 = Date.now(); clearInterval(sondeo);
    sondeo = setInterval(async () => {
      if (cerrado) return clearInterval(sondeo);
      if (Date.now() - t0 > 7 * 60e3) { clearInterval(sondeo); $('#yp-ayuda') && ($('#yp-ayuda').textContent = 'No vimos la aprobación. Si ya pagaste, el salón lo verá en su Yappy. Puedes intentar de nuevo.'); return; }
      try {
        const r = await fetch(`${PG.servidor()}/pagos/estado?tid=${encodeURIComponent(tid)}&${consulta}`, { cache: 'no-store' }); const j = await r.json();
        if (j.pagado) exito();
        else if (['cancelado', 'rechazado', 'vencido'].includes(j.estado)) { clearInterval(sondeo); $('#yp-ayuda') && ($('#yp-ayuda').textContent = j.estado === 'cancelado' ? 'Cancelaste el pago en Yappy. Puedes intentarlo de nuevo.' : 'La solicitud venció sin aprobarse. Puedes intentarlo de nuevo.'); }
      } catch (e) {}
    }, 2500);
  };

  cargarYappy(CDN_YAPPY).then(() => {
    if (cerrado || !$('#yp-btn')) return;
    $('#yp-btn').innerHTML = '<btn-yappy theme="blue" rounded="true"></btn-yappy>';
    const btn = $('#yp-btn btn-yappy');
    btn.addEventListener('eventClick', async () => {
      const t = $('#yp-tel').value.replace(/\D/g, '').slice(-8);
      if (!/^6\d{7}$/.test(t)) { btn.isButtonLoading = false; return toast('Revisa tu número de Yappy (8 dígitos, empieza con 6)', 'x'); }
      try {
        btn.isButtonLoading = true;
        const r = await fetch(PG.servidor() + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(glow ? { tid, c: glow, tel: t } : gid ? { tid, gid, regalo, tel: t } : { tid, bid, cita, tel: t }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.transactionId) throw new Error(j.error || 'No pudimos crear la solicitud de Yappy');
        btn.eventPayment({ transactionId: j.transactionId, token: j.token, documentName: j.documentName });
        $('#yp-ayuda').textContent = 'Abre tu app de Yappy y aprueba la solicitud de ' + m + '.';
        preguntar();
      } catch (e) { btn.isButtonLoading = false; PG.reportar('yappy', e); toast(e.message, 'x'); }
    });
    btn.addEventListener('eventSuccess', () => preguntar());
    btn.addEventListener('eventError', e => { PG.reportar('yappy-evento', { message: JSON.stringify(e.detail || {}).slice(0, 200) }); });
  }).catch(e => { PG.reportar('yappy-cdn', e); $('#yp-btn') && ($('#yp-btn').innerHTML = '<div class="xs mut c">No pudimos cargar Yappy. Revisa tu conexión e intenta de nuevo.</div>'); });
}

/* ===== PayPal (solo pagos a Glow: mensualidad o instalación). Botón oficial; el servidor crea y captura la orden. ===== */
let ppCargando = null;
function cargarPayPal(clientId) {
  if (window.paypal?.Buttons) return Promise.resolve(window.paypal);
  return ppCargando ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&components=buttons&locale=es_PA`; s.async = true;
    const t = setTimeout(() => { ppCargando = null; no(new Error('PayPal tardó en cargar')); }, 15000);
    s.onload = () => { clearTimeout(t); window.paypal?.Buttons ? ok(window.paypal) : (ppCargando = null, no(new Error('No cargó PayPal'))); };
    s.onerror = () => { clearTimeout(t); ppCargando = null; s.remove(); no(new Error('No cargó PayPal')); };
    document.head.appendChild(s);
  });
}
export function pagarPayPal({ tid, glow, clientId, monto, a, concepto, alPagar, alCancelar }) {
  const m = '$' + Number(monto).toFixed(2).replace(/\.00$/, '');
  sheet(`<div class="c"><div class="xs mut">${esc(concepto)}</div><div style="font-size:40px;font-weight:800;letter-spacing:-.03em;margin:4px 0 2px">${m}</div><div class="xs mut">Para ${esc(a)}</div></div>
    <div id="pp-zona" style="margin-top:16px"><div id="pp-btn" style="min-height:48px"><div class="cargando" style="margin:0 auto"></div></div><div class="xs mut c" style="margin-top:10px">Pagas con tu cuenta PayPal o con tarjeta, en la ventana segura de PayPal.</div></div>`, { onClose: alCancelar });
  const post = async (ruta, body) => { const r = await fetch(PG.servidor() + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'No se pudo completar el pago'); return j; };
  cargarPayPal(clientId).then(paypal => {
    const cont = $('#pp-btn'); if (!cont) return; cont.innerHTML = '';
    paypal.Buttons({ style: { layout: 'vertical', shape: 'pill', label: 'pay', height: 48 },
      createOrder: async () => (await post('/pagos/paypal/orden', { tid, c: glow })).id,
      onApprove: async d => { $('#pp-zona').innerHTML = '<div class="card flat c"><div class="b">Confirmando tu pago…</div><div class="cargando" style="margin:12px auto 0"></div></div>';
        try { await post('/pagos/paypal/capturar', { tid, orderID: d.orderID }); PG.reportar('paypal-ok', { message: 'glow-' + tid });
          $('#pp-zona').innerHTML = `<div class="card flat c"><div class="ico" style="margin:0 auto;width:56px;height:56px;border-radius:18px;background:linear-gradient(135deg,#2F8CFF,#0A5BD3);color:#fff;border:0">${ic('check', 26)}</div><h3 style="margin:12px 0 4px">¡Pago recibido!</h3><div class="xs mut">Gracias. Tu plan de Glow sigue activo.</div></div>`;
          setTimeout(() => alPagar && alPagar(), 1400);
        } catch (e) { toast(e.message, 'x'); $('#pp-zona').innerHTML = `<div class="card flat c"><div class="b">No se completó el pago</div><div class="xs mut" style="margin-top:4px">${esc(e.message)}</div></div>`; } },
      onError: e => { PG.reportar('paypal-error', { message: String(e?.message || e).slice(0, 200) }); toast('PayPal no pudo procesar el pago. Intenta otra vez o usa otra forma de pago.', 'x'); },
    }).render('#pp-btn');
  }).catch(e => { const c = $('#pp-btn'); if (c) c.innerHTML = `<div class="xs c" style="color:var(--bad)">${esc(e.message)}. Usa tarjeta o Yappy.</div>`; });
}
