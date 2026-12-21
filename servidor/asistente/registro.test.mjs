import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { verificarToken, prepararNegocio } from './registro.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
const b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const firmar = (c, kid = 'k1') => { const h = b({ alg: 'RS256', kid }), p = b(c); const s = createSign('RSA-SHA256'); s.update(h + '.' + p); return h + '.' + p + '.' + s.sign(privateKey).toString('base64url'); };
const env = { FIREBASE_PROJECT: 'glow-plataforma' };
const fetcher = async () => ({ json: async () => ({ keys: [jwk] }) });
const ahora = 1800000000000; const seg = ahora / 1000;
const base = { aud: 'glow-plataforma', iss: 'https://securetoken.google.com/glow-plataforma', sub: 'u1', email: 'a@b.co', iat: seg - 10, exp: seg + 3000, firebase: { sign_in_provider: 'password' } };

test('registro: acepta el token válido de Firebase y rechaza los malos', async () => {
  assert.deepEqual(await verificarToken(env, firmar(base), { fetcher, ahora }), { uid: 'u1', email: 'a@b.co', proveedor: 'password' });
  await assert.rejects(verificarToken(env, firmar({ ...base, aud: 'otro' }), { fetcher, ahora }), /inválida/);
  await assert.rejects(verificarToken(env, firmar({ ...base, exp: seg - 1 }), { fetcher, ahora }), /vencida/);
  await assert.rejects(verificarToken(env, firmar({ ...base, firebase: { sign_in_provider: 'anonymous' } }), { fetcher, ahora }), /correo/);
  const malo = firmar(base).split('.'); malo[1] = b({ ...base, sub: 'otro' });
  await assert.rejects(verificarToken(env, malo.join('.'), { fetcher, ahora }), /inválida/);
});

test('registro: el servidor fija prueba de 15 días, sin instalación, y no deja tocar el cobro', () => {
  const t = prepararNegocio({ id: 'tabc123', slug: 'mi-salon', nombre: ' Mi Salón ', plan: 'Pro', tipo: 'salon', cobro: { pagos: 9, instPagada: 'x' }, demo: true, invitacion: 'HACK' }, { uid: 'u1', email: 'a@b.co', hoy: '2027-01-01', invitacion: 'ABC123' });
  assert.equal(t.nombre, 'Mi Salón'); assert.equal(t.demo, false); assert.equal(t.invitacion, undefined); assert.equal(t.duenoCorreo, undefined); assert.equal(t.duenoUid, 'u1');
  assert.deepEqual(t.cobro, { alta: '2027-01-01', inst: 'propia', instPagada: '', proximo: '2027-01-16', prueba: '2027-01-16', mesGratis: false, pagos: 0, auto: false, requiereTarjeta: true });
  assert.throws(() => prepararNegocio({ id: 'x', slug: 'mi', nombre: 'A' }, { uid: 'u', hoy: '2027-01-01' }));
  assert.equal(prepararNegocio({ id: 'tabc123', slug: 'ok-1', nombre: 'Ok', plan: 'Gratis' }, { uid: 'u', hoy: '2027-01-01' }).plan, 'Básico');
});

test('foto de la lista de precios: limpia lo que devuelve la IA', async () => {
  const { leerPrecios, limpiarServicios } = await import('./registro.js');
  assert.deepEqual(limpiarServicios({ servicios: [{ cat: 'Cortes', nombre: 'Corte clásico', dur: 32, precio: '12' }, { nombre: 'x', precio: 5 }, { nombre: 'Barba', precio: 0 }] }), [{ cat: 'Cortes', nombre: 'Corte clásico', dur: 30, precio: 12 }]);
  const req = cuerpo => ({ json: async () => cuerpo });
  const img = 'data:image/jpeg;base64,' + Buffer.from('foto').toString('base64');
  assert.equal((await leerPrecios(req({ imagen: img }), {})).status, 503);
  assert.equal((await leerPrecios(req({ imagen: 'hola' }), { ANTHROPIC_API_KEY: 'k' })).status, 400);
  const f = async (u, o) => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: 'Aquí va:\n{"servicios":[{"cat":"Uñas","nombre":"Acrílicas","dur":90,"precio":35}]}' }] }) });
  const r = await leerPrecios(req({ imagen: img, tipo: 'unas' }), { ANTHROPIC_API_KEY: 'k' }, f);
  assert.deepEqual(await r.json(), { servicios: [{ cat: 'Uñas', nombre: 'Acrílicas', dur: 90, precio: 35 }] });
  let fotos = 0; const g = async (u, o) => { fotos = JSON.parse(o.body).messages[0].content.filter(c => c.type === 'image').length; return f(u, o); };
  await leerPrecios(req({ imagenes: [img, img, img] }), { ANTHROPIC_API_KEY: 'k' }, g); assert.equal(fotos, 3);
  assert.equal(limpiarServicios({ servicios: [{ nombre: 'Corte', precio: 10 }, { nombre: 'corte', precio: 10 }] }).length, 1);
});

test('foto de la libreta de clientes: nombres y teléfonos de Panamá', async () => {
  const { limpiarClientes } = await import('./registro.js');
  assert.deepEqual(limpiarClientes({ clientes: [{ nombre: 'María Pérez', tel: '+507 6123 4567' }, { nombre: 'José', tel: '' }, { nombre: 'María Pérez', tel: '61234567' }, { nombre: 'x', tel: '6' }] }),
    [{ nombre: 'María Pérez', tel: '6123-4567' }, { nombre: 'José', tel: '' }]);
});

test('crear: sin aceptar los términos no se crea el negocio', async () => {
  const { crear } = await import('./registro.js');
  const req = new Request('https://x/negocios/crear', { method: 'POST', body: JSON.stringify({ token: 't', tenant: { id: 'abc123', slug: 'mi-salon', nombre: 'Mi Salón' } }) });
  const r = await crear(req, {}, { verificar: async () => { throw new Error('no debería verificar'); } });
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /Términos/);
});
