/* Marketplace de Glow: quién sale en la portada y el mapa, y con qué datos.
   Salen todos los negocios activos de Glow, de cualquier oficio, con citas o solo con tarjeta de sellos. El dueño puede salirse en Ajustes.
   Los ejemplos solo acompañan mientras hay pocos negocios reales, siempre marcados y sin estrellas, reseñas ni promos. */
import * as S from './store.js';
import { h12 } from './ui.js';

export const MINIMO = 6; // con esta cantidad de negocios reales, los ejemplos desaparecen
const prueba = t => t.prueba === true || /^prueba\b/i.test(t.nombre || '');
export const reales = () => S.tenants().filter(t => t.estado === 'activo' && !t.demo && !prueba(t) && t.mercado !== false && t.publico !== false);
/* Lanzamiento oficial (pedido de Wander, 24 dic): desde el 1 de enero de 2027, hora de Panamá, solo salen negocios de verdad. Los ejemplos siguen abriendo por su link, para mostrarlos en una demo. */
export const LANZAMIENTO = Date.parse('2027-01-01T00:00:00-05:00');
export const lanzado = () => Date.now() >= LANZAMIENTO;
export const TODO = 5000; // radio «Todo Panamá»
/** Mientras hay pocos negocios reales se enseñan todos, del más cercano al más lejano: nadie ve una lista vacía. */
export const radioInicial = () => lanzado() && reales().length < 30 ? TODO : 10;
export function visibles() { const r = reales(); return lanzado() || r.length >= MINIMO ? r : r.concat(S.tenants().filter(t => t.demo && t.estado === 'activo')); }
/* En la portada solo llega la ficha pública del negocio; el resumen `mk` (lo escribe el servidor) trae servicios, estrellas y promos. */
export const servicios = t => { const l = S.services(t.id).filter(s => !s.oculto); return l.length ? l : (t.mk?.s || []); };
export const cuantosServicios = t => S.services(t.id).filter(s => !s.oculto).length || t.mk?.n || 0;
export function nota(t) { if (t.demo) return [0, 0]; const r = S.reviews(t.id); return r.length ? [r.reduce((a, x) => a + x.estrellas, 0) / r.length, r.length] : [t.mk?.r || 0, t.mk?.rn || 0]; }
export const promos = t => t.demo ? [] : (S.promos(t.id).length ? S.promos(t.id) : t.mk?.p || []).filter(S.promoDisponible);
export const enLlamas = t => !t.demo && !!t.mk?.fg; // lo calcula el servidor con las citas reales de 7 días
export const top = t => { const [r, n] = nota(t); return n >= 5 && r >= 4.7; };
export const destacado = t => !t.demo && S.destacado(t);
/** Abierto ahora o cuándo abre, con el horario del negocio. */
export function abierto(t, ahora = new Date()) {
  const m = ahora.getHours() * 60 + ahora.getMinutes(), dia = d => (t.cierres || []).some(c => c.fecha === S.ymd(d)) ? [] : t.horario?.[d.getDay()] || [];
  for (const [a, b] of dia(ahora)) if (m >= S.toMin(a) && m < S.toMin(b)) return { si: true, t: 'Abierto hasta las ' + h12(b) };
  for (let i = 0; i < 7; i++) { const d = S.addDays(ahora, i), h = dia(d).find(([a]) => i || S.toMin(a) > m); if (h) return { si: false, t: `Abre ${i === 0 ? 'hoy' : i === 1 ? 'mañana' : ['el domingo', 'el lunes', 'el martes', 'el miércoles', 'el jueves', 'el viernes', 'el sábado'][d.getDay()]} a las ${h12(h[0])}` }; }
  return null;
}
export const accion = t => S.conCitas(t) ? 'Reservar' : 'Ver su tarjeta de sellos';
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const VACIAS = new Set(['para', 'hoy', 'manana', 'cerca', 'mejor', 'barato', 'barata', 'las', 'los', 'del', 'con', 'una', 'uno', 'que', 'por', 'mas', 'quiero', 'busco', 'necesito', 'despues', 'desde', 'hasta', 'calificada', 'calificado', 'tarde', 'noche', 'donde', 'hay', 'hacer']);
/** Negocios que calzan con lo escrito, por nombre, oficio, zona o servicio. Todas las palabras importantes tienen que aparecer. */
export function buscar(lista, texto) {
  const p = norm(texto).split(/[^a-z0-9ñ]+/).filter(x => x.length > 2 && !VACIAS.has(x) && !/^\d+$/.test(x)).map(x => x.length > 4 ? x.replace(/(es|s)$/, '') : x); if (!p.length) return [];
  return lista.filter(x => { const h = norm([x.t.nombre, S.TIPOS[x.t.tipo], x.t.zona, ...servicios(x.t).map(s => s.nombre + ' ' + (s.cat || ''))].join(' ')); return p.every(w => h.includes(w)); });
}
