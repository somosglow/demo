// Salón de prueba: adelanta su próximo cobro de $1 a hoy (autorizado por Wander). No cobra: lo hace el servidor a las 8:00 a. m.
import * as DB from '../asistente/db.js'; import { tocaCobrar, montoMensual } from '../asistente/cobros.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, t = 'negocios/tqvf3pvj3t', hoy = DB.hoyPA();
const n = await DB.leer(env, t), pc = await DB.leer(env, t + '/privado/cobro');
if (montoMensual(n) !== 1 || !n.cobro?.auto || !pc?.token || n.cobro.pagos !== 1) { console.log('RES no cumple, no toco nada', montoMensual(n), !!n.cobro?.auto, !!pc?.token, n.cobro?.pagos); process.exit(0); }
await DB.escribir(env, t, { cobro: { ...n.cobro, proximo: hoy } });
const v = (await DB.lista(env, 'negocios')).filter(x => tocaCobrar(x, hoy));
console.log('RES proximo', hoy, 'negocios a cobrar hoy', v.length, 'es el de prueba', v[0]?.id === 'tqvf3pvj3t', 'monto', v.map(montoMensual).join(','), 'correo', !!n.email);
