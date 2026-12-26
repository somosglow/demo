/* Lo mío en Glow: la foto de cada negocio donde la persona ya es cliente (sellos, premio, próxima cita y último servicio), guardada SOLO en su celular.
   Así «Mi Glow» abre al instante y sin leer la base: se actualiza cuando entra al negocio o cuando abre Mi Glow (nube.js, refrescarMios). */
import * as S from './store.js';
const K = 'glow.mio', KF = 'glow.fav', leerJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const dg = x => String(x || '').replace(/\D/g, '').slice(-8);
const yo = tid => leerJ('glow.yo.' + tid, {});
export const fotos = () => leerJ(K, {});
/** Mi ficha en ese negocio, por el WhatsApp que usé en este celular. */
export function miFicha(tid) { const d = dg(yo(tid).tel); return d ? S.clients(tid).filter(c => dg(c.tel) === d).sort((a, b) => String(b.creado).localeCompare(String(a.creado)))[0] : null; }
/** Guarda cómo está hoy mi tarjeta y mis citas en ese negocio. Devuelve true si algo cambió. */
export function foto(tid) {
  const t = S.tenant(tid), c = t && miFicha(tid), o = fotos(); if (!t) return false;
  if (!c) { if (o[tid] && !yo(tid).tel) { delete o[tid]; poner(K, o); return true; } return false; }
  const ya = S.iso(new Date()).slice(0, 16), bs = S.bookings(tid).filter(b => b.cid === c.id), nom = b => (b.items || []).map(i => S.service(i)?.nombre).filter(Boolean).join(' + ');
  const fut = bs.filter(b => b.inicio >= ya.slice(0, 10) && ['confirmada', 'llegó', 'pendiente'].includes(b.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 3);
  const ult = bs.filter(b => b.inicio < ya && !['cancelada', 'no-show'].includes(b.estado) && !fut.includes(b)).sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
  const x = { t: { id: t.id, slug: t.slug, nombre: t.nombre, tipo: t.tipo, modo: t.modo, color: t.color, color2: t.color2, zona: t.zona || '', logo: String(t.logo || '').length < 30000 ? t.logo || '' : '', fidelidad: t.fidelidad || {}, demo: !!t.demo },
    cid: c.id, nombre: c.nombre, n: S.daSellos(t) ? c.sellos || 0 : null, premios: S.premiosDe(tid, c.id).map(v => ({ titulo: v.titulo, codigo: v.codigo, vence: v.vence || '' })),
    citas: fut.map(b => ({ cod: b.codigo, bid: b.id, inicio: b.inicio, txt: nom(b), con: (S.member(b.staffId)?.nombre || '').split(' ')[0], estado: b.estado })),
    ult: ult && ult.items?.length ? { inicio: ult.inicio, txt: nom(ult), svc: ult.items[0] } : o[tid]?.ult || null };
  if (JSON.stringify({ ...o[tid], f: 0 }) === JSON.stringify({ ...x, f: 0 })) return false;
  o[tid] = { ...x, f: Date.now() }; poner(K, o); return true;
}
/** Todas mis tarjetas y citas, con los datos frescos del negocio si ya están cargados. */
export function lista() {
  return Object.values(fotos()).filter(x => x?.t?.id && x.t.slug).map(x => { const t = S.tenant(x.t.id); return t ? { ...x, t: { ...x.t, ...t, logo: t.logo || x.t.logo } } : x; }).sort((a, b) => b.f - a.f);
}
export function olvidar(tid) { const o = fotos(); delete o[tid]; poner(K, o); }
/* guardados con el corazón */
export const favs = () => leerJ(KF, []);
export const esFav = tid => favs().includes(tid);
export function cambiarFav(tid) { const f = favs(), i = f.indexOf(tid); i >= 0 ? f.splice(i, 1) : f.unshift(tid); poner(KF, f.slice(0, 60)); return i < 0; }
/** Restaura mi nombre y WhatsApp en ese negocio al entrar con mi cuenta en otro celular. */
export function recordarme(tid, c) { if (!c?.tel || yo(tid).tel) return; const m = String(c.tel).match(/^\+(\d{1,3}) (.+)$/); poner('glow.yo.' + tid, { nombre: c.nombre || '', tel: c.tel, telLocal: m ? m[2] : c.tel, ...(m ? { pais: m[1] } : {}) }); }
