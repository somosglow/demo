/* Adaptador a la base de datos en la nube de Glow (Supabase / Postgres por REST).
   Tablas esperadas: negocios, servicios, equipo, clientes, citas, chats, chat_mensajes, avisos, procesados.
   Es la misma forma de datos que usa la app (store.js), solo que en la nube en vez del navegador. */
const q = async (env, ruta, op = {}) => {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${ruta}`, { ...op, headers: { apikey: env.SUPABASE_SERVICE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`, 'content-type': 'application/json', prefer: 'return=representation', ...(op.headers || {}) } });
  if (!r.ok) throw new Error(`db ${ruta}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
};
const uno = async (env, ruta) => (await q(env, ruta))[0] || null;
const ahora = () => new Date().toISOString();
const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const hhmm = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const dig = t => String(t || '').replace(/\D/g, '').slice(-8);

export const negocioPorCuenta = (env, canal, cuenta) => uno(env, `negocios?select=*&canales->${canal}->>cuenta=eq.${encodeURIComponent(cuenta)}`);
export async function yaProcesado(env, id) { try { await q(env, 'procesados', { method: 'POST', body: JSON.stringify({ id, fecha: ahora() }) }); return false; } catch { return true; } }

export async function chat(env, tid, canal, clave, nombre) {
  const c = await uno(env, `chats?tid=eq.${tid}&canal=eq.${canal}&clave=eq.${encodeURIComponent(clave)}`);
  if (c) return c;
  return (await q(env, 'chats', { method: 'POST', body: JSON.stringify({ tid, canal, clave, contacto: { nombre, tel: canal === 'whatsapp' ? clave : '' }, estado: 'ia', creado: ahora(), actualizado: ahora() }) }))[0];
}
export const guardarMensaje = (env, chId, de, t) => Promise.all([
  q(env, 'chat_mensajes', { method: 'POST', body: JSON.stringify({ chat: chId, de, t, fecha: ahora() }) }),
  q(env, `chats?id=eq.${chId}`, { method: 'PATCH', body: JSON.stringify({ actualizado: ahora() }) }),
]);
export const ultimosMensajes = async (env, chId, n) => (await q(env, `chat_mensajes?chat=eq.${chId}&order=fecha.desc&limit=${n}`)).reverse();

export const servicios = async (env, tid) => (await q(env, `servicios?tid=eq.${tid}&activo=not.is.false&select=id,nombre,precio,dur`)).map(s => ({ ...s, precio: `$${s.precio}`, minutos: s.dur }));

/* Horas libres: horario del negocio (o del profesional) menos las citas ya ocupadas, cada 15 minutos. */
export async function horasLibres(env, tid, sid, fecha, staffId) {
  const [n, s] = await Promise.all([uno(env, `negocios?id=eq.${tid}`), uno(env, `servicios?id=eq.${sid}`)]);
  if (!s) throw new Error('servicio no existe');
  let equipo = await q(env, `equipo?tid=eq.${tid}&activo=not.is.false`);
  equipo = equipo.filter(m => (!staffId || m.id === staffId) && (!m.servicios?.length || m.servicios.includes(sid)));
  const citas = await q(env, `citas?tid=eq.${tid}&estado=in.(confirmada,llego,en_curso)&inicio=gte.${fecha}T00:00&inicio=lte.${fecha}T23:59`);
  const dia = new Date(fecha + 'T12:00').getDay();
  const ahoraPa = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Panama' }));
  const hoy = ahoraPa.toISOString().slice(0, 10) === fecha; const minAhora = ahoraPa.getHours() * 60 + ahoraPa.getMinutes() + 30;
  const out = [];
  for (const m of equipo) {
    const tramos = (m.horario || n.horario || {})[dia] || [];
    const ocup = citas.filter(c => c.staffId === m.id).map(c => [toMin(c.inicio.slice(11, 16)), toMin(c.inicio.slice(11, 16)) + c.dur]);
    for (const [a, b] of tramos) for (let t = toMin(a); t + s.dur <= toMin(b); t += 15) {
      if (hoy && t < minAhora) continue;
      if (ocup.some(([x, y]) => t < y && t + s.dur > x)) continue;
      out.push({ hora: hhmm(t), profesional_id: m.id, profesional: m.nombre.split(' ')[0] });
    }
  }
  return out.sort((x, y) => x.hora.localeCompare(y.hora));
}

export async function crearCita(env, n, { servicio_id, profesional_id, inicio, nombre, telefono, origen, nota }) {
  const libres = await horasLibres(env, n.id, servicio_id, inicio.slice(0, 10), profesional_id);
  if (!libres.some(h => h.hora === inicio.slice(11, 16))) return { error: 'Esa hora ya no está libre. Ofrece otras.' };
  const s = await uno(env, `servicios?id=eq.${servicio_id}`);
  let c = (await q(env, `clientes?tid=eq.${n.id}`)).find(x => dig(x.tel) === dig(telefono));
  if (!c) c = (await q(env, 'clientes', { method: 'POST', body: JSON.stringify({ tid: n.id, nombre, tel: telefono, creado: ahora() }) }))[0];
  const codigo = (n.slug || 'GL').slice(0, 2).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const b = (await q(env, 'citas', { method: 'POST', body: JSON.stringify({ tid: n.id, cid: c.id, items: [servicio_id], staffId: profesional_id, inicio, dur: s.dur, total: s.precio, estado: 'confirmada', origen, nota, codigo, creado: ahora() }) }))[0];
  // Las automatizaciones (confirmación, recordatorios, aviso al equipo) las dispara la base al insertar la cita, igual que en la app.
  return { ok: true, codigo, pase: `https://somosglow.github.io/demo/plataforma/#/s/${n.slug}?cita=${codigo}`, cita_id: b.id };
}
export async function proximaCita(env, tid, tel) {
  const c = (await q(env, `clientes?tid=eq.${tid}`)).find(x => dig(x.tel) === dig(tel)); if (!c) return { encontrada: false };
  const b = await uno(env, `citas?tid=eq.${tid}&cid=eq.${c.id}&estado=eq.confirmada&inicio=gte.${ahora().slice(0, 16)}&order=inicio.asc&limit=1`);
  return b ? { encontrada: true, cita_id: b.id, inicio: b.inicio, servicio_id: b.items[0], profesional_id: b.staffId, codigo: b.codigo } : { encontrada: false };
}
export const cancelarCita = async (env, tid, id) => { await q(env, `citas?id=eq.${id}&tid=eq.${tid}`, { method: 'PATCH', body: JSON.stringify({ estado: 'cancelada', nota: 'Cancelada por el cliente (asistente)' }) }); return { ok: true }; };
export async function pasarAPersona(env, tid, chId, motivo) {
  await q(env, `chats?id=eq.${chId}`, { method: 'PATCH', body: JSON.stringify({ estado: 'humano' }) });
  await q(env, 'avisos', { method: 'POST', body: JSON.stringify({ tid, canal: 'Panel', tipo: 'Cliente pide una persona', texto: motivo, fecha: ahora() }) });
}
