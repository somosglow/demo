// Salón de prueba: apaga su suscripción de $1 (autorizado por Wander) y dice por qué falló el cobro automático. No cobra nada.
import * as DB from '../asistente/db.js'; import { tocaCobrar } from '../asistente/cobros.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' }, t = 'negocios/tqvf3pvj3t', hoy = DB.hoyPA();
const n = await DB.leer(env, t), pc = await DB.leer(env, t + '/privado/cobro');
console.log('RES antes fallos', n.cobro.fallos || 0, 'reintento', n.cobro.reintento || '-', 'estado', n.estado, 'campos token', Object.keys(pc || {}).join(','), 'largo', String(pc?.token || '').length, 'forma', String(pc?.token || '').replace(/[a-z]/g, 'a').replace(/[A-Z]/g, 'A').replace(/\d/g, '0').slice(0, 60));
await DB.escribir(env, t, { cobro: { ...n.cobro, auto: false, reintento: null, proximo: '2027-01-25' } });
const v = await DB.leer(env, t); console.log('RES ahora auto', !!v.cobro.auto, 'toca hoy', tocaCobrar(v, hoy), 'toca en febrero', tocaCobrar(v, '2027-02-20'));
const o = (await DB.lista(env, 'negocios/glow/outbox')).filter(x => /cobro/i.test(x.tipo || '') && (x.fecha || '') >= '2026-12-26'); for (const x of o) console.log('RES AVISO', x.fecha, x.tipo, '|', String(x.texto).replace(/\d{6,}/g, '#'));
const todos = await DB.lista(env, 'negocios'); console.log('RES con cobro automático activo', todos.filter(x => x.cobro?.auto && !x.demo).length, 'de', todos.length);
