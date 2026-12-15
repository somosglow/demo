// Sube el "Salón de prueba Glow" a Firestore (lo corre GitHub Actions con las claves guardadas allí).
// Su cuenta de Tilopay es la de Glow (modo prueba), así el abono de prueba cae en la misma cuenta.
import { readFileSync } from 'node:fs';
import * as DB from '../asistente/db.js';
const env = { FIREBASE_SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT, FIREBASE_PROJECT: 'glow-plataforma' };
const d = JSON.parse(readFileSync(new URL('./salon.json', import.meta.url)));
const t = d.tenant, tid = t.id;
await DB.escribir(env, `negocios/${tid}`, { ...t, publico: false });
for (const s of d.services) await DB.escribir(env, `negocios/${tid}/services/${s.id}`, s);
for (const m of d.staff) { const { pin, ...x } = m; await DB.escribir(env, `negocios/${tid}/staff/${m.id}`, x); if (pin != null) await DB.escribir(env, `negocios/${tid}/privado/pins`, { [m.id]: String(pin) }); }
const { TILOPAY_KEY: key, TILOPAY_USER: apiuser, TILOPAY_PASS: password } = process.env;
if (key && apiuser && password) await DB.escribir(env, `negocios/${tid}/privado/pagos`, { key, apiuser, password, proveedor: 'tilopay', actualizado: new Date().toISOString() });
const leido = await DB.leer(env, `negocios/${tid}`);
console.log(leido?.slug === t.slug ? `Salón de prueba listo: ${t.slug} (${tid}), ${d.services.length} servicios` : 'No se pudo leer el salón');
