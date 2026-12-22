// King y Wanda en Glow: pone los servicios en el orden de su catálogo y anota cuáles son los más pedidos (para la reserva rápida).
// Solo escribe `orden` y `pop` en los servicios de Glow; no toca las apps viejas ni las citas. Se puede repetir.
import { readFileSync } from 'node:fs';
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' };
for (const { tenant: t, services } of JSON.parse(readFileSync(new URL('./negocios.json', import.meta.url)))) {
  const [hay, citas] = await Promise.all([DB.lista(env, `negocios/${t.id}/services`), DB.lista(env, `negocios/${t.id}/bookings`)]);
  const pos = new Map(services.map((s, i) => [s.id, i])), pop = new Map();
  citas.filter(b => !['cancelada', 'no-show'].includes(b.estado)).forEach(b => (b.items || []).forEach(i => pop.set(i, (pop.get(i) || 0) + 1)));
  for (const s of hay) await DB.escribir(env, `negocios/${t.id}/services/${s.id}`, { orden: pos.get(s.id) ?? 999, pop: pop.get(s.id) || 0 });
  const top = hay.sort((a, b) => (pop.get(b.id) || 0) - (pop.get(a.id) || 0)).slice(0, 3).map(s => s.nombre);
  console.log(`${t.nombre}: ${hay.length} servicios en orden · más pedidos: ${top.join(', ')}`);
}
