import test from 'node:test';
import assert from 'node:assert/strict';
import { montoMensual, tocaCobrar, trasPago, trasFallo, sumarDias, textoComprobante } from './cobros.js';

test('mensualidad: precio normal; primer mes a mitad solo con la oferta de cierre', () => {
  assert.equal(montoMensual({ plan: 'Pro', cobro: {} }), 79);
  assert.equal(montoMensual({ plan: 'Pro', cobro: { mitad: true } }), 39.5);
  assert.equal(montoMensual({ plan: 'Básico', cobro: { mitad: true } }), 24.5);
  assert.equal(montoMensual({ plan: 'Pro', cobro: { mitad: true, pagos: 1 } }), 79);
  assert.equal(montoMensual({ plan: 'Business', cobro: {} }), 119);
});
test('solo cobra si tiene cobro automático, tarjeta guardada y ya llegó la fecha', () => {
  const n = { plan: 'Pro', cobro: { auto: true, token: 'tilopay', proximo: '2027-02-01' } };
  assert.equal(tocaCobrar(n, '2027-01-31'), false);
  assert.equal(tocaCobrar(n, '2027-02-01'), true);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, auto: false } }, '2027-02-01'), false);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, token: '' } }, '2027-02-01'), false);
  assert.equal(tocaCobrar({ ...n, demo: true }, '2027-02-01'), false);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, fallos: 1, reintento: '2027-02-04' } }, '2027-02-03'), false);
  assert.equal(tocaCobrar({ ...n, cobro: { ...n.cobro, fallos: 1, reintento: '2027-02-04' } }, '2027-02-04'), true);
});
test('después de pagar: +30 días desde la fecha que tocaba y se limpian los fallos', () => {
  const c = trasPago({ proximo: '2027-02-01', pagos: 1, fallos: 2, reintento: '2027-02-06' }, '2027-02-06');
  assert.equal(c.proximo, '2027-03-03'); assert.equal(c.pagos, 2); assert.equal(c.fallos, 0); assert.equal(c.reintento, null);
});
test('rechazos: reintento a los 3 días, luego a los 2, y al tercero se pausa', () => {
  const f1 = trasFallo({ proximo: '2027-02-01' }, '2027-02-01'); assert.equal(f1.cobro.reintento, '2027-02-04'); assert.equal(f1.pausar, false);
  const f2 = trasFallo(f1.cobro, '2027-02-04'); assert.equal(f2.cobro.reintento, '2027-02-06'); assert.equal(f2.pausar, false);
  const f3 = trasFallo(f2.cobro, '2027-02-06'); assert.equal(f3.pausar, true);
});
test('fechas y comprobante', () => {
  assert.equal(sumarDias('2027-12-20', 30), '2028-01-19');
  const t = textoComprobante({ nombre: 'Salón A', plan: 'Pro', cobro: { proximo: '2027-03-03' } }, { id: 'pgabc', concepto: 'mensualidad', monto: 79, metodo: 'Tarjeta (automático)', fecha: '2027-02-01T08:00' });
  assert.match(t, /Mensualidad plan Pro/); assert.match(t, /\$79/); assert.match(t, /no es una factura fiscal/);
  assert.match(t, /Fecha: 1 de febrero de 2027/); assert.match(t, /Próximo cobro: 3 de marzo de 2027/); assert.doesNotMatch(t, /\d{4}-\d{2}/);
});

test('prueba de 15 días: mensajes de los días 3, 12 y 14', async () => {
  const { mensajePrueba, diasEntre } = await import('./cobros.js');
  const n = { slug: 'mi-salon', plan: 'Básico', cobro: {} };
  assert.equal(diasEntre('2027-01-01', '2027-01-16'), 15);
  assert.match(mensajePrueba(n, 12).texto, /compartiste tu link/);
  assert.match(mensajePrueba(n, 3, { citas: 23, app: 18, abonos: 40 }).texto, /23 citas/);
  assert.match(mensajePrueba({ ...n, cobro: { auto: true } }, 1).texto, /se cobra tu primer mes \(\$49\)/);
  assert.equal(mensajePrueba(n, 5), null);
});

test('suscripción cancelada: no se cobra y se pausa al terminar el mes pagado', async () => {
  const C = await import('./cobros.js');
  const n = { id: 'a', plan: 'Pro', estado: 'activo', cobro: { auto: false, token: '', tarjeta: 'Tarjeta •••• 1234', cancelada: '2027-01-05', proximo: '2027-01-20', pagos: 1 } };
  assert.equal(C.tocaCobrar(n, '2027-01-20'), false);
  assert.equal(C.terminaSuscripcion(n, '2027-01-19'), false);
  assert.equal(C.terminaSuscripcion(n, '2027-01-20'), true);
  assert.equal(C.terminaSuscripcion({ ...n, cobro: { ...n.cobro, terminada: '2027-01-20' } }, '2027-01-21'), false);
  assert.equal(C.terminaSuscripcion({ ...n, cobro: { ...n.cobro, auto: true, cancelada: null } }, '2027-01-20'), false);
});

test('precio especial: mensualidad fija, sin mitad de precio', () => {
  assert.equal(montoMensual({ plan: 'Business', cobro: { precioEspecial: 30 } }), 30);
  assert.equal(montoMensual({ plan: 'Business', cobro: { precioEspecial: 30, mitad: true } }), 30);
  assert.equal(montoMensual({ plan: 'Business', cobro: {} }), 119);
});

import { esperado, faltaTarjeta, VERIFICACION } from './cobros.js';
test('tarjeta para la prueba: $1 de verificación que se descuenta del primer mes', () => {
  assert.equal(VERIFICACION, 1);
  assert.equal(esperado({ plan: 'Pro', cobro: {} }, 'verificacion'), 1);
  assert.equal(montoMensual({ plan: 'Pro', cobro: { credito: 1 } }), 78);
  assert.equal(montoMensual({ plan: 'Pro', cobro: { credito: 1, pagos: 1 } }), 79);
  assert.equal(trasPago({ proximo: '2027-01-15', credito: 1 }, '2027-01-15').credito, 0);
  assert.equal(faltaTarjeta({ cobro: { requiereTarjeta: true } }), true);
  assert.equal(faltaTarjeta({ cobro: { requiereTarjeta: true, verificada: '2027-01-01' } }), false);
  assert.equal(faltaTarjeta({ cobro: { requiereTarjeta: true, pagos: 1 } }), false);
  assert.equal(faltaTarjeta({ cobro: {} }), false);
});
test('mensualidad: aviso 3 días antes, link de pago sin sesión y sin doble cobro al volver de una pausa', async () => {
  const C = await import('./cobros.js'); const n = { nombre: 'Uno', slug: 'uno', plan: 'Pro', cobro: { proximo: '2027-02-10', pagos: 2, auto: true, token: 'tilopay', tarjeta: 'Tarjeta •••• 1111' } };
  assert.match(C.mensajeMensual(n, 3).texto, /El 10 de febrero se cobra \$79 a tu tarjeta •••• 1111/); assert.equal(C.mensajeMensual(n, 0), null); assert.equal(C.mensajeMensual({ ...n, cobro: { ...n.cobro, fallos: 1 } }, -3), null); assert.equal(C.mensajeMensual({ ...n, cobro: { ...n.cobro, cancelada: 'x' } }, 3), null);
  const a = { ...n, cobro: { proximo: '2027-02-10', pagos: 1 } }; for (const d of [3, 0, -3, -7]) assert.match(C.mensajeMensual(a, d).link, /#\/pagar\/uno\?c=mensualidad$/); assert.equal(C.mensajeMensual(a, 1), null);
  assert.match(C.textoFallo(n, 79, { pausar: false, cobro: { reintento: '2027-02-13' } }), /#\/pagar\/uno/); assert.match(C.textoFallo(n, 79, { pausar: true }), /#\/pagar\/uno/);
  assert.equal(C.trasPago({ proximo: '2027-01-01', pagos: 1 }, '2027-02-20').proximo, '2027-03-22');
});

test('correos de pago: las fechas se leen en palabras', async () => {
  const CO = await import('./correo.js'), C = await import('./cobros.js');
  assert.equal(CO.fechaLarga('2026-12-27'), '27 de diciembre de 2026'); assert.equal(CO.fechaLarga('2026-12-27T00:05', true), '27 de diciembre de 2026, 12:05 a. m.'); assert.equal(CO.fechaLarga('2026-12-27T15:30', true), '27 de diciembre de 2026, 3:30 p. m.'); assert.equal(CO.fechaLarga(''), '—');
  const n = { nombre: 'Uno', slug: 'uno', plan: 'Básico', cobro: { proximo: '2027-01-26' } }, h = CO.pagoGlow(n, { concepto: 'mensualidad', monto: 1, metodo: 'x', fecha: '2026-12-27T08:00', id: 'pg1' }, { version: '2026-12d', fecha: '2026-12-26T05:31', auto: true, mensual: 1 }).html;
  assert.match(h, /26 de enero de 2027/); assert.match(h, /26 de diciembre de 2026, 5:31 a. m./); assert.doesNotMatch(h, /\d{4}-\d{2}-\d{2}/);
  assert.doesNotMatch(CO.abonoCliente({ nombre: 'Uno' }, { inicio: '2026-12-28T09:00' }, 5, 'r').html, /\d{4}-\d{2}-\d{2}/); assert.match(C.textoFallo(n, 1, { pausar: false, cobro: { reintento: '2026-12-29' } }), /de nuevo el 29 de diciembre\./);
});
