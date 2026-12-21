// Da de alta en Glow los negocios de la familia de Wander (King y Wanda) con su precio especial de $15 al mes, todo incluido.
// Copia de los catálogos de sus apps actuales (servicios, precios, equipo, horarios); esas apps no se tocan.
// Solo crea: si un negocio ya existe en Glow, no lo pisa (lo que el dueño cambie en su panel se respeta).
// El código de invitación y los PIN se generan aquí y NUNCA se imprimen (el repositorio y sus logs son públicos):
// Wander ve el código en el panel de Glow (Negocios) y los PIN en el panel de cada negocio.
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' };
const negocios = JSON.parse(readFileSync(new URL('./negocios.json', import.meta.url)));
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codigo = () => Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
for (const { tenant: t, services, staff } of negocios) {
  const tid = t.id;
  if (await DB.leer(env, `negocios/${tid}`)) { console.log(`${t.nombre}: ya existe en Glow, no se toca`); continue; }
  for (const s of services) await DB.escribir(env, `negocios/${tid}/services/${s.id}`, s);
  const pins = {};
  for (const m of staff) { await DB.escribir(env, `negocios/${tid}/staff/${m.id}`, m); pins[m.id] = String(randomInt(1000, 10000)); }
  await DB.escribir(env, `negocios/${tid}/privado/pins`, pins);
  await DB.escribir(env, `negocios/${tid}/privado/acceso`, { invitacion: codigo() });
  await DB.escribir(env, `negocios/${tid}`, t); // la ficha al final: el negocio aparece ya completo
  console.log(`${t.nombre}: creado (${services.length} servicios, ${staff.length} profesionales, $${t.cobro.precioEspecial}/mes)`);
}
