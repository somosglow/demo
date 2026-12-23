// Muestra (sin cambiar nada) el estado de los últimos WhatsApp de un negocio. Los registros son públicos: nunca imprime nombres, teléfonos ni textos.
import * as DB from './asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, slug = String(process.env.SLUG || '');
if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) throw new Error('Slug no válido');
const [n] = await DB.consulta(env, '', 'negocios', 'slug', slug); if (!n) throw new Error('No existe'); const hoy = DB.hoyEn(DB.tzDe(n)), limpio = t => String(t || '').replace(/\d{5,}/g, '#').slice(0, 160);
console.log('Negocio · horario', JSON.stringify(n.horario), '· cierres', JSON.stringify((n.cierres || []).map(c => c.fecha)));
console.log('Negocio · estado', n.estado, '· plan', n.plan, '· abono', !!n.deposito?.activo, '· cancelHoras', n.cancelHoras ?? 4, '· ahora', DB.ahoraEn(DB.tzDe(n)));
const bs = (await DB.consulta(env, `negocios/${n.id}`, 'bookings', 'tid', n.id)).filter(b => String(b.creada || b.creado || b.fecha || b.inicio) >= hoy);
bs.slice(-8).forEach(b => console.log('Cita ·', b.estado, '· inicio', b.inicio, '· creada', b.creada || b.creado || '?', '· autor', !!b._autor, '· origen', b.origen, '· auto', JSON.stringify(b.auto || null), '· campos', Object.keys(b).sort().join(',')));
const l = (await DB.consulta(env, `negocios/${n.id}`, 'outbox', 'tid', n.id)).filter(m => String(m.fecha || '') >= hoy).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
l.slice(-15).forEach(m => console.log('Mensaje ·', m.fecha, '·', m.canal || 'WhatsApp', '·', m.flujo || limpio(m.tipo), '· para', m.para, '·', m.estado, '· dígitos', String(m.tel || '').replace(/\D/g, '').length, '· valores', m.wv?.length ?? '-', m.wa ? `· ${m.wa.modo || ''} ${m.wa.estado || ''} ${limpio(m.wa.error)}` : '', m.entrega ? `· ENTREGA ${m.entrega.estado} ${m.entrega.codigo || ''} ${limpio(m.entrega.motivo)}` : ''));
if (process.env.REENVIAR === 'si' && slug === 'prueba-glow') { const m = l.filter(m => m.flujo === 'confirmacion' && m.wa?.id).pop(); if (m) { await DB.escribir(env, `negocios/${n.id}/outbox/${m.id}`, { estado: 'pendiente' }); console.log('Total · la última confirmación vuelve a la cola'); } } // solo en el negocio de prueba
if (process.env.REENVIAR === 'pro' && slug === 'prueba-glow') { await DB.escribir(env, 'negocios/' + n.id, { plan: 'Pro' }); console.log('Total · Prueba Glow pasa a plan Pro'); }
if (process.env.REENVIAR === 'politica') { const h = +(String(n.politica || '').match(/hasta (\d+) horas? antes/i) || [])[1]; if (h && h !== (n.cancelHoras ?? 4)) { await DB.escribir(env, 'negocios/' + n.id, { cancelHoras: h }); console.log('Total · cancelHoras pasa a', h, 'como dice su política'); } else console.log('Total · política y sistema ya coinciden o no lo dice'); }
console.log('Total hoy:', bs.length, 'citas,', l.length, 'mensajes');
if (slug === 'prueba-glow') for (const c of await DB.consulta(env, '', 'glow_clientes', 'tid', n.id)) { // conversación con la IA, solo del negocio de prueba y sin nombres, teléfonos ni códigos
  const ch = await DB.leer(env, 'glow_chats/whatsapp_' + c.id).catch(() => null); if (!ch) { console.log('Mensaje · la persona avisada todavía no ha escrito'); continue; }
  const nombres = String(ch.nombre || '').split(/\s+/).filter(x => x.length > 2), tapa = t => nombres.reduce((a, x) => a.split(x).join('[nombre]'), String(t)).replace(/\?(cita|confirmar)=\w+/g, '?$1=***').replace(/[\d+-]{7,}/g, '#').replace(/\n/g, ' ');
  console.log('Mensaje · chat · aviso', new Date(c.f - 5 * 3600e3).toISOString().slice(11, 16), '· IA en pausa:', (ch.callarHasta || 0) > Date.now());
  (ch.msgs || []).filter(x => x.f > c.f - 15 * 60e3).slice(-8).forEach(x => console.log('Mensaje ·', new Date(x.f - 5 * 3600e3).toISOString().slice(11, 16), '·', x.de, '·', tapa(x.t).slice(0, 420)));
}
