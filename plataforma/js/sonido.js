/* Efectos de sonido hechos en el momento con Web Audio (sin archivos): caída, rebote, sacudida, apertura y fanfarria */
let ctx = null;
const mudo = () => { try { return localStorage.getItem('glow.mudo') === '1'; } catch (e) { return false; } };
export function audio() { if (mudo()) return null; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } }
export const sonidoListo = () => !!ctx && ctx.state === 'running';
export function alternarMudo() { const m = !mudo(); try { localStorage.setItem('glow.mudo', m ? '1' : '0'); } catch (e) {} return m; }
export const estaMudo = mudo;

function tono({ f = 440, f2 = null, t = 0, d = .2, tipo = 'sine', v = .2, at = .005 }) {
  const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); const t0 = a.currentTime + t;
  o.type = tipo; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + at); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + d + .05);
}
function ruido({ t = 0, d = .3, v = .2, desde = 400, hasta = 4000, q = 1 }) {
  const a = audio(); if (!a) return; const n = Math.floor(a.sampleRate * d); const b = a.createBuffer(1, n, a.sampleRate); const ch = b.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = q; const g = a.createGain(); const t0 = a.currentTime + t;
  fl.frequency.setValueAtTime(desde, t0); fl.frequency.exponentialRampToValueAtTime(hasta, t0 + d);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + d * .3); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
  s.connect(fl).connect(g).connect(a.destination); s.start(t0); s.stop(t0 + d + .05);
}
export const sfx = {
  caida() { ruido({ d: .5, v: .12, desde: 3000, hasta: 300, q: .7 }); },
  golpe(v = .5) { tono({ f: 110, f2: 45, d: .28, v, tipo: 'sine' }); ruido({ d: .08, v: v * .3, desde: 200, hasta: 120 }); },
  rebote() { tono({ f: 220, f2: 520, d: .18, v: .12, tipo: 'triangle' }); },
  sacudida() { for (let i = 0; i < 6; i++) { ruido({ t: i * .07, d: .05, v: .08, desde: 1800, hasta: 2400, q: 3 }); } },
  sello() { tono({ f: 660, f2: 990, d: .12, v: .12, tipo: 'triangle' }); tono({ f: 1320, t: .05, d: .15, v: .06 }); },
  abrir() { ruido({ d: .18, v: .3, desde: 800, hasta: 6000, q: .6 }); tono({ f: 300, f2: 1200, d: .22, v: .18, tipo: 'sawtooth' }); },
  campanas() { [1047, 1319, 1568, 2093, 2637].forEach((f, i) => { tono({ f, t: .08 + i * .09, d: .7, v: .14, tipo: 'triangle' }); tono({ f: f * 2, t: .08 + i * .09, d: .4, v: .04 }); }); },
  fanfarria() { [[523, 659, 784], [587, 740, 880], [659, 831, 988, 1319]].forEach((ac, i) => ac.forEach(f => tono({ f, t: .55 + i * .22, d: i === 2 ? 1.2 : .25, v: .07, tipo: 'square' }))); },
  brillo() { for (let i = 0; i < 8; i++) tono({ f: 2000 + Math.random() * 2500, t: Math.random() * 1.2, d: .25, v: .04, tipo: 'sine' }); },
};
