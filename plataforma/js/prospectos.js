/* Glow · Prospectos: cada negocio tiene un estado y un próximo paso. Nadie se queda sin seguimiento.
   Los mensajes en frío los envía Wander a mano (link de WhatsApp con el texto listo). La IA solo responde a quien escribe. */
import * as S from './store.js';
import { $, $$, esc, ic, toast } from './ui.js';

export const ESTADOS = ['Nuevo', 'Contactado', 'Respondió', 'Propuesta enviada', 'Demo agendada', 'Demo hecha', 'En prueba gratis', 'Configurando', 'Activo', 'Sin respuesta', 'No interesado'];
const CERRADOS = ['Activo', 'No interesado'];
const DIAS = [0, 2, 5, 9, 14]; // toques 1 a 5
const PASO = { // qué toca después de cada estado y en cuántos días
  'Respondió': ['Mandarle su propuesta y ofrecer la demo', 0], 'Propuesta enviada': ['Preguntar si quiere agendar la demo', 2],
  'Demo agendada': ['Dar la demo', 0], 'Demo hecha': ['Seguimiento para cerrar el plan', 2], 'En prueba gratis': ['Ayudarle a compartir su link (día 1 y día 3)', 1],
  'Configurando': ['Revisar si ya terminó su guía de menos de 10 minutos', 1], 'Sin respuesta': ['Último intento, una sola vez', 60],
};
const WANDER = '50760029723';
const hoy = () => S.ymd(new Date());
const masDias = n => S.ymd(S.addDays(new Date(), n));
const lista = () => S._col('prospectos').filter(p => p.tid === 'glow');
const link = p => `https://somosglowapp.com/?negocio=${encodeURIComponent(p.negocio)}&o=${p.canal === 'Instagram' ? 'ig' : 'wa'}`;
const telWa = t => { const d = String(t || '').replace(/\D/g, ''); return d.length === 8 ? '507' + d : d; };

export const TOPE_DIA = 20; // mensajes en frío al día, uno por uno
export function mensaje(p, n = (p.toque || 0) + 1) {
  if (n === 1 && p.mensaje) return p.mensaje; // el primero va escrito a mano para ese negocio
  const neg = p.negocio, l = link(p), d0 = String(p.detalle || '').trim(), det = d0 ? d0[0].toUpperCase() + d0.slice(1).replace(/[.!]?$/, '. ') : '';
  return [
    `Hola, ¿cómo están en ${neg}? Soy Wander, de Glow 👋 ${det}Le armé a ${neg} una app de citas con su nombre y sus colores, para que sus clientes reserven solos y les lleguen recordatorios por WhatsApp. ¿Se la puedo mostrar? La pueden ver aquí: ${l}`,
    `¿Pudieron ver la app de ${neg}? ${l} Si quieren, en 20 minutos les explico cómo funcionaría con su equipo.`,
    `Algo que nos cuentan mucho los salones: clientes que reservan y no llegan. Con Glow a cada cliente le llega un recordatorio el día antes y confirma con un toque. ¿A ustedes les pasa? Así se vería en ${neg}: ${l}`,
    `¿Les agendo 20 minutos esta semana para enseñarles la app de ${neg}? Pueden escoger el día aquí: ${l}`,
    `Les dejo tranquilos 🙏 Si algún día quieren ver la app de ${neg}, solo escríbanme. ¡Muchos éxitos!`,
  ][Math.min(4, n - 1)];
}
/* Mensaje listo para cada etapa después de que el negocio responde (lo envía Wander o lo copia el asistente). */
export function mensajeEtapa(p) {
  const neg = p.negocio, l = link(p);
  return {
    'Respondió': `¡Qué bueno saber de ustedes! 🙌 Aquí está la app de ${neg} con sus precios y lo que incluye: ${l} ¿Les parece si se las enseño en 20 minutos? Pueden escoger el día ahí mismo.`,
    'Propuesta enviada': `¿Pudieron ver la propuesta de ${neg}? ${l} Si quieren, les agendo 20 minutos esta semana para enseñarles cómo funcionaría con su equipo.`,
    'Demo agendada': `¡Listo! Nos vemos en la demo de ${neg}. Les enseño la app con su nombre, cómo reservan sus clientes y cómo llegan los recordatorios. Si necesitan cambiar la hora, me avisan por aquí.`,
    'Demo hecha': `Gracias por su tiempo hoy 🧡 Resumen para ${neg}:\n• Planes: Personal $25 (1 profesional), Básico $49, Pro $79 (asistente que agenda solo por WhatsApp, Instagram y Facebook) o Business $119 (varias sucursales).\n• 15 días gratis, sin instalación y sin contrato de permanencia.\n• La crean ustedes en menos de 10 minutos con la guía, y los acompaño por WhatsApp.\nMe confirman el plan y arrancamos hoy: ${l}`,
    'En prueba gratis': `¡Bienvenidos a Glow! 🎉 ${neg} ya tiene sus 15 días gratis. Sigan la guía de su panel (menos de 10 minutos) y compartan su link en Instagram y WhatsApp: entre más lo compartan, más citas les llegan solas. Cualquier duda, escríbanme aquí.`,
    'Sin respuesta': `Hola de nuevo, ${neg} 👋 Hace un tiempo les escribí sobre su app de citas. Si ahora es buen momento, aquí la pueden ver: ${l}`,
  }[p.estado] || '';
}
export function proximoPaso(p) {
  if (CERRADOS.includes(p.estado)) return null;
  if (p.estado === 'Nuevo' || p.estado === 'Contactado') return (p.toque || 0) >= 5 ? null : `Toque ${(p.toque || 0) + 1} de 5`;
  return p.tarea || PASO[p.estado]?.[0] || 'Seguimiento';
}
function cambiar(p, estado, extra = {}) {
  const x = { id: p.id, estado, ...extra, historial: [...(p.historial || []), { f: S.iso(new Date()), t: estado }] };
  if (CERRADOS.includes(estado)) x.proximo = '';
  else if (PASO[estado] && !extra.proximo) { x.proximo = masDias(PASO[estado][1]); x.tarea = PASO[estado][0]; }
  return S.guardar('prospectos', x);
}
function enviado(p) {
  const n = (p.toque || 0) + 1, sig = n < 5 ? masDias(DIAS[n] - DIAS[n - 1]) : '';
  const est = n >= 5 ? 'Sin respuesta' : 'Contactado';
  S.guardar('prospectos', { id: p.id, toque: n, ultimo: S.iso(new Date()), estado: est, proximo: n >= 5 ? masDias(60) : sig, tarea: n >= 5 ? PASO['Sin respuesta'][0] : '', historial: [...(p.historial || []), { f: S.iso(new Date()), t: `Toque ${n} enviado (${p.canal})` }] });
}
export function nuevo(o) {
  const neg = String(o.negocio || '').trim(); if (!neg) return null;
  const dup = lista().find(x => x.negocio.toLowerCase() === neg.toLowerCase() || (o.tel && telWa(x.tel) && telWa(x.tel) === telWa(o.tel)));
  if (dup) return dup;
  const ig = String(o.ig || '').replace(/^@/, '');
  return S.guardar('prospectos', { tid: 'glow', negocio: neg, tipo: o.tipo || '', zona: o.zona || '', tel: o.tel || '', ig, canal: o.canal || (o.tel ? 'WhatsApp' : 'Instagram'), origen: o.origen || 'frío', detalle: o.detalle || '', estado: o.origen === 'entrante' ? 'Respondió' : 'Nuevo', toque: 0, proximo: hoy(), tarea: o.origen === 'entrante' ? PASO['Respondió'][0] : '', creado: S.iso(new Date()), dueno: 'Wander', historial: [{ f: S.iso(new Date()), t: 'Creado' }] });
}
/* Pegar lista: una línea por negocio → negocio, teléfono o @instagram, zona, tipo, detalle */
export function importar(texto) {
  let n = 0; String(texto).split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => {
    const [negocio, contacto = '', zona = '', tipo = '', ...resto] = l.split(/\t|,|;/).map(s => s.trim());
    if (/^negocio$/i.test(negocio)) return;
    const esIg = /^@|[a-z_]/i.test(contacto) && !/^\+?[\d\s-]+$/.test(contacto);
    const antes = lista().length; nuevo({ negocio, tel: esIg ? '' : contacto, ig: esIg ? contacto : '', zona, tipo, detalle: resto.join(', ') }); if (lista().length > antes) n++;
  });
  return n;
}
/* Subir archivo CSV con encabezados: negocio, tipo, zona, tel, ig, canal, detalle, mensaje, proximo, orden. */
export function leerCsv(t) {
  const f = []; let c = '', r = [], q = false; t = String(t).replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { r.push(c); c = ''; } else if (x === '\n') { r.push(c.replace(/\r$/, '')); f.push(r); r = []; c = ''; } else c += x; }
  if (c || r.length) { r.push(c); f.push(r); } const h = (f.shift() || []).map(x => x.trim().toLowerCase()); return f.filter(x => x.some(Boolean)).map(x => Object.fromEntries(h.map((k, i) => [k, (x[i] || '').trim()])));
}
export function importarCsv(t) {
  let n = 0, act = 0; S.enLote(() => leerCsv(t).slice(0, 600).forEach(o => { if (!o.negocio) return; const antes = lista().length; const p = nuevo(o); if (!p) return; const es = lista().length > antes;
    if (es || (p.estado === 'Nuevo' && !p.toque)) { S.guardar('prospectos', { id: p.id, mensaje: String(o.mensaje || '').slice(0, 900), orden: Number(o.orden) || 999, ...(/^\d{4}-\d\d-\d\d$/.test(o.proximo) ? { proximo: o.proximo } : {}) }); es ? n++ : act++; } }));
  return { n, act };
}
function csv() {
  const cols = ['negocio', 'tipo', 'zona', 'tel', 'ig', 'canal', 'origen', 'estado', 'toque', 'proximo', 'tarea', 'ultimo', 'detalle'];
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.join(','), ...lista().map(p => cols.map(c => q(p[c])).join(','))].join('\n');
}

/* Negocios que la gente pidió desde la app («¿Falta tu lugar favorito?») y que todavía no son prospectos. */
function pedidos() {
  const ya = new Set([...lista().map(p => p.negocio.toLowerCase()), ...S.tenants().map(t => t.nombre.toLowerCase())]), l = (S._col('pedidos') || []).filter(x => x.nombre && !ya.has(x.nombre.toLowerCase())).sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, 12);
  return l.length ? `<section style="margin-top:18px"><h2 style="font-size:20px">Los piden sus clientes</h2><p class="mut sm" style="margin:2px 0 8px">Gente que quiere reservar ahí desde Glow. Son los más fáciles de visitar.</p>${l.map(x => `<div class="li"><div class="g"><b class="sm">${esc(x.nombre)}</b><div class="xs mut">${x.zona ? esc(x.zona) + ', ' : ''}${+x.n || 1} ${(+x.n || 1) === 1 ? 'persona' : 'personas'}</div></div><button class="btn sm" data-pedido="${esc(x.id)}">Pasar a prospectos</button></div>`).join('')}</section>` : '';
}
export function render(el, NAV) {
  let filtro = 'hoy';
  const pintar = () => {
    const ps = lista(), h = hoy();
    const vence = p => !CERRADOS.includes(p.estado) && p.proximo && p.proximo <= h;
    const toques = ps.filter(vence).sort((a, b) => (b.toque ? 1 : 0) - (a.toque ? 1 : 0) || (a.proximo || '').localeCompare(b.proximo || '') || (a.orden || 999) - (b.orden || 999)); // primero los seguimientos
    const enviadosHoy = ps.reduce((n, p) => n + (p.historial || []).filter(x => x.f?.startsWith(h) && /^Toque/.test(x.t)).length, 0);
    const sinPaso = ps.filter(p => !CERRADOS.includes(p.estado) && !p.proximo);
    const conv = ps.filter(p => ['Respondió', 'Propuesta enviada'].includes(p.estado)).length;
    const demos = ps.filter(p => ['Demo agendada', 'Demo hecha'].includes(p.estado)).length;
    const ganados = ps.filter(p => ['En prueba gratis', 'Configurando', 'Activo'].includes(p.estado)).length;
    const ver = filtro === 'hoy' ? toques : filtro === 'todos' ? ps : ps.filter(p => p.estado === filtro);
    const fila = p => {
      const paso = proximoPaso(p), frio = ['Nuevo', 'Contactado'].includes(p.estado) && (p.toque || 0) < 5, msg = frio ? mensaje(p) : '', etapa = frio ? '' : mensajeEtapa(p);
      const wa = p.tel ? `https://wa.me/${telWa(p.tel)}?text=${encodeURIComponent(msg)}` : '', igu = p.ig ? `https://instagram.com/${encodeURIComponent(p.ig)}` : '';
      const atras = p.proximo && p.proximo < h ? Math.round((S.parse(h + 'T00:00') - S.parse(p.proximo + 'T00:00')) / 864e5) : 0;
      return `<div class="card flat" style="padding:14px" data-p="${p.id}">
        <div class="row sp" style="gap:10px;align-items:flex-start"><div class="g" style="min-width:0"><div class="b">${esc(p.negocio)}</div><div class="xs mut">${esc([p.tipo, p.zona, p.canal, p.tel || (p.ig ? '@' + p.ig : '')].filter(Boolean).join(' · '))}</div></div>
          <select data-est="${p.id}" style="width:auto;padding:6px 10px;font-size:12.5px">${ESTADOS.map(e => `<option ${e === p.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></div>
        <div class="xs" style="margin-top:8px">${paso ? `<b>Próximo paso:</b> ${esc(paso)} · ${p.proximo ? (atras ? `<span style="color:var(--bad,#E5484D)">vencido hace ${atras} d</span>` : p.proximo === h ? 'hoy' : p.proximo.slice(8) + '/' + p.proximo.slice(5, 7)) : '<span style="color:var(--bad,#E5484D)">sin fecha</span>'}` : '<span class="mut">Cerrado</span>'}</div>
        ${msg ? `<div class="sm" style="margin-top:8px;padding:10px 12px;border-radius:10px;background:var(--bg2,rgba(0,0,0,.04));white-space:pre-wrap;overflow-wrap:anywhere">${esc(msg)}</div>` : ''}
        <div class="row wrapx" style="gap:6px;margin-top:10px">
          ${msg && wa ? `<a class="btn sm" href="${wa}" target="_blank" rel="noopener">${ic('wa', 15)} Abrir WhatsApp</a>` : ''}
          ${msg && !wa ? `<button class="btn sm" data-copiar="${p.id}">Copiar mensaje</button>${igu ? `<a class="btn ghost sm" href="${igu}" target="_blank" rel="noopener">Abrir Instagram</a>` : ''}` : ''}
          ${msg ? `<button class="btn ghost sm" data-env="${p.id}">Lo envié</button><button class="btn ghost sm" data-resp="${p.id}">Respondió</button>` : ''}
          ${etapa ? `<details style="width:100%"><summary class="xs b" style="cursor:pointer">Mensaje listo para esta etapa</summary><div class="sm" style="margin-top:6px;padding:10px 12px;border-radius:10px;background:var(--bg2,rgba(0,0,0,.04));white-space:pre-wrap;overflow-wrap:anywhere">${esc(etapa)}</div></details>${p.tel ? `<a class="btn sm" href="https://wa.me/${telWa(p.tel)}?text=${encodeURIComponent(etapa)}" target="_blank" rel="noopener">${ic('wa', 15)} Enviar por WhatsApp</a>` : `<button class="btn sm" data-copetapa="${p.id}">Copiar mensaje</button>`}` : ''}
          ${!msg && paso ? `<button class="btn ghost sm" data-hecho="${p.id}">Hecho</button><input type="date" data-fecha="${p.id}" value="${p.proximo || ''}" style="width:auto;padding:6px 8px;font-size:12.5px">` : ''}
          ${!CERRADOS.includes(p.estado) ? `<button class="btn ghost sm" data-no="${p.id}">No interesado</button>` : ''}
        </div></div>`;
    };
    el.innerHTML = `<header class="top"><div class="wide in-top"><a class="logo" href="#/"><img src="img/glow-logo-dark.png" style="height:26px" alt="Glow"></a><span class="pill br">Panel maestro</span><div class="g"></div><button class="btn ghost sm" data-csv>Descargar lista</button></div></header>
    <main class="wide" style="padding:22px 20px 80px">
      ${NAV('prospectos')}
      <h1 class="in" style="font-size:32px">Prospectos</h1>
      <p class="mut in" style="max-width:680px">Cada negocio tiene un estado y un próximo paso. Tú envías el primer mensaje y los toques de seguimiento desde tu WhatsApp; cuando alguien responde, lo marcas y sigue el asistente.</p>
      <div class="grid g4" style="margin-top:16px">
        <div class="kpi"><div class="l">Para hoy</div><div class="v">${toques.length}</div><div class="xs mut">${enviadosHoy} de ${TOPE_DIA} enviados hoy</div></div>
        <div class="kpi"><div class="l">En conversación</div><div class="v">${conv}</div><div class="xs mut">respondieron</div></div>
        <div class="kpi"><div class="l">Demos</div><div class="v">${demos}</div><div class="xs mut">agendadas o hechas</div></div>
        <div class="kpi"><div class="l">Clientes</div><div class="v">${ganados}</div><div class="xs mut">de ${ps.length} prospectos</div></div>
      </div>
      ${sinPaso.length ? `<div class="card flat" style="margin-top:12px;border-color:var(--bad,#E5484D)"><b>${sinPaso.length} sin próximo paso:</b> ${sinPaso.map(p => esc(p.negocio)).join(', ')}</div>` : ''}
      <div class="row wrapx" style="gap:8px;margin-top:16px">
        <select data-filtro style="width:auto;min-width:220px;flex:1 1 220px"><option value="hoy" ${filtro === 'hoy' ? 'selected' : ''}>Para hoy (${toques.length})</option><option value="todos" ${filtro === 'todos' ? 'selected' : ''}>Todos (${ps.length})</option>${ESTADOS.map(e => `<option ${filtro === e ? 'selected' : ''}>${e}</option>`).join('')}</select>
        <button class="btn ghost sm" data-add>${ic('plus', 15)} Agregar negocio</button><button class="btn ghost sm" data-pegar>Pegar lista</button><label class="btn ghost sm" style="cursor:pointer">Subir archivo<input type="file" data-archivo accept=".csv,text/csv" aria-label="Subir archivo de prospectos" style="position:absolute;width:1px;height:1px;opacity:0;padding:0"></label>
      </div>
      <div id="pform"></div>
      ${pedidos()}
      <div class="grid rsp" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px;margin-top:14px">${ver.length > 60 ? `<p class="xs mut" style="grid-column:1/-1;margin:0">Mostrando 60 de ${ver.length}.</p>` : ''}${(filtro === 'hoy' ? ver.slice(0, Math.max(TOPE_DIA - enviadosHoy, 0) + ver.filter(p => p.toque).length) : ver).slice(0, 60).map(fila).join('') || `<div class="card flat"><b>${filtro === 'hoy' ? 'No hay toques pendientes hoy.' : 'No hay negocios en esta lista.'}</b><div class="sm mut" style="margin-top:6px">Agrega negocios uno por uno o pega la lista que prepara Valeria.</div></div>`}</div>
    </main>`;
    $$('[data-pedido]', el).forEach(b => b.onclick = () => { const x = S._col('pedidos').find(y => y.id === b.dataset.pedido), n = +x.n || 1; nuevo({ negocio: x.nombre, zona: x.zona || '', origen: 'pedido', detalle: n > 1 ? `${n} clientes suyos nos pidieron poder reservar con ustedes en línea` : 'Un cliente suyo nos pidió poder reservar con ustedes en línea' }); toast('Pasó a prospectos', 'check'); pintar(); });
    const P = id => lista().find(x => x.id === id);
    $$('[data-est]', el).forEach(s => s.onchange = () => { cambiar(P(s.dataset.est), s.value); toast('Estado: ' + s.value); pintar(); });
    $$('[data-env]', el).forEach(b => b.onclick = () => { if (enviadosHoy >= TOPE_DIA) return toast(`Ya van ${TOPE_DIA} hoy. Sigue mañana para que WhatsApp no te bloquee`, 'x'); enviado(P(b.dataset.env)); toast('Toque anotado'); pintar(); });
    $$('[data-resp]', el).forEach(b => b.onclick = () => { cambiar(P(b.dataset.resp), 'Respondió'); toast('Pasa a conversación'); pintar(); });
    $$('[data-no]', el).forEach(b => b.onclick = () => { cambiar(P(b.dataset.no), 'No interesado'); toast('No se le vuelve a escribir'); pintar(); });
    $$('[data-hecho]', el).forEach(b => b.onclick = () => { const p = P(b.dataset.hecho); const i = ESTADOS.indexOf(p.estado); const sig = ['Respondió', 'Propuesta enviada', 'Demo agendada', 'Demo hecha', 'En prueba gratis', 'Configurando'].includes(p.estado) ? ESTADOS[i + 1] : p.estado; cambiar(p, sig); toast(sig); pintar(); });
    $$('[data-fecha]', el).forEach(i => i.onchange = () => { S.guardar('prospectos', { id: i.dataset.fecha, proximo: i.value }); pintar(); });
    $$('[data-copiar]', el).forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(mensaje(P(b.dataset.copiar))); toast('Mensaje copiado'); } catch (e) { toast('No se pudo copiar'); } });
    $$('[data-copetapa]', el).forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(mensajeEtapa(P(b.dataset.copetapa))); toast('Mensaje copiado'); } catch (e) { toast('No se pudo copiar'); } });
    $('[data-filtro]', el).onchange = e => { filtro = e.target.value; pintar(); };
    $('[data-csv]', el).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv' })); a.download = 'prospectos-glow-' + hoy() + '.csv'; a.click(); };
    $('[data-archivo]', el).onchange = async e => { const a = e.target.files[0]; if (!a) return; const r = importarCsv(await a.text()); toast(`${r.n} negocios agregados${r.act ? ` · ${r.act} actualizados` : ''}`, 'check'); pintar(); };
    $('[data-add]', el).onclick = () => { $('#pform', el).innerHTML = `<form class="card flat" style="margin-top:12px;display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">
        <input name="negocio" placeholder="Nombre del negocio" required maxlength="80"><input name="tel" placeholder="WhatsApp (8 dígitos)" maxlength="20"><input name="ig" placeholder="@instagram" maxlength="40"><input name="zona" placeholder="Zona" maxlength="40">
        <select name="tipo"><option>Barbería</option><option>Salón</option><option>Spa</option><option>Uñas</option><option>Otro</option></select>
        <select name="origen"><option value="frío">Lo contacto yo</option><option value="entrante">Me escribió</option><option value="aliado">Por un aliado</option></select>
        <input name="detalle" placeholder="Algo real de su negocio, en una frase (ej.: Vi que tienen muchas reservas por Instagram)" maxlength="160" style="grid-column:1/-1"><button class="btn">Guardar</button></form>`;
      $('#pform form', el).onsubmit = e => { e.preventDefault(); const o = Object.fromEntries(new FormData(e.target)); const p = nuevo(o); toast(p ? 'Agregado' : 'Falta el nombre'); pintar(); }; };
    $('[data-pegar]', el).onclick = () => { $('#pform', el).innerHTML = `<div class="card flat" style="margin-top:12px"><div class="xs mut">Una línea por negocio: nombre, teléfono o @instagram, zona, tipo, detalle</div><textarea rows="6" style="width:100%;margin-top:8px" placeholder="Barbería El Corte, 61234567, El Cangrejo, Barbería, Vi sus cortes en Instagram y están brutales"></textarea><button class="btn" style="margin-top:8px">Agregar todos</button></div>`;
      $('#pform button', el).onclick = () => { const n = importar($('#pform textarea', el).value); toast(n + ' negocios agregados'); pintar(); }; };
  };
  pintar(); const off = S.onChange ? S.onChange(pintar) : null; return () => off && off();
}
