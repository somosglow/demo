import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoCliente, estados, rutaEnvio } from './envios.js';
import { misCitas, usarCitas, mia } from './citas.js';
import { clienteDe, sistemaCliente } from './glow.js';
const n = { id: 't1', slug: 'king-via', nombre: 'King', tel: '6111-2222' };
const m = { para: 'cliente', flujo: 'rec24', texto: 'Hola Ana, te recordamos tu cita. Confírmala aquí: https://somosglowapp.com/king-via?confirmar=AB12. Gracias.' };
test('el aviso enviado desde el número de Glow deja anotado de qué negocio es el cliente', () => {
  const [ruta, d] = avisoCliente({ n, m, para: '50760001111' }); assert.equal(ruta, 'glow_clientes/50760001111'); assert.equal(d.tid, 't1');
  assert.equal(d.link, 'https://somosglowapp.com/king-via?confirmar=AB12'); assert.equal(d.telNegocio, '+50761112222');
  assert.equal(avisoCliente({ n, m, para: '50760001111', propio: true }), null); assert.equal(avisoCliente({ n, m: { ...m, para: 'dueno' }, para: '50760001111' }), null);
});
test('quien contesta un aviso reciente es cliente del negocio; con uno viejo o en otro canal, no', async () => {
  const db = f => ({ leer: async () => ({ tid: 't1', negocio: 'King', f }) }), w = { canal: 'whatsapp', de: '50760001111' };
  assert.equal((await clienteDe({}, w, db(Date.now())))?.tid, 't1'); assert.equal(await clienteDe({}, w, db(Date.now() - 91 * 864e5)), null);
  assert.equal(await clienteDe({}, { ...w, canal: 'instagram' }, db(Date.now())), null); assert.equal(await clienteDe({}, w, { leer: async () => null }), null);
});
test('las instrucciones para clientes resuelven en el chat y no venden Glow; agendar por chat depende del plan', () => {
  const c = { negocio: 'King', texto: m.texto, link: 'L', reserva: 'https://somosglowapp.com/king-via', telNegocio: '' }, n = { nombre: 'King', slug: 'king-via', horario: {} };
  const pro = sistemaCliente(c, { ...n, plan: 'Pro' }), bas = sistemaCliente(c, { ...n, plan: 'Básico' });
  assert.match(pro, /agéndala cuando diga que sí/); assert.match(bas, /se reservan en https/); assert.match(pro, /hoy \S+ \d+ de \S+ = 20/); assert.doesNotMatch(pro + bas, /undefined|\$\d/);
});
test('si Meta rechaza un mensaje después de aceptarlo, queda como error con su motivo; si lo entrega, queda anotado', async () => {
  const w = {}, db = { leer: async (_, r) => r === rutaEnvio('wamid.A/b==') ? { ruta: 'negocios/t1/outbox/m1' } : null, escribir: async (_, r, d) => { w[r] = d; } };
  const d = s => ({ entry: [{ changes: [{ value: { statuses: [s] } }] }] });
  assert.equal(await estados({}, d({ id: 'wamid.A/b==', status: 'failed', errors: [{ code: 131042, title: 'Pago' }] }), { db, espera: 0 }), 1);
  assert.equal(w['negocios/t1/outbox/m1'].estado, 'error'); assert.equal(w['negocios/t1/outbox/m1'].entrega.codigo, 131042);
  await estados({}, d({ id: 'wamid.A/b==', status: 'delivered' }), { db, espera: 0 }); assert.equal(w['negocios/t1/outbox/m1'].entrega.estado, 'entregado'); assert.equal(w['negocios/t1/outbox/m1'].estado, undefined);
  assert.equal(await estados({}, d({ id: 'otro', status: 'failed' }), { db, espera: 0 }), 0); assert.equal(await estados({}, d({ id: 'wamid.A/b==', status: 'sent' }), { db, espera: 0 }), 0);
});
test('el link que recibe la IA es el de la cita de la persona, no el general del negocio', () => {
  const [, d] = avisoCliente({ n, accion: 'propia', para: '50760001111', m: { para: 'cliente', flujo: 'confirmacion', texto: 'Cita lista. Reserva otra: https://somosglowapp.com/king-via', wv: ['Ana', 'King', 'jueves', '9:00 am', 'Leo', 'https://somosglowapp.com/king-via?cita=AB-12'] } });
  assert.equal(d.link, 'https://somosglowapp.com/king-via?cita=AB-12'); assert.match(d.texto, /jueves a las 9:00 am con Leo/);
});

/* Una base de mentira con un negocio, su cliente y una cita dentro de 3 días. */
const dia = d => new Date(Date.now() - 5 * 3600e3 + d * 864e5).toISOString().slice(0, 10), horarioTodo = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, [['09:00', '18:00']]]));
function base(extra = {}) {
  const D = { 'negocios/t1': { id: 't1', slug: 'king-via', nombre: 'King', plan: 'Pro', horario: horarioTodo }, 'negocios/t1/clients/c1': { id: 'c1', nombre: 'Ana Pérez', tel: '6000-1111' }, 'negocios/t1/clients/c2': { id: 'c2', nombre: 'Luis', tel: '6999-0000' },
    'negocios/t1/staff/s1': { id: 's1', nombre: 'Leo Ruiz' }, 'negocios/t1/services/v1': { id: 'v1', nombre: 'Corte', dur: 30 },
    'negocios/t1/bookings/b01': { id: 'b01', cid: 'c1', items: ['v1'], staffId: 's1', inicio: dia(3) + 'T10:00', dur: 30, estado: 'confirmada', codigo: 'KV-AB12', auto: { rec24: 1 } },
    'negocios/t1/bookings/b02': { id: 'b02', cid: 'c2', items: ['v1'], staffId: 's1', inicio: dia(3) + 'T11:00', dur: 30, estado: 'confirmada', codigo: 'KV-ZZ99' },
    'negocios/t1/waitlist/w1': { id: 'w1', nombre: 'Eva', tel: '6222-3333', fecha: dia(3) }, ...extra };
  const col = (p, c) => Object.entries(D).filter(([k]) => k.startsWith(`${p}/${c}/`)).map(([, v]) => v);
  const db = { D, leer: async (_, r) => D[r] ? { ...D[r] } : null, leerVarios: async (_, rs) => Object.fromEntries(rs.filter(r => D[r]).map(r => [r, D[r]])), enLista: async (_, p, c, f, vs) => col(p, c).filter(x => vs.includes(x[f])), consulta: async (_, p, c, f, v) => col(p, c).filter(x => x[f] === v),
    clientePorTel: async () => null, escribirLote: async (_, l) => l.forEach(([r, d]) => { D[r] = { ...(D[r] || {}), ...d }; }), apartarHora: async () => true,
    horasLibres: async (_, t, sid, fecha, st, o = {}) => ['10:00', '11:00', '15:00'].filter(h => !col('negocios/t1', 'bookings').some(b => b.id !== o.excl && b.estado === 'confirmada' && b.inicio === fecha + 'T' + h)).map(hora => ({ hora, profesional_id: 's1', profesional: 'Leo' })) };
  return db;
}
const N = db => db.D['negocios/t1'], YO = '50760001111', avisos = db => Object.entries(db.D).filter(([k]) => k.includes('/outbox/')).map(([, v]) => v);
test('por el chat cada quien ve solo sus citas, aunque las haya anotado el salón', async () => {
  const db = base(), l = await misCitas({}, N(db), YO, db); assert.equal(l.length, 1); assert.equal(l[0].vista.servicio, 'Corte'); assert.equal(l[0].vista.link, 'https://somosglowapp.com/king-via?cita=KV-AB12&b=b01');
  assert.match((await usarCitas({}, N(db), YO, 'cancelar_cita', { cita_id: 'b02' }, { db })).error, /No encuentro/); assert.equal(db.D['negocios/t1/bookings/b02'].estado, 'confirmada');
});
test('cancelar por el chat libera la hora, avisa al negocio, a su profesional y a la lista de espera', async () => {
  const db = base(), r = await usarCitas({}, N(db), YO, 'cancelar_cita', { cita_id: 'b01' }, { db }); assert.equal(r.ok, true);
  assert.equal(db.D['negocios/t1/bookings/b01'].estado, 'cancelada'); assert.equal(db.D['negocios/t1/ocupado/b01'].estado, 'cancelada');
  assert.deepEqual(avisos(db).map(x => x.canal).sort(), ['Equipo', 'Panel', 'WhatsApp']); assert.ok(avisos(db).find(x => x.canal === 'WhatsApp').wv.length); assert.ok(db.D['negocios/t1/waitlist/w1'].avisado);
});
test('cambiar por el chat mueve la cita, reprograma los recordatorios y no pisa otra hora', async () => {
  const db = base(); assert.match((await usarCitas({}, N(db), YO, 'cambiar_cita', { cita_id: 'b01', inicio: dia(3) + 'T11:00' }, { db })).error, /no está libre/);
  const r = await usarCitas({}, N(db), YO, 'cambiar_cita', { cita_id: 'b01', inicio: dia(4) + 'T15:00' }, { db }); assert.equal(r.ok, true); assert.match(r.cuando, /3:00 pm/);
  const b = db.D['negocios/t1/bookings/b01']; assert.equal(b.inicio, dia(4) + 'T15:00'); assert.deepEqual(b.auto, {}); assert.equal(b.codigo, 'KV-AB12'); assert.equal(db.D['negocios/t1/ocupado/b01'].inicio, dia(4) + 'T15:00');
});
test('faltando poco para la cita no se cambia ni se cancela sola, y con abono obligatorio no se agenda por chat', async () => {
  const db = base(); N(db).cancelHoras = 24 * 5; assert.match((await usarCitas({}, N(db), YO, 'cancelar_cita', { cita_id: 'b01' }, { db })).error, /Faltan menos de/); assert.equal(db.D['negocios/t1/bookings/b01'].estado, 'confirmada');
  N(db).deposito = { activo: true, modo: 'obligatorio' }; assert.match((await usarCitas({}, N(db), YO, 'agendar_cita', { inicio: dia(5) + 'T10:00' }, { db })).error, /link/);
});
test('el link abre la cita en cualquier celular, solo con su código, y no muestra teléfono ni apellido', async () => {
  const db = base(), pide = d => mia({ json: async () => ({ tid: 't1', bid: 'b01', codigo: 'KV-AB12', accion: 'ver', ...d }) }, {}, db);
  assert.equal((await pide({ codigo: 'KV-XXXX' })).st, 404); const v = await pide({}); assert.equal(v.st, 200); assert.equal(v.o.nombre, 'Ana'); assert.doesNotMatch(JSON.stringify(v.o), /6000|Pérez/);
  assert.ok((await pide({ accion: 'confirmar' })).o.cita.confirmo); assert.equal((await pide({ accion: 'mover', inicio: dia(4) + 'T15:00', staffId: 's1' })).o.cita.inicio, dia(4) + 'T15:00'); assert.equal((await pide({ accion: 'cancelar' })).o.cita.estado, 'cancelada');
});
test('número propio: si el dueño contesta desde su teléfono, el asistente se calla en ese chat', async () => {
  const { ecosNegocio } = await import('./worker.js'); const w = {}, db = { negocioPorCuenta: async () => ({ id: 't1' }), yaProcesado: async () => false, chat: async () => ({ id: 'ch1', tid: 't1' }), guardarMensaje: async () => {}, escribirLote: async (_, l) => l.forEach(([r, d]) => { w[r] = d; }) };
  const k = await ecosNegocio({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'smb_message_echoes', value: { metadata: { phone_number_id: '9' }, message_echoes: [{ id: 'x', to: '50760001111', text: { body: 'Hola' } }] } }] }] }, {}, db);
  assert.equal(k, 1); assert.ok(w['negocios/t1/chats/ch1'].callarHasta > Date.now() + 3600e3);
});
test('número propio: crea sus plantillas que faltan y anota las aprobadas', async () => {
  const { plantillas } = await import('./whatsapp.js'); let creadas = 0, g; const db = { leer: async () => ({ whatsapp: { token: 't', waba: '1' } }), escribir: async (_, r, d) => { g = d; } };
  const n = await plantillas({}, 't1', { db, f: async (u, o) => { if (o.method === 'POST') { creadas++; return {}; } return { json: async () => ({ data: [{ name: 'glow_rec24', status: 'APPROVED' }, { name: 'glow_confirmacion', status: 'PENDING' }] }) }; } });
  assert.equal(n, 1); assert.equal(creadas, 11); assert.deepEqual(g.whatsapp.aprobadas, ['glow_rec24']); assert.equal(g.whatsapp.token, 't');
});
test('si piden una hora ocupada, dice que no hay disponibilidad y ofrece las más cercanas; agendar encima no se puede', async () => {
  const db = base(), h = (hora, f = 3) => usarCitas({}, N(db), YO, 'horas_libres', { fecha: dia(f), servicio_id: 'v1', hora }, { db });
  const no = await h('11:00'); assert.equal(no.disponible, false); assert.match(no.nota, /no hay disponibilidad/); assert.deepEqual(no.mas_cercanas.map(x => x.hora), ['15:00']); assert.doesNotMatch(JSON.stringify(no), /Luis/);
  assert.equal((await h('15:00')).disponible, true); assert.equal((await h('9:30', 5)).disponible, false);
});
test('encender los avisos de citas no enciende las promociones', async () => {
  const { conPromos, PROMOS } = await import('./envios.js'), { tocaHoy } = await import('./campanas.js'), n = { id: 'k', slug: 'king-via', plan: 'Business', estado: 'activo' }, env = { ENVIO_REAL: '1', ENVIO_NEGOCIOS: 'king-via', CAMPANAS_NEGOCIOS: 'prueba-glow' };
  assert.equal(conPromos(env, n), false); assert.equal(tocaHoy(n, {}, env, '2026-12-28T11:00'), false); assert.equal(tocaHoy(n, {}, { ...env, CAMPANAS_NEGOCIOS: 'king-via' }, '2026-12-28T11:00'), true); assert.ok(!PROMOS.includes('rec24') && !PROMOS.includes('confirmacion'));
});
test('sin promociones: el gracias + reseña no sale, y los avisos de la cita sí', async () => {
  const { esPromo } = await import('./envios.js');
  for (const k of ['gracias', 'premio', 'tetoca', 'extranamos', 'cumple']) assert.equal(esPromo(k), true, k);
  for (const k of ['confirmacion', 'rec24', 'rec_antes', 'cambio_hora', 'cancelacion', 'no_show', 'espera_libre', 'abono_recibido']) assert.equal(esPromo(k), false, k);
});
