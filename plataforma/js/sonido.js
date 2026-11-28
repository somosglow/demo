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
  abrir() { ruido({ d: .45, v: .16, desde: 400, hasta: 5000, q: .5 }); tono({ f: 82, f2: 70, d: .6, v: .25 }); },
  /* revelación elegante: acorde cálido (Cmaj9) que florece, campana suave y destellos con eco */
  revelar() {
    const a = audio(); if (!a) return; const t0 = a.currentTime + .05;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t0); lp.frequency.linearRampToValueAtTime(3200, t0 + 1.2);
    const eco = a.createDelay(); eco.delayTime.value = .23; const fb = a.createGain(); fb.gain.value = .32; const mezcla = a.createGain(); mezcla.gain.value = .35;
    eco.connect(fb).connect(eco); eco.connect(mezcla).connect(a.destination); lp.connect(a.destination); lp.connect(eco);
    [261.63, 329.63, 392, 493.88, 587.33].forEach((f, i) => [-4, 4].forEach(det => { const o = a.createOscillator(), g = a.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = det;
      const ti = t0 + i * .06; g.gain.setValueAtTime(0, ti); g.gain.linearRampToValueAtTime(.045, ti + .35); g.gain.exponentialRampToValueAtTime(.0001, ti + 3.2); o.connect(g).connect(lp); o.start(ti); o.stop(ti + 3.3); }));
    [[1046.5, .35], [1568, .6], [2093, .85]].forEach(([f, dt]) => { const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.76;
      const ti = t0 + dt; g.gain.setValueAtTime(0, ti); g.gain.linearRampToValueAtTime(.05, ti + .01); g.gain.exponentialRampToValueAtTime(.0001, ti + 1.6); const g2 = a.createGain(); g2.gain.value = .25;
      o.connect(g); o2.connect(g2).connect(g); g.connect(a.destination); g.connect(eco); o.start(ti); o2.start(ti); o.stop(ti + 1.7); o2.stop(ti + 1.7); });
  },
  brillo() { for (let i = 0; i < 6; i++) tono({ f: 2600 + Math.random() * 1800, t: .4 + Math.random() * 1.4, d: .35, v: .018, tipo: 'sine' }); },
};
