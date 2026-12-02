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

/* bypassCSP solo en las pruebas que leen el store desde la página (la CSP real no deja evaluar texto como código). */
async function nueva(br, bypassCSP = false) {
  const ctx = await br.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, bypassCSP });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push('JS: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') p.errs.push('consola: ' + m.text().slice(0, 160)); });
  return p;
}
const esperar = (p, ms = 500) => p.waitForTimeout(ms);
const tocar = async (p, sel, n = 0) => { await p.locator(sel).locator('visible=true').nth(n).click({ timeout: 5000 }); await esperar(p); };
const texto = async p => (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ');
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
      for (const r of ['#/', '#/negocios', '#/guia', '#/s/barberia-ejemplo', '#/s/nails-ejemplo', '#/s/spa-ejemplo', '#/unete/DIVAS', '#/aliado/DIVAS', '#/privacidad']) {
        await p.goto(B + r); await esperar(p, 900);
        const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
        prueba(`${r} cabe en ${w}px`, ancho <= w, `(ancho ${ancho})`);
      }
      prueba(`sin errores de JavaScript/CSP (${w}px)`, !p.errs.length, p.errs.join(' · '));
    }

    console.log('2. Cliente reserva');
    { const p = await nueva(br); await p.goto(B + '#/s/barberia-ejemplo'); await esperar(p, 1200);
      await tocar(p, '[data-go]'); await tocar(p, '[data-pro]:not([data-pro=""])'); await tocar(p, '[data-a=sig]');
      await tocar(p, '[data-dia]', 1); await tocar(p, '[data-hora]'); await tocar(p, '[data-a=sig]');
      await p.fill('#f-nom', 'Prueba Recorrido (ejemplo)'); await p.fill('#f-tel', '61230000');
      await tocar(p, '[data-a=reservar]'); await esperar(p, 1000);
      const t = await texto(p);
      if (/Depósito|Pagar/.test(t)) { await tocar(p, '[data-pagar], [data-pm]').catch(() => {}); await esperar(p, 1500); }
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
      prueba('demo: "Crear la app" lleva al alta', (await p.locator('a:visible', { hasText: 'Crear la app' }).getAttribute('href')) === '#/glow/nuevo');
      await p.goto(B + '?nube=1#/unete/DIVAS'); await esperar(p, 3500);
      const h = await p.locator('a:visible', { hasText: /Quiero la app/ }).getAttribute('href').catch(() => '');
      prueba('versión real: el salón escribe a Glow con el código del aliado', /^https:\/\/wa\.me\/50761305139\?text=.*DIVAS/.test(h), h);
      await p.goto(B + '?nube=0#/unete/DIVAS'); await esperar(p, 1200);
      prueba('?nube=0 apaga la nube en esa misma carga', (await p.locator('a:visible', { hasText: 'Crear la app' }).count()) === 1); }

    console.log('7. Asistente IA (Probarlo)');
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
        const nuevo = S.depositoPara(t, 100, '+507 6999-0001'); return { conf: c ? S.depositoPara(t, 100, c.tel) : 'sin cliente', nuevo }; });
      if (r) { prueba('cliente nuevo paga depósito', r.nuevo > 0, JSON.stringify(r)); prueba('cliente frecuente (3+ visitas, sin "no vino") no paga depósito', r.conf === 0, JSON.stringify(r)); } }
  } finally { await br.close(); srv.kill(); }
  console.log(`\n${ok} bien · ${mal} mal`); process.exit(mal ? 1 : 0);
})();
