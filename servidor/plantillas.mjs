/* Crea en Meta las plantillas de WhatsApp de Glow, o dice cómo va su aprobación. Solo imprime nombre y estado (los registros son públicos).
   WABA = ID de la cuenta de WhatsApp Business · GLOW_WA_TOKEN = secreto · ACCION = crear | ver */
import { WA, plantillaWA } from '../plataforma/js/flujos.js';
const { WABA, GLOW_WA_TOKEN: T, ACCION = 'ver' } = process.env; if (!/^\d{8,20}$/.test(WABA || '') || !T) { console.error('Falta WABA o el secreto GLOW_WA_TOKEN'); process.exit(1); }
const g = async (r, o = {}) => (await fetch('https://graph.facebook.com/v21.0/' + r, { ...o, headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' } })).json();
const l = await g(`${WABA}/message_templates?fields=name,status,rejected_reason&limit=200`); if (l.error) { console.error('Meta:', l.error.code, l.error.type); process.exit(1); }
const hay = Object.fromEntries(l.data.map(x => [x.name, x]));
for (const k of Object.keys(WA)) { const p = plantillaWA(k), y = hay[p.name];
  if (y) console.log(p.name, y.status, y.rejected_reason && y.rejected_reason !== 'NONE' ? y.rejected_reason : ''); else if (ACCION === 'crear') { const r = await g(`${WABA}/message_templates`, { method: 'POST', body: JSON.stringify(p) }); console.log(p.name, r.error ? 'ERROR ' + (r.error.error_user_msg || r.error.code) : r.status); } else console.log(p.name, 'sin crear'); }
