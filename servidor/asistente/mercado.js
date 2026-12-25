/* Marketplace de Glow: resumen público de cada negocio (campo `mk` de su ficha) para que la portada y el mapa lo encuentren por servicio, precio,
   promo y estrellas sin leer decenas de documentos. Solo lo escribe el servidor (las reglas no dejan que el dueño lo toque).
   mk = { s: [[id, nombre, precio, dur, cat]], n: cuántos servicios, r: promedio, rn: reseñas, p: [{ id, titulo, precio, normal, cupos, vendidos, vence }], f: fecha } */
import * as DB from './db.js';
const t = (v, n) => String(v ?? '').slice(0, n), num = v => Math.max(0, Math.round((+v || 0) * 100) / 100);
export function resumir({ services = [], promos = [], reviews = [] }) {
  const s = services.filter(x => !x.borrado && !x.oculto && x.nombre).sort((a, b) => (a.orden ?? 9999) - (b.orden ?? 9999));
  const e = reviews.filter(x => !x.borrado && x.estrellas >= 1 && x.estrellas <= 5).map(x => +x.estrellas);
  return { s: s.slice(0, 40).map(x => ({ id: t(x.id, 40), nombre: t(x.nombre, 60), precio: num(x.precio), dur: +x.dur || 30, cat: t(x.cat, 30) })), n: s.length,
    r: e.length ? Math.round(e.reduce((a, b) => a + b, 0) / e.length * 10) / 10 : 0, rn: e.length,
    p: promos.filter(x => x.activa && !x.borrado && x.titulo && +x.normal > 0).slice(0, 6).map(x => ({ id: t(x.id, 40), titulo: t(x.titulo, 60), precio: num(x.precio), normal: num(x.normal), cupos: +x.cupos || 0, vendidos: +x.vendidos || 0, vence: t(x.vence, 10), activa: true })) };
}
/** «En llamas»: mucho movimiento real en los últimos 7 días. No se compra ni lo escribe el negocio, y se publica solo sí o no: cuántas citas tiene es asunto suyo. */
export function enLlamas(citas, pros, { r = 0, rn = 0 } = {}) {
  const c = citas.filter(b => !b.borrado && !['cancelada', 'no-show', 'pendiente'].includes(b.estado) && (b.items || []).length).length, p = Math.max(1, pros.filter(m => m.activo !== false && !m.borrado).length);
  return c >= 15 && c / p >= 8 && !(rn >= 5 && r < 4.3);
}
/** Actualiza el resumen de un negocio. Como mucho una vez por minuto. */
export async function refrescar(env, tid, { db = DB, ahora = Date.now(), negocio = null } = {}) {
  if (!/^[\w-]{3,40}$/.test(String(tid || ''))) return { ok: false };
  const n = negocio || await db.leer(env, 'negocios/' + tid); if (!n || n.demo || n.publico === false) return { ok: false };
  if (n.mk?.f && ahora - n.mk.f < 60e3) return { ok: true, igual: true };
  const [services, promos, reviews] = await Promise.all(['services', 'promos', 'reviews'].map(c => db.lista(env, `negocios/${tid}/${c}`)));
  const mk = resumir({ services, promos, reviews }), an = n.mk || {}; let fg = !!an.fg, fgF = an.fgF || 0; // el movimiento se cuenta una vez al día: son muchas lecturas
  if (ahora - fgF > 20 * 3600e3 && db.rango) try { const iso = x => new Date(x - 5 * 3600e3).toISOString().slice(0, 16), [bs, st] = await Promise.all([db.rango(env, `negocios/${tid}`, 'ocupado', 'inicio', iso(ahora - 7 * 864e5), iso(ahora)), db.lista(env, `negocios/${tid}/staff`)]); fg = enLlamas(bs, st, mk); fgF = ahora; } catch (e) { console.error('llamas', tid, e.message); }
  await db.escribir(env, 'negocios/' + tid, { mk: { ...mk, fg, fgF, f: ahora } }); return { ok: true };
}
/** Repaso diario: entre 5 y 6 a. m. de Panamá, de 8 en 8 (Cloudflare limita las peticiones por visita). */
export async function repasoDiario(env, { db = DB, ahora = Date.now() } = {}) {
  const viejos = (await db.consulta(env, '', 'negocios', 'publico', true)).filter(n => !n.demo && ahora - (n.mk?.f || 0) > 20 * 3600e3).slice(0, 8);
  for (const n of viejos) await refrescar(env, n.id, { db, ahora, negocio: n }).catch(e => console.error('mercado', n.id, e.message)); return viejos.length;
}
/** Una visita a la página del negocio que llegó por Glow, Google o el cartel. Se guarda por mes en privado/alcance (solo la ve el dueño). */
export async function visita(env, { tid, via } = {}, { db = DB, ahora = Date.now() } = {}) {
  if (!/^[\w-]{3,40}$/.test(String(tid || '')) || !['glow', 'google', 'qr'].includes(via)) return { ok: false };
  const n = await db.leer(env, 'negocios/' + tid); if (!n || n.demo) return { ok: false };
  await db.sumar(env, `negocios/${tid}/privado/alcance`, ['m' + new Date(ahora - 5 * 3600e3).toISOString().slice(0, 7).replace('-', ''), via]); return { ok: true };
}
/** «Voy apurado»: la primera hora libre de ese día en cada negocio (máximo 6 por consulta). Solo devuelve hora y nombre de quien atiende, nada de los clientes. */
const memo = new Map();
export async function ahora(env, { fecha, casa, pares } = {}, { db = DB, reloj = Date.now() } = {}) {
  const hoy = new Date(reloj - 5 * 3600e3).toISOString().slice(0, 10), fin = new Date(reloj - 5 * 3600e3 + 7 * 864e5).toISOString().slice(0, 10);
  if (!/^\d{4}-\d\d-\d\d$/.test(String(fecha)) || fecha < hoy || fecha > fin || !Array.isArray(pares)) return { ok: false, error: 'pedido' };
  const l = pares.slice(0, 6).filter(p => Array.isArray(p) && /^[\w-]{3,40}$/.test(String(p[0])) && /^[\w-]{1,60}$/.test(String(p[1])));
  const uno = async ([tid, sid]) => {
    const k = [tid, sid, fecha, !!casa].join('|'), g = memo.get(k); if (g && reloj - g.a < 60e3) return g.v;
    const n = await db.leer(env, 'negocios/' + tid); if (!n || n.demo || n.publico === false || (n.estado || 'activo') !== 'activo') return null;
    let extra = {}; if (casa) { const z = n.domicilio?.activo && n.domicilio.zonas || []; if (!z.length) return null; const s = await db.leer(env, `negocios/${tid}/services/${sid}`); extra = { dur: (+s?.dur || 30) + Math.max(0, ...z.map(x => +x.traslado || 0)) }; }
    const h = (await db.horasLibres(env, tid, sid, fecha, undefined, extra))[0], v = h ? { tid, hora: h.hora, pro: h.profesional_id, quien: h.profesional } : null;
    if (memo.size > 500) memo.clear(); memo.set(k, { a: reloj, v }); return v;
  };
  return { ok: true, libres: (await Promise.all(l.map(p => uno(p).catch(e => { console.error('ahora', p[0], e.message); return null; })))).filter(Boolean) };
}
/** «Pide tu lugar favorito»: cuenta cuántas personas quieren reservar en un negocio que todavía no usa Glow. No guarda nada de quien lo pide. */
export async function pedir(env, { nombre, zona } = {}, { db = DB, ahora = Date.now() } = {}) {
  const limpio = (v, n) => String(v ?? '').replace(/[<>"`\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n), n = limpio(nombre, 60), z = limpio(zona, 40);
  const id = n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  if (id.length < 3 || /https?:|www\./i.test(n + z)) return { ok: false };
  const ruta = 'negocios/glow/pedidos/' + id; await db.escribir(env, ruta, { id, nombre: n, ...(z ? { zona: z } : {}), ultimo: new Date(ahora).toISOString() }); await db.sumar(env, ruta, ['n']); return { ok: true };
}
