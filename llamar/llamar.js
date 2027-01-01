/* Glow · Hablar con el asistente desde un link (somosglowapp.com/llamar). El micrófono y la voz son los del navegador; contesta /glow/ayuda. */
(() => {
  const $ = x => document.getElementById(x), B = document.body, Oir = window.SpeechRecognition || window.webkitSpeechRecognition, voz = window.speechSynthesis;
  const SRV = 'https://glow-asistente.somosglowapp.workers.dev/glow/ayuda', HOLA = 'Hola, gracias por llamar a Glow. Soy el asistente virtual. ¿En qué te ayudo?';
  let id = '', llamada = false, pensando = false, oido = null, turno = 0, callado = 0, frase = null, tope = 0;
  try { id = sessionStorage.getItem('glow.ayuda.id') || ''; } catch (e) {}
  if (!id) { id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem('glow.ayuda.id', id); } catch (e) {} }
  const T = { inicio: ['Habla con Glow', 'Soy el asistente virtual. Toca el botón y pregúntame lo que quieras.'], hablando: ['Glow está hablando', 'Toca el círculo para interrumpir.'], oyendo: ['Te escucho…', 'Habla con normalidad.'], pensando: ['Un momento…', ''], sigue: ['Toca para hablar', 'O escríbeme abajo.'], fin: ['Llamada terminada', 'Toca el botón si quieres volver a hablar.'] };
  const pon = (e, a) => { B.dataset.e = e; $('estado').textContent = T[e][0]; $('ayuda').textContent = a ?? T[e][1]; $('colgar').hidden = !llamada; $('orbe').setAttribute('aria-label', { inicio: 'Llamar a Glow', fin: 'Llamar a Glow', hablando: 'Interrumpir y hablar', oyendo: 'Terminar de hablar', pensando: 'Espera un momento', sigue: 'Hablar' }[e]); };
  const di = (t, de, va) => { const c = $('charla'), v = c.querySelector('.va'); const p = v || document.createElement('p'); p.className = de + (va ? ' va' : ''); p.textContent = '';
    t.split(/(https?:\/\/[^\s]+[^\s.,;)])/g).forEach((x, i) => { if (i % 2) { const a = document.createElement('a'); a.href = x; a.textContent = x.replace(/^https?:\/\//, ''); a.target = '_blank'; a.rel = 'noopener'; p.append(a); } else p.append(x); });
    if (!v) c.append(p); c.scrollTop = c.scrollHeight; $('ideas').hidden = true; };
  const quitaVa = () => $('charla').querySelector('.va')?.remove();
  function calla() { turno++; clearTimeout(tope); const o = oido; oido = null; try { o?.abort(); } catch (e) {} voz?.cancel(); quitaVa(); }
  function leer(t, luego) { calla(); pon('hablando'); const k = turno; let ya = false; const sigue = () => { if (ya || k !== turno) return; ya = true; clearTimeout(tope); luego(); };
    tope = setTimeout(sigue, 3000 + t.length * 95); if (!voz || !window.SpeechSynthesisUtterance) return;
    try { const vs = voz.getVoices(); frase = new SpeechSynthesisUtterance(t); frase.lang = 'es-MX'; frase.voice = vs.find(v => /es[-_](PA|MX|US|419)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null; frase.onend = frase.onerror = sigue; voz.speak(frase); } catch (e) {} }
  function oye() { if (!llamada || pensando) return; if (!Oir) return pon('sigue', 'Este navegador no deja hablar. Escríbeme abajo o abre el link en Safari o Chrome.');
    calla(); let dicho = '', no = false; const r = oido = new Oir(); r.lang = 'es-PA'; r.interimResults = true;
    r.onresult = e => { dicho = [...e.results].map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); if (dicho && oido === r) di(dicho, 'yo', true); };
    r.onerror = e => { if (/not-allowed|service/.test(e.error)) no = true; };
    r.onend = () => { if (oido !== r) return; oido = null; quitaVa(); if (dicho) { callado = 0; return envia(dicho); } if (no) return pon('sigue', 'Falta permiso. Activa el micrófono y el dictado de tu celular, o escríbeme abajo.'); if (++callado < 2) return oye(); callado = 0; pon('sigue', 'No te escuché. Toca el círculo cuando quieras hablar.'); };
    pon('oyendo'); try { r.start(); } catch (e) { oido = null; pon('sigue'); } }
  async function envia(t) { if (pensando) return; calla(); pensando = true; di(t, 'yo'); pon('pensando'); const k = turno, hablando = llamada; let j = null, err = '';
    try { const r = await fetch(SRV, { method: 'POST', signal: AbortSignal.timeout(45000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, texto: t, donde: 'web', voz: hablando }) }); const x = await r.json(); if (r.ok && x.texto) j = x; else err = x.error; } catch (e) {}
    pensando = false; if (k !== turno) return;
    if (!j) { const m = err || 'No pude contestar. Revisa tu internet e intenta otra vez.'; di(m, 'ia'); return llamada ? leer(m, () => pon('sigue')) : pon('inicio', 'Toca el botón para hablar, o escríbeme abajo.'); }
    di(j.texto, 'ia'); if (!llamada) return pon('inicio', 'Toca el botón para hablar, o sigue escribiendo.'); leer(j.texto, () => j.fin ? colgar() : oye()); }
  function colgar() { llamada = false; calla(); pon('fin'); }
  $('orbe').onclick = () => { const e = B.dataset.e; if (e === 'pensando') return; if (e === 'oyendo') { try { oido?.stop(); } catch (x) {} return; } if (e === 'hablando' || e === 'sigue') return oye(); llamada = true; callado = 0; const h = $('charla').children.length ? 'Aquí estoy. ¿Qué más quieres saber?' : HOLA; di(h, 'ia'); leer(h, oye); };
  $('colgar').onclick = colgar; $('ideas').onclick = e => { const b = e.target.closest('button'); if (b) envia(b.textContent); };
  $('f').onsubmit = e => { e.preventDefault(); const t = $('t').value.trim(); if (!t || pensando) return; $('t').value = ''; envia(t); };
  addEventListener('pagehide', calla); voz?.getVoices();
})();
