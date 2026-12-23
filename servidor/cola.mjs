// Muestra (sin cambiar nada) el estado de los últimos WhatsApp de un negocio. Los registros son públicos: nunca imprime nombres, teléfonos ni textos.
import * as DB from './asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, slug = String(process.env.SLUG || '');
if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) throw new Error('Slug no válido');
const [n] = await DB.consulta(env, '', 'negocios', 'slug', slug); if (!n) throw new Error('No existe'); const hoy = DB.hoyEn(DB.tzDe(n)), limpio = t => String(t || '').replace(/\d{5,}/g, '#').slice(0, 160);
console.log('Negocio · estado', n.estado, '· ahora', DB.ahoraEn(DB.tzDe(n)));
const bs = (await DB.consulta(env, `negocios/${n.id}`, 'bookings', 'tid', n.id)).filter(b => String(b.creada || b.creado || b.fecha || b.inicio) >= hoy);
bs.slice(-8).forEach(b => console.log('Cita ·', b.estado, '· inicio', b.inicio, '· creada', b.creada || b.creado || '?'));
const l = (await DB.consulta(env, `negocios/${n.id}`, 'outbox', 'tid', n.id)).filter(m => String(m.fecha || '') >= hoy).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
l.slice(-15).forEach(m => console.log('Mensaje ·', m.fecha, '·', m.canal || 'WhatsApp', '·', m.flujo || limpio(m.tipo), '· para', m.para, '·', m.estado, '· dígitos', String(m.tel || '').replace(/\D/g, '').length, '· valores', m.wv?.length ?? '-', m.wa ? `· ${m.wa.modo || ''} ${m.wa.estado || ''} ${limpio(m.wa.error)}` : '', m.entrega ? `· ENTREGA ${m.entrega.estado} ${m.entrega.codigo || ''} ${limpio(m.entrega.motivo)}` : ''));
if (process.env.REENVIAR === 'si' && slug === 'prueba-glow') { const m = l.filter(m => m.flujo === 'confirmacion' && m.wa?.id).pop(); if (m) { await DB.escribir(env, `negocios/${n.id}/outbox/${m.id}`, { estado: 'pendiente' }); console.log('Total · la última confirmación vuelve a la cola'); } } // solo en el negocio de prueba
console.log('Total hoy:', bs.length, 'citas,', l.length, 'mensajes');
