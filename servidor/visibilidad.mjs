// Muestra u oculta un negocio en el mapa, el buscador y el directorio de Glow. No borra nada: sus citas, clientes y su link siguen igual.
// Acciones: ver · ocultar · mostrar · prueba (oculta y marca como negocio de prueba, fuera de Google)
import * as DB from './asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, slug = String(process.env.SLUG || '').trim(), accion = process.env.ACCION || 'ver';
if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) throw new Error('Slug no válido');
const CAMBIO = { ocultar: { publico: false }, mostrar: { publico: true, prueba: false }, prueba: { publico: false, prueba: true } }[accion];
const l = await DB.consulta(env, '', 'negocios', 'slug', slug);
if (l.length !== 1) throw new Error(`Se esperaba 1 negocio con ese link y hay ${l.length}. No se cambió nada.`);
const di = n => `${slug}: publico=${n.publico !== false} prueba=${!!n.prueba} estado=${n.estado}`;
console.log('Antes ·', di(l[0])); if (CAMBIO) { await DB.escribir(env, 'negocios/' + l[0].id, CAMBIO); console.log('Ahora ·', di(await DB.leer(env, 'negocios/' + l[0].id))); }
