// Salón de prueba: mensualidad de $1 y correos a Glow, para probar la suscripción completa. No cobra nada.
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, t = 'negocios/tqvf3pvj3t', C = 'somosglowapp@gmail.com';
const n = await DB.leer(env, t);
await DB.escribir(env, t, { avisosCorreo: true, cobro: { ...(n.cobro || {}), precioEspecial: 1 } });
await DB.escribir(env, t + '/privado/acceso', { duenoCorreo: C }); await DB.escribir(env, t + '/privado/correos', { para: C, desde: DB.ahoraPA() });
const v = await DB.leer(env, t); console.log('RES listo', v.cobro.precioEspecial, v.avisosCorreo, 'pagos', v.cobro.pagos || 0, 'auto', !!v.cobro.auto, 'proximo', v.cobro.proximo || '-');
