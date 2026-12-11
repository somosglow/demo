import * as S from './store.js';
import { $, $$, esc, ic, toast, sheet, closeSheet, setBrand, vibrar, wa } from './ui.js';
import qrcode from '../vendor/qrcode.mjs';

/* Panel del aliado (ej.: Diva's Beauty Supply): su link de venta, sus salones, sus comisiones y la guía para vender Glow. */
export function render(el, [cod]) {
  const a0 = S.aliado(cod); if (!a0) { location.hash = '#/'; return; }
  setBrand(null); document.title = a0.nombre + ' · Aliado Glow';
  const key = 'glow.aliado.' + a0.codigo; let tab = 'inicio';
  const qr = u => { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }).replace('<svg ', '<svg style="width:150px;height:150px" '); };

  function login() {
    let pin = '';
    el.innerHTML = `<main class="wrap c" style="padding-top:50px;max-width:420px"><img src="img/glow-logo-dark.png" style="height:30px" alt="Glow"><h1 style="font-size:28px;margin:18px 0 4px">${esc(a0.nombre)}</h1><p class="mut">Aliado oficial de Glow · escribe tu PIN</p>
      <div class="row" id="pins" style="justify-content:center;gap:14px;margin:18px 0">${[0, 1, 2, 3].map(() => '<i style="width:14px;height:14px;border-radius:50%;border:1.5px solid var(--line2);display:block"></i>').join('')}</div>
      <div class="grid g3" style="max-width:280px;margin:0 auto;gap:10px">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => k ? `<button class="btn ghost" style="height:58px;font-size:22px" data-k="${k}">${k}</button>` : '<span></span>').join('')}</div>
      ${a0.demo ? `<p class="xs dim" style="margin-top:16px">Demo: el PIN es ${a0.pin}</p>` : ''}</main>`;
    el.onclick = e => { const k = e.target.closest('[data-k]'); if (!k) return; vibrar(10); pin = k.dataset.k === '⌫' ? pin.slice(0, -1) : (pin + k.dataset.k).slice(0, 4);
      $$('#pins i').forEach((d, i) => d.style.background = i < pin.length ? 'var(--brand)' : '');
      if (pin.length === 4) { if (pin === String(S.aliado(cod).pin)) { sessionStorage.setItem(key, '1'); el.onclick = null; app(); } else { toast('PIN incorrecto', 'x'); pin = ''; setTimeout(() => $$('#pins i').forEach(d => d.style.background = ''), 200); } } };
  }

  function app() {
    const a = S.aliado(cod); const link = S.linkAliado(a); const ref = S.referidos(a.codigo); const cms = S.comisiones(a.codigo);
    const vendidos = ref.filter(t => t.cobro?.instPagada); const pend = cms.filter(c => c.estado === 'pendiente').reduce((x, c) => x + c.monto, 0); const pag = cms.filter(c => c.estado === 'pagada').reduce((x, c) => x + c.monto, 0);
    const prox = (a.bonos || S.BONOS_DEF).find(([m]) => m > vendidos.length);
    const avisos = S.outbox('aliado:' + a.codigo).slice(-6).reverse();
    const msjWa = `Hola 👋 Te recomiendo Glow, la app de citas para salones: tus clientes reservan solos, tienen tarjeta de fidelidad y ves tus ventas desde el celular. Si entras con mi link, tu primer mes es gratis 👉 ${link}`;
    const T = (k, l) => `<button class="${tab === k ? 'on' : ''}" data-t="${k}">${l}</button>`;
    let body = '';
    if (tab === 'inicio') body = `
      <div class="grid g2 in2" style="gap:12px"><div class="kpi"><div class="l">Salones vendidos</div><div class="v">${vendidos.length}</div><div class="xs mut">${ref.length - vendidos.length} registrados sin pagar aún</div></div>
        <div class="kpi"><div class="l">Por cobrar</div><div class="v grad-t">${S.money(pend)}</div><div class="xs mut">${S.money(pag)} ya pagados</div></div></div>
      ${prox ? `<div class="card flat in3" style="margin-top:12px"><div class="row sp"><span class="sm b">Próximo bono: ${S.money(prox[1])}</span><span class="xs mut">${vendidos.length} de ${prox[0]} salones</span></div><div style="height:10px;border-radius:9px;background:var(--line);margin-top:10px;overflow:hidden"><div style="height:100%;width:${Math.min(100, vendidos.length / prox[0] * 100)}%;background:linear-gradient(90deg,var(--brand2),var(--brand))"></div></div></div>` : ''}
      <div class="card flat in3" style="margin-top:12px;text-align:center"><h3 style="margin:0 0 6px">Tu link de venta</h3><p class="xs mut" style="margin:0 0 10px">El salón entra, crea su app y queda como venta tuya. Su primer mes es gratis.</p>${qr(link)}<div class="xs" style="word-break:break-all;margin:8px 0 12px">${esc(link)}</div>
        <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" data-a="copiar">${ic('copy', 15)} Copiar link</button><a class="btn sm" target="_blank" href="${wa('', msjWa)}">${ic('wa', 15)} Enviar por WhatsApp</a></div>
        <p class="xs mut" style="margin-top:10px">O dale tu código al salón: <b>${esc(a.codigo)}</b></p></div>
      ${avisos.length ? `<div class="card flat" style="margin-top:12px"><h3 style="margin:0 0 6px">Avisos</h3>${avisos.map(m => `<div class="li"><div class="g"><div class="xs b">${esc(m.tipo)}</div><div class="xs mut">${esc(m.texto)}</div></div><span class="xs dim">${m.fecha.slice(5, 10)}</span></div>`).join('')}</div>` : ''}`;
    if (tab === 'salones') body = `<div class="card flat in2">${ref.length ? ref.slice().reverse().map(t => { const e = S.estadoCobro(t); return `<div class="li"><div class="g"><div class="sm b">${esc(t.nombre)}</div><div class="xs mut">${esc(t.zona || '')} · registrado ${t.creado.slice(0, 10)}</div></div><span class="pill ${t.cobro?.instPagada ? 'ok' : 'warn'}">${t.cobro?.instPagada ? 'Vendido' : 'Falta pagar'}</span></div>`; }).join('') : '<div class="empty">Cuando un salón cree su app con tu link, aparece aquí.</div>'}</div>
      <h3 style="margin:18px 0 8px">Tus comisiones</h3><div class="card flat">${cms.length ? cms.slice().reverse().map(c => `<div class="li"><div class="g"><div class="sm b">${esc(c.concepto)}</div><div class="xs mut">${c.fecha.slice(0, 10)}${c.pagada ? ' · pagada ' + c.pagada.slice(0, 10) : ''}</div></div><div class="c"><div class="b">${S.money(c.monto)}</div><span class="pill ${c.estado === 'pagada' ? 'ok' : 'warn'}" style="font-size:11px">${c.estado}</span></div></div>`).join('') : '<div class="empty">Aún no hay comisiones.</div>'}</div>`;
    if (tab === 'guia') body = `<div class="col in2" style="gap:12px">
      <div class="card flat"><h3 style="margin:0 0 6px">Qué es Glow, en una frase</h3><p class="sm">Una app para que los salones llenen su agenda y sus clientes vuelvan: los clientes reservan solos, tienen tarjeta de fidelidad, y el dueño ve sus ventas desde el celular.</p></div>
      <div class="card flat"><h3 style="margin:0 0 6px">Cómo venderlo en 4 pasos</h3><div class="sm" style="line-height:1.7">1. Pregunta: «¿Cómo reciben las citas hoy?» Casi siempre: por WhatsApp, a mano.<br>2. Muéstrale en tu celular cómo reserva un cliente en Glow (tarda 10 segundos).<br>3. Cuéntale que tiene ${S.PRUEBA_DIAS} días gratis y que, por venir de ${esc(a.nombre)}, ${esc((a.beneficio || 'su primer mes es gratis').toLowerCase())}.<br>4. Envíale tu link por WhatsApp para que cree su app. Glow lo llama para instalar todo.</div></div>
      <div class="card flat"><h3 style="margin:0 0 6px">Precios</h3>${S.PLANES.map(P => `<div class="stat-line"><span>Plan ${P.k}${P.k === 'Pro' ? ', con asistente de WhatsApp' : ''}</span><b>${S.money(P.p)}/mes</b></div>`).join('')}<div class="stat-line"><span>Instalación (opcional, una vez)</span><b>Gratis, ${S.money(S.INSTALACION.express)} o ${S.money(S.INSTALACION.completa)}</b></div><div class="stat-line"><span>Tu comisión</span><b>${a.pct ?? S.COMISION_PCT}% de la instalación + ${a.pct ?? S.COMISION_PCT}% del primer mes</b></div></div>
      <div class="card flat"><h3 style="margin:0 0 6px">Respuestas rápidas</h3><div class="sm" style="line-height:1.6"><b>«Ya uso WhatsApp.»</b> Glow no lo reemplaza: le quita el trabajo de contestar. El cliente reserva solo y le llega su recordatorio.<br><br><b>«Está caro.»</b> Con que un cliente más vuelva al mes gracias a la tarjeta de fidelidad, ya se pagó.<br><br><b>«No sé usar apps.»</b> Glow lo instala y le enseña a su equipo. Es tan fácil como WhatsApp.<br><br><b>«¿Y si no me gusta?»</b> No hay contrato de permanencia: paga mes a mes.</div></div></div>`;
    el.innerHTML = `<header class="top"><div class="wrap in-top"><img src="img/glow-logo-dark.png" style="height:24px" alt="Glow"><div class="g"><div class="b sm">${esc(a.nombre)}</div><div class="xs mut">Aliado oficial</div></div><button class="ico" data-a="salir" aria-label="Salir">${ic('x', 18)}</button></div></header>
      <main class="wrap" style="padding-bottom:60px"><div class="seg in" style="margin:14px 0">${T('inicio', 'Inicio')}${T('salones', 'Salones y comisiones')}${T('guia', 'Cómo vender')}</div>${body}</main>`;
    el.onclick = e => { const x = e.target.closest('[data-t],[data-a]'); if (!x) return;
      if (x.dataset.t) { tab = x.dataset.t; return app(); }
      if (x.dataset.a === 'copiar') { navigator.clipboard?.writeText(link).then(() => toast('Link copiado ✦'), () => toast(link)); }
      if (x.dataset.a === 'salir') { sessionStorage.removeItem(key); login(); } };
  }
  const off = S.onChange(() => { if (sessionStorage.getItem(key)) app(); });
  sessionStorage.getItem(key) ? app() : login();
  return () => { off(); el.onclick = null; };
}
