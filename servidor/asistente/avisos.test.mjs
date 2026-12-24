import test from 'node:test'; import assert from 'node:assert/strict'; import { generateKeyPairSync } from 'node:crypto';
import { repartir, avisar, prueba, cuerpo } from './avisos.js'; import * as DB from './db.js';
const k = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const env = { FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'a@b', private_key: k.privateKey }) }, real = globalThis.fetch;
globalThis.fetch = async (u, o) => /oauth2/.test(u) ? { json: async () => ({ access_token: 't' }) } : real(u, o);
const disp = { aaaaaaaaaaaaaaaaaaaa: { token: 'T1', quien: 'm1' }, bbbbbbbbbbbbbbbbbbbb: { token: 'T2', quien: 'm2' }, cccccccccccccccccccc: { token: 'T3', quien: 'panel' } };
const base = msgs => { const d = { 'negocios/x01': { id: 'x01', slug: 'uno', nombre: 'Uno' }, 'negocios/x01/privado/avisos': { disp: { ...disp } } };
  return { d, leer: async (_, r) => d[r] || null, escribir: async (_, r, v) => { d[r] = { ...d[r], ...v }; }, rango: async (_, _p, _c, _f, desde) => msgs.filter(m => m.fecha >= desde), ahoraEn: DB.ahoraEn, tzDe: DB.tzDe }; };
test('avisos: al profesional solo lo suyo, al panel lo del panel, y nada a clientes', () => {
  const v = repartir([{ id: '1', canal: 'Equipo', staffId: 'm1', texto: 'a' }, { id: '2', canal: 'Panel', texto: 'b' }, { id: '3', canal: 'WhatsApp', texto: 'c' }, { id: '4', canal: 'Equipo', texto: 'sin dueño' }], disp);
  assert.deepEqual(v.map(x => x.d.token + x.m.id), ['T11', 'T32']); assert.equal(repartir([{ id: '1', canal: 'Panel', texto: 'x' }], disp, ['1']).length, 0);
  assert.match(cuerpo({ slug: 'uno', nombre: 'Uno' }, disp.aaaaaaaaaaaaaaaaaaaa, { id: '1', texto: 'a' }).message.data.url, /#\/s\/uno\/equipo$/);
});
test('avisos: no se repiten y el celular que ya no existe se borra', async () => {
  const f0 = DB.ahoraEn(DB.tzDe({})), db = base([{ id: 'o1', canal: 'Equipo', staffId: 'm1', texto: 'Nueva cita', fecha: f0 }, { id: 'o2', canal: 'Panel', texto: 'Llegó', fecha: f0 }, { id: 'o0', canal: 'Panel', texto: 'vieja', fecha: '2020-01-01T10:00' }]); const env2 = [];
  const f = async (u, o) => { const t = JSON.parse(o.body).message.token; env2.push(t); return t === 'T3' ? { ok: false, status: 404, json: async () => ({ error: { details: [{ errorCode: 'UNREGISTERED' }] } }) } : { ok: true }; };
  assert.equal(await avisar(env, 'x01', { db, f }), 1); assert.deepEqual(env2, ['T1', 'T3']); assert.ok(!('cccccccccccccccccccc' in db.d['negocios/x01/privado/avisos'].disp));
  assert.equal(await avisar(env, 'x01', { db, f }), 0); assert.equal(env2.length, 2); assert.equal(await avisar(env, '../x', { db, f }), 0);
  assert.equal(await prueba(env, { tid: 'x01', id: 'aaaaaaaaaaaaaaaaaaaa' }, { db, f }), 'ok'); assert.equal(await prueba(env, { tid: 'x01', id: 'zz' }, { db, f }), 'no');
});
test('avisos: recepción recibe citas y llegadas, no los reportes del dueño', () => {
  const d = { r: { token: 'R', quien: 'recepcion' }, p: { token: 'P', quien: 'panel' } }, v = repartir([{ id: '1', canal: 'Panel', tipo: 'Llegada', texto: 'a' }, { id: '2', canal: 'Panel', tipo: 'Reporte del mes', texto: 'b' }, { id: '3', canal: 'Panel', flujo: 'resumen_dia', texto: 'c' }], d);
  assert.deepEqual(v.map(x => x.d.token + x.m.id), ['R1', 'P1', 'P2', 'P3']); assert.match(cuerpo({ slug: 'uno' }, d.r, { texto: 'a' }).message.data.url, /recepcion$/);
});
test('avisos: «tu próximo cliente» suena una sola vez y solo a su profesional', async () => {
  const { proximos } = await import('./avisos.js'); const db = base([]), ah = DB.ahoraEn(DB.tzDe({})), en = m => new Date(Date.parse(ah + ':00Z') + m * 60e3).toISOString().slice(0, 16); const t = [];
  db.rango = async (_, _p, c, _f, a, z) => c === 'bookings' ? [{ id: 'b1', staffId: 'm1', cid: 'c1', items: ['s1'], inicio: en(12), estado: 'confirmada' }, { id: 'b2', staffId: 'm9', cid: 'c1', items: [], inicio: en(12), estado: 'confirmada' }].filter(b => b.inicio >= a && b.inicio < z) : []; db.leerVarios = async () => ({ 'negocios/x01/clients/c1': { nombre: 'Luz' } });
  const ns = [db.d['negocios/x01']], as = () => ({ 'negocios/x01/privado/avisos': db.d['negocios/x01/privado/avisos'] }), f = async (u, o) => { t.push(JSON.parse(o.body).message); return { ok: true }; };
  assert.equal(await proximos(env, ns, as(), { db, f }), 1); assert.equal(t[0].token, 'T1'); assert.match(t[0].data.titulo, /12 min/); assert.match(t[0].data.texto, /Luz/); assert.equal(await proximos(env, ns, as(), { db, f }), 0);
});
