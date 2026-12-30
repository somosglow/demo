// Solo lectura: cómo va la prueba en los salones de la familia. Imprime conteos, nunca nombres ni teléfonos.
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, hoy = DB.hoyPA();
const N = (await DB.lista(env, 'negocios')).filter(n => ['king-via', 'wanda-vistaalegre', 'king-coronado', 'wanda-coronado'].includes(n.slug));
for (const n of N) { const L = async c => { try { return await DB.lista(env, `negocios/${n.id}/${c}`); } catch (e) { return []; } };
  const [b, m, p, o] = await Promise.all([L('bookings'), L('miembros'), L('pagos'), L('outbox')]), c = (k, a = b) => { const r = {}; for (const x of a) { const v = String(x[k] || '-').slice(0, 20); r[v] = (r[v] || 0) + 1; } return JSON.stringify(r); }, act = b.filter(x => (x.creado || '') >= '2026-12-26');
  console.log('RES', n.slug, 'publico', !!n.publico, 'cuentas', m.length, 'citas', b.length, '| hoy', b.filter(x => (x.inicio || '').startsWith(hoy)).length, c('estado', b.filter(x => (x.inicio || '').startsWith(hoy))), '| creadas desde el 26 por origen', c('origen', act), '| cobros', p.length, '| mensajes 24h', c('estado', o.filter(x => (x.fecha || '') >= '2026-12-27T15')), '| correos avisos', !!n.avisosCorreo, 'tel', !!n.tel); }

// qué avisos no salieron (tipo y si llevaba variables; sin nombres ni teléfonos)
for (const n of N) { const o = await DB.lista(env, `negocios/${n.id}/outbox`).catch(() => []); for (const x of o.filter(x => (x.fecha || '') >= '2026-12-27')) console.log('RES', n.slug, (x.fecha || '').slice(0, 16), x.estado, x.flujo || x.tipo, x.para || '-', x.canal, 'wv', !!x.wv, String(x.error || '').replace(/\d{5,}/g, '#').slice(0, 80)); }
