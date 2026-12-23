// Directorio de Glow para Google: páginas con contenido de verdad (servicios, precios, horario, dirección), sin saltos automáticos.
//   /directorio/                    todos los negocios (desde el primero)
//   /directorio/<zona>/             desde 2 negocios en la zona
//   /directorio/<zona>/<oficio>/    desde 2 negocios de ese oficio en la zona
//   /directorio/negocio/<slug>/     ficha de cada negocio
// Solo entran negocios reales que aceptan salir en el marketplace. Con menos datos no se crea la página: a Google no le gustan las páginas vacías.
const URLB = 'https://somosglowapp.com';
export const MIN_ZONA = 2;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const enUrl = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const PLURAL = { barberia: 'Barberías', salon: 'Salones de belleza', unas: 'Salones de uñas', spa: 'Spas y masajes', estetica: 'Estéticas', pestanas: 'Cejas y pestañas', maquillaje: 'Maquillaje y peinado', tatuajes: 'Estudios de tatuajes', dental: 'Clínicas dentales', fisio: 'Fisioterapia', cafeteria: 'Cafeterías', mascotas: 'Peluquerías de mascotas', veterinaria: 'Veterinarias', autolavado: 'Autolavados', restaurante: 'Restaurantes' };
const SCHEMA = { barberia: 'BarberShop', salon: 'BeautySalon', unas: 'NailSalon', spa: 'DaySpa', estetica: 'HealthAndBeautyBusiness', dental: 'Dentist', cafeteria: 'CafeOrCoffeeShop', veterinaria: 'VeterinaryCare', autolavado: 'AutoWash', restaurante: 'Restaurant' };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], DIA_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const h12 = h => { const [a, b] = String(h).split(':').map(Number); return `${a % 12 || 12}:${String(b || 0).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };
const plata = n => '$' + (Number.isInteger(+n) ? +n : (+n).toFixed(2));
const color = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#FF7A59';
const luz = c => { const n = parseInt(c.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)); };
export const zonaDe = n => String(n.zona || '').split(',')[0].trim();
export const entra = n => !!n.nombre && !!n.slug && !n.demo && !n.prueba && n.estado === 'activo' && n.publico !== false && n.mercado !== false && !/^prueba\b/i.test(n.nombre);
const oficio = (n, OF) => OF[n.tipo] || 'Negocio';
const plural = (tipo, OF) => PLURAL[tipo] || OF[tipo] || 'Negocios';
const dir = n => (n.sucursales || []).map(s => s?.dir).filter(Boolean)[0] || '';

const CSS = `:root{--p:#FF7A59;--t:#17140F;--g:#6B6250;--l:#E6E0D3;--f:#F7F5F0}*{box-sizing:border-box}body{margin:0;background:var(--f);color:var(--t);font:17px/1.55 'Hanken Grotesk',system-ui,sans-serif}a{color:inherit}.w{max-width:940px;margin:auto;padding:0 20px}header{padding:18px 0;border-bottom:1px solid var(--l);background:#fff}header .w{display:flex;justify-content:space-between;align-items:center;gap:12px}header b{font:800 24px Poppins,sans-serif;letter-spacing:-.03em}header a{text-decoration:none}h1,h2,h3{font-family:Poppins,system-ui,sans-serif;line-height:1.12;letter-spacing:-.02em}h1{font-size:clamp(32px,6vw,50px);margin:34px 0 12px}h2{font-size:24px;margin:38px 0 12px}.m{color:var(--g)}.mig{font-size:14.5px;color:var(--g);margin-top:22px}.b{display:inline-block;background:var(--p);color:#17140F;font-weight:700;text-decoration:none;padding:14px 22px;border-radius:12px}.b:focus-visible,a:focus-visible{outline:3px solid #17140F;outline-offset:2px}.n{display:block;text-decoration:none;background:#fff;border:1px solid var(--l);border-radius:14px;padding:18px 20px;margin:12px 0}.n h3{margin:0 0 2px;font-size:20px}.n p{margin:6px 0 0}table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;border:1px solid var(--l)}td{padding:12px 16px;border-top:1px solid var(--l);vertical-align:top}tr:first-child td{border-top:0}td:last-child{text-align:right;white-space:nowrap;font-weight:600}.c{border-radius:18px;padding:30px 26px;margin-top:26px}.c h1{margin:0 0 6px}.c p{margin:4px 0}.c .b{margin-top:16px}.z{display:flex;flex-wrap:wrap;gap:8px;padding:0;list-style:none}.z a{display:block;padding:9px 14px;border:1px solid var(--l);border-radius:10px;background:#fff;text-decoration:none}footer{margin:60px 0 0;border-top:1px solid var(--l);padding:24px 0 44px;color:var(--g);font-size:15px}`;
const marco = ({ titulo, desc, ruta, cuerpo, ld }) => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title><meta name="description" content="${esc(desc.slice(0, 158))}"><link rel="canonical" href="${URLB}${ruta}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc.slice(0, 158))}"><meta property="og:url" content="${URLB}${ruta}"><meta property="og:site_name" content="Glow"><meta property="og:image" content="${URLB}/logo.png"><meta name="theme-color" content="#FF7A59">
<link rel="stylesheet" href="/plataforma/css/fonts.css"><style>${CSS}</style>
${ld.map(x => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...x }).replace(/</g, '\\u003c')}</script>`).join('\n')}</head>
<body><header><div class="w"><a href="/directorio/"><b>Glow</b></a><a href="/plataforma/">Ver en el mapa</a></div></header><main class="w">${cuerpo}</main>
<footer><div class="w"><p>Los precios y horarios los pone cada negocio y pueden cambiar. Al reservar ves el precio final.</p><p>¿Tienes un negocio? <a href="/">Conoce Glow</a> · <a href="/privacidad/">Privacidad</a></p></div></footer></body></html>
`;
const migas = xs => `<nav class="mig" aria-label="Ruta">${xs.map(([n, r], i) => i === xs.length - 1 ? `<span aria-current="page">${esc(n)}</span>` : `<a href="${r}">${esc(n)}</a>`).join(' / ')}</nav>`;
const ldMigas = xs => ({ '@type': 'BreadcrumbList', itemListElement: xs.map(([name, r], i) => ({ '@type': 'ListItem', position: i + 1, name, item: URLB + r })) });
const ficha = n => `/directorio/negocio/${n.slug}/`;
const desde = n => { const p = (n.mk?.s || []).map(s => +s.precio).filter(x => x > 0); return p.length ? Math.min(...p) : 0; };
const nota = n => n.mk?.rn ? `${String(n.mk.r).replace('.', ',')} de 5 (${n.mk.rn} ${n.mk.rn === 1 ? 'reseña' : 'reseñas'})` : '';
const tarjeta = (n, OF) => `<a class="n" href="${ficha(n)}"><h3>${esc(n.nombre)}</h3><div class="m">${esc([oficio(n, OF), zonaDe(n), nota(n)].filter(Boolean).join(', '))}</div>${(n.mk?.s || []).length ? `<p>${n.mk.s.slice(0, 3).map(s => `${esc(s.nombre)} ${plata(s.precio)}`).join(', ')}</p>` : ''}</a>`;
const lista = (ns, OF) => ns.map(n => tarjeta(n, OF)).join('');
const ldLista = ns => ({ '@type': 'ItemList', itemListElement: ns.map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n.nombre, url: URLB + ficha(n) })) });
const orden = ns => ns.slice().sort((a, b) => (b.mk?.rn || 0) - (a.mk?.rn || 0) || a.nombre.localeCompare(b.nombre));
const junta = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1];

function paginaNegocio(n, OF, zonas) {
  const zn = zonaDe(n), of = oficio(n, OF), s = n.mk?.s || [], citas = n.modo !== 'fidelidad', d = dir(n), fondo = color(n.color), tinta = luz(fondo) > 150 ? '#17140F' : '#fff', d0 = desde(n);
  const ruta = [['Directorio', '/directorio/'], ...(zonas.has(enUrl(zn)) ? [[zn, `/directorio/${enUrl(zn)}/`]] : []), [n.nombre, ficha(n)]], ir = `/${n.slug}/?via=google`;
  const hs = DIAS.map((x, i) => [x, (n.horario?.[i] || []).filter(r => r?.length === 2)]);
  return marco({ titulo: `${n.nombre}: precios, horario y ${citas ? 'reservas' : 'tarjeta de sellos'}`, ruta: ficha(n), desc: `${of}${zn ? ' en ' + zn : ''}. ${s.length ? s.slice(0, 3).map(x => `${x.nombre} ${plata(x.precio)}`).join(', ') + '. ' : ''}${citas ? 'Mira horas libres y reserva en línea.' : 'Abre tu tarjeta de sellos digital.'}`,
    ld: [{ '@type': SCHEMA[n.tipo] || 'LocalBusiness', name: n.nombre, url: URLB + ficha(n), image: `${URLB}/logo.png`, address: { '@type': 'PostalAddress', ...(d ? { streetAddress: d } : {}), addressLocality: zn || 'Panamá', addressCountry: 'PA' }, ...(n.geo && !n.geoAprox ? { geo: { '@type': 'GeoCoordinates', latitude: n.geo[0], longitude: n.geo[1] } } : {}), openingHoursSpecification: hs.flatMap(([, rs], i) => rs.map(([a, b]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: DIA_EN[i], opens: a, closes: b }))),
      ...(s.length ? { makesOffer: s.slice(0, 20).map(x => ({ '@type': 'Offer', price: x.precio, priceCurrency: 'USD', itemOffered: { '@type': 'Service', name: x.nombre } })) } : {}), ...(citas ? { potentialAction: { '@type': 'ReserveAction', target: `${URLB}/${n.slug}/` } } : {}) }, ldMigas(ruta)],
    cuerpo: `${migas(ruta)}<div class="c" style="background:${fondo};color:${tinta}"><h1>${esc(n.nombre)}</h1><p>${esc([of, zn].filter(Boolean).join(' en '))}${d0 ? `, desde ${plata(d0)}` : ''}</p>${nota(n) ? `<p>${nota(n)}</p>` : ''}<a class="b" href="${ir}">${citas ? 'Ver horas libres y reservar' : 'Abrir mi tarjeta de sellos'}</a></div>
      ${s.length ? `<h2>Servicios y precios</h2><table>${s.map(x => `<tr><td>${esc(x.nombre)}${citas && x.dur ? `<div class="m">${+x.dur} min</div>` : ''}</td><td>${plata(x.precio)}</td></tr>`).join('')}</table>` : ''}
      <h2>Horario</h2><table>${[1, 2, 3, 4, 5, 6, 0].map(i => `<tr><td>${hs[i][0]}</td><td>${hs[i][1].length ? hs[i][1].map(([a, b]) => `${h12(a)} a ${h12(b)}`).join(', ') : 'Cerrado'}</td></tr>`).join('')}</table>
      ${d || zn ? `<h2>Dónde queda</h2><p>${esc(d || zn)}</p>${n.geo && !n.geoAprox ? `<p><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${+n.geo[0]},${+n.geo[1]}">Cómo llegar</a></p>` : ''}` : ''}` });
}
/** Devuelve { ruta: html } y las URL para el sitemap. OF = nombre de cada oficio. */
export function directorio(todos, OF) {
  const ns = orden(todos.filter(entra)), out = {}, urls = []; const pon = (r, h) => { out[r.slice(1)] = h; urls.push(URLB + r); };
  const porZona = new Map(); for (const n of ns) { const z = zonaDe(n); if (!z) continue; const k = enUrl(z); if (!k || k === 'negocio') continue; (porZona.get(k) || porZona.set(k, { nombre: z, ns: [] }).get(k)).ns.push(n); }
  const zonas = new Map([...porZona].filter(([, z]) => z.ns.length >= MIN_ZONA));
  if (ns.length) pon('/directorio/', marco({ titulo: 'Directorio de negocios en Panamá con precios y reservas', ruta: '/directorio/', desc: `${ns.length === 1 ? 'Negocios' : ns.length + ' negocios'} de Panamá con precios, horario y reservas en línea: ${junta([...new Set(ns.map(n => plural(n.tipo, OF).toLowerCase()))].slice(0, 5))}.`, ld: [ldLista(ns.slice(0, 50))],
    cuerpo: `<h1>Negocios en Panamá con precios a la vista</h1><p class="m">Compara servicios y horarios, y reserva en línea.</p>${zonas.size ? `<h2>Por zona</h2><ul class="z">${[...zonas].map(([k, z]) => `<li><a href="/directorio/${k}/">${esc(z.nombre)}</a></li>`).join('')}</ul>` : ''}<h2>Todos</h2>${lista(ns, OF)}` }));
  for (const [k, z] of zonas) { const tipos = [...new Set(z.ns.map(n => n.tipo))], con = tipos.map(t => [t, z.ns.filter(n => n.tipo === t)]).filter(([, l]) => l.length >= MIN_ZONA), r = `/directorio/${k}/`, nom = junta(tipos.map(t => plural(t, OF).toLowerCase()).slice(0, 4)), mg = [['Directorio', '/directorio/'], [z.nombre, r]];
    pon(r, marco({ titulo: `${nom[0].toUpperCase() + nom.slice(1)} en ${z.nombre}: precios y reservas`, ruta: r, desc: `${z.ns.length} negocios en ${z.nombre}, Panamá, con precios, horario y reservas en línea.`, ld: [ldLista(z.ns), ldMigas(mg)], cuerpo: `${migas(mg)}<h1>${esc(nom[0].toUpperCase() + nom.slice(1))} en ${esc(z.nombre)}</h1><p class="m">${z.ns.length} negocios con precios y horario.</p>${con.length ? `<ul class="z">${con.map(([t]) => `<li><a href="${r}${enUrl(plural(t, OF))}/">${esc(plural(t, OF))}</a></li>`).join('')}</ul>` : ''}${lista(z.ns, OF)}` }));
    for (const [t, l] of con) { const p = plural(t, OF), rt = `${r}${enUrl(p)}/`, m2 = [...mg, [p, rt]], pr = l.map(desde).filter(Boolean); pon(rt, marco({ titulo: `${p} en ${z.nombre}: precios y reservas`, ruta: rt, desc: `${l.length} ${p.toLowerCase()} en ${z.nombre}, Panamá${pr.length ? `, desde ${plata(Math.min(...pr))}` : ''}. Compara precios y horarios y reserva en línea.`, ld: [ldLista(l), ldMigas(m2)], cuerpo: `${migas(m2)}<h1>${esc(p)} en ${esc(z.nombre)}</h1><p class="m">${l.length} opciones${pr.length ? `, con servicios desde ${plata(Math.min(...pr))}` : ''}.</p>${lista(l, OF)}` })); } }
  for (const n of ns) pon(ficha(n), paginaNegocio(n, OF, zonas));
  return { out, urls, n: ns.length };
}
