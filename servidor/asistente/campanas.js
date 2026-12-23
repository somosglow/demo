/* Glow · campañas automáticas desde el servidor (planes Pro y Business).
   Antes solo salían cuando el dueño tenía abierto su panel. Ahora el servidor revisa cada negocio una vez al día, entre las 10 a. m. y
   las 5 p. m. de su hora local: segunda reseña, "ya te toca", "te extrañamos", cumpleaños y cupones o premios por vencer.
   Lee solo las citas de los días que importan (no todo el historial) y usa las mismas marcas que la app para no repetir mensajes.
   Solo trabaja con negocios que ya envían por WhatsApp de verdad (envios.js): así no se gastan avisos que no van a salir. */
import * as DB from './db.js';
import { flujo, rellenar, valoresWA } from '../../plataforma/js/flujos.js';
import { activo, texto, variables, fechaTxt } from './recordatorios.js';
import { faltaTarjeta } from './cobros.js';
import { permitido, conPromos } from './envios.js';

export const CUPO_CAMP = { Pro: 100, Business: 400, Negocio: 100 }; // campañas al mes por plan (igual que CUPO en store.js)
const POR_CORRIDA = 2; // negocios por corrida de 5 minutos (en 7 horas alcanza para unos 160)
const dia = (hoy, n) => new Date(Date.parse(hoy + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function tocaHoy(n, hechos, env, ahora) {
  const h = +ahora.slice(11, 13);
  return !!CUPO_CAMP[n.plan] && n.estado !== 'pausado' && !faltaTarjeta(n) && permitido(env, n) && conPromos(env, n) && h >= 10 && h < 17 && hechos?.[n.id] !== ahora.slice(0, 10);
}

export async function campanas(env) {
  if (env.ENVIO_REAL !== '1' || !String(env.ENVIO_NEGOCIOS || '').trim()) return 0;
  const negocios = await DB.negociosReales(env); let hechos = null, total = 0; const fallos = [];
  const hora = n => DB.ahoraEn(DB.tzDe(n)); if (!negocios.some(n => tocaHoy(n, {}, env, hora(n)))) return 0;
  hechos = (await DB.leer(env, 'sistema/campanas'))?.hechos || {};
  for (const n of negocios.filter(x => tocaHoy(x, hechos, env, hora(x))).slice(0, POR_CORRIDA)) {
    hechos[n.id] = hora(n).slice(0, 10); await DB.escribir(env, 'sistema/campanas', { hechos }); // se marca antes: si algo falla, no se repite sin parar
    try { total += await delNegocio(env, n, hora(n)); } catch (e) { console.error('campañas', n.id, e.message); fallos.push(`${n.id}: ${e.message}`); }
  }
  if (fallos.length) throw new Error(fallos.join(' · ').slice(0, 280));
  return total;
}

export async function delNegocio(env, t, ahora) {
  const hoy = ahora.slice(0, 10), P = `negocios/${t.id}`, link = `https://somosglowapp.com/${t.slug}`; const ciclo = +(t.avisos?.tetoca || 21);
  const citas = async (a, z) => (await DB.rango(env, P, 'bookings', 'inicio', a, z)).filter(b => b.estado === 'completada' && b.cid);
  const conteo = await DB.leer(env, `topes/${t.id}_${hoy.slice(0, 7)}_camp`); let mes = conteo?.n || 0, total = 0; const tope = Math.min(+(t.autoTope || 25), CUPO_CAMP[t.plan] - mes);
  const clientes = {}; const cliente = async id => (clientes[id] ??= (await DB.leer(env, `${P}/clients/${id}`)) || {});
  let svs = null; const servicios = async () => (svs ??= Object.fromEntries((await DB.lista(env, `${P}/services`)).map(s => [s.id, s])));
  const poner = async (k, c, id, v) => {
    const f = flujo(k); try { await DB.escribir(env, `${P}/outbox/${id.replace(/[^\w-]/g, '').slice(0, 80)}`, { tid: t.id, flujo: k, tipo: f?.n || 'Campaña', canal: 'WhatsApp', para: 'cliente', grupo: f?.g || 'Recuperar clientes', cid: c.id, tel: c.tel,
      texto: rellenar(texto(t, k), v), ...(valoresWA(k, v) ? { wv: valoresWA(k, v) } : {}), estado: 'pendiente', fecha: ahora, origen: 'servidor' }, { soloSiNuevo: true }); total++; return true; }
    catch (e) { if ([400, 409].includes(e.status)) return false; throw e; } };
  const quiere = c => c.tel && c.promos !== false && !c.baja; // sin permiso para promociones no se escribe
  const base = async (c, b = null) => ({ negocio: t.nombre, nombre: String(c.nombre || '').split(' ')[0], link, premio: t.fidelidad?.premio || 'un servicio gratis', meta: t.fidelidad?.meta || 12,
    ...(b ? { ...variables(t, b, { cliente: c, servicios: await servicios(), link }), link_resena: `${link}?resena=${b.codigo || ''}` } : {}) });
  const marca = (col, x, k, v) => DB.escribir(env, `${P}/${col}/${x.id}`, { auto: { ...(x.auto || {}), [k]: v } });

  // 1) segunda reseña: citas de hace 2 a 4 días
  if (activo(t, 'resena_2')) for (const b of await citas(dia(hoy, -4), dia(hoy, -1))) {
    if (total >= tope) break; if (b.auto?.resena2) continue; const c = await cliente(b.cid);
    if (quiere(c) && !(await DB.consulta(env, P, 'reviews', 'bid', b.id)).length) await poner('resena_2', c, 'cr2_' + b.id, await base(c, b));
    await marca('bookings', b, 'resena2', 1);
  }
  // 2) "ya te toca" y 3) "te extrañamos": los que vinieron hace justo N días y no han vuelto ni tienen cita
  for (const [k, n, m] of [['tetoca', ciclo, 'tetoca'], ['extranamos', 45, 'extr']]) {
    if (!activo(t, k) || total >= tope) continue; const vistos = new Set();
    for (const b of await citas(dia(hoy, -n), dia(hoy, -n + 1))) {
      if (total >= tope) break; if (vistos.has(b.cid)) continue; vistos.add(b.cid); const c = await cliente(b.cid);
      if (!quiere(c) || c.auto?.[m] === b.inicio) continue;
      if ((await DB.consulta(env, P, 'bookings', 'cid', b.cid)).some(x => x.inicio > b.inicio && ['confirmada', 'completada', 'pendiente'].includes(x.estado))) continue;
      if (await poner(k, c, `c${m}_${b.cid}_${hoy}`, await base(c))) await marca('clients', c, m, b.inicio);
    }
  }
  // 4) cumpleaños de hoy (la fecha se guarda con año: se prueban los años posibles)
  if (activo(t, 'cumple') && total < tope) { const y = +hoy.slice(0, 4);
    for (const c of await DB.enLista(env, P, 'clients', 'cumple', Array.from({ length: 90 }, (_, i) => `${y - i}${hoy.slice(4)}`))) {
      if (total >= tope) break; if (quiere(c) && c.auto?.cumple !== String(y) && await poner('cumple', c, `ccum_${c.id}_${y}`, await base(c))) await marca('clients', c, 'cumple', String(y)); } }
  // 5) cupones (3 días antes) y premios (7 días antes) por vencer. No cuentan como campaña: el cliente ya los pagó o los ganó.
  const camp = total;
  for (const v of (await DB.rango(env, P, 'vouchers', 'vence', hoy, dia(hoy, 8))).filter(v => v.estado === 'activo' && !v.auto?.vence && v.cid)) {
    const premio = v.tipo === 'premio', k = premio ? 'premio_vence' : 'cupon_vence'; if (!premio && v.vence.slice(0, 10) > dia(hoy, 3) || !activo(t, k)) continue;
    const c = await cliente(v.cid); if (!c.tel) continue; const p = v.pid ? await DB.leer(env, `${P}/promos/${v.pid}`) : null;
    await poner(k, c, 'cven_' + v.id, { ...(await base(c)), cupon: v.codigo || '', vence: fechaTxt(v.vence), promo: p?.titulo || '', premio: v.titulo || t.fidelidad?.premio || '' }); await marca('vouchers', v, 'vence', 1);
  }
  if (camp) await DB.escribir(env, `topes/${t.id}_${hoy.slice(0, 7)}_camp`, { n: mes + camp, tid: t.id });
  return total;
}
