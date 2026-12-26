import test from 'node:test';
import assert from 'node:assert/strict';
import { cuerpoPago, leerConsulta, montoCuadra, dinero, nombreSeparado, nuevaOrden, crearPago, consultar, probar } from './tilopay.js';

test('cuerpo de processPayment: monto con 2 decimales, USD, captura y todos los billTo', () => {
  const c = cuerpoPago({ key: 'K', monto: 5, orden: 'ab-b1-x', retorno: 'https://w/r', cliente: { nombre: 'María José Pérez', tel: '+507 6123-4567', email: 'm@x.com' }, datos: { t: 'abono' } });
  assert.equal(c.amount, '5.00'); assert.equal(c.currency, 'USD'); assert.equal(c.capture, '1'); assert.equal(c.subscription, '0');
  assert.equal(c.billToCountry, 'PA'); assert.equal(c.billToTelephone, '50761234567'); assert.equal(c.billToEmail, 'm@x.com');
  for (const k of ['billToFirstName', 'billToLastName', 'billToAddress', 'billToAddress2', 'billToCity', 'billToState', 'billToZipPostCode']) assert.ok(c[k], k);
  assert.equal(JSON.parse(Buffer.from(c.returnData, 'base64').toString()).t, 'abono');
});
test('guardar tarjeta solo si se pide; correo inválido se reemplaza', () => {
  const c = cuerpoPago({ key: 'K', monto: 59, orden: 'gl-t1-x', retorno: 'r', guardarTarjeta: true, cliente: { email: 'malo' } });
  assert.equal(c.subscription, '1'); assert.notEqual(c.billToEmail, 'malo');
});
test('cobro mínimo $1, exige llave y orden válida', () => {
  assert.throws(() => cuerpoPago({ key: 'K', monto: 0.5, orden: 'ab-1-x' }));
  assert.throws(() => cuerpoPago({ key: '', monto: 5, orden: 'ab-1-x' }));
  assert.throws(() => cuerpoPago({ key: 'K', monto: 5, orden: 'a b' }));
});
test('consulta: aprobada solo con code 1 y de la orden pedida', () => {
  assert.equal(leerConsulta({ response: [{ orderNumber: 'o1', code: '1', amount: '5.00', environment: 'Test' }] }, 'o1').aprobada, true);
  assert.equal(leerConsulta({ response: [{ orderNumber: 'o1', code: '0', amount: '5.00' }] }, 'o1').aprobada, false);
  assert.equal(leerConsulta({ response: [{ orderNumber: 'otra', code: '1', amount: '5.00' }] }, 'o1').aprobada, false);
  assert.equal(leerConsulta({}, 'o1').aprobada, false);
});
test('monto, nombres y órdenes', () => {
  assert.equal(montoCuadra(5, 5), true); assert.equal(montoCuadra(4.98, 5), false); assert.equal(dinero(9.145), '9.15');
  assert.deepEqual(nombreSeparado('Ana'), { FirstName: 'Ana', LastName: 'Ana' });
  assert.deepEqual(nombreSeparado('Ana María Ruiz Paz'), { FirstName: 'Ana María', LastName: 'Ruiz Paz' });
  const a = nuevaOrden('ab', 'b-1'), b = nuevaOrden('ab', 'b-1'); assert.match(a, /^ab-b1-/); assert.ok(a.length <= 64); void b;
});
test('llamadas: login con bearer, processPayment devuelve la URL y consult verifica', async () => {
  const vistas = [];
  const f = async (url, o) => { vistas.push({ url, o }); const r = j => ({ json: async () => j });
    if (url.endsWith('/login')) return r({ access_token: 'TOK', expires_in: 86400 });
    if (url.endsWith('/processPayment')) return r({ type: '100', url: 'https://pago.tilopay/x' });
    if (url.endsWith('/consult')) return r({ response: [{ orderNumber: 'ab-1-x', code: '1', amount: '10.00', environment: 'Test' }] }); };
  const cred = { apiuser: 'u-' + Math.random(), password: 'p', key: 'K' };
  assert.equal((await crearPago(cred, { monto: 10, orden: 'ab-1-x', retorno: 'r' }, f)).url, 'https://pago.tilopay/x');
  const v = await consultar(cred, 'ab-1-x', f); assert.equal(v.aprobada, true); assert.equal(v.monto, 10);
  assert.equal(vistas.filter(x => x.url.endsWith('/login')).length, 1, 'el token se reutiliza');
  assert.equal(vistas[1].o.headers.authorization, 'bearer TOK');
});
test('credenciales malas: error claro', async () => {
  const f = async () => ({ json: async () => ({ message: 'Unauthorized' }) });
  await assert.rejects(() => probar({ apiuser: 'x', password: 'y', key: 'K' }, f), /no aceptó/);
});
test('cobro a tarjeta guardada: aprobado solo si Tilopay y consult lo confirman', async () => {
  const { cobrarGuardada } = await import('./tilopay.js');
  const hacer = (resp, code) => async (url) => ({ json: async () => url.endsWith('/login') ? { access_token: 'T', expires_in: 86400 }
    : url.endsWith('/processRecurrentPayment') ? resp : { response: [{ orderNumber: 'rc-1-x', code, amount: '49.00' }] } });
  const cred = () => ({ apiuser: 'u' + Math.random(), password: 'p', key: 'K' });
  assert.equal((await cobrarGuardada(cred(), { monto: 49, orden: 'rc-1-x', email: 'a@b.co', token: 'tok_abcdef12' }, hacer({ response: '1' }, '1'))).ok, true);
  assert.equal((await cobrarGuardada(cred(), { monto: 49, orden: 'rc-1-x', email: 'a@b.co', token: 'tok_abcdef12' }, hacer({ response: '0' }, '0'))).ok, false);
  await assert.rejects(() => cobrarGuardada(cred(), { monto: 49, orden: 'rc-1-x', email: 'a@b.co', token: '' }, hacer({}, '1')));
  await assert.rejects(() => cobrarGuardada(cred(), { monto: 49, orden: 'rc-1-x', email: '', token: 'tok_abcdef12' }, hacer({ response: '1' }, '1')), /correo/, 'sin el correo de la tarjeta no intenta cobrar');
});
test('abono máximo según la regla del negocio', async () => {
  const { abonoMaximo } = await import('./pagos.js');
  assert.equal(abonoMaximo({ plan: 'Básico', deposito: { activo: true, tipo: 'fijo', monto: 1 } }, 12), 1);
  assert.equal(abonoMaximo({ plan: 'Pro', deposito: { activo: true, tipo: 'pct', pct: 20 } }, 50), 10);
  assert.equal(abonoMaximo({ plan: 'Personal', deposito: { activo: true, monto: 5 } }, 50), 0);
});
test('comprobante por correo: no envía sin servicio activo y escapa el texto', async () => {
  const CO = await import('./correo.js');
  assert.equal(await CO.enviar({}, { para: 'a@b.co', asunto: 'x', html: 'y' }), false);
  let enviado; const f = async (u, o) => { enviado = JSON.parse(o.body); return { ok: true }; };
  assert.equal(await CO.enviar({ RESEND_API_KEY: 'k' }, { para: ['a@b.co', 'malo'], asunto: 'x', html: 'y' }, f), true);
  assert.deepEqual(enviado.to, ['a@b.co']);
  assert.ok(!CO.comprobanteHTML({ titulo: '<b>', negocio: 'n', filas: [['a', '<script>']] }).includes('<script>'));
});
test('si Tilopay deja el pago aprobado sin capturar, Glow lo captura', async () => {
  const { asegurarCaptura } = await import('./tilopay.js'); let pedida;
  const f = async (url, o) => ({ json: async () => url.endsWith('/login') ? { access_token: 'T', expires_in: 86400 } : (pedida = JSON.parse(o.body), { type: '100', ReasonCode: '1101' }) });
  const v = await asegurarCaptura({ apiuser: 'u' + Math.random(), password: 'p', key: 'K' }, { aprobada: true, capturada: false, orden: 'ab-1-x', monto: 1 }, f);
  assert.equal(v.capturada, true); assert.equal(pedida.type, '1'); assert.equal(pedida.amount, '1.00');
  const w = await asegurarCaptura({}, { aprobada: true, capturada: true, orden: 'o', monto: 1 }); assert.equal(w.capturada, true);
});

test('SDK: token con loginSdk (apiuser, password y key) y datos para Init', async () => {
  const { tokenSdk, datosSdk } = await import('./tilopay.js');
  let cuerpo, ruta; const f = async (u, o) => { ruta = u; cuerpo = JSON.parse(o.body); return { json: async () => ({ access_token: 'SDK1' }) }; };
  assert.equal(await tokenSdk({ apiuser: 'u-sdk', password: 'p', key: 'k' }, f), 'SDK1');
  assert.match(ruta, /\/api\/v1\/loginSdk$/); assert.deepEqual(cuerpo, { apiuser: 'u-sdk', password: 'p', key: 'k' });
  const d = datosSdk({ monto: 1, orden: 'ab-x-1', retorno: 'https://w/r', cliente: { nombre: 'Ana Pérez', tel: '6123-4567' }, emailRespaldo: 'cita-x@clientes.somosglow.app' });
  assert.equal(d.monto, '1.00'); assert.equal(d.email, 'cita-x@clientes.somosglow.app'); assert.equal(d.tel, '50761234567'); assert.equal(d.nombre, 'Ana');
  assert.throws(() => datosSdk({ monto: 0.5, orden: 'o', retorno: 'r' }));
});

test('abono recibido: sale con la plantilla aprobada y sus cinco datos, en orden', async () => {
  const { avisoAbono } = await import('./pagos.js'); const { planear, cuerpoWA } = await import('./envios.js');
  const m = avisoAbono({ nombre: 'Salón Uno' }, { codigo: 'AB12', inicio: '2027-01-08T15:00' }, { id: 'c1', nombre: 'Ana Pérez', tel: '+507 6123-4567' }, 10, 'TP-9');
  assert.deepEqual(m.wv, ['Ana', '$10.00', 'Salón Uno', 'viernes 8 de enero', '3:00 pm']); assert.match(m.texto, /AB12/); assert.match(m.texto, /TP-9/);
  const [p] = planear([m], { aprobadas: new Set(['glow_abono_recibido']) }); assert.equal(p.accion, 'propia');
  assert.equal(cuerpoWA('propia', '50761234567', m.texto, { flujo: m.flujo, valores: m.wv }).template.name, 'glow_abono_recibido');
});
