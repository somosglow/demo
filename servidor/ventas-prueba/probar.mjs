// Prueba del puente servidor → Glow Ventas. Solo imprime estados, nunca la clave.
import * as VEN from '../asistente/ventas.js';
const env = { VENTAS_URL: process.env.VENTAS_URL, VENTAS_CLAVE: process.env.VENTAS_CLAVE };
const n = { id: 'prueba-ventas-1', nombre: 'PRUEBA Glow (borrar)', email: 'somosglowapp@gmail.com', tel: '60000000', plan: 'pro', zona: 'Prueba' };
console.log('activo', VEN.activo(env));
console.log('registro', await VEN.registro(env, n));
console.log('capacitacion', await VEN.capacitacion(env, n, { fecha: '2026-12-23', hora: '12:00', modo: 'Videollamada' }));
console.log('correo', await VEN.correo(env, { para: ['somosglowapp@gmail.com'], asunto: 'Prueba: correo del servidor por Gmail de Glow', html: '<p>Si ves esto, los comprobantes del servidor ya salen por el Gmail de Glow.</p>' }));
