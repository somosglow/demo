/* Glow · adornos de temporada (1 dic al 6 ene). Lo usan la página principal y la plataforma. Se enciende y se apaga solo por fecha.
   Liviano a propósito: no carga nada fuera de temporada, no estorba los toques, y no se mueve si la persona pidió menos movimiento. */
(function () {
  var D = document, H = D.documentElement, src = D.currentScript ? D.currentScript.src : '', BASE = src.replace(/js\/temporada\.js.*$/, ''), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** 'navidad' (1 al 26 dic), 'anio' (27 dic al 6 ene) o '' */
  function cual(f) { f = f || new Date(); var m = f.getMonth() + 1, d = f.getDate(); return m === 12 ? (d <= 26 ? 'navidad' : 'anio') : m === 1 && d <= 6 ? 'anio' : ''; }
  var modo = cual(), luces = null, nieve = null, raf = 0;
  var CSS = '.nv-l{position:absolute;left:0;right:0;height:44px;pointer-events:none;z-index:32;overflow:hidden}.nv-l svg{position:absolute;inset:0;width:100%;height:100%}.nv-l i{position:absolute;width:9px;height:12px;margin-left:-4.5px;border-radius:50% 50% 50% 50%/42% 42% 58% 58%;background:var(--c);transform-origin:50% -3px;transform:rotate(calc(var(--v,0)*1deg));transition:transform .5s cubic-bezier(.34,1.7,.5,1);animation:nv-on .35s ease calc(var(--n)*55ms) both}.nv-l i::before{content:"";position:absolute;left:2.5px;top:-3px;width:4px;height:4px;border-radius:1px;background:#8a6a4a}.nv-l i::after{content:"";position:absolute;inset:-9px;border-radius:50%;background:radial-gradient(circle,var(--c),transparent 68%);opacity:.5;animation:nv-luz 2.8s ease-in-out calc(var(--n)*170ms) infinite alternate}@keyframes nv-on{from{filter:brightness(.35);opacity:.5}}@keyframes nv-luz{0%,35%{opacity:.12}100%{opacity:.62}}' +
    '.nv-n{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:31;transition:opacity 1.6s}' +
    '.navidad .nv-logo{position:relative;display:inline-block}.navidad .nv-logo::after{content:"";position:absolute;left:58%;top:-.5px;width:23px;height:19px;margin:-10px 0 0 -11px;background:url(' + BASE + 'img/3d/nav-gorro.webp) center/contain no-repeat;transform:rotate(9deg);transform-origin:40% 90%;animation:nv-gorro .7s cubic-bezier(.34,1.7,.5,1) .5s both}@keyframes nv-gorro{from{transform:translateY(-26px) rotate(-30deg);opacity:0}}' +
    '.nv-card{position:relative;display:flex;align-items:center;gap:14px;overflow:hidden;margin-bottom:14px;padding:18px 18px 18px 20px;border-radius:22px;background:#3A1512;color:#FBF4E8}.nv-card h3{color:#fff;font-size:21px;line-height:1.15}.nv-card p{margin:6px 0 12px;font-size:13.5px;color:#EBD9C9;max-width:44ch}.nv-card .g{flex:1;min-width:0;position:relative}.nv-card .nv-a{flex:none;width:104px;border:0;background:none;padding:0;cursor:pointer;align-self:flex-end;margin:-6px 0 -18px;transition:transform .5s cubic-bezier(.34,1.7,.5,1)}.nv-card .nv-a:active{transform:scale(.94) rotate(-3deg)}.nv-card .nv-a img{display:block;width:100%;height:auto;animation:nv-sube .8s cubic-bezier(.2,.9,.25,1.15) both}@keyframes nv-sube{from{transform:translateY(60%) scale(.8);opacity:0}}.nv-card a.nv-b{display:inline-flex;min-height:40px;align-items:center;padding:0 16px;border-radius:12px;background:#FF7A59;color:#17120D;font-weight:700;font-size:13.5px;text-decoration:none}.nv-card .nv-q{border:0;background:none;color:#EBD9C9;font-size:12.5px;text-decoration:underline;min-height:40px;padding:0 10px;cursor:pointer}' +
    '.navidad body.pn .main{padding-top:52px}@media(min-width:901px){.nv-l.nv-p{left:236px}}' +
    '@media(prefers-reduced-motion:reduce){.nv-l i,.nv-l i::after,.nv-logo::after,.nv-card img{animation:none!important}}@media print{.nv-l,.nv-n{display:none}}';
  function estilo() { if (D.getElementById('nv-css')) return; var s = D.createElement('style'); s.id = 'nv-css'; s.textContent = CSS; D.head.appendChild(s); }
  /* Cable colgado en curvas, con un bombillo cada 34 px. */
  function guirnalda(caja, op) {
    var W = caja.clientWidth || innerWidth, n = Math.max(2, Math.round(W / (W < 700 ? 150 : 210))), a = W / n, h = 22, p = 'M0 2', out = '', k = 0;
    for (var i = 0; i < n; i++) { p += ' Q' + (a * (i + .5)) + ' ' + (h * 2 - 2) + ' ' + (a * (i + 1)) + ' 2'; var m = Math.round(a / 34); for (var j = 0; j < m; j++) { var t = (j + .5) / m, y = 2 * (1 - t) * (1 - t) + 2 * t * (1 - t) * (h * 2 - 2) + 2 * t * t; out += '<i style="left:' + (a * (i + t)).toFixed(1) + 'px;top:' + (y + 2).toFixed(1) + 'px;--n:' + k + ';--c:' + op.colores[k++ % op.colores.length] + '"></i>'; } }
    caja.innerHTML = '<svg aria-hidden="true"><path d="' + p + '" fill="none" stroke="' + op.cable + '" stroke-width="1.6"/></svg>' + out;
  }
  function quitar() { cancelAnimationFrame(raf); if (luces) luces.remove(); if (nieve) nieve.remove(); luces = nieve = null; H.classList.remove('navidad'); }
  /* Estrellitas de Glow que caen despacio. `segundos` = 0 para seguir mientras se vea. */
  function nevar(op) {
    if (quieto || (navigator.deviceMemory && navigator.deviceMemory < 2)) return; var c = nieve = D.createElement('canvas'); c.className = 'nv-n'; c.setAttribute('aria-hidden', 'true'); D.body.appendChild(c);
    var x = c.getContext('2d'), W, A, q = Math.min(devicePixelRatio || 1, 1.5), N = innerWidth < 700 ? 24 : 46, fl = [], ult = 0, ini = performance.now(), fin = false;
    function mide() { W = innerWidth; A = innerHeight; c.width = W * q; c.height = A * q; } mide(); addEventListener('resize', mide);
    for (var i = 0; i < N; i++) fl.push({ x: Math.random(), y: Math.random() * -1.1, r: 1.6 + Math.random() * 3.6, v: .035 + Math.random() * .05, f: Math.random() * 6, c: op.colores[i % op.colores.length], e: i % 3 === 0 });
    (function paso(ts) {
      if (nieve !== c) return; raf = requestAnimationFrame(paso); if (D.hidden || ts - ult < 30) return; var dt = Math.min(.06, (ts - ult) / 1000 || .03); ult = ts;
      var ve = op.hasta ? scrollY < innerHeight * op.hasta : true; if (op.hasta) c.style.opacity = ve ? 1 : 0; if (!ve) return;
      if (op.segundos && !fin && performance.now() - ini > op.segundos * 1000) { fin = true; c.style.opacity = 0; setTimeout(function () { if (nieve === c) { cancelAnimationFrame(raf); c.remove(); nieve = null; } }, 1700); }
      x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, W, A);
      fl.forEach(function (s) { s.y += s.v * dt * 1.6; s.f += dt; if (s.y > 1.03) { s.y = -.04; s.x = Math.random(); } var X = s.x * W + Math.sin(s.f) * 14, Y = s.y * A; x.globalAlpha = op.alfa * (.55 + .45 * Math.sin(s.f * 1.7)); x.fillStyle = s.c; x.beginPath();
        if (s.e) { var r = s.r * 2; x.moveTo(X, Y - r); x.quadraticCurveTo(X, Y, X + r, Y); x.quadraticCurveTo(X, Y, X, Y + r); x.quadraticCurveTo(X, Y, X - r, Y); x.quadraticCurveTo(X, Y, X, Y - r); } else x.arc(X, Y, s.r * .62, 0, 6.3); x.fill(); });
    })(0);
  }
  /** Adorna la pantalla. op: { tipo: 'landing'|'hub'|'cliente'|'panel', color, color2, oscuro } */
  function poner(op) {
    var id = [op.tipo, op.color, op.color2].join(); if (luces && luces.dataset.id === id) return; quitar(); if (!modo) return; estilo(); H.classList.add('navidad');
    /* un bombillo negro o gris parece quemado: si el color del negocio es muy oscuro, esa luz va en ámbar */
    var luz = function (h, si) { var m = /^#([0-9a-f]{6})$/i.exec(h || ''); if (!m) return si; var n = parseInt(m[1], 16); return Math.max(n >> 16, n >> 8 & 255, n & 255) < 120 ? si : h; };
    var c1 = luz(op.color, op.color ? '#FFB547' : '#FF7A59'), c2 = luz(op.color2, '#FFB547'), panel = op.tipo === 'panel', claro = panel || op.tipo === 'claro', col = [c1, claro ? '#FF9A3D' : '#FFE3B0', c2];
    luces = D.createElement('div'); luces.className = 'nv-l' + (panel ? ' nv-p' : ''); luces.dataset.id = id; luces.setAttribute('aria-hidden', 'true'); luces.style.top = panel ? '0' : '63px'; D.body.appendChild(luces);
    var g = { colores: col, cable: claro ? 'rgba(90,60,40,.55)' : 'rgba(255,235,210,.4)' }; guirnalda(luces, g); var w0 = innerWidth, este = luces; addEventListener('resize', function () { if (este === luces && Math.abs(innerWidth - w0) > 30) { w0 = innerWidth; guirnalda(este, g); } });
    nevar({ colores: claro ? [c2, c1] : ['#FFF6EA', '#FFE3B0', c2], alfa: claro ? .5 : .75, segundos: op.tipo === 'landing' ? 0 : panel ? 9 : 14, hasta: op.tipo === 'landing' ? .9 : 0 });
  }
  /* Las luces se mecen al deslizar. */
  var ys = 0, tm = 0; addEventListener('scroll', function () { if (!luces || quieto || scrollY > 260) return; var v = Math.max(-26, Math.min(26, (scrollY - ys) * 1.4)); ys = scrollY; luces.style.setProperty('--v', v.toFixed(0)); clearTimeout(tm); tm = setTimeout(function () { luces && luces.style.setProperty('--v', 0); }, 90); }, { passive: true });
  /** Tarjeta de saludo del panel. */
  function tarjeta(nombre, cierra, ligaHorario) {
    if (!modo) return ''; var nv = modo === 'navidad', m = new Date(), dic25 = m.getMonth() === 11 && m.getDate() <= 25, dic31 = m.getMonth() === 11 && m.getDate() >= 27;
    var txt = dic25 ? (cierra ? 'El 25 está cerrado en tu agenda: nadie puede reservar ese día. Disfruta con los tuyos.' : '¿Vas a abrir el 25? Tu agenda está recibiendo citas para ese día.') : dic31 ? 'Revisa tu horario del 31 y del 1 para que nadie reserve cuando no estás.' : nv ? 'Gracias por trabajar con Glow este año.' : 'Un año nuevo con tu agenda en orden. Gracias por trabajar con Glow.';
    return '<div class="nv-card in"><div class="g"><h3>' + (nv ? 'Feliz Navidad, ' : 'Feliz Año Nuevo, ') + nombre + '</h3><p>' + txt + '</p><a class="nv-b" href="' + ligaHorario + '">Revisar mi horario</a><button type="button" class="nv-q" data-a="adornos">Quitar adornos</button></div><button type="button" class="nv-a" data-a="arbol" aria-label="Encender el árbol"><img src="' + BASE + 'img/3d/nav-arbol.webp" width="104" height="149" alt=""></button></div>';
  }
  window.GlowTemporada = { modo: modo, cual: cual, poner: poner, quitar: quitar, tarjeta: tarjeta };
  /* Página principal: se arma sola. */
  if (D.getElementById('viaje')) {
    if (!modo) return; poner({ tipo: 'landing' }); var esc = D.getElementById('esc'), ac = D.getElementById('arranque') || D.querySelector('.viaje .fine');
    var s = D.createElement('style'); s.textContent = '.nv-3{position:absolute;z-index:3;pointer-events:none;transition:opacity .5s,transform .8s cubic-bezier(.2,.9,.25,1.15);animation:nv-sube 1s cubic-bezier(.2,.9,.25,1.15) both}.nv-t{right:0;bottom:9%;width:clamp(120px,15vw,200px);animation-delay:.5s}.nv-r{left:4%;bottom:8%;width:clamp(76px,8.5vw,118px);animation-delay:.75s}.v-esc.nv-fuera .nv-3{opacity:0;transform:translateY(40px)}@media(max-width:899px){.nv-t{right:10px;bottom:-14px;width:112px}.nv-r{left:16px;bottom:-8px;width:70px}.v-a{padding-top:38px!important}}.nv-s{display:flex;align-items:center;gap:10px;margin:16px 0 0;color:#FBF4E8;font-weight:600;font-size:15px;max-width:30em}.nv-s img{width:34px;height:auto;flex:none}'; D.head.appendChild(s);
    [['arbol', 'nv-t', 360, 517], ['regalo', 'nv-r', 240, 253]].forEach(function (o) { var i = D.createElement('div'); i.className = 'nv-3 ' + o[1]; i.innerHTML = '<img src="' + BASE + 'img/3d/nav-' + o[0] + '.webp" width="' + o[2] + '" height="' + o[3] + '" alt="" style="display:block;width:100%;height:auto">'; esc.appendChild(i); });
    var fuera = function () { esc.classList.toggle('nv-fuera', scrollY > innerHeight * .45); }; addEventListener('scroll', fuera, { passive: true }); fuera();
    if (ac) { var p = D.createElement('p'); p.className = 'nv-s'; p.innerHTML = '<img src="' + BASE + 'img/3d/nav-gorro.webp" alt="">' + (modo === 'navidad' ? 'Feliz Navidad de parte de Glow. Arma tu app hoy y empieza el año con tu agenda en orden.' : 'Feliz Año Nuevo de parte de Glow. Empieza el año con tu agenda en orden.'); ac.parentNode.insertBefore(p, ac.previousElementSibling || ac); }
  }
})();
