/* Glow · vigila que la app abra. No depende de nada más: funciona aunque falle otro archivo, la base o lo guardado en el celular.
   Si a los 10 s sigue la pantalla gris: 1.ª vez se arregla sola (borra lo guardado y abre en modo sencillo); si vuelve a pasar, lo dice y deja reintentar. */
(function () {
  var K = 'glow.simple', gris = function () { return document.querySelector('#app > .sk'); }, leer = function () { try { return sessionStorage.getItem(K); } catch (e) { return '2'; } }, poner = function (v) { try { sessionStorage.setItem(K, v); } catch (e) {} };
  function otra() { location.reload(); }
  function limpia() {
    var t = [];
    try { if (window.caches) t.push(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('glow-plataforma') === 0; }).map(function (k) { return caches.delete(k); })); })); } catch (e) {}
    try { if (navigator.serviceWorker) t.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })); } catch (e) {}
    return Promise.race([Promise.all(t).catch(function () {}), new Promise(function (r) { setTimeout(r, 1500); })]);
  }
  function avisa(txt) {
    var a = document.getElementById('app'); if (!a) return; a.textContent = '';
    var d = document.createElement('div'); d.style.cssText = 'min-height:80vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;gap:10px;font-family:inherit';
    var h = document.createElement('h2'); h.textContent = txt[0]; var p = document.createElement('p'); p.textContent = txt[1]; p.style.cssText = 'margin:0 0 10px;opacity:.75;max-width:300px';
    var b = document.createElement('button'); b.className = 'btn'; b.id = 'arr-otra'; b.textContent = 'Intentar de nuevo'; b.onclick = function () { b.disabled = true; limpia().then(otra); }; d.append(h, p, b); a.append(d);
  }
  function mira() {
    if (!gris()) { return; } if (document.hidden) { return setTimeout(mira, 3000); }
    if (navigator.onLine === false) { addEventListener('online', otra, { once: true }); return avisa(['No tienes internet', 'Revisa tu conexión. La página abre sola cuando vuelva.']); }
    if (!leer()) { poner('1'); return limpia().then(otra); }
    avisa(['Está tardando más de lo normal', 'Puede ser la señal. Intenta otra vez.']);
  }
  setTimeout(mira, 10000);
})();
