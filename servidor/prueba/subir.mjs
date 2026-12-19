// Actualizado: Yappy piloto con King (dic 2026).
// Sube el "Salón de prueba Glow" a Firestore (lo corre GitHub Actions con las claves guardadas allí).
// Su cuenta de Tilopay es la de Glow (modo prueba), así el abono de prueba cae en la misma cuenta.
import { readFileSync } from 'node:fs';
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' };
const d = JSON.parse(readFileSync(new URL('./salon.json', import.meta.url)));
const t = d.tenant, tid = t.id;
const { invitacion, duenoCorreo, ...publica } = t; // el código de invitación nunca va en la ficha pública
await DB.escribir(env, `negocios/${tid}`, { ...publica, publico: false });
if (invitacion) await DB.escribir(env, `negocios/${tid}/privado/acceso`, { invitacion });
for (const s of d.services) await DB.escribir(env, `negocios/${tid}/services/${s.id}`, s);
for (const m of d.staff) { const { pin, ...x } = m; await DB.escribir(env, `negocios/${tid}/staff/${m.id}`, x); if (pin != null) await DB.escribir(env, `negocios/${tid}/privado/pins`, { [m.id]: String(pin) }); }
const { TILOPAY_KEY: key, TILOPAY_USER: apiuser, TILOPAY_PASS: password } = process.env;
if (key && apiuser && password) await DB.escribir(env, `negocios/${tid}/privado/pagos`, { key, apiuser, password, proveedor: 'tilopay', actualizado: new Date().toISOString() });
// Yappy de prueba (piloto con el Yappy Comercial de King): solo si existen los secretos PRUEBA_YAPPY_ID y PRUEBA_YAPPY_CLAVE.
const { PRUEBA_YAPPY_ID: merchantId, PRUEBA_YAPPY_CLAVE: clave } = process.env;
if (merchantId && clave && !(await DB.leer(env, `negocios/${tid}/privado/yappy`))) { // solo la primera vez: después manda lo que el dueño conecte en su panel
  await DB.escribir(env, `negocios/${tid}/privado/yappy`, { merchantId: merchantId.trim(), clave: clave.trim(), dominio: 'https://somosglow.github.io', actualizado: new Date().toISOString() });
  await DB.escribir(env, `negocios/${tid}`, { pagos: { ...(t.pagos || {}), yappy: true } });
  console.log('Yappy conectado al salón de prueba');
}
const leido = await DB.leer(env, `negocios/${tid}`);
console.log(leido?.slug === t.slug ? `Salón de prueba listo: ${t.slug} (${tid}), ${d.services.length} servicios` : 'No se pudo leer el salón');
