// Salón de prueba: programa UN cobro automático de $1 para el 27 dic (autorizado por Wander). No cobra: lo hace el servidor a las 8:00 a. m.
import * as DB from '../asistente/db.js'; import { tocaCobrar, montoMensual } from '../asistente/cobros.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, t = 'negocios/tqvf3pvj3t', dia = '2026-12-27';
const n = await DB.leer(env, t), pc = await DB.leer(env, t + '/privado/cobro');
if (DB.hoyPA() !== '2026-12-26' || montoMensual(n) !== 1 || !pc?.token || n.cobro.pagos !== 1 || n.email) { console.log('RES no cumple, no toco nada', montoMensual(n), !!pc?.token, n.cobro?.pagos, 'correo en ficha', !!n.email); process.exit(0); }
await DB.escribir(env, t + '/privado/cobro', { correo: 'negocio-tqvf3pvj3t@somosglow.app' });
await DB.escribir(env, t, { cobro: { ...n.cobro, auto: true, proximo: dia, reintento: null } });
const todos = await DB.lista(env, 'negocios'), v = todos.filter(x => tocaCobrar(x, dia));
console.log('RES hoy toca', todos.filter(x => tocaCobrar(x, DB.hoyPA())).length, '· el', dia, 'toca', v.length, 'es el de prueba', v[0]?.id === 'tqvf3pvj3t', 'monto', v.map(montoMensual).join(','), 'estado', n.estado);
