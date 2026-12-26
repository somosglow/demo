// Horarios de los salones de la familia, dados por Wander el 24 dic 2026. Solo escribe horario, teléfono y bloqueos en Glow; no toca citas ni las apps viejas. Se puede repetir.
//  · King Vía España: lunes a sábado de 9:00 a. m. a 8:00 p. m.; domingo cerrado.   · Los cuatro: el 31 de diciembre cierran a las 4:00 p. m.   · Teléfono de Wanda Coronado.
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' };
const VIA = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, d ? [['09:00', '20:00']] : []])), D31 = '2026-12-31', MOTIVO = 'Cierre temprano (31 dic)';
const min = h => +h.slice(0, 2) * 60 + +h.slice(3, 5);
for (const tid of ['kingbarbershop', 'kingviaespana', 'wandacoronado', 'wandavistaalegre']) {
  const via = tid === 'kingviaespana', [n, equipo, citas] = await Promise.all([DB.leer(env, `negocios/${tid}`), DB.lista(env, `negocios/${tid}/staff`), DB.lista(env, `negocios/${tid}/bookings`)]);
  if (!n) { console.log(tid, 'no existe'); continue; }
  const cambio = { temprano: [...(n.temprano || []).filter(c => c.fecha !== D31), { fecha: D31, hasta: '16:00', motivo: 'Fin de año' }], ...(via ? { horario: VIA } : {}), ...(tid === 'wandacoronado' ? { tel: '6135-6203' } : {}) }; if (Object.keys(cambio).length) await DB.escribir(env, `negocios/${tid}`, cambio);
  for (const m of equipo) { const bl = (m.bloqueos || []).filter(b => !(b.fecha === D31 && b.motivo === MOTIVO)); bl.push({ fecha: D31, desde: '16:00', hasta: '22:00', motivo: MOTIVO });
    await DB.escribir(env, `negocios/${tid}/staff/${m.id}`, { bloqueos: bl, ...(via ? { horario: VIA } : {}) }); }
  // citas ya hechas que quedan fuera del horario: solo la cantidad y el día, sin datos de nadie
  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 16), viva = citas.filter(b => ['confirmada', 'pendiente'].includes(b.estado) && b.inicio >= hoy), fin = b => min(b.inicio.slice(11, 16)) + (b.dur || 30);
  const t31 = viva.filter(b => b.inicio.startsWith(D31) && fin(b) > 960), f = via ? viva.filter(b => new Date(b.inicio.slice(0, 10) + 'T12:00Z').getUTCDay() === 0 || fin(b) > 1200) : [];
  const v = await DB.leer(env, `negocios/${tid}`); console.log(`${n.nombre}: ${equipo.length} profesionales · teléfono ${v.tel ? 'sí' : 'no'} · lunes ${JSON.stringify(v.horario?.[1])} domingo ${JSON.stringify(v.horario?.[0])} · citas del 31 que pasan de las 4 p. m.: ${t31.length}${via ? ` · citas en domingo o después de las 8 p. m.: ${f.length}` : ''}`);
}
