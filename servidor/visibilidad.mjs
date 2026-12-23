// Muestra u oculta negocios en el mapa, el buscador y el directorio de Glow. No borra nada: sus citas, clientes y su link siguen igual.
// SLUG acepta varios separados por comas. Acciones: ver · ocultar · mostrar · prueba (oculta y marca como negocio de prueba, fuera de Google)
import * as DB from './asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, slugs = String(process.env.SLUG || '').split(',').map(x => x.trim()).filter(Boolean), accion = process.env.ACCION || 'ver';
if (!slugs.length || slugs.some(s => !/^[a-z0-9][a-z0-9-]{1,60}$/.test(s))) throw new Error('Slug no válido');
const CAMBIO = { ocultar: { publico: false }, mostrar: { publico: true, prueba: false }, prueba: { publico: false, prueba: true } }[accion];
const di = n => `${n.slug}: publico=${n.publico !== false} prueba=${!!n.prueba} estado=${n.estado} mercado=${n.mercado !== false} ubicacion=${n.geo ? (n.geoAprox ? 'aproximada' : 'exacta') : 'no'}`;
const ns = []; for (const s of slugs) { const l = await DB.consulta(env, '', 'negocios', 'slug', s); if (l.length !== 1) throw new Error(`${s}: se esperaba 1 negocio con ese link y hay ${l.length}. No se cambió nada.`); ns.push(l[0]); }
for (const n of ns) { console.log('Antes ·', di(n)); if (CAMBIO) { await DB.escribir(env, 'negocios/' + n.id, CAMBIO); console.log('Ahora ·', di(await DB.leer(env, 'negocios/' + n.id))); } }
