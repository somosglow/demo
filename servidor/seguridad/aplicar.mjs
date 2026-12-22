// Seguridad de la base de Glow (lo corre GitHub Actions con la cuenta de servicio):
// 1) Saca el código de invitación y el correo del dueño de la ficha pública de cada negocio y los guarda en privado/acceso.
// 2) Prueba las reglas de plataforma/firestore.rules contra casos de ataque y uso normal (API de Firebase Rules).
// 3) Solo si todas las pruebas pasan, publica las reglas.
import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';
import * as DB from '../asistente/db.js';

const PROY = 'glow-plataforma';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: PROY };
const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);

/* ---------- 1. Mover invitaciones ---------- */
let movidos = 0;
for (const n of await DB.lista(env, 'negocios')) {
  if (!n?.id || n.id === 'glow') continue;
  const quitar = ['invitacion', 'duenoCorreo'].filter(k => k in n);
  if (!quitar.length) continue;
  const prev = await DB.leer(env, `negocios/${n.id}/privado/acceso`);
  const datos = {};
  if (n.invitacion && !prev?.invitacion) datos.invitacion = String(n.invitacion);
  if (n.duenoCorreo && !prev?.duenoCorreo) datos.duenoCorreo = String(n.duenoCorreo);
  if (Object.keys(datos).length) await DB.escribir(env, `negocios/${n.id}/privado/acceso`, datos);
  await DB.borrarCampos(env, `negocios/${n.id}`, quitar);
  movidos++;
}
console.log(`Invitaciones movidas a privado: ${movidos} negocio(s)`);
/* Comisión, teléfono, correo y PIN del equipo: fuera de la ficha pública (la lee cualquiera) → privado/equipo y privado/pins. */
let equipos = 0;
for (const n of await DB.lista(env, 'negocios')) { if (!n?.id || n.id === 'glow') continue; const priv = {}, pins = {}, limpiar = [];
  for (const m of await DB.lista(env, `negocios/${n.id}/staff`)) { const ks = ['comision', 'tel', 'email', 'pin'].filter(k => k in m); if (!ks.length) continue; limpiar.push([m.id, ks]);
    priv[m.id] = Object.fromEntries(ks.filter(k => k !== 'pin' && m[k] != null).map(k => [k, m[k]])); if (m.pin != null) pins[m.id] = String(m.pin); }
  if (!limpiar.length) continue;
  const ya = (await DB.leer(env, `negocios/${n.id}/privado/equipo`)) || {}, yaP = (await DB.leer(env, `negocios/${n.id}/privado/pins`)) || {};
  await DB.escribir(env, `negocios/${n.id}/privado/equipo`, Object.fromEntries(Object.entries(priv).map(([k, v]) => [k, { ...v, ...(ya[k] || {}) }])));
  const np = Object.fromEntries(Object.entries(pins).filter(([k]) => !yaP[k])); if (Object.keys(np).length) await DB.escribir(env, `negocios/${n.id}/privado/pins`, np);
  for (const [id, ks] of limpiar) await DB.borrarCampos(env, `negocios/${n.id}/staff/${id}`, ks);
  equipos++; }
console.log(`Datos privados del equipo movidos: ${equipos} negocio(s)`);

/* ---------- token con permiso para las reglas ---------- */
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const cuerpo = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
const jwt = cuerpo + '.' + createSign('RSA-SHA256').update(cuerpo).sign(sa.private_key).toString('base64url');
const tk = (await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt })).json()).access_token;
if (!tk) throw new Error('Sin token para las reglas');
const R = 'https://firebaserules.googleapis.com/v1/projects/' + PROY;
async function api(url, op = {}) { const r = await fetch(url, { ...op, headers: { authorization: 'Bearer ' + tk, 'content-type': 'application/json' } }); const j = await r.json(); if (!r.ok) throw new Error(url + ' → ' + JSON.stringify(j)); return j; }

const content = readFileSync(new URL('../../plataforma/firestore.rules', import.meta.url), 'utf8');
const source = { files: [{ name: 'firestore.rules', content }] };

/* ---------- 2. Probar ---------- */
const D = '/databases/(default)/documents';
const auth = (uid, anon = false) => ({ uid, token: { firebase: { sign_in_provider: anon ? 'anonymous' : 'password' } } });
const ex = (ruta, v) => ({ function: 'exists', args: [{ exactValue: D + ruta }], result: { value: v } });
const gt = (ruta, data) => ({ function: 'get', args: [{ exactValue: D + ruta }], result: { value: { data } } });
const neg = { nombre: 'Salón A', plan: 'Pro', estado: 'activo', cobro: { proximo: '2027-01-16', pagos: 0, auto: false, prueba: '2027-01-16' } };
const dueno = [ex('/admins/u1', false), ex('/negocios/t1/miembros/u1', true)];
const extraño = [ex('/admins/u2', false), ex('/negocios/t1/miembros/u2', false)];
const cita = { tid: 't1', cid: 'c1', items: ['s1'], staffId: 'm1', inicio: '2027-01-05T10:00', dur: 30, total: 10, bruto: 10, descuento: 0, estado: 'confirmada', pago: { pagado: 0 }, _autor: 'a1' };
const casos = [
  ['Cualquiera ve la ficha pública del negocio', 'ALLOW', { path: D + '/negocios/t1', method: 'get' }, neg, []],
  ['Un extraño NO se une con un código inventado', 'DENY', { auth: auth('u2'), path: D + '/negocios/t1/miembros/u2', method: 'create', resource: { data: { codigo: 'HACK00', rol: 'dueno' } } }, null, [...extraño, ex('/negocios/t1/privado/acceso', true), gt('/negocios/t1/privado/acceso', { invitacion: 'REAL12' })]],
  ['El dueño se une con su código correcto', 'ALLOW', { auth: auth('u2'), path: D + '/negocios/t1/miembros/u2', method: 'create', resource: { data: { codigo: 'REAL12', rol: 'dueno' } } }, null, [...extraño, ex('/negocios/t1/privado/acceso', true), gt('/negocios/t1/privado/acceso', { invitacion: 'REAL12' })]],
  ['Nadie se une si el negocio no tiene código privado', 'DENY', { auth: auth('u2'), path: D + '/negocios/t1/miembros/u2', method: 'create', resource: { data: { codigo: '', rol: 'dueno' } } }, null, [...extraño, ex('/negocios/t1/privado/acceso', false)]],
  ['Un cliente invitado NO lee los datos privados', 'DENY', { auth: auth('a1', true), path: D + '/negocios/t1/privado/acceso', method: 'get' }, { invitacion: 'REAL12' }, []],
  ['Un extraño NO lee los datos privados', 'DENY', { auth: auth('u2'), path: D + '/negocios/t1/privado/yappy', method: 'get' }, { clave: 'x' }, extraño],
  ['El dueño cambia el nombre de su negocio', 'ALLOW', { auth: auth('u1'), path: D + '/negocios/t1', method: 'update', resource: { data: { ...neg, nombre: 'Salón B' } } }, neg, dueno],
  ['El dueño activa el cobro automático', 'ALLOW', { auth: auth('u1'), path: D + '/negocios/t1', method: 'update', resource: { data: { ...neg, cobro: { ...neg.cobro, auto: true } } } }, neg, dueno],
  ['El dueño NO se regala meses (fecha de cobro)', 'DENY', { auth: auth('u1'), path: D + '/negocios/t1', method: 'update', resource: { data: { ...neg, cobro: { ...neg.cobro, proximo: '2030-01-01' } } } }, neg, dueno],
  ['El dueño NO se marca pagos', 'DENY', { auth: auth('u1'), path: D + '/negocios/t1', method: 'update', resource: { data: { ...neg, cobro: { ...neg.cobro, pagos: 5 } } } }, neg, dueno],
  ['El dueño NO se reactiva si Glow lo suspendió', 'DENY', { auth: auth('u1'), path: D + '/negocios/t1', method: 'update', resource: { data: { ...neg, estado: 'suspendido' } } }, { ...neg, estado: 'suspendido' }, dueno],
  ['El dueño NO pone un código en la ficha pública', 'DENY', { auth: auth('u1'), path: D + '/negocios/t1', method: 'update', resource: { data: { ...neg, invitacion: 'ABC123' } } }, neg, dueno],
  ['Un extraño NO cambia un negocio ajeno', 'DENY', { auth: auth('u2'), path: D + '/negocios/t1', method: 'update', resource: { data: { ...neg, nombre: 'X' } } }, neg, extraño],
  ['Un extraño NO lee los clientes de otro negocio', 'DENY', { auth: auth('u2'), path: D + '/negocios/t1/clients/c1', method: 'get' }, { nombre: 'Ana', tel: '6000-0000', _autor: 'a9' }, extraño],
  ['Un cliente reserva normal', 'ALLOW', { auth: auth('a1', true), path: D + '/negocios/t1/bookings/b123', method: 'create', resource: { data: cita } }, null, []],
  ['Un cliente NO bloquea la agenda con una cita de mil horas', 'DENY', { auth: auth('a1', true), path: D + '/negocios/t1/bookings/b123', method: 'create', resource: { data: { ...cita, dur: 60000 } } }, null, []],
  ['Un cliente NO crea una cita ya pagada', 'DENY', { auth: auth('a1', true), path: D + '/negocios/t1/bookings/b123', method: 'create', resource: { data: { ...cita, pago: { pagado: 50 } } } }, null, []],
  ['Un cliente NO confirma sin pagar una cita que espera su abono', 'DENY', { auth: auth('a1', true), path: D + '/negocios/t1/bookings/b123', method: 'update', resource: { data: { ...cita, estado: 'confirmada' } } }, { ...cita, estado: 'pendiente' }, []],
  ['Un cliente cancela su cita', 'ALLOW', { auth: auth('a1', true), path: D + '/negocios/t1/bookings/b123', method: 'update', resource: { data: { ...cita, estado: 'cancelada' } } }, { ...cita, estado: 'pendiente' }, []],
  ['Un cliente avisa que llegó', 'ALLOW', { auth: auth('a1', true), path: D + '/negocios/t1/bookings/b123', method: 'update', resource: { data: { ...cita, estado: 'llegó' } } }, cita, []],
  ['Una persona guarda sus propios datos', 'ALLOW', { auth: auth('u2'), path: D + '/usuarios/u2', method: 'create', resource: { data: { nombre: 'Ana', correo: 'ana@x.com', tel: '6000-0000', entrada: 'google.com' } } }, null, extraño],
  ['Una persona NO lee los datos de otra', 'DENY', { auth: auth('u2'), path: D + '/usuarios/u9', method: 'get' }, { nombre: 'Luis', tel: '6111-1111' }, extraño],
  ['Una persona NO cambia los datos de otra', 'DENY', { auth: auth('u2'), path: D + '/usuarios/u9', method: 'update', resource: { data: { nombre: 'X' } } }, { nombre: 'Luis' }, extraño],
  ['Un invitado NO crea ficha de usuario', 'DENY', { auth: auth('a1', true), path: D + '/usuarios/a1', method: 'create', resource: { data: { nombre: 'X' } } }, null, []],
  ['Nadie mete campos raros en su ficha', 'DENY', { auth: auth('u2'), path: D + '/usuarios/u2', method: 'create', resource: { data: { nombre: 'Ana', admin: true } } }, null, extraño],
  ['Un cliente con cuenta reserva normal', 'ALLOW', { auth: auth('u2'), path: D + '/negocios/t1/bookings/b123', method: 'create', resource: { data: { ...cita, _autor: 'u2' } } }, null, extraño],
  ['Un cliente con cuenta ve su cita', 'ALLOW', { auth: auth('u2'), path: D + '/negocios/t1/bookings/b123', method: 'get' }, { ...cita, _autor: 'u2' }, extraño],
  ['Nadie toca el candado de horas', 'DENY', { auth: auth('u1'), path: D + '/candados/t1_m1_2027-01-05', method: 'create', resource: { data: { l: [] } } }, null, []],
];
// el estado "suspendido": el dueño intenta volver a activo
casos[10][2].resource.data.estado = 'activo';
const testCases = casos.map(([, expectation, request, resource, functionMocks]) => ({ expectation, request: { time: new Date().toISOString(), ...request }, ...(resource ? { resource: { data: resource } } : {}), functionMocks }));
const t = await api(R + ':test', { method: 'POST', body: JSON.stringify({ source, testSuite: { testCases } }) });
if (t.issues?.length) { console.log('Problemas al leer las reglas:', JSON.stringify(t.issues, null, 1)); process.exit(1); }
let malos = 0;
(t.testResults || []).forEach((r, i) => { const ok = r.state === 'SUCCESS'; if (!ok) malos++; console.log(`${ok ? '✅' : '❌'} ${casos[i][0]}${ok ? '' : ' → ' + JSON.stringify(r.debugMessages || r.errorPosition || r)}`); });
if (malos) { console.log(`${malos} prueba(s) fallaron: NO se publican las reglas.`); process.exit(1); }

/* ---------- 3. Publicar ---------- */
const actual = await api(R + '/releases/cloud.firestore').catch(() => null);
if (actual?.rulesetName) { const viejo = await api('https://firebaserules.googleapis.com/v1/' + actual.rulesetName); console.log('Reglas que estaban publicadas:', viejo.source?.files?.[0]?.content === content ? 'iguales' : 'distintas (se reemplazan)'); }
const rs = await api(R + '/rulesets', { method: 'POST', body: JSON.stringify({ source }) });
const nombre = `projects/${PROY}/releases/cloud.firestore`;
if (actual) await api('https://firebaserules.googleapis.com/v1/' + nombre, { method: 'PATCH', body: JSON.stringify({ release: { name: nombre, rulesetName: rs.name } }) });
else await api(R + '/releases', { method: 'POST', body: JSON.stringify({ name: nombre, rulesetName: rs.name }) });
console.log(`Reglas publicadas: ${rs.name} (${casos.length} de ${casos.length} pruebas pasaron)`);
