/* Glow Plataforma · recorrido automático en tamaño celular (Max).
   Uso (desde la raíz del repo):  node plataforma/pruebas/recorrido.cjs
   Necesita Playwright (npm i -D playwright, o NODE_PATH con el global) y python3 para servir el sitio.
   Todo corre en modo demo (datos de ejemplo en el navegador); no toca la nube. */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const PUERTO = 8790 + Math.floor(Math.random() * 100);
const B = `http://localhost:${PUERTO}/plataforma/`;
const raiz = path.resolve(__dirname, '..', '..');
let ok = 0, mal = 0;
const prueba = (nombre, cond, extra = '') => { if (cond) { ok++; console.log('  ✓', nombre); } else { mal++; console.log('  ✗', nombre, extra); } };

/* Reloj: de noche el local de ejemplo está cerrado y no hay citas que cobrar. Si la hora de Panamá está fuera de 9 a.m.–5 p.m.,
   las pruebas corren con el reloj del navegador en hoy a las 10:30 a.m. (Panamá). RELOJ=2026-12-11T15:00:00-05:00 fija otra hora; RELOJ=real usa la hora real. */
const RELOJ = (() => {
  if (process.env.RELOJ === 'real') return null; if (process.env.RELOJ) return new Date(process.env.RELOJ);
  const pa = new Date(Date.now() - 5 * 3600e3); const h = pa.getUTCHours();
  const domingo = pa.getUTCDay() === 0; if (domingo) pa.setUTCDate(pa.getUTCDate() + 1); // los negocios de ejemplo cierran el domingo: se prueba como si fuera lunes
  if (!domingo && h >= 9 && h < 17) return null;
  return new Date(`${pa.toISOString().slice(0, 10)}T10:30:00-05:00`);
})();
if (RELOJ) console.log(`(reloj del navegador: ${RELOJ.toISOString()} · hora de Panamá ${new Date(RELOJ - 5 * 3600e3).toISOString().slice(11, 16)})`);

/* bypassCSP solo en las pruebas que leen el store desde la página (la CSP real no deja evaluar texto como código). */
async function nueva(br, bypassCSP = false) {
  const ctx = await br.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, bypassCSP });
  if (RELOJ) await ctx.clock.install({ time: RELOJ });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push('JS: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL_CONNECTION_FAILED|ERR_PROXY_CONNECTION_FAILED|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED/.test(m.text())) p.errs.push('consola: ' + m.text().slice(0, 160)); });
  return p;
}
const esperar = (p, ms = 500) => p.waitForTimeout(ms);
const tocar = async (p, sel, n = 0) => { await p.locator(sel).locator('visible=true').nth(n).click({ timeout: 5000 }); await esperar(p); };
const texto = async p => (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
/* Hoja de pago (prototipo, ui.js pagoSheet): paga con tarjeta si está abierta. */
async function pagar(p) { if (!(await p.locator('.sheet [data-mp]:visible').count())) return false; await tocar(p, '.sheet [data-mp="Tarjeta"]'); await tocar(p, '#pt-ok'); await esperar(p, 1600); return true; }
async function pin(p, num) { for (const d of num) { await p.locator('button:visible', { hasText: new RegExp('^' + d + '$') }).first().click(); await esperar(p, 120); } await esperar(p, 900); }
const S = (p, fn, arg) => p.evaluate(async ([src, a]) => { const S = await import('/plataforma/js/store.js'); return (0, eval)(src)(S, a); }, [fn.toString(), arg]);
async function panel(p, sec = '') { await p.goto(B + '#/s/barberia-ejemplo/panel'); await esperar(p, 1000); if (/PIN del dueño/.test(await texto(p))) await pin(p, '1111'); if (sec) { await p.goto(B + '#/s/barberia-ejemplo/panel/' + sec); await esperar(p, 1000); } }

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PUERTO)], { cwd: raiz, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const br = await chromium.launch();
  try {
    console.log('1. Pantallas sin salirse del celular ni errores');
    for (const w of [320, 375]) {
      const p = await nueva(br); await p.setViewportSize({ width: w, height: 740 });
      for (const r of ['#/', '#/guia', '#/s/barberia-ejemplo', '#/s/nails-ejemplo', '#/s/spa-ejemplo', '#/unete/DIVAS', '#/aliado/DIVAS', '#/privacidad']) {
        await p.goto(B + r); await esperar(p, 900);
        const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
        prueba(`${r} cabe en ${w}px`, ancho <= w, `(ancho ${ancho})`);
      }
      prueba(`sin errores de JavaScript/CSP (${w}px)`, !p.errs.length, p.errs.join(' · '));
    }

    console.log('2. Cliente reserva');
    { const p = await nueva(br); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1200);
      await tocar(p, '[data-go]'); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]');
      await tocar(p, '[data-dia]:not(.off)', 1); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      await p.fill('#f-nom', 'Prueba Recorrido (ejemplo)'); await p.fill('#f-tel', '61230000');
      await tocar(p, '[data-a=reservar]'); await esperar(p, 1000);
      const t = await texto(p);
      if (/Abono|Pagar/.test(t)) await pagar(p);
      prueba('la reserva queda confirmada', /confirmada/i.test(await texto(p)));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }

    console.log('3. Caja: cobrar refresca la lista y el total');
    { const p = await nueva(br); await panel(p, 'caja');
      const bid = await p.locator('[data-cob]').locator('visible=true').first().getAttribute('data-cob');
      await tocar(p, '[data-cob]'); await tocar(p, '[data-met=Efectivo]'); await tocar(p, '#c-ok'); await esperar(p, 900);
      prueba('la cita cobrada sale de "Por cobrar"', (await p.locator(`[data-cob="${bid}"]`).count()) === 0);
      prueba('"Cobrado hoy" ya no está en $0', !/Cobrado hoy \| \$0\.00/.test(await texto(p)));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }

    console.log('4. Sellos y premio');
    { const p = await nueva(br, true); await panel(p, 'caja');
      const bid = await p.locator('[data-cob]').locator('visible=true').first().getAttribute('data-cob');
      const cid = await S(p, (S, bid) => { const b = S.bookings(S.tenant('barberia-ejemplo').id).find(x => x.id === bid); S.saveClient({ id: b.cid, sellos: 11 }); return b.cid; }, bid);
      const antes = await S(p, (S, cid) => S.premiosDe(S.tenant('barberia-ejemplo').id, cid).length, cid);
      await tocar(p, '[data-cob]'); await tocar(p, '[data-met=Yappy]'); await tocar(p, '#c-ok');
      const despues = await S(p, (S, cid) => ({ n: S.premiosDe(S.tenant('barberia-ejemplo').id, cid).length, s: S.client(cid).sellos }), cid);
      prueba('al completar la tarjeta se crea un premio y los sellos vuelven a 0', despues.n === antes + 1 && despues.s === 0, JSON.stringify({ antes, despues })); }

    console.log('5. Agenda: no vino y cancelar');
    { const p = await nueva(br, true); await panel(p, 'agenda');
      const futura = await S(p, S => { const t = S.tenant('barberia-ejemplo'); const b = S.bookings(t.id).find(b => b.estado === 'confirmada' && b.inicio > S.iso(new Date(Date.now() + 3600e3)) && b.inicio.startsWith(S.ymd(new Date()))); return b && b.id; });
      if (futura) { await p.locator(`.ev[data-b="${futura}"]`).scrollIntoViewIfNeeded(); await p.locator(`.ev[data-b="${futura}"]`).click(); await esperar(p, 600);
        prueba('"No vino" no aparece en una cita que todavía no empieza', (await p.locator('.sheet [data-x="no-show"]').count()) === 0);
        await tocar(p, '.sheet [data-x="cancelada"]');
        prueba('cancelar pide un segundo toque', (await S(p, (S, id) => S.bookings(S.tenant('barberia-ejemplo').id).find(b => b.id === id).estado, futura)) === 'confirmada');
        await tocar(p, '.sheet [data-x="cancelada"]');
        prueba('con el segundo toque se cancela', (await S(p, (S, id) => S.bookings(S.tenant('barberia-ejemplo').id).find(b => b.id === id).estado, futura)) === 'cancelada');
      } else console.log('  (sin cita futura hoy: se omite)');
      // automatización apagada → no se manda el mensaje de "no vino"
      const r = await S(p, S => { const t = S.tenant('barberia-ejemplo'); const b = S.bookings(t.id).find(b => b.estado === 'confirmada' && b.inicio <= S.iso(new Date())) || S.bookings(t.id).find(b => b.estado === 'confirmada');
        const base = { ...(t.auto || {}) }; S.saveTenant({ id: t.id, auto: { ...base, no_show: { ...(base.no_show || {}), on: false } } });
        const n0 = S.outbox(t.id).length; S.estado(b.id, 'no-show'); return { puede: !S.flujoActivo(S.tenant(t.id), 'no_show'), nuevos: S.outbox(t.id).slice(n0).map(m => m.flujo) }; });
      if (r.puede) prueba('con "No vino" apagado no se envía ese mensaje', !r.nuevos.includes('no_show'), JSON.stringify(r)); }

    console.log('6. Aliado y registro');
    { const p = await nueva(br); await p.goto(B + '#/aliado/DIVAS'); await esperar(p, 900); await pin(p, '4444');
      prueba('panel de aliado abre con el PIN de demo', /Tu link de venta/.test(await texto(p)));
      await p.goto(B + '?nube=0#/unete/DIVAS'); await esperar(p, 900);
      prueba('demo: "Crear mi app" lleva al alta', (await p.locator('a:visible', { hasText: 'Crear mi app' }).getAttribute('href')) === '#/crear'); // desde el 16 dic el salón se registra solo en #/crear
      await p.goto(B + '?nube=1#/unete/DIVAS'); await esperar(p, 3500);
      const h = await p.locator('a:visible', { hasText: /Prefiero preguntar/ }).getAttribute('href').catch(() => '');
      prueba('versión real: el salón escribe a Glow con el código del aliado', /^https:\/\/wa\.me\/50760029723\?text=.*DIVAS/.test(h), h);
      await p.goto(B + '?nube=0#/unete/DIVAS'); await esperar(p, 1200);
      await p.goto(B + '?nube=1#/crear'); await esperar(p, 3000); prueba('registro: Google en un toque o a mano (nombre, WhatsApp, correo y contraseña)', (await p.locator('.btn-prov.google').count()) === 1 && (await p.locator('#ln,#lt,#lc,#lp').count()) === 4); await p.goto(B + '?nube=0#/unete/DIVAS'); await esperar(p, 1200);
      { const of = await p.evaluate(async () => { const S = await import('/plataforma/js/store.js'), { OFICIOS } = await import('/plataforma/js/oficios.js'); const mal = [];
          for (const [k, o] of Object.entries(OFICIOS)) { const t = S.crearNegocio({ nombre: 'Prueba ' + k, tipo: k, equipo: ['Ana'], conFicha: true }); const citas = (o.modo || 'citas') !== 'fidelidad';
            if (S.modoDe(t) !== (o.modo || 'citas') || !!S.services(t.id).length !== citas || S.daSellos(t) !== (o.fid !== false) || !!t.fichas !== !!(o.f && 1) || (o.f && !t.fichas[0].preguntas.length)) mal.push(k); S.borrarNegocio?.(t.id); }
          const t = S.crearNegocio({ nombre: 'Café Prueba', tipo: 'cafeteria', equipo: ['Ana'], fid: { meta: 5, premio: 'Café gratis', regalo: 1 } }); const c = S.abrirTarjeta(t.id, { nombre: 'Luis', tel: '+507 6999-0001' }); const n0 = c.sellos;
          let r; for (let i = 0; i < 4; i++) r = S.sellar(t.id, c.id); const pr = S.premiosDe(t.id, c.id)[0]; const n1 = S.client(c.id).sellos; S.sellar(t.id, c.id); const v = S.visitas(t.id).slice(-1)[0]; S.quitarSello(v.id); const n2 = S.client(c.id).sellos; S.canjearVoucher(t.id, pr.codigo);
          const d = S.crearNegocio({ nombre: 'Dental Prueba', tipo: 'dental', equipo: ['Ana'] });
          return { n: Object.keys(OFICIOS).length, mal, n0, lleno: r.lleno, n1, n2, premio: pr?.titulo, usado: S.premiosDe(t.id, c.id).length, voz: S.voz(d, 'clientes'), slug: t.slug, dslug: d.slug }; });
        prueba('cada tipo de negocio nace con su sistema (' + of.n + ' tipos)', of.n >= 35 && !of.mal.length, of.mal);
        prueba('tarjeta sin citas: regalo, sellos, premio, deshacer y entrega', of.n0 === 1 && of.lleno && of.n1 === 0 && of.n2 === 0 && of.premio === 'Café gratis' && of.usado === 0, of);
        prueba('una clínica tiene pacientes', of.voz === 'Pacientes');
        await p.goto('about:blank'); await p.goto(B + '?nube=0#/s/' + of.slug); await esperar(p, 1500); prueba('una cafetería abre su tarjeta, no una agenda', (await p.locator('main.fi').count()) === 1);
        await p.goto(B + '?nube=0#/unete/DIVAS'); await esperar(p, 1000); }
      prueba('?nube=0 apaga la nube en esa misma carga', (await p.locator('a:visible', { hasText: 'Crear mi app' }).count()) === 1); }

    console.log('7. Asistente IA (Probarlo)');
    { const c5 = await br.newContext({ viewport: { width: 375, height: 740 }, bypassCSP: true }), v = await c5.newPage(), errs = [], pide = []; v.on('pageerror', e => errs.push(e.message)); if (RELOJ) await c5.clock.install({ time: RELOJ });
      await v.addInitScript(() => { window.__dicho = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; }; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], cancel() {}, speak(u) { window.__dicho.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } } });
        const oye = ['quiero un corte mañana', '']; window.webkitSpeechRecognition = window.SpeechRecognition = function () { this.start = () => setTimeout(() => { const t = oye.shift(); if (t) this.onresult({ results: [[{ transcript: t }]] }); this.onend(); }, 60); this.stop = this.abort = () => {}; }; });
      await v.route('**/js/nube.js*', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/export async function idToken\(\) \{[^\n]*/, "export async function idToken() { return 'tok'; }") }); });
      await v.route('**/llamadas/probar', r => { pide.push({ b: r.request().postData(), h: r.request().headers().authorization }); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(pide.filter(x => x.b).length > 1 ? { texto: 'Gracias por llamar.', fin: true } : { texto: 'Tengo a las diez con Carlos. ¿Te queda bien?' }) }); });
      await panel(v, 'asistente'); await v.locator('[data-at="llamadas"]').click(); await esperar(v, 300); await v.locator('[data-a="llamar"]').click(); await esperar(v, 1500); const t1 = await v.locator('#ll-c').innerText();
      if (process.env.FOTO) await v.screenshot({ path: '/tmp/llamada.png' });
      prueba('llamada de prueba: saluda como asistente virtual, escucha y contesta en voz alta', /asistente virtual/.test(t1) && /quiero un corte mañana/.test(t1) && /diez con Carlos/.test(t1) && (await v.evaluate(() => window.__dicho.length)) === 2, t1);
      await v.locator('#ll-i').fill('no, gracias'); await v.locator('#ll-i').press('Enter'); await esperar(v, 700); const p1 = pide.filter(x => x.b), u1 = JSON.parse(p1[1].b);
      prueba('escribir también sirve, manda la charla con la sesión y al final cuelga', u1.msgs.length === 4 && p1[1].h === 'Bearer tok' && /terminada/.test(await v.locator('#ll-e').innerText()) && await v.locator('#ll-m').isDisabled(), p1[1].b);
      const ay = []; await v.route('**/glow/ayuda', r => { if (r.request().postData()) ay.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify({ texto: 'Entra a Servicios y productos. Más en https://somosglowapp.com/crear.' }) }); });
      await v.locator('#ll-x').click(); await v.goto(B + '#/mio'); await esperar(v, 900); await v.locator('[data-ayuda]').click(); await esperar(v, 400); const dichos = await v.evaluate(() => window.__dicho.length); await v.locator('#ll-q [data-q]').first().click(); await esperar(v, 600); const t2 = await v.locator('#ll-c').innerText();
      if (process.env.FOTO) await v.screenshot({ path: '/tmp/ayuda.png' });
      prueba('ayuda de Glow: contesta por escrito, sin hablar sola, y el link se puede tocar', /Servicios y productos/.test(t2) && ay[0]?.donde === 'clientes' && ay[0].voz === false && ay[0].id.length === 32 && await v.locator('#ll-c a[href="https://somosglowapp.com/crear"]').count() === 1 && (await v.evaluate(() => window.__dicho.length)) === dichos, t2);
      await v.locator('#ll-m').click(); await esperar(v, 300); await v.locator('#ll-i').fill('gracias'); await v.locator('#ll-i').press('Enter'); await esperar(v, 700); prueba('al tocar Llamar sigue la misma conversación con voz', ay.at(-1).voz === true && ay.at(-1).id === ay[0].id && (await v.evaluate(() => window.__dicho.length)) > dichos, JSON.stringify(ay));
      prueba('llamada sin errores', !errs.length, errs.join(' · ')); await c5.close(); }
    { const p = await nueva(br); await panel(p, 'asistente');
      const decir = async m => { await p.fill('#ia-in', m); await p.press('#ia-in', 'Enter'); await esperar(p, 1400); const t = await texto(p); return t.slice(t.lastIndexOf(m)); };
      await decir('Hola'); await decir('quiero un corte clásico mañana en la tarde'); await decir('1');
      let r = await decir('Prueba Asistente'); if (/WhatsApp/.test(r) && !/Lo agendo/.test(r)) r = await decir('61239999');
      prueba('pide confirmar', /Lo agendo/.test(r), r.slice(0, 120));
      r = await decir('cancelar');
      prueba('«cancelar» al confirmar no vuelve a ofrecer horas', /no agendé nada/.test(r) && !/Cuál te sirve/.test(r), r.slice(0, 160));
      await decir('quiero un corte mañana'); await decir('2'); r = await decir('sí');
      prueba('agenda la cita', /quedó agendada/.test(r), r.slice(0, 120));
      r = await decir('quiero cambiar mi cita'); prueba('cambiar: pregunta el día', /movemos/.test(r));
      await decir('el viernes'); await decir('1'); r = await decir('sí'); prueba('cambiar: queda agendada', /quedó agendada/.test(r));
      r = await decir('quiero cancelar mi cita'); prueba('cancelar: pide confirmación', /Seguro/.test(r));
      r = await decir('sí'); prueba('cancelar: queda cancelada', /cancelada/.test(r));
      r = await decir('quiero hablar con una persona'); prueba('pasa a una persona', /persona del equipo/.test(r));
      await decir('hola?');
      prueba('sin errores (también al escribir después de pasar a persona)', !p.errs.length, p.errs.join(' · ')); }

    console.log('8. Cliente de confianza sin depósito');
    { const p = await nueva(br, true); await p.goto(B + '#/s/spa-ejemplo'); await esperar(p, 1200);
      const r = await S(p, S => { const t = S.tenant('spa-ejemplo'); if (!t.deposito?.activo) return null; const c = S.clients(t.id).find(c => { const bs = S.bookings(t.id).filter(b => b.cid === c.id); return bs.filter(b => b.estado === 'completada').length >= 3 && !bs.some(b => b.estado === 'no-show'); });
        const nuevo = S.abonoPara(t, 100, '+507 6999-0001')?.monto || 0; return { conf: c ? (S.abonoPara(t, 100, c.tel)?.monto || 0) : 'sin cliente', nuevo }; });
      if (r) { prueba('cliente nuevo paga depósito', r.nuevo > 0, JSON.stringify(r)); prueba('cliente frecuente (3+ visitas, sin "no vino") no paga depósito', r.conf === 0, JSON.stringify(r)); }
      const real = await S(p, S => { const t = S.tenant('spa-ejemplo'); const sinPasarela = S.abonoPara({ ...t, demo: false }, 100, '+507 6999-0001')?.monto || 0; const conPasarela = S.abonoPara({ ...t, demo: false, pagos: { enLinea: true } }, 100, '+507 6999-0001')?.monto || 0; return { sinPasarela, conPasarela }; });
      prueba('negocio real sin pasarela: no se simula el depósito (la caja no descuenta plata que no entró)', real.sinPasarela === 0 && real.conPasarela > 0, JSON.stringify(real)); }

    console.log('9. Panel en 320 px (Max, 9 dic)');
    { const p = await nueva(br); await p.setViewportSize({ width: 320, height: 700 }); await panel(p);
      for (const sec of ['inicio', 'vivo', 'agenda', 'caja', 'clientes', 'mensajes', 'asistente', 'ajustes']) {
        await p.goto(B + '#/s/barberia-ejemplo/panel/' + sec); await esperar(p, 900);
        const ancho = await p.evaluate(() => document.documentElement.scrollWidth); prueba(`panel/${sec} cabe en 320px`, ancho <= 320, `(ancho ${ancho})`); }
      const mas = await p.locator('.mobnav button', { hasText: 'Más' }).boundingBox();
      prueba('el botón "Más" de la barra se ve completo', mas && mas.x >= 0 && mas.x + mas.width <= 320, JSON.stringify(mas)); }

    console.log('9b. Pregúntale a Glow (buscador del panel)');
    { const p = await nueva(br, true); await panel(p); await tocar(p, '.bq-b'); const res = async q => { await p.fill('#bq', q); await esperar(p, 200); return p.locator('#bq-r').innerText(); };
      const real = await S(p, S => { const t = S.tenant('barberia-ejemplo'), a = S.ymd(S.addDays(new Date(), -1)); return S.money(S.sales(t.id).filter(v => v.fecha.startsWith(a)).reduce((x, v) => x + v.cobrado, 0)); });
      const ay = await res('¿Cuánto vendí ayer?'); prueba('la venta de ayer es la real', ay.startsWith(real), ay.slice(0, 80) + ' / ' + real);
      const nom = await S(p, S => S.clients(S.tenant('barberia-ejemplo').id)[3].nombre); prueba('encuentra un cliente por nombre', (await res(nom)).includes(nom));
      await res('espacio mañana'); await p.keyboard.press('Enter'); await esperar(p, 400); const dia = await p.locator('#n-d').inputValue().catch(() => ''), abre = await S(p, S => S.horasDia(S.tenant('barberia-ejemplo'), S.addDays(new Date(), 1)).length > 0); prueba('un espacio libre abre la cita con ese día', !abre || dia === await S(p, S => S.ymd(S.addDays(new Date(), 1))), dia);
      prueba('buscador sin errores', !p.errs.length, p.errs.join(' ')); }

    console.log('9c. Guardado y segunda visita');
    { const p = await nueva(br, true); await panel(p); await S(p, S => { const t = S.tenant('barberia-ejemplo'); S.guardar('clients', { id: 'c-guardado', tid: t.id, nombre: 'Guardado Rápido', tel: '+507 6000-1111', sellos: 0 }); }); await p.reload(); await esperar(p, 900);
      prueba('salir justo después de guardar no pierde el cambio', await S(p, S => !!S.client('c-guardado'))); }

    { const p = await nueva(br, true); await p.goto(B); await esperar(p, 900);
      prueba('un negocio real gana sobre un ejemplo con el mismo enlace', await S(p, S => { S._remoto('tenants', [{ id: 'real-1', slug: 'wanda-coronado', nombre: 'Real' }]); return S.tenant('wanda-coronado').id === 'real-1' && !!S.tenant('barberia-ejemplo').demo; })); }

    { const p = await nueva(br, true); await p.context().grantPermissions(['geolocation']); await p.context().setGeolocation({ latitude: 8.98765, longitude: -79.51234, accuracy: 12 }); await p.goto(B); await esperar(p, 900);
      const slug = await S(p, S => { const t = S.crearNegocio({ nombre: 'Local Nuevo', tipo: 'barberia', zona: 'San Francisco, Panamá', color: '#FF7A59', color2: '#FFB547', equipo: ['Ana'], plan: 'Básico' }); sessionStorage.setItem('glow.dueno.' + t.id, 1); return t.slug; });
      const inv = await S(p, (S, g) => { const t = S.tenant(g); return S.products(t.id).length + S.packages(t.id).filter(k => k.activo).length + S.coupons(t.id).filter(k => k.activo).length + t.membresias.filter(m => m.activa).length + t.extras.length; }, slug); prueba('negocio nuevo no vende nada que el dueño no puso', inv === 0, String(inv));
      await p.goto(B + '#/s/' + slug); await esperar(p, 1000); prueba('negocio nuevo sin ubicación exacta: no manda Waze a un punto inventado', !(await p.locator('a[href*="waze.com/ul?ll"]').count()));
      await p.goto(B + '#/s/' + slug + '/panel/ajustes'); await esperar(p, 1000); await tocar(p, '[data-a=ubicar]'); await esperar(p, 600);
      await p.goto(B + '#/s/' + slug); await esperar(p, 1000); prueba('con la ubicación guardada, Waze lleva a la puerta', !!(await p.locator('a[href*="ll=8.98765,-79.51234"]').count()), p.errs.join(' ')); }

    { const p = await nueva(br, true); await panel(p); const id = await S(p, S => { const t = S.tenant('barberia-ejemplo'); const b = { id: 'b-sinpro', tid: t.id, cid: 'no-existe', items: [S.services(t.id)[0].id], extras: [], staffId: '', inicio: S.iso(new Date()), dur: 30, total: 20, estado: 'confirmada', origen: 'app anterior', codigo: 'MX', creado: S.iso(new Date()), pago: { deposito: 0, pagado: 0 } }; S.guardar('bookings', b); S.guardar('tenants', { id: t.id, impuesto: { nombre: 'ITBMS', tasa: 0 } }); S.usarPais(S.tenant(t.id)); return b.id; });
      await p.goto(B + '#/s/barberia-ejemplo/panel/caja'); await esperar(p, 900); prueba('sin impuesto aparte, la caja cobra el precio final', (await p.locator(`[data-cob="${id}"]`).innerText()) === '$20');
      await tocar(p, `[data-cob="${id}"]`); await tocar(p, '#c-ok'); await esperar(p, 600); prueba('una cita copiada sin profesional se puede cobrar', await S(p, (S, i) => S.booking(i).estado === 'completada', id) && !p.errs.length, p.errs.join(' ')); }

    console.log('10. Cambiar la hora de una cita (Mis citas)');
    for (const slug of ['barberia-ejemplo', 'spa-ejemplo']) {
      const p = await nueva(br, true); await p.goto(B + '#/s/' + slug); await esperar(p, 1200);
      /* abono obligatorio en el spa, para probar que no se cobra dos veces */
      await S(p, (S, slug) => { const t = S.tenant(slug); if (t.deposito?.activo) S.saveTenant({ id: t.id, deposito: { ...t.deposito, modo: 'obligatorio' } }); }, slug);
      await p.goto(B + '#/s/' + slug); await esperar(p, 1000);
      await tocar(p, '[data-go]'); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]');
      await tocar(p, '[data-dia]:not(.off)', 1); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      await p.fill('#f-nom', 'Cambio Prueba (ejemplo)'); await p.fill('#f-tel', '61237777'); await tocar(p, '[data-a=reservar]');
      await pagar(p);
      const b1 = await S(p, (S, slug) => { const t = S.tenant(slug); const c = S.clients(t.id).find(c => /Cambio Prueba/.test(c.nombre)); return S.bookings(t.id).find(b => b.cid === c.id && b.estado === 'confirmada'); }, slug);
      const cambiarA = async (dia) => { await p.goto(B + '#/s/' + slug); await esperar(p, 1000); await tocar(p, '[data-a=mis]'); await tocar(p, `[data-reag="${b1.id}"]`); await tocar(p, '[data-dia]:not(.off)', dia); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]'); };
      await p.goto(B + '#/s/' + slug); await esperar(p, 1000); await tocar(p, '[data-a=mis]'); await tocar(p, `[data-reag="${b1.id}"]`); const dSel = await p.locator('[data-dia]:not(.off)').locator('visible=true').nth(2).getAttribute('data-dia'); await tocar(p, '[data-dia]:not(.off)', 2); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      prueba(`${slug}: al cambiar no vuelve a cobrar el depósito ya pagado`, !/Pagar \$/.test(await texto(p)));
      /* mientras el cliente confirma, otra persona ocupa todas las horas de ese día */
      await S(p, (S, [b, d]) => { const t = S.tenant(b.tid); const f = S.parse(d + 'T00:00'); let n = 0; for (const s of S.slots(t.id, b.items, b.staffId, f)) { try { S.crearCita(t.id, { items: b.items, staffId: b.staffId, inicio: S.ymd(f) + 'T' + s.hora, cliente: { nombre: 'Ocupa (ejemplo)', tel: '+507 610000' + (n++ % 100) }, origen: 'panel' }); } catch (e) {} } }, [b1, dSel]);
      await tocar(p, '[data-a=reservar]'); await pagar(p);
      prueba(`${slug}: si la hora nueva se ocupó, la cita original sigue en pie`, (await S(p, (S, id) => S.booking(id).estado, b1.id)) === 'confirmada');
      await cambiarA(4); await tocar(p, '[data-a=reservar]'); await pagar(p);
      const r = await S(p, (S, b) => { const n = S.bookings(b.tid).find(x => x.reagendada === b.id); return { vieja: S.booking(b.id).estado, nueva: n && n.estado, pagado: n && n.pago.pagado, antes: b.pago.pagado }; }, b1);
      prueba(`${slug}: cambio hecho: la vieja se cancela y la nueva hereda el depósito`, r.vieja === 'cancelada' && r.nueva === 'confirmada' && r.pagado === r.antes, JSON.stringify(r));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }

    console.log('11. Ventana para cambiar/cancelar (4 h antes por defecto)');
    { const p = await nueva(br, true); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1200);
      const bid = await S(p, S => { const t = S.tenant('barberia-ejemplo'); const c = S.upsertClient(t.id, { nombre: 'Ventana Prueba (ejemplo)', tel: '+507 61236666' });
        const b = S.saveBooking({ id: S.uid('b'), tid: t.id, cid: c.id, items: [S.services(t.id)[0].id], staffId: S.staff(t.id)[0].id, inicio: S.iso(new Date(Date.now() + 2 * 3600e3)), dur: 30, total: 10, estado: 'confirmada', origen: 'app', pago: { deposito: 0, pagado: 0, metodo: '' }, codigo: 'EJ-VENT', avisos: {} });
        localStorage.setItem('glow.yo.' + t.id, JSON.stringify({ nombre: c.nombre, tel: c.tel, telLocal: '61236666', pais: '507' })); return b.id; });
      const yoKey = await p.evaluate(() => Object.keys(localStorage).filter(k => /yo/.test(k)));
      await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1000); await tocar(p, '[data-a=mis]');
      const tieneMis = /Ventana|EJ-VENT|Próximas/.test(await texto(p));
      prueba('Mis citas: a 2 h de la cita no salen "Cambiar" ni "Cancelar"', tieneMis && (await p.locator(`[data-can="${bid}"]`).count()) === 0 && (await p.locator('[data-ventana]').count()) > 0, String(yoKey));
      const r = await p.evaluate(async () => { const A = await import('/plataforma/js/agente.js'); const S = await import('/plataforma/js/store.js'); const t = S.tenant('barberia-ejemplo'); S.saveTenant({ id: t.id, plan: 'Pro', asistente: { ...(t.asistente || {}), activo: true } });
        return A.responder(t.id, 'whatsapp', { tel: '+507 61236666', nombre: 'Ventana Prueba (ejemplo)' }, 'quiero cancelar mi cita').respuestas.join(' '); });
      prueba('asistente: dentro de la ventana no cancela y pasa a una persona', /menos de 4 h/.test(r) && /persona del equipo/.test(r), r.slice(0, 200));
      prueba('la cita sigue confirmada', (await S(p, (S, id) => S.booking(id).estado, bid)) === 'confirmada'); }

    console.log('12. Planes: cada plan muestra solo lo suyo (Max, 11 dic)');
    { const p = await nueva(br, true); await panel(p);
      const plan = pl => S(p, (S, pl) => { const t = S.tenant('barberia-ejemplo'); S.saveTenant({ id: t.id, plan: pl }); }, pl);
      const ver = async sec => { await p.goto(B + '#/s/barberia-ejemplo/panel/' + sec); await esperar(p, 800); return texto(p); };
      await plan('Personal');
      for (const sec of ['caja', 'fila', 'promos', 'marketing', 'reportes']) { const t = await ver(sec); prueba(`Personal: ${sec} muestra el aviso del plan, no un error`, /Tu plan Personal no lo incluye/.test(t) && /Ver mi plan y cambiarlo/.test(t)); }
      prueba('Personal: asistente IA muestra "Plan Pro"', /Plan Pro/.test(await ver('asistente')));
      for (const r of ['recepcion', 'equipo', 'tv']) { await p.goto(B + '#/s/barberia-ejemplo/' + r); await esperar(p, 800); prueba(`Personal: /${r} dice qué plan lo tiene`, /Plan Básico/.test(await texto(p))); }
      await plan('Básico');
      prueba('Básico: la caja abre', !/no lo incluye/.test(await ver('caja')));
      prueba('Básico: reportes piden Pro', /Tu plan Básico no lo incluye/.test(await ver('reportes')));
      await plan('Pro');
      prueba('Pro: reportes abren', !/no lo incluye/.test(await ver('reportes')));
      prueba('sin errores', !p.errs.length, p.errs.join(' · '));

      /* Personal no tiene promociones: no se muestran ni se aplican (el dueño no las puede apagar desde su panel) */
      await plan('Personal');
      const r = await S(p, S => { const t = S.tenant('barberia-ejemplo'); const of = S.offers(t.id).find(o => o.activa && o.servicios?.length); const cp = S.coupons(t.id).find(c => c.activo && !/^AMIGO-/.test(c.codigo));
        const q = S.cotizar(t.id, { items: [of.servicios[0]], staffId: S.staff(t.id)[0].id, cupon: cp ? cp.codigo : '' }); return { desc: q.descuento, cupon: cp ? !!S.cuponValido(t.id, cp.codigo) : 'sin cupón' }; });
      prueba('Personal: ofertas y cupones no se aplican', r.desc === 0 && r.cupon !== true, JSON.stringify(r));
      await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1000);
      prueba('Personal: la app del cliente no muestra "Ofertas"', !/\| Ofertas \|/.test(await texto(p)));
      await plan('Pro');

      /* oferta de los martes: solo en citas de martes */
      const m = await S(p, S => { const t = S.tenant('barberia-ejemplo'); const sv = S.services(t.id)[0]; const o = S.guardar('offers', { tid: t.id, titulo: 'Martes (ejemplo)', desc: '', tipo: 'pct', valor: 50, servicios: [sv.id], dias: [2], vence: '', activa: true });
        let mar = new Date(); while (mar.getDay() !== 2) mar = S.addDays(mar, 1); const mie = S.addDays(mar, 1); const st = S.staff(t.id)[0].id;
        const r = { martes: S.cotizar(t.id, { items: [sv.id], staffId: st, fecha: S.ymd(mar) + 'T10:00' }).descuento, miercoles: S.cotizar(t.id, { items: [sv.id], staffId: st, fecha: S.ymd(mie) + 'T10:00' }).descuento, txt: S.diasOferta(S.offers(t.id).find(x => x.titulo === 'Martes (ejemplo)')) };
        S.offers(t.id).filter(x => x.titulo === 'Martes (ejemplo)').forEach(x => S.guardar('offers', { id: x.id, borrado: true })); return r; });
      prueba('oferta de martes: descuenta el martes y no el miércoles', m.martes > 0 && m.miercoles === 0 && m.txt === 'Solo mar', JSON.stringify(m));

      /* bajar de plan con más profesionales de los que incluye: aviso claro, no cambia */
      await p.goto(B + '#/s/barberia-ejemplo/panel/plan'); await esperar(p, 900);
      await tocar(p, '[data-plan2="Personal"]'); await esperar(p, 300);
      prueba('bajar a Personal con 3 profesionales: no cambia y explica por qué', (await S(p, S => S.tenant('barberia-ejemplo').plan)) === 'Pro' && /incluye hasta 1 profesional y tienes 3/.test(await texto(p)));
      await tocar(p, '[data-plan2="Business"]'); await tocar(p, '[data-plan2="Business"]');
      prueba('subir a Business sí cambia (con segundo toque)', (await S(p, S => S.tenant('barberia-ejemplo').plan)) === 'Business');
      await plan('Pro'); }

    console.log('13. Panel Glow: alta con plan e instalación');
    { const p = await nueva(br, true); await p.goto(B + '#/glow/nuevo'); await esperar(p, 1200);
      if (/PIN|Clave/i.test(await texto(p)) && !(await p.locator('#d-n').count())) await pin(p, '9999');
      await p.goto(B + '#/glow/nuevo'); await esperar(p, 1000);
      if (await p.locator('#d-n').count()) { /* registro nuevo (16 dic): 5 pasos, equipo con contador, sin instalación */
        await p.fill('#d-n', 'Barbería Alta Prueba (ejemplo)'); await tocar(p, '[data-a=sig]'); await tocar(p, '[data-a=sig]'); await tocar(p, '[data-a=sig]');
        await tocar(p, '[data-a="eq+"]'); await tocar(p, '[data-a="eq+"]'); await tocar(p, '[data-plan="Personal"]'); await tocar(p, '[data-a=sig]');
        prueba('alta: Personal con 3 personas sube solo a Básico y no sigue', (await p.locator('[data-plan="Básico"].on, [data-plan="Básico"][aria-pressed=true]').count()) >= 1 || /te toca el plan Básico/.test(await texto(p)), (await texto(p)).slice(0, 200));
        await tocar(p, '[data-a=sig]'); await tocar(p, '[data-a=sig]'); await esperar(p, 800);
        const t = await S(p, S => { const t = S.tenants().find(x => /Alta Prueba/.test(x.nombre)); return t && { plan: t.plan, pros: S.staff(t.id).length }; });
        prueba('alta: queda creado en Básico con 3 profesionales', t && t.plan === 'Básico' && t.pros === 3, JSON.stringify(t));
        prueba('alta: la fecha del primer cobro se lee como fecha, no 2027-01-02', !/\d{4}-\d{2}-\d{2}/.test(await texto(p)), (await texto(p)).slice(0, 300));
      } else console.log('  (no se pudo abrir el alta: se omite)', (await texto(p)).slice(0, 120));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }

    console.log('14. Uñas: diseño del catálogo + foto de referencia');
    { const p = await nueva(br, true); await p.goto(B + '#/s/nails-ejemplo'); await esperar(p, 1200);
      await tocar(p, '[data-dz]'); await tocar(p, '.sheet [data-dzok]'); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]');
      await tocar(p, '[data-dia]:not(.off)', 1); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
      await p.setInputFiles('#f-ref', { name: 'ref.png', mimeType: 'image/png', buffer: png }); await esperar(p, 1200);
      await tocar(p, '[data-forma]:not(.on)', 1); await tocar(p, '[data-largo]:not(.on)', 1);
      await p.fill('#f-nom', 'Uñas Prueba (ejemplo)'); await p.fill('#f-tel', '61234444'); await tocar(p, '[data-a=reservar]'); await pagar(p);
      const b = await S(p, S => { const t = S.tenant('nails-ejemplo'); const c = S.clients(t.id).find(c => /Uñas Prueba/.test(c.nombre)); const b = c && S.bookings(t.id).find(b => b.cid === c.id); return b && { dz: b.diseno?.nombre, foto: /^data:image\/jpeg/.test(b.referencia?.foto || ''), forma: b.referencia?.forma, largo: b.referencia?.largo }; });
      prueba('la cita guarda el diseño, la foto, la forma y el largo', b && b.dz && b.foto && b.forma && b.largo, JSON.stringify(b));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }

    console.log('15. Cambiar la hora conserva diseño, foto, domicilio y ficha firmada (Max, 21 dic)');
    { const p = await nueva(br, true); await p.goto(B + '#/s/nails-ejemplo'); await esperar(p, 1200);
      await tocar(p, '[data-dz]'); await tocar(p, '.sheet [data-dzok]'); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]');
      await tocar(p, '[data-dia]:not(.off)', 1); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
      await p.setInputFiles('#f-ref', { name: 'ref.png', mimeType: 'image/png', buffer: png }); await esperar(p, 1200);
      await tocar(p, '[data-forma]:not(.on)', 1);
      await p.fill('#f-nom', 'Uñas Cambio (ejemplo)'); await p.fill('#f-tel', '61234445'); await tocar(p, '[data-a=reservar]'); await pagar(p);
      const b1 = await S(p, S => { const t = S.tenant('nails-ejemplo'); const c = S.clients(t.id).find(c => /Uñas Cambio/.test(c.nombre)); return S.bookings(t.id).find(b => b.cid === c.id); });
      await p.goto(B + '#/s/nails-ejemplo'); await esperar(p, 1000); await tocar(p, '[data-a=mis]'); await tocar(p, `[data-reag="${b1.id}"]`);
      await tocar(p, '[data-dia]:not(.off)', 3); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      prueba('uñas: al cambiar, dice qué cita cambia y el diseño sigue en el total', /Cambias tu cita del/.test(await texto(p)) && /Diseño: .*Total/.test(await texto(p)), (await texto(p)).slice(0, 300));
      await tocar(p, '[data-a=reservar]'); await pagar(p);
      const r = await S(p, (S, b) => { const n = S.bookings(b.tid).find(x => x.reagendada === b.id); return n && { dz: n.diseno?.id, foto: !!n.referencia?.foto, forma: n.referencia?.forma, bruto: n.bruto, dur: n.dur }; }, b1);
      prueba('uñas: la cita nueva conserva diseño, foto, forma, precio y minutos', r && r.dz === b1.diseno.id && r.foto && r.forma === b1.referencia.forma && r.bruto === b1.bruto && r.dur === b1.dur, JSON.stringify([r, b1.diseno, b1.referencia?.forma, b1.bruto, b1.dur]));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    { const p = await nueva(br, true); await p.goto(B + '#/s/spa-ejemplo'); await esperar(p, 1200);
      await S(p, S => { const t = S.tenant('spa-ejemplo'); const pl = Object.values(S.PLANTILLAS_FICHA)[0];
        S.guardar('tenants', { id: t.id, fichas: [{ id: 'f-ej', nombre: pl.nombre, preguntas: pl.preguntas.map(([texto, tipo]) => ({ texto, tipo })), consentimiento: pl.consentimiento || 'Acepto (ejemplo)' }], domicilio: { activo: true, zonas: [{ nombre: 'Zona Ejemplo', recargo: 5, traslado: 0 }] } }); });
      await p.goto(B + '#/s/spa-ejemplo'); await esperar(p, 1200);
      await tocar(p, '[data-go]'); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]');
      await tocar(p, '[data-dia]:not(.off)', 1); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      await p.locator('text=A domicilio').first().click(); await esperar(p, 600);
      await p.fill('#f-dir', 'Calle de ejemplo 123, casa 4');
      for (const r of await p.locator('input[type=radio][value=No]').all()) await r.check();
      await p.locator('#fi-firma').scrollIntoViewIfNeeded(); await esperar(p, 300); const cv = await p.locator('#fi-firma').boundingBox(); await p.mouse.move(cv.x + 20, cv.y + 20); await p.mouse.down(); for (let i = 1; i < 12; i++) await p.mouse.move(cv.x + 20 + i * 15, cv.y + 20 + (i % 3) * 12); await p.mouse.up(); await esperar(p, 300);
      await p.check('#fi-ok');
      await p.fill('#f-nom', 'Ficha Cambio (ejemplo)'); await p.fill('#f-tel', '61234446'); await tocar(p, '[data-a=reservar]'); await esperar(p, 600); await pagar(p);
      const b1 = await S(p, S => { const t = S.tenant('spa-ejemplo'); const c = S.clients(t.id).find(c => /Ficha Cambio/.test(c.nombre)); return c && S.bookings(t.id).find(b => b.cid === c.id); });
      prueba('spa: la cita guarda domicilio y ficha firmada', b1 && b1.domicilio?.direccion && b1.ficha?.firma, b1 ? JSON.stringify({ dom: b1.domicilio, ficha: !!b1.ficha }) : (await texto(p)).slice(0, 1600));
      if (b1) { await p.goto(B + '#/s/spa-ejemplo'); await esperar(p, 1000); await tocar(p, '[data-a=mis]'); await tocar(p, `[data-reag="${b1.id}"]`);
        await tocar(p, '[data-dia]:not(.off)', 3); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
        prueba('spa: al cambiar no pide firmar otra vez', !(await p.locator('#fi-firma').count()));
        await tocar(p, '[data-a=reservar]'); await pagar(p);
        const r = await S(p, (S, b) => { const n = S.bookings(b.tid).find(x => x.reagendada === b.id); return n && { dir: n.domicilio?.direccion, firma: !!n.ficha?.firma, bruto: n.bruto, vieja: S.booking(b.id).estado }; }, b1);
        prueba('spa: la cita nueva conserva domicilio (con recargo) y la ficha', r && r.dir === b1.domicilio.direccion && r.firma && r.bruto === b1.bruto && r.vieja === 'cancelada', JSON.stringify(r)); }
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('16. Abrir la cita del link en otro celular (23 dic)');
    { const p = await nueva(br, true); const pedidos = []; const hoy = new Date(Date.now() + 3 * 864e5), F = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`; let cita = null;
      await p.route('**/citas/mia', async r => { const m = r.request().method(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: h }); const d = r.request().postDataJSON(); pedidos.push(d.accion);
        if (d.accion === 'confirmar') cita.confirmo = 'x'; if (d.accion === 'cancelar') cita.estado = 'cancelada'; if (d.accion === 'mover') Object.assign(cita, { inicio: d.inicio, staffId: d.staffId }); return r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify({ ok: true, nombre: 'Ana', cita }) }); });
      await p.goto(B + '#/s/nails-ejemplo'); await esperar(p, 1000);
      cita = await S(p, (S, F) => { const t = S.tenant('nails-ejemplo'); S._remoto('tenants', [{ ...t, demo: false }]); const s = S.services(t.id)[0], m = S.staff(t.id).find(m => S.puede(m, [s.id])); return { id: 'bLink1', tid: t.id, cid: 'cX', codigo: 'NA-LK01', inicio: F + 'T10:00', dur: s.dur, estado: 'confirmada', staffId: m.id, items: [s.id], extras: [], sucursal: 'principal', confirmo: '', pago: {} }; }, F);
      const abre = async q => { await p.goto('about:blank'); await p.goto(B + '#/s/nails-ejemplo?' + q); await esperar(p, 1500); };
      await abre('confirmar=NA-LK01&b=bLink1'); prueba('el link de confirmar abre el pase y la confirma en el servidor', pedidos.includes('confirmar') && /NA-LK01/.test(await p.locator('.sheet').innerText().catch(() => '')), pedidos.join());
      await abre('cita=NA-LK01&b=bLink1'); prueba('el pase trae Cambiar hora y Cancelar', await p.locator('#ps-cam').count() && await p.locator('#ps-can').count());
      await p.evaluate(() => document.querySelector('.sheet-bg,.sheet')?.remove()); await p.goto('about:blank'); await p.goto(B + '#/s/nails-ejemplo'); await esperar(p, 1300); await S(p, S => { const t = S.tenant('nails-ejemplo'); S._remoto('tenants', [{ ...t, demo: false }]); }); await esperar(p, 500);
      { const tx = await texto(p); prueba('al volver a la página, su cita sale de primero y no le ofrece reservar de nuevo', /Ya tienes cita/.test(tx) && !(await p.locator('.xp').count()), tx.slice(0, 300)); if (process.env.FOTO) await p.screenshot({ path: '/tmp/lk1.png' }); }
      await abre('cita=NA-LK01&b=bLink1');
      await tocar(p, '#ps-cam'); await tocar(p, '[data-dia]:not(.off)', 5); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]'); await tocar(p, '#mv-ok'); await esperar(p, 900);
      prueba('cambia la hora sin volver a escribir los datos', pedidos.includes('mover') && !cita.inicio.startsWith(F) && /NA-LK01/.test(await p.locator('.sheet').innerText().catch(() => '')), JSON.stringify(cita));
      await p.locator('#ps-can').click(); await esperar(p, 500); await p.locator('#ps-can').click(); await esperar(p, 800); prueba('cancela con dos toques', pedidos.includes('cancelar') && cita.estado === 'cancelada', pedidos.join());
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    { const p = await nueva(br, true); await p.route('**/citas/mia', r => r.abort()); await p.goto(B + '#/s/nails-ejemplo'); await esperar(p, 1000); await S(p, S => { const t = S.tenant('nails-ejemplo'); S._remoto('tenants', [{ ...t, demo: false }]); }); await p.goto('about:blank'); await p.goto(B + '#/s/nails-ejemplo?cita=NA-XX99&b=bOtro1'); await esperar(p, 1800); const tx = await p.locator('.sheet').innerText().catch(() => ''); prueba('si no puede abrir la cita lo dice claro y deja reintentar', /No pudimos abrir tu cita/.test(tx) && !/fetch/i.test(tx) && (await p.locator('#ac-re').count()) === 1, tx); }
    console.log('17. Membresías del negocio (24 dic)');
    { const p = await nueva(br, true); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 900);
      const d = await S(p, S => { const t = S.tenant('barberia-ejemplo'); S.saveTenant({ id: t.id, plan: 'Pro', club: false }); const s = S.services(t.id)[0], s2 = S.services(t.id)[1], m = S.staff(t.id)[0]; const mb = { ...t.membresias[0], activa: true, precio: 30, usos: 2, desc: 10, servicios: [s.id] };
        S.saveTenant({ id: t.id, membresias: [mb, ...t.membresias.slice(1)] }); const c = S.guardar('clients', { tid: t.id, nombre: 'Socio Prueba', tel: '+507 6999-0000', sellos: 0, premios: 0, creado: S.iso(new Date()) });
        const cita = items => S.saveBooking({ id: S.uid('b'), tid: t.id, cid: c.id, items, staffId: m.id, inicio: S.iso(new Date()), dur: 30, total: items.reduce((a, i) => a + S.precio(i, m.id), 0), estado: 'en curso', origen: 'panel', codigo: 'X1', pago: { pagado: 0 }, creado: S.iso(new Date()) });
        const r = { tid: t.id, cid: c.id, p1: S.precio(s.id, m.id), p2: S.precio(s2.id, m.id), pin: S.staff(t.id)[0].pin, antes: S.conMembresia(cita([s.id])) }; S.activarMembresia(t.id, { cid: c.id, mid: mb.id, metodo: 'Yappy' });
        r.vence = S.client(c.id).membresiaVence; r.esp = S.unMes(S.ymd(new Date())); r.venta = S.sales(t.id).slice(-1)[0].concepto; const b = cita([s.id, s2.id]); r.b = b.id; r.x = S.conMembresia(b); r.mes31 = [S.unMes('2027-01-31'), S.unMes('2026-12-15')]; return r; });
      prueba('sin membresía no hay beneficio', !d.antes); prueba('activar deja un mes pagado y la venta en caja', d.vence === d.esp && /Membres/.test(d.venta), JSON.stringify(d)); prueba('vence bien en meses cortos', d.mes31.join() === '2027-02-28,2027-01-15', d.mes31.join());
      prueba('cubre el servicio incluido y descuenta en el resto', d.x.cubre === d.p1 && d.x.desc === +(d.p2 * .1).toFixed(2), JSON.stringify(d.x));
      const v = await S(p, (S, d) => { S.cobrar(d.b, { metodo: 'Efectivo', membresia: true }); const v = S.sales(d.tid).find(x => x.bid === d.b); return { sub: v.sub, cub: v.cubierto, base: S.baseCom(v), quedan: S.socio(S.client(d.cid)).quedan }; }, d);
      prueba('al cobrar gasta una visita y el profesional no pierde comisión', v.cub === d.p1 && Math.abs(v.sub - d.p2 * .9) < .02 && Math.abs(v.base - (d.p1 + d.p2 * .9)) < .02 && v.quedan === 1, JSON.stringify(v));
      await p.goto('about:blank'); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1200); prueba('apagadas: el cliente no las ve', !(await p.locator('[data-mem]').count()));
      await p.goto('about:blank'); await panel(p, 'catalogo'); await esperar(p, 600); await tocar(p, '[data-tab=paquetes]'); await tocar(p, '[data-a=clubonoff]'); await esperar(p, 500);
      prueba('el dueño las enciende en su panel', await S(p, S => S.clubOn(S.tenant('barberia-ejemplo')))); await tocar(p, '[data-mb]'); prueba('se personaliza: visitas, descuento y servicios', await p.locator('#mb-u').count() && await p.locator('#mb-d').count() && await p.locator('.sheet [data-ms]').count() > 2);
      if (process.env.FOTO) await p.screenshot({ path: '/tmp/mb-form.png' });
      await p.goto('about:blank'); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1200); prueba('encendidas: el cliente las ve', await p.locator('[data-mem]').count());
      await S(p, S => { const t = S.tenant('barberia-ejemplo'); S._remoto('tenants', [{ ...t, demo: false }]); }); await p.goto(B + '#/s/barberia-ejemplo/equipo'); await esperar(p, 800); await tocar(p, '[data-m]'); prueba('en un negocio real el PIN no se muestra', !/Demo: el PIN/.test(await texto(p)));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('17b. Adornos de temporada');
    { const p = await nueva(br, true); await p.clock.setFixedTime(new Date('2026-12-24T15:00:00-05:00')); await panel(p, 'inicio'); prueba('el panel saluda y tiene luces', (await p.locator('.nv-card').count()) === 1 && (await p.locator('.nv-l i').count()) > 5);
      await tocar(p, '.nv-card [data-a=adornos]'); prueba('se quitan con un toque', !(await p.locator('.nv-card').count()) && !(await p.locator('.nv-l').count())); await p.evaluate(() => { location.hash = '#/s/barberia-ejemplo'; }); await esperar(p, 900); prueba('apagados, la página del negocio tampoco los tiene', !(await p.locator('.nv-l').count())); prueba('sin errores', !p.errs.length, p.errs.join(' · '));
      const c = await p.evaluate(() => ['2026-11-30', '2026-12-01', '2026-12-26', '2026-12-27', '2027-01-06', '2027-01-07'].map(f => window.GlowTemporada.cual(new Date(f + 'T12:00')))); prueba('fechas: 1 dic a 6 ene', c.join() === ',navidad,navidad,anio,anio,', c.join()); }
    console.log('17c. PIN recordado en el celular');
    { const p = await nueva(br, true); const abre = async () => { await p.evaluate(() => sessionStorage.clear()); await p.goto('about:blank'); await p.goto(B + '#/s/barberia-ejemplo/panel'); await esperar(p, 1000); return /PIN del dueño/.test(await texto(p)); };
      await p.goto(B + '#/s/barberia-ejemplo/panel'); await esperar(p, 1000); await pin(p, '1111'); prueba('sin marcar la casilla, lo vuelve a pedir', await abre()); await p.check('#pin-fijo'); await pin(p, '1111'); prueba('marcada, ya no lo pide', !(await abre()));
      await S(p, S => { const m = S.staff(S.tenant('barberia-ejemplo').id)[0]; S.saveStaff({ id: m.id, pin: '2222' }); }); prueba('si cambia el PIN, lo pide otra vez', await abre()); prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('18. Recepción: meses, varios servicios y bloqueos (24 dic)');
    { const p = await nueva(br, true); await panel(p, 'agenda');
      const d = await S(p, S => { const t = S.tenant('barberia-ejemplo'); const ms = S.staff(t.id), sv = S.services(t.id).filter(s => !s.clase); let f = S.addDays(new Date(), 45); while (!(t.horario?.[f.getDay()] || []).length || f.getDay() === 0) f = S.addDays(f, 1); const L = [{ s: sv[0].id, m: ms[0].id }, { s: sv[1].id, m: ms[1].id }];
        const a = S.combos(t.id, L, f, 'seguido'), b = S.combos(t.id, L, f, 'junto'); return { dia: S.ymd(f), seg: a[0], jun: b[0], n: a.length, mesmo: S.combos(t.id, [{ s: sv[0].id, m: ms[0].id }, { s: sv[1].id, m: ms[0].id }], f, 'junto').length, m0: ms[0].id, m1: ms[1].id, s0: sv[0].id, s1: sv[1].id, tid: t.id }; });
      const mn = h => +h.slice(0, 2) * 60 + +h.slice(3); prueba('seguidos: el segundo empieza al terminar el primero', d.seg && mn(d.seg.asign[1].inicio) === mn(d.seg.asign[0].inicio) + d.seg.asign[0].dur, JSON.stringify(d.seg)); prueba('a la misma hora, con dos personas', d.jun && d.jun.asign[0].inicio === d.jun.asign[1].inicio && d.jun.asign[0].m !== d.jun.asign[1].m); prueba('nadie hace dos cosas a la vez', d.mesmo === 0);
      await tocar(p, '[data-a=nueva]'); await p.fill('#n-n', 'Visita Doble'); await p.fill('#n-t', '6111-2222'); while ((await p.locator('.calm b').innerText()) && !(await p.locator(`[data-cd="${d.dia}"]`).count())) await tocar(p, '.calm [data-cm]', 1); await tocar(p, `[data-cd="${d.dia}"]`); prueba('se agenda a mes y medio desde el calendario', (await p.locator('#n-d').inputValue()) === d.dia);
      await p.selectOption('#n-s', d.s0); await p.selectOption('#n-m', d.m0); await tocar(p, '#n-mas'); await p.selectOption('[data-ls="1"]', d.s1); await p.selectOption('[data-lm="1"]', d.m1); await tocar(p, '[data-md=junto]'); if (process.env.FOTO) await p.screenshot({ path: '/tmp/ag1.png' }); await tocar(p, '#n-h [data-h]'); await p.locator('#n-h').scrollIntoViewIfNeeded(); if (process.env.FOTO) await p.screenshot({ path: '/tmp/ag2.png' }); await tocar(p, '#n-ok'); await esperar(p, 500);
      const g = await S(p, (S, d) => { const c = S.clients(d.tid).filter(c => c.nombre === 'Visita Doble'); const bs = S.bookings(d.tid).filter(b => b.cid === c[0]?.id); return { c: c.length, n: bs.length, g: new Set(bs.map(b => b.grupo)).size, h: new Set(bs.map(b => b.inicio)).size, conf: S.outbox(d.tid).filter(o => o.flujo === 'confirmacion' && o.cid === c[0]?.id).length, eq: S.outbox(d.tid).filter(o => o.flujo === 'nueva_cita_equipo' && bs.some(b => b.id === o.bid)).length, tel: c[0]?.tel, otras: S.delGrupo(bs[0]).length, b: bs[0]?.id }; }, d);
      prueba('dos servicios, dos estilistas, un cliente y una sola confirmación', g.c === 1 && g.n === 2 && g.g === 1 && g.h === 1 && g.conf === 1 && g.otras === 1 && /^\+507/.test(g.tel), JSON.stringify(g));
      await tocar(p, '[data-a=bloquear]'); await tocar(p, '[data-bt=falta]'); await p.selectOption('#b-p', d.m0); await p.fill('#b-f', d.dia); await p.fill('#b-f2', d.dia); await p.fill('#b-m', 'cita médica'); await esperar(p, 200); prueba('avisa si ya había citas ese día', /Ya hay 1 cita/.test(await p.locator('#b-av').innerText())); if (process.env.FOTO) await p.screenshot({ path: '/tmp/ag3.png' }); await tocar(p, '#b-ok');
      const l = await S(p, (S, d) => { const m = S.member(d.m0), f = S.parse(d.dia + 'T00:00'); return { libre: m.libres.includes(d.dia), n: S.slots(d.tid, [d.s0], d.m0, f).length, pub: JSON.stringify(m).includes('médica'), av: S.outbox(d.tid).some(o => /cita médica/.test(o.texto)) }; }, d); prueba('la ausencia cierra su agenda y el motivo no queda público', l.libre && l.n === 0 && !l.pub && l.av, JSON.stringify(l));
      await p.goto('about:blank'); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1000); await tocar(p, '[data-go]'); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]'); await esperar(p, 500); prueba('el cliente también abre el calendario por meses', await p.locator('[data-a=meses]').count()); if (await p.locator('[data-a=meses]').count()) { await tocar(p, '[data-a=meses]'); prueba('calendario del cliente abierto', await p.locator('.sheet .calm').count()); }
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('19. Varias personas, minutos extra, permisos, bloqueados y repetidos (24 dic)');
    { const p = await nueva(br, true); await panel(p, 'clientes');
      const r = await S(p, S => { const tid = S.tenant('barberia-ejemplo').id, ms = S.staff(tid), s = S.services(tid).filter(x => !x.clase)[0], o = {}; let f = S.addDays(new Date(), 60); while (f.getDay() !== 2) f = S.addDays(f, 1); const d = S.ymd(f);
        S.saveService({ id: s.id, pausa: 15 }); const g = S.combos(tid, [{ s: s.id, m: ms[0].id }, { s: s.id, m: ms[0].id, para: 'Sofía' }], f, 'seguido')[0]; const mn = h => S.toMin(h); o.pausa = mn(g.asign[1].inicio) - mn(g.asign[0].inicio) - s.dur;
        const bs = S.crearGrupo(tid, { asign: g.asign, dia: d, cliente: { nombre: 'Mamá Prueba', tel: '+507 6333-4444' } }); o.n = bs.length; o.para = bs[1].para; o.nom = S.nombreCita(bs[1]); o.cli = S.clients(tid).filter(c => /Mamá Prueba|Sofía/.test(c.nombre)).length;
        const fin = mn(bs[1].inicio.slice(11)) + s.dur; const h = S.slots(tid, [s.id], ms[0].id, f).map(x => mn(x.hora)); o.libre = !h.some(x => x > mn(bs[1].inicio.slice(11)) - s.dur - 15 && x < fin + 15) && h.includes(fin + 15);
        const c1 = S.client(bs[0].cid); S.saveClient({ id: c1.id, vetado: true, sellos: 3 }); try { S.crearCita(tid, { items: [s.id], staffId: ms[1].id, inicio: d + 'T10:00', cliente: { nombre: 'x', tel: '63334444' }, origen: 'app' }); o.veto = false; } catch (e) { o.veto = e.message === S.AVISO_VETO; }
        try { S.crearCita(tid, { items: [s.id], staffId: ms[1].id, inicio: d + 'T10:00', cliente: { nombre: 'Mamá Prueba', tel: '63334444' }, origen: 'recepción' }); o.rec = true; } catch (e) { o.rec = e.message; }
        S.saveClient({ id: 'cdup', tid, nombre: 'Mama Prueba', tel: '6333 4444', sellos: 2, notas: 'tinte 7.1', creado: '2026-01-01T10:00' }); S.crearCita(tid, { items: [s.id], staffId: ms[1].id, inicio: d + 'T15:00', cliente: { nombre: 'Otra', tel: '61110000' }, origen: 'recepción' }); const b2 = S.bookings(tid).at(-1); S.saveBooking({ id: b2.id, cid: 'cdup' });
        o.rep = S.repetidos(tid).some(g => g.some(c => c.id === 'cdup')); const antes = S.clients(tid).length; o.un = S.unirClientes(tid, c1.id, ['cdup']); o.sellos = S.client(c1.id).sellos; o.nota = /7\.1/.test(S.client(c1.id).notas); o.cita = S.booking(b2.id).cid === c1.id; o.menos = antes - S.clients(tid).length; o.sigue = S.client('cdup').id === c1.id;
        S.saveStaff({ id: ms[1].id, permisos: { tel: false, dinero: false, bloquear: false, cobrar: false } }); S.saveTenant({ id: tid, permisosRec: { ventas: false } }); o.m1 = ms[1].id; o.pin = ms[1].pin; o.c1 = c1.id; return o; });
      prueba('mamá e hija en una visita, cada una con su nombre', r.n === 2 && r.para === 'Sofía' && r.nom === 'Sofía (viene con Mamá)' && r.cli === 1, JSON.stringify(r)); prueba('los minutos extra quedan libres entre servicios', r.pausa === 15 && r.libre, JSON.stringify(r)); prueba('bloqueado no reserva solo, pero recepción sí lo agenda', r.veto && r.rec === true, String(r.rec)); prueba('fichas repetidas se unen con citas, sellos y notas', r.rep && r.un === 1 && r.sellos === 5 && r.nota && r.cita && r.menos === 1 && r.sigue, JSON.stringify(r));
      await p.evaluate(() => { location.hash = '#/s/barberia-ejemplo/panel/equipo'; }); await esperar(p, 700); await p.evaluate(() => { location.hash = '#/s/barberia-ejemplo/panel/ajustes'; }); await esperar(p, 700); await tocar(p, '[data-a=permisosrec]'); prueba('el dueño cambia permisos de recepción', (await p.locator('.sheet [data-pe]').count()) === 5 && !(await p.locator('.sheet [data-pe=ventas].on').count())); if (process.env.FOTO) await p.screenshot({ path: '/tmp/pe.png' });
      await p.evaluate(id => sessionStorage.setItem('glow.eq.' + id.t, id.m), { t: await S(p, S => S.tenant('barberia-ejemplo').id), m: r.m1 }); await p.evaluate(() => { location.hash = '#/s/barberia-ejemplo/equipo'; }); await esperar(p, 900); const tx = await texto(p); prueba('el profesional sin permiso no ve dinero ni bloquea', !/Ganaste hoy|Números|Bloquear/.test(tx) && /Mi día/.test(tx), tx.slice(0, 200));
      await p.evaluate(() => { location.hash = '#/terminos'; }); await esperar(p, 700); prueba('los términos protegen a Glow', /servicio que compita con Glow/.test(await texto(p))); prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('20. Caja completa, varios precios y reserva para varias personas (24 dic)');
    { const p = await nueva(br, true); await panel(p, 'caja');
      const r = await S(p, S => { const tid = S.tenant('barberia-ejemplo').id, ms = S.staff(tid), s = S.services(tid).filter(x => !x.clase)[0], o = {}, hoy = S.ymd(new Date()), T = S.ITBMS, suma = f => +S.sales(tid).filter(v => v.fecha.startsWith(hoy)).reduce((a, v) => a + f(v), 0).toFixed(2);
        let f = S.addDays(new Date(), 70); while (f.getDay() !== 3) f = S.addDays(f, 1); const d = S.ymd(f), antes = [suma(v => v.cobrado), suma(v => v.sub), suma(v => S.porMetodo(v, 'Efectivo')), suma(v => S.porMetodo(v, 'Yappy')), suma(v => S.baseCom(v))];
        const b = S.crearCita(tid, { items: [s.id], staffId: ms[0].id, inicio: d + 'T10:00', cliente: { nombre: 'Caja Prueba', tel: '64440000' }, origen: 'recepción' }); const c0 = S.client(b.cid).sellos || 0;
        const k = S.cobrar(b.id, { metodo: 'Yappy', propina: 1, dividido: { m1: 'Efectivo', monto: 5, m2: 'Yappy' } }); o.pend = k.pendiente; o.ef = +(suma(v => S.porMetodo(v, 'Efectivo')) - antes[2]).toFixed(2); o.ya = +(suma(v => S.porMetodo(v, 'Yappy')) - antes[3]).toFixed(2);
        const v = S.sales(tid).find(x => x.bid === b.id); S.devolver(v.id, { motivo: 'Cobro equivocado', reabrir: true }); o.neto = +(suma(x => x.cobrado) - antes[0]).toFixed(2); o.sub = +(suma(x => x.sub) - antes[1]).toFixed(2); o.com = +(suma(x => S.baseCom(x)) - antes[4]).toFixed(2); o.efNeto = +(suma(x => S.porMetodo(x, 'Efectivo')) - antes[2]).toFixed(2); o.est = S.booking(b.id).estado; o.dos = S.devolver(v.id, { motivo: 'x' });
        S.cobrar(b.id, { metodo: 'Efectivo' }); o.sellos = (S.client(b.cid).sellos || 0) - c0; o.gracias = S.outbox(tid).filter(x => x.flujo === 'gracias' && x.bid === b.id).length;
        const v2 = S.sales(tid).filter(x => x.bid === b.id && !x.anula && !x.anulada)[0]; S.devolver(v2.id, { motivo: 'El cliente no quedó conforme', monto: 3 }); o.parte = S.porDevolver(S.sales(tid).find(x => x.id === v2.id)) === +(v2.cobrado - 3).toFixed(2); o.sigue = S.booking(b.id).estado;
        S.guardar('expenses', { tid, concepto: 'Hielo', monto: 4, cat: 'Otros', fecha: hoy, efectivo: true }); const e = S.efectivoDe(tid, hoy); o.sale = e.sale; S.guardarCaja(tid, hoy, { inicial: 50 }); const debe = +(50 + e.entra - e.sale).toFixed(2); S.guardarCaja(tid, hoy, { contado: debe - 2, debe }); o.dif = S.cajaDe(tid, hoy).dif; o.gasto = S.expenses(tid).some(g => g.caja);
        o.s = s.id; o.m = ms[0].id; o.tid = tid; return o; });
      prueba('dos métodos: cada uno suma lo suyo', r.ef === 5 && Math.abs(r.ya - (r.pend - 5)) < .011, JSON.stringify(r)); prueba('anular deja la caja, el impuesto y la comisión en cero', r.neto === 0 && r.sub === 0 && r.com === 0 && r.efNeto === 0 && r.est === 'en curso' && r.dos === null, JSON.stringify(r)); prueba('al cobrar otra vez no se repite el sello ni el mensaje', r.sellos === 1 && r.gracias <= 1, JSON.stringify(r)); prueba('devolución de una parte', r.parte && r.sigue === 'completada'); prueba('el conteo dice cuánto falta y no cuenta como gasto', r.dif === -2 && r.sale === 4 && !r.gasto, JSON.stringify(r));
      await p.evaluate(() => { location.hash = '#/s/barberia-ejemplo/panel/inicio'; }); await esperar(p, 500); await p.evaluate(() => { location.hash = '#/s/barberia-ejemplo/panel/caja'; }); await esperar(p, 900); await tocar(p, '[data-venta]'); prueba('la venta abre su detalle', /Pagó con/.test(await texto(p))); if (process.env.FOTO) await p.screenshot({ path: '/tmp/v1.png' }); await p.evaluate(() => document.querySelector('.sheet')?.parentElement?.click()); await p.keyboard.press('Escape'); await esperar(p, 400);
      await p.reload(); await esperar(p, 1200); await tocar(p, '[data-a=cierre]'); prueba('cierre con conteo de efectivo', /Debe haber/.test(await texto(p)) && /Faltan/.test(await texto(p))); if (process.env.FOTO) { await p.locator('#cj-ok').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/v2.png' }); }
      await p.goto('about:blank'); await p.goto(B + '#/s/barberia-ejemplo/panel/catalogo'); await esperar(p, 1000); await tocar(p, `[data-s="${r.s}"]`); await tocar(p, '#s-opm'); await tocar(p, '#s-opm'); const F = (i, k, v) => p.locator('.op-row').nth(i).locator(`[data-${k}]`).fill(v); await F(0, 'on', 'Corto'); await F(0, 'od', '20'); await F(0, 'op', '10'); await F(1, 'on', 'Largo'); await F(1, 'od', '45'); await F(1, 'op', '18'); if (process.env.FOTO) { await p.locator('#s-opm').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/v3.png' }); } await tocar(p, '#s-ok'); await esperar(p, 500);
      const o = await S(p, (S, r) => { const os = S.opcionesDe(r.s), largo = os.find(x => x.op === 'Largo'); return { n: os.length, p: S.service(r.s).precio, lista: S.services(r.tid).some(x => x.de), ag: S.agendables(r.tid).some(x => x.id === r.s), hace: S.puede({ servicios: [r.s] }, [largo.id]), id: largo.id, nom: largo.nombre }; }, r); prueba('un servicio con dos precios', o.n === 2 && o.p === 10 && !o.lista && !o.ag && o.hace && / · Largo$/.test(o.nom), JSON.stringify(o));
      await p.goto('about:blank'); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1000); await tocar(p, `[data-svc="${r.s}"]`); if (process.env.FOTO) await p.screenshot({ path: '/tmp/v4.png' }); await tocar(p, `[data-opc="${o.id}"]`); await esperar(p, 500); if (!(await p.locator('[data-pro]:not([data-pro=""])').locator('visible=true').count()) || await p.locator('#svcs').count()) await p.locator('.dock button').last().click(); await esperar(p, 500); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]'); await tocar(p, '[data-dia]:not(.off)', 2); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      await p.fill('#f-nom', 'Ana Grupo'); await p.fill('#f-tel', '65556666'); await tocar(p, '[data-a=acomp]'); await p.fill('#ac-n', 'Sofía'); if (process.env.FOTO) await p.screenshot({ path: '/tmp/v5.png' }); await tocar(p, '#ac-h [data-ac]'); await esperar(p, 400); prueba('no se pierde lo que ya escribió', (await p.locator('#f-nom').inputValue()) === 'Ana Grupo'); if (process.env.FOTO) { await p.locator('#acomp').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/v6.png' }); }
      await tocar(p, '#btn-res'); await esperar(p, 1200); if (await p.locator('.sheet [data-pg],.sheet [data-m]').count()) console.log('   (hoja de pago)');
      const g = await S(p, (S, tid) => { const c = S.clients(tid).filter(c => c.nombre === 'Ana Grupo'), bs = S.bookings(tid).filter(b => b.cid === c[0]?.id); return { c: c.length, n: bs.length, g: new Set(bs.map(b => b.grupo)).size, para: bs.map(b => b.para || '').join(), conf: S.outbox(tid).filter(x => x.flujo === 'confirmacion' && x.cid === c[0]?.id).length }; }, r.tid); prueba('el cliente reserva para dos con una sola confirmación', g.c === 1 && g.n === 2 && g.g === 1 && g.para === ',Sofía' && g.conf === 1, JSON.stringify(g)); if (process.env.FOTO) await p.screenshot({ path: '/tmp/v7.png' });
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('21. Lanzamiento: solo negocios reales y un solo Glow');
    { const p = await nueva(br, true); await p.clock.install(); await p.goto(B + '#/'); await esperar(p, 900); prueba('antes del 1 de enero los ejemplos acompañan', /ejemplo/i.test(await p.locator('.ex-lista').innerText()));
      await S(p, S => { const base = S.tenant('barberia-ejemplo'); [['real1', 'Barbería Real Uno', [8.9905, -79.5235]], ['real2', 'Salón Real Dos', [8.5287, -79.9006]]].forEach(([id, nombre, geo]) => { S.guardar('tenants', { ...base, id, slug: id, nombre, geo, demo: false, mercado: true, publico: true }); S.services(base.id).slice(0, 3).forEach(s => S.saveService({ ...s, id: id + s.id, tid: id })); S.staff(base.id).slice(0, 1).forEach(m => S.saveStaff({ ...m, id: id + m.id, tid: id })); }); });
      await p.clock.setFixedTime(new Date('2027-01-01T09:00:00-05:00')); await p.evaluate(() => { sessionStorage.removeItem('glow.radio'); location.hash = '#/guia'; }); await esperar(p, 500); await p.evaluate(() => { location.hash = '#/'; }); await esperar(p, 1200);
      const t = await texto(p); prueba('desde el 1 de enero solo salen los reales, también los que quedan lejos', /Barbería Real Uno/.test(t) && /Salón Real Dos/.test(t) && !/Negocio de ejemplo|Bella Donna|Oasis Spa|Glam/i.test(t) && /2 negocios en Panamá/.test(t), t.slice(0, 500)); prueba('un solo Glow: reservar o tengo un negocio', (await p.locator('.gsw a').count()) === 2); if (process.env.FOTO) { await p.screenshot({ path: '/tmp/l1.png' }); await p.locator('#ex-mapa-sec').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/l2.png' }); }
      await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 800); prueba('la demo sigue abriendo por su link', /Barbería Ejemplo/.test(await texto(p))); prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('21b. Rutas calculadas en el celular');
    { const p = await nueva(br, true); await p.goto(B + '#/'); await esperar(p, 600); const r = await p.evaluate(async () => { const R = await import('./js/rutas.js'), N = await import('./js/navegar.js'); const casco = [-79.5345, 8.9525], ob = [-79.5205, 8.9905]; const pie = await R.ruta(casco, ob, 'pie'), carro = await R.ruta([-79.9006, 8.5287], ob, 'carro'), pr = N.proyecta(pie, pie.g[20]); return { pie: [pie.m, pie.s, pie.pasos.length, pie.pasos.at(-1).tipo], carro: [carro.m, carro.s], sube: pie.dm.every((x, i) => !i || x >= pie.dm[i - 1]), pr: Math.abs(pr.d - pie.dm[20]) < 2, frase: N.frase({ tipo: 'gira', lado: 'derecha', nombre: 'Avenida Brasil' }) }; });
      prueba('a pie del Casco a Obarrio: distancia y tiempo con sentido', r.pie[0] > 4500 && r.pie[0] < 7500 && r.pie[1] > 3300 && r.pie[1] < 6500 && r.pie[3] === 'llegada', JSON.stringify(r.pie)); prueba('Coronado a la ciudad en carro sale por la Panamericana', r.carro[0] > 75000 && r.carro[0] < 100000, JSON.stringify(r.carro)); prueba('conoce el sentido de las calles', await p.evaluate(async () => (await (await fetch('data/rutas/indice.json')).json()).sentidos === true)); prueba('ubica por dónde vas en la ruta', r.sube && r.pr); prueba('la indicación se entiende', r.frase === 'Gira a la derecha en Avenida Brasil'); prueba('rutas sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('22. Mapa: buscador y filtros');
    { const p = await nueva(br, true); await p.goto(B + '#/'); await esperar(p, 900); await p.evaluate(() => document.querySelector('[data-a=mapa],#ex-mapa-prev').click()); await esperar(p, 1500); const n = () => p.locator('.mp-card[data-i]:not([hidden])').count(), todos = await n();
      await p.fill('#mp-q', 'uñas'); await esperar(p, 600); const u = await n(); prueba('el buscador del mapa deja solo lo que calza', u > 0 && u < todos, u + ' de ' + todos);
      await p.fill('#mp-q', 'zzzz'); await esperar(p, 600); prueba('sin resultados ofrece salida', await p.locator('[data-mplimpia]').isVisible()); await p.locator('[data-mplimpia]').click(); await esperar(p, 500); prueba('quitar filtros los devuelve todos', (await n()) === todos); prueba('mapa sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('23. Voy apurado y a domicilio');
    { const p = await nueva(br, true); await p.clock.install({ time: new Date('2026-12-28T10:00:00-05:00') }); await p.goto(B + '#/'); await esperar(p, 900); await S(p, S => { const t = S.tenant('barberia-ejemplo'); S.guardar('tenants', { id: t.id, domicilio: { activo: true, zonas: [{ nombre: 'San Francisco', recargo: 5, traslado: 30 }, { nombre: 'Costa del Este', recargo: 8, traslado: 45 }] } }); });
      await tocar(p, '[data-a=apurado]'); await esperar(p, 400); await tocar(p, '[data-ap=Corte]'); await esperar(p, 700); const hs = await p.locator('.ap-c a').evaluateAll(l => l.map(a => a.href.match(/hora=([\d:]+)/)[1])); prueba('voy apurado: el primero que puede sale arriba', hs.length > 1 && hs.every((h, i) => !i || h >= hs[i - 1]) && hs[0] >= '10:30', hs.join()); if (process.env.FOTO) await p.screenshot({ path: '/tmp/ap1.png' });
      await tocar(p, '[data-ap-casa="1"]'); await esperar(p, 700); const t1 = await p.locator('.ap-res').innerText(); prueba('a domicilio solo salen los que van a tu casa, con el costo', (await p.locator('.ap-c').count()) === 1 && /Barbería Ejemplo/.test(t1) && /desde \$5/.test(t1), t1.slice(0, 200)); if (process.env.FOTO) await p.screenshot({ path: '/tmp/ap2.png' });
      await tocar(p, '.ap-c a.btn'); await esperar(p, 1300); const t2 = await texto(p); prueba('entra a reservar con «A domicilio» ya escogido', (await p.locator('[data-dom=casa].on').count()) > 0 && /San Francisco/.test(t2), t2.slice(0, 300)); if (process.env.FOTO) await p.screenshot({ path: '/tmp/ap3.png' });
      await p.goto(B + '#/'); await esperar(p, 900); await p.evaluate(() => document.querySelector('[data-a=mapa],#ex-mapa-prev').click()); await esperar(p, 1200); await tocar(p, '[data-mpf=casa]'); await esperar(p, 500); prueba('el mapa filtra los que van a domicilio', (await p.locator('.mp-card[data-i]:not([hidden])').count()) === 1); await tocar(p, '[data-apurado]'); await esperar(p, 500); prueba('voy apurado abre encima del mapa', await p.locator('.sheet .ap').isVisible() && await p.evaluate(() => { const r = document.querySelector('.ap h2').getBoundingClientRect(); return !!document.elementFromPoint(r.x + 5, r.y + 5)?.closest('.sheet'); })); if (process.env.FOTO) await p.screenshot({ path: '/tmp/ap4.png' }); await S(p, S => { const b = S.tenant('barberia-ejemplo'); [['top1', { fg: true, r: 4.9, rn: 32, s: [], p: [], n: 0 }], ['top2', { r: 5, rn: 2, s: [], p: [], n: 0 }]].forEach(([id, mk]) => S.guardar('tenants', { ...b, id, slug: id, nombre: id, demo: false, mercado: true, publico: true, mk })); }); const f = await p.evaluate(async () => { const S = await import('./js/store.js'), MK = await import('./js/mercado.js'), t = x => S.tenant(x); return [MK.enLlamas(t('top1')), MK.top(t('top1')), MK.enLlamas(t('top2')), MK.top(t('top2')), MK.enLlamas({ ...t('barberia-ejemplo'), mk: { fg: true } })]; }); prueba('en llamas y mejor calificado solo con datos reales', JSON.stringify(f) === '[true,true,false,false,false]', JSON.stringify(f)); prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('25. Estudio de uñas');
    { const p = await nueva(br, true); await p.clock.install({ time: new Date('2026-12-28T10:00:00-05:00') }); await p.goto(B + '#/s/nails-ejemplo'); await esperar(p, 1200); await p.evaluate(async () => { const S = await import('./js/store.js'), U = await import('./js/unas.js'), t = S.tenant('nails-ejemplo'); S.guardar('tenants', { id: t.id, unas: { ...(t.unas || {}), precios: U.PRECIOS } }); }); await esperar(p, 400);
      const n = await p.evaluate(async () => { const S = await import('./js/store.js'), t = S.tenant('nails-ejemplo'), s = S.services(t.id).find(x => /semiperm/i.test(x.nombre)), m = S.staff(t.id).find(x => !x.servicios || x.servicios.includes(s.id)); let f = S.addDays(new Date(), 1); while (!S.slots(t.id, [s.id], m.id, f).length) f = S.addDays(f, 1); return { s: s.id, m: m.id, d: S.ymd(f), h: S.slots(t.id, [s.id], m.id, f)[0].hora }; });
      await p.goto(B + '#/guia'); await esperar(p, 300); await p.goto(B + `#/s/nails-ejemplo?svc=${n.s}&dia=${n.d}&hora=${n.h}&pro=${n.m}`); await esperar(p, 1200); await p.fill('#f-nom', 'Ana Uñas'); await p.fill('#f-tel', '6123-9999'); await tocar(p, '#unas [data-a=estudio]'); await esperar(p, 500); await tocar(p, '[data-tab=listos]'); await tocar(p, '[data-li="1"]'); await tocar(p, '[data-tab=forma]'); await tocar(p, '[data-la="Extra largo"]'); await p.locator('.un-mano [data-u="1"]').click({ force: true }); await tocar(p, '[data-tab=diseno]'); await tocar(p, '[data-di=cromo]'); const l = await p.locator('.un-lleva').innerText(); prueba('el estudio suma largo y detalles', /\+\$36/.test(l), l); prueba('cambia una sola uña', /Índice: Rojo, Cromo/.test(await p.locator('.un-mano [data-u="1"]').getAttribute('aria-label')) && /Medio: Rojo, Liso/.test(await p.locator('.un-mano [data-u="2"]').getAttribute('aria-label')));
      await tocar(p, '[data-un=ok]'); await esperar(p, 1500); prueba('vuelve a la reserva sin perder el nombre', (await p.locator('#f-nom').inputValue()) === 'Ana Uñas' && !(await p.locator('.un').count())); await tocar(p, '[data-a=reservar],[data-a=ok],[data-a=confirmar]').catch(() => {}); await esperar(p, 2500);
      const r = await p.evaluate(async () => { const S = await import('./js/store.js'), t = S.tenant('nails-ejemplo'), b = S.bookings(t.id).filter(x => x.referencia).pop(); return b && [b.referencia.forma, b.referencia.largo, b.referencia.nota, b.referencia.foto?.slice(0, 22), b.referencia.foto?.length < 300000, Object.keys(b.referencia).sort().join()]; }); prueba('el diseño llega a la cita con foto, forma, largo y nota', r?.[0] === 'Almendra' && r[1] === 'Extra largo' && /índice: rojo cromo/i.test(r[2]) && r[3] === 'data:image/jpeg;base64' && r[4] && r[5] === 'forma,foto,largo,nota', JSON.stringify(r)); prueba('estudio sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('26. Recepción cambia citas de día, busca y ve otros días; la agenda no mueve nada sin querer');
    { const p = await nueva(br, true); await p.goto(B + '#/s/barberia-ejemplo/recepcion'); await esperar(p, 1000); await pin(p, '0000');
      const d = await S(p, S => { const t = S.tenant('barberia-ejemplo'), m = S.staff(t.id)[0], s = S.services(t.id).find(x => !x.clase && S.puede(m, [x.id])); let f = S.addDays(new Date(), 6); while (!S.slots(t.id, [s.id], m.id, f).length) f = S.addDays(f, 1); let g = S.addDays(f, 1); while (!S.slots(t.id, [s.id], m.id, g).length) g = S.addDays(g, 1); const c = S.upsertClient(t.id, { nombre: 'Llamó Pérez', tel: '+507 6555-4321' }); const b = S.saveBooking({ id: 'b-llamo', tid: t.id, cid: c.id, items: [s.id], staffId: m.id, inicio: S.ymd(f) + 'T' + S.slots(t.id, [s.id], m.id, f)[0].hora, dur: s.dur, total: s.precio, estado: 'confirmada', origen: 'app', codigo: 'BA-LLAM', extras: [], creado: S.iso(new Date()), confirmo: 'x', auto: { r24: 1 }, avisos: { r24: 1 } }); return { f: S.ymd(f), g: S.ymd(g), ini: b.inicio }; });
      await tocar(p, '[data-a=buscar]'); await p.fill('#bc-q', '4321'); await esperar(p, 300); prueba('encuentra la cita por el teléfono', (await p.locator('[data-bc="b-llamo"]').count()) === 1); await p.fill('#bc-q', 'llamo per'); await esperar(p, 300); await tocar(p, '[data-bc="b-llamo"]'); if (process.env.FOTO) await p.screenshot({ path: '/tmp/cc1.png' });
      await tocar(p, '[data-cv=mover]'); while (!(await p.locator(`#cc-c [data-cd="${d.g}"]`).count())) await tocar(p, '#cc-c [data-cm]', 1); await tocar(p, `#cc-c [data-cd="${d.g}"]`); await tocar(p, '#cc-h [data-h]'); if (process.env.FOTO) await p.screenshot({ path: '/tmp/cc2.png' }); await tocar(p, '#cc-ok'); await esperar(p, 600);
      const r = await S(p, S => { const b = S.booking('b-llamo'); return { dia: b.inicio.slice(0, 10), conf: b.confirmo, auto: Object.keys(b.auto || {}).length + Object.keys(b.avisos || {}).length, n: b.cambios?.length, av: S.outbox(b.tid).filter(o => o.bid === b.id && o.flujo === 'cambio_hora').length }; });
      prueba('la cita pasa a otro día, avisa una vez y reinicia sus recordatorios', r.dia === d.g && !r.conf && r.auto === 0 && r.n === 1 && r.av === 1, JSON.stringify(r));
      await p.locator('[data-dia]').fill(d.g); await esperar(p, 600); prueba('recepción ve otro día completo', (await p.locator('.rec-row[data-ver="b-llamo"]').count()) === 1 && (await p.locator('.rec-btns').count()) === 0); if (process.env.FOTO) await p.screenshot({ path: '/tmp/cc3.png' }); await tocar(p, '.rec-row[data-ver="b-llamo"] .rec-h'); await tocar(p, '[data-cv=cancelar]'); prueba('cancelar pide dos toques', (await S(p, S => S.booking('b-llamo').estado)) === 'confirmada'); await tocar(p, '[data-cv=cancelar]'); prueba('y luego cancela', (await S(p, S => S.booking('b-llamo').estado)) === 'cancelada');
      await tocar(p, '[data-dd="0"]'); prueba('vuelve a hoy', /Llegadas/.test(await texto(p))); await S(p, S => S.saveTenant({ id: S.tenant('barberia-ejemplo').id, permisosRec: { mover: false, cancelar: false } })); await esperar(p, 400); await p.locator('[data-f=todas]').click(); await esperar(p, 400); if (await p.locator('.rec-row[data-ver] .rec-h').count()) { await tocar(p, '.rec-row[data-ver] .rec-h'); prueba('sin permiso no puede mover ni cancelar', (await p.locator('[data-cv=mover],[data-cv=cancelar]').count()) === 0); }
      prueba('recepción sin errores', !p.errs.length, p.errs.join(' · ')); }
    { const p = await nueva(br, true); await panel(p, 'agenda'); const id = await p.locator('.ev[data-b]:not(.done):not(.ns)').last().getAttribute('data-b'); const ev = p.locator(`.ev[data-b="${id}"]`); await ev.scrollIntoViewIfNeeded(); const bb = await ev.boundingBox(), x = bb.x + 30, y = bb.y + Math.min(12, bb.height / 2), cdp = await p.context().newCDPSession(p), t = (type, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] }), antes = [await S(p, (S, i) => S.booking(i).inicio, id), await ev.evaluate(e => e.style.top)];
      await t('touchStart', y); for (let i = 1; i < 8; i++) { await t('touchMove', y - i * 14); await esperar(p, 16); } await t('touchEnd'); await esperar(p, 500); prueba('deslizar la agenda no mueve la cita', (await S(p, (S, i) => S.booking(i).inicio, id)) === antes[0] && (await ev.evaluate(e => e.style.top)) === antes[1] && !(await p.locator('.sheet [data-mv]').count()));
      await tocar(p, '[data-agv=lista]'); prueba('la agenda también se ve en lista', (await p.locator('.agl-f').count()) > 3); prueba('la lista no se sale del celular', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await tocar(p, '[data-agv=cols]'); prueba('agenda sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('27. Sin instalación pagada en Mi plan Glow y clases con cupos (Max, 25 dic)');
    { const p = await nueva(br, true); await p.goto(B + '?nube=0#/unete/DIVAS'); await esperar(p, 1000);
      const tu = await texto(p); prueba('#/unete no ofrece instalación de $99 ni $249', !/\$99|\$249/.test(tu), tu.slice(0, 400));
      await panel(p, 'plan'); const tp = await texto(p);
      prueba('Mi plan Glow (ejemplo) no muestra «Instalación Completa»', !/Instalación \| Completa/.test(tp), tp.slice(0, 500));
      await S(p, S => { const t = S.tenant('barberia-ejemplo'); S.guardar('tenants', { id: t.id, demo: false, cobro: null }); });
      await p.goto(B + '#/s/barberia-ejemplo/panel/plan'); await esperar(p, 900); const ts = await texto(p);
      prueba('negocio sin cobro guardado: Mi plan Glow no pide $249 de instalación', !/\$249|Instalación Completa/.test(ts), (ts.match(/[^|]*(249|Instalaci)[^|]*/g) || []).join(' / '));
      await S(p, S => S.guardar('tenants', { id: S.tenant('barberia-ejemplo').id, demo: true }));
      const pp = await S(p, S => { const t = S.crearNegocio({ nombre: 'Sin Cobro (ejemplo)', equipo: ['Uno'] }); const r = S.porPagarGlow({ ...t, cobro: undefined }); return [r.concepto, S.cuotaInst(t)]; });
      prueba('porPagarGlow: sin cobro guardado se debe la mensualidad', pp[0] === 'mensualidad' && pp[1] === 0, JSON.stringify(pp));
      const sid = await S(p, S => { const t = S.tenant('spa-ejemplo'); const st = S.staff(t.id)[0]; S.saveService({ id: 's-clase-ej', tid: t.id, cat: 'Clases', nombre: 'Yoga suave (ejemplo)', dur: 60, precio: 10, clase: { cupo: 2, horarios: [0, 1, 2, 3, 4, 5, 6].map(d => [d, '16:00', st.id]) } }); return 's-clase-ej'; });
      await p.goto(B + '#/s/spa-ejemplo'); await esperar(p, 1200); await tocar(p, `[data-svc="${sid}"]`).catch(() => {}); await tocar(p, '[data-a=sig]').catch(() => {});
      const th = await texto(p); prueba('lista de horas: dice «1 libre», no «1 libres»', !/\b1 libres/.test(th), th.slice(0, 400));
      const r = await S(p, (S, sid) => { const t = S.tenant('spa-ejemplo'); const st = S.staff(t.id)[0]; const d = S.ymd(S.addDays(new Date(), 1)); const out = [];
        for (const [n, tel] of [['Clase Uno (ejemplo)', '61110001'], ['Clase Dos (ejemplo)', '61110002'], ['Clase Tres (ejemplo)', '61110003']]) { try { S.crearCita(t.id, { items: [sid], staffId: st.id, inicio: d + 'T16:00', cliente: { nombre: n, tel } }); out.push('ok'); } catch (e) { out.push(e.message); } } return out; }, sid);
      prueba('clase con cupo 2: entran dos y la tercera recibe «ya se llenó»', r[0] === 'ok' && r[1] === 'ok' && /llen/.test(r[2]), JSON.stringify(r));
      prueba('sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('28. Un celular con datos viejos no pisa la ficha, cierre temprano y catálogos largos (26 dic)');
    { const p = await nueva(br, true); await p.goto(B + '?nube=0#/s/barberia-ejemplo'); await esperar(p, 1000);
      const n = await p.evaluate(async () => { const N = await import(document.querySelector('script[type=module][src]')?.src.replace(/[^/]+$/, 'nube.js') || new URL('js/nube.js', location).href);
        const t = { id: 'k', horario: { 0: [['09:00', '22:00']] }, auto: { resumenDia: 'x' }, tel: '1' };
        return [N.parte('tenants', t, ['id', 'auto']), N.parte('tenants', t, null), N.juntar(undefined, ['a']), N.juntar(['a'], ['b', 'a']), N.juntar(null, ['a']), N.juntar(['a'], null)]; });
      prueba('un aviso automático sube solo su dato, sin el horario', JSON.stringify(n[0]) === '{"id":"k","auto":{"resumenDia":"x"}}' && !!n[1].horario, JSON.stringify(n[0]));
      prueba('cambios seguidos se juntan y un documento nuevo va completo', JSON.stringify(n.slice(2)) === '[["a"],["a","b"],null,null]', JSON.stringify(n.slice(2)));
      const h = await S(p, S => { const t = S.tenant('barberia-ejemplo'), out = []; S._nube.hook = (c, o, k) => out.push([c, k]); S.saveTenant({ id: t.id, auto: { ...(t.auto || {}), resumenDia: 'hoy' } }); S._nube.hook = null; return out; });
      prueba('el panel le dice a la nube qué campos cambió', JSON.stringify(h) === '[["tenants",["id","auto"]]]', JSON.stringify(h));
      const c = await S(p, S => { const t = S.tenant('barberia-ejemplo'); let d = S.addDays(new Date(), 1); while (!S.horasDia(t, d).length) d = S.addDays(d, 1); const f = S.ymd(d); S.saveTenant({ id: t.id, temprano: [{ fecha: f, hasta: '16:00', motivo: 'Fin de año' }] });
        const it = [S.agendables(t.id)[0].id], sl = S.slots(t.id, it, null, d, 15, 0).map(x => x.hora).sort(); return { ult: sl[sl.length - 1], dur: S.service(it[0]).dur, n: sl.length }; });
      const [hh, mm] = c.ult.split(':').map(Number); prueba('el día que cierra temprano no se reserva después', c.n > 0 && hh * 60 + mm + c.dur <= 960, JSON.stringify(c));
      await p.goto('about:blank'); await p.goto(B + '?nube=0#/s/barberia-ejemplo'); await esperar(p, 1000); prueba('la página avisa el cierre temprano', /cerramos a las 4/.test(await p.locator('#info').textContent()));
      await S(p, S => { const t = S.tenant('barberia-ejemplo'); S.saveTenant({ id: t.id, temprano: [] }); for (let i = 0; i < 16; i++) S.saveService({ id: 'lg' + i, tid: t.id, cat: 'Uñas (ejemplo)', nombre: 'Manicure ' + i, dur: 30, precio: 10, pop: 99 }); });
      await p.goto('about:blank'); await p.goto(B + '?nube=0#/s/barberia-ejemplo'); await esperar(p, 1000);
      prueba('catálogo largo: por categoría y con 4 a la vista', (await p.locator('[data-svc^=lg].svc').count()) === 4 && (await p.locator('.svc-g').count()) > 1);
      const xp = await p.locator('.xp').count() ? await p.locator('.xp').innerText() : ''; prueba('en una barbería lo exprés ofrece un corte, no una manicure', /corte/i.test(xp) && !/manicure/i.test(xp), xp.slice(0, 200));
      if (process.env.FOTO) { await p.locator('#svcs').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/v28.png' }); }
      await tocar(p, '.svc-mas'); prueba('«Ver los 16» muestra la categoría entera', (await p.locator('[data-svc^=lg].svc').count()) === 16);
      await S(p, S => { for (let i = 0; i < 16; i++) S.saveService({ id: 'lg' + i, borrado: true, oculto: true }); });
      await panel(p, 'ajustes'); if (await p.locator('#a-czf').count()) { await p.locator('#a-czf').scrollIntoViewIfNeeded(); await p.locator('#a-czf').fill('2099-12-31'); await p.locator('#a-czh').selectOption('16:00'); if (process.env.FOTO) await p.screenshot({ path: '/tmp/v28b.png' }); await tocar(p, '[data-a=addcz]'); }
      prueba('el dueño agrega un cierre temprano', (await S(p, S => S.tenant('barberia-ejemplo').temprano)).some(x => x.hasta === '16:00' && x.fecha === '2099-12-31'));
      prueba('28 sin errores', !p.errs.length, p.errs.join(' · ')); }
    console.log('29. Pago real: solo lo que está activo (Tilopay en producción, 26 dic)');
    { const p = await nueva(br, true); await p.goto(B + '?nube=0#/s/barberia-ejemplo'); await esperar(p, 900);
      const ver = async o => { await p.evaluate(async o => { const U = await import(new URL('js/ui.js', location.href.split(/[?#]/)[0]).href); U.closeSheet(); await new Promise(r => setTimeout(r, 400)); U.pagoSheet({ monto: 1, a: 'GLOW APP', concepto: 'Prueba', enLinea: async () => {}, ...o, yappyReal: o.y ? () => {} : null }); }, o); await esperar(p, 500); return p.locator('.sheet').last().innerText(); };
      const a = await ver({ metodos: ['Tarjeta', 'ACH'], guardar: true }); prueba('link de pago: va directo a la tarjeta, sin ACH sin cuenta ni Amex', /Pago seguro/.test(a) && !/ACH|Amex|Otro método|Yappy/.test(a), a);
      const b = await ver({ metodos: ['Tarjeta', 'Yappy', 'ACH'], y: 1 }); prueba('con Yappy real salen los dos', /Yappy/.test(b) && /Visa o Mastercard/.test(b) && !/ACH/.test(b), b);
      const pg = await p.evaluate(async () => { const CK = await import(new URL('js/checkout.js', location.href.split(/[?#]/)[0]).href); const f0 = window.fetch, pide = []; window.fetch = async (u, o) => { pide.push([String(u), o?.body]); return new Response(JSON.stringify({ url: '#/pagado-prueba' }), { status: 200 }); };
        await CK.pagarAqui({ datos: {}, respaldo: { ruta: '/pagos/abono', datos: { tid: 'x' } }, monto: 1, a: 'Salón', concepto: 'Abono' }); const uno = { h: location.hash, ruta: pide.filter(x => /pagos\/abono/.test(x[0])).length, card: !!document.querySelector('#tlpy_cc_number'), sdk: !!document.querySelector('script[src*=tilopay]') };
        location.hash = '#/s/barberia-ejemplo'; await new Promise(r => setTimeout(r, 1200)); await CK.pagarAqui({ datos: {}, respaldo: { ruta: '/cobros/enlace', datos: {} }, monto: 49, a: 'GLOW APP', concepto: 'Plan', suscripcion: true, nota: { txt: 'Suscribirme por $49 al mes', sub: 'Se renueva cada 30 días por $49', auto: 'el cobro de $49 cada 30 días hasta que canceles' } }); const dos = { nota: /Suscribirme por \$49 al mes[\s\S]*Se renueva[\s\S]*aceptas los Términos[\s\S]*Política de privacidad[\s\S]*autorizas el cobro de \$49 cada 30 días hasta que canceles/.test(document.querySelector('.sheet').innerText), quieto: !pide.some(x => /cobros\/enlace/.test(x[0])) }; dos.sinCasillas = !document.querySelector('.sheet input'); document.querySelector('#tp-ir').click(); for (let i = 0; i < 40 && !dos.va; i++) { await new Promise(r => setTimeout(r, 100)); dos.va = pide.some(x => /cobros\/enlace/.test(x[0])); } dos.ver = JSON.parse(pide.find(x => /cobros\/enlace/.test(x[0]))[1]).acepto?.version; window.fetch = f0; return { uno, dos }; });
      prueba('el abono se paga en la página de Tilopay, sin el formulario que se bloqueaba', pg.uno.h === '#/pagado-prueba' && pg.uno.ruta === 1 && !pg.uno.card && !pg.uno.sdk, JSON.stringify(pg));
      prueba('la suscripción muestra sus condiciones antes de ir a pagar', pg.dos.nota && pg.dos.quieto && pg.dos.va && pg.dos.sinCasillas && /^20/.test(pg.dos.ver), JSON.stringify(pg.dos));
      const pd = await S(p, S => { const t = S.tenant('barberia-ejemplo'), it = [S.agendables(t.id)[0].id]; let d = S.addDays(new Date(), 3); while (!S.slots(t.id, it, null, d, 15, 0).length) d = S.addDays(d, 1); const h = S.slots(t.id, it, null, d, 15, 0)[0]; const b = S.crearCita(t.id, { items: it, extras: [], staffId: h.staffId, inicio: S.ymd(d) + 'T' + h.hora, cliente: { nombre: 'Sin Pagar (ejemplo)', tel: '61119999' } }); S.guardar('bookings', { id: b.id, estado: 'pendiente', pago: { deposito: 5, pagado: 0, pendiente: true } }); return S.booking(b.id).codigo; });
      await p.goto('about:blank'); await p.goto(B + '?nube=0#/s/barberia-ejemplo?cita=' + pd); await esperar(p, 1600); const tx = await texto(p);
      prueba('cita sin pagar: dice que falta el abono y no enseña el QR', /Falta pagar tu abono de \$5/.test(tx) && !/Muestra este pase/.test(tx) && (await p.locator('.pass .qr').count()) === 0, tx.slice(0, 300)); if (process.env.FOTO) await p.screenshot({ path: '/tmp/v29.png' });
      const mb = await p.evaluate(async () => { const CK = await import(new URL('js/checkout.js', location.href.split(/[?#]/)[0]).href); return ['Expired card', 'Insufficient funds', 'Do not honor', 'XK-99 weird', ''].map(CK.motivoBanco); });
      prueba('la respuesta del banco sale en español', /vencida/.test(mb[0]) && /saldo/.test(mb[1]) && mb.slice(2).every(x => /no aprobó/.test(x)), JSON.stringify(mb));
      { /* volver del pago en una pestaña que no conoce la cita: se pide al servidor por su identificador */
        const c2 = await br.newContext({ viewport: { width: 375, height: 740 }, bypassCSP: true }), v = await c2.newPage(), errs = []; if (RELOJ) await c2.clock.install({ time: RELOJ }); v.on('pageerror', e => errs.push(e.message)); const man = new Date((RELOJ ? RELOJ.getTime() : Date.now()) + 2 * 864e5).toISOString().slice(0, 10); let pagado = 1;
        await v.goto(B + '?nube=0#/s/barberia-ejemplo'); await esperar(v, 900); await S(v, S => S.saveTenant({ id: S.tenant('barberia-ejemplo').id, demo: false, pagos: { enLinea: true }, deposito: { activo: true, modo: 'obligatorio', tipo: 'fijo', monto: 1 } }));
        const d = await S(v, S => { const t = S.tenant('barberia-ejemplo'); return { tid: t.id, s: S.agendables(t.id)[0].id, m: S.staff(t.id)[0].id }; }); await esperar(v, 700);
        await v.route('**/citas/mia', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, cita: { id: 'bajeno1', tid: d.tid, cid: 'x', codigo: 'BE-ZZ99', inicio: man + 'T10:00', dur: 30, estado: pagado ? 'confirmada' : 'pendiente', staffId: d.m, items: [d.s], extras: [], sucursal: 'principal', pago: { deposito: 1, pagado, pendiente: !pagado } } }) }));
        const abre = async q => { await v.goto('about:blank'); await v.goto(B + '?nube=0#/s/barberia-ejemplo?cita=BE-ZZ99&b=bajeno1&pago=' + q); await esperar(v, 1800); return texto(v); };
        const a1 = await abre('ok'); prueba('vuelve del pago en otra pestaña: abre su pase con QR', /BE-ZZ99/.test(a1) && /Muestra este pase/.test(a1) && !/No pudimos/.test(a1), a1.slice(-400));
        await S(v, S => { S._purgar('bookings', b => b.id === 'bajeno1'); }); pagado = 0; await esperar(v, 700); const a2 = await abre('no&motivo=Expired%20card'); prueba('pago rechazado en otra pestaña: dice por qué y deja reintentar', /vencida/.test(a2) && /Intentar de nuevo/.test(a2), a2.slice(-400));
        const a3 = await abre('revisar'); prueba('pago por confirmar: pide no pagar otra vez', /No pagues otra vez/.test(a3), a3.slice(-300)); prueba('vuelta del pago sin errores', !errs.length, errs.join(' · ')); await c2.close(); }
      { const c3 = await br.newContext({ viewport: { width: 375, height: 740 }, bypassCSP: true }), v = await c3.newPage(), errs = [], pide = []; if (RELOJ) await c3.clock.install({ time: RELOJ }); v.on('pageerror', e => errs.push(e.message));
        await v.route('**/cobros/enlace', r => { pide.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ url: B + '?nube=0#/terminos' }) }); });
        await v.goto(B + '?nube=0#/s/barberia-ejemplo'); await esperar(v, 900); await S(v, S => S.saveTenant({ id: S.tenant('barberia-ejemplo').id, demo: false, plan: 'Básico', cobro: { pagos: 1, proximo: '2027-02-01' } })); await esperar(v, 700);
        await v.goto('about:blank'); await v.goto(B + '?nube=0#/pagar/barberia-ejemplo?c=mensualidad'); await esperar(v, 1000); const tp = await texto(v); if (process.env.FOTO) await v.screenshot({ path: '/tmp/v31.png', fullPage: true });
        prueba('link de mensualidad: un solo botón con el precio, la renovación y lo que se acepta', /Suscribirme por \$49 al mes/.test(tp) && /Se renueva cada 30 días por \$49/.test(tp) && /autorizas el cobro de \$49 cada 30 días/.test(tp) && (await v.locator('main input').count()) === 0, tp.slice(0, 500));
        await v.locator('#pg-sus').click(); await esperar(v, 900); prueba('un toque: va a pagar con la suscripción y su aceptación', pide.length === 1 && pide[0].guardar === true && /^20/.test(pide[0].acepto?.version || ''), JSON.stringify(pide));
        prueba('la mensualidad es solo por suscripción: no ofrece pagar un mes suelto', !/solo este mes/.test(tp)); prueba('link de pago sin errores', !errs.length, errs.join(' · ')); await c3.close(); }
      { const c4 = await br.newContext({ viewport: { width: 375, height: 740 }, bypassCSP: true }), v = await c4.newPage(); await v.route(/gstatic|googleapis|apis\.google|firebaseapp/, () => {}); await v.goto(B + '?nube=1#/terminos'); await esperar(v, 600);
        const g = await v.evaluate(async () => { const A = await import(new URL('js/acceso.js', location.href.split('?')[0]).href), d = document.createElement('div'); document.body.append(d); let aviso = ''; A.rapidos(d, { listo() {}, falla: t => { aviso = t; } }); const b = d.querySelector('button'); b.click(); const antes = b.disabled && /momento/.test(b.textContent); await new Promise(r => setTimeout(r, 8600)); const r = { antes, libre: !b.disabled, txt: b.textContent, aviso }; b.click(); r.otra = b.disabled; return r; });
        prueba('Google no abre: a los 8 s explica qué hacer y deja intentar otra vez', g.antes && g.libre && /Continuar con Google/.test(g.txt) && /otras pestañas/.test(g.aviso) && g.otra, JSON.stringify(g)); await c4.close(); }
      prueba('29 sin errores', !p.errs.length, p.errs.join(' · ')); }
  } finally { await br.close(); srv.kill(); }
  console.log(`\n${ok} bien · ${mal} mal`); process.exit(mal ? 1 : 0);
})();
