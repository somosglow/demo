// Solo lectura: negocios creados estos días. Sin nombres de personas, correos ni teléfonos.
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' };
for (const n of (await DB.lista(env, 'negocios')).filter(n => !n.demo)) { const m = await DB.lista(env, `negocios/${n.id}/miembros`).catch(() => []), b = await DB.lista(env, `negocios/${n.id}/bookings`).catch(() => []); console.log('RES', n.slug, 'estado', n.estado, 'plan', n.plan, 'publico', !!n.publico, 'creado', String(n.creado || n.alta || '').slice(0, 16), 'cuentas', m.length, 'citas', b.length, 'cobro', n.cobro?.estado || '-'); }
