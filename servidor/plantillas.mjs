/* Crea en Meta las plantillas de WhatsApp de Glow, o dice cómo va su aprobación. Solo imprime nombre y estado (los registros son públicos).
   WABA = ID de la cuenta de WhatsApp Business · GLOW_WA_TOKEN = secreto · ACCION = crear | ver | conexion (revisa el número y enlaza la cuenta con la app para que lleguen los mensajes) */
import { WA, plantillaWA } from '../plataforma/js/flujos.js';
const { WABA, GLOW_WA_TOKEN: T, ACCION = 'ver' } = process.env; if (!/^\d{8,20}$/.test(WABA || '') || !T) { console.error('Falta WABA o el secreto GLOW_WA_TOKEN'); process.exit(1); }
const g = async (r, o = {}) => (await fetch('https://graph.facebook.com/v21.0/' + r, { ...o, headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' } })).json();
if (ACCION === 'webhook') { // qué avisos nos manda Meta: agrega los que faltan sin quitar los que ya están
  const { META_APP_ID: A = '1473286254918287', META_APP_SECRET: SEC, META_VERIFY_TOKEN: V } = process.env, at = encodeURIComponent(`${A}|${SEC}`), url = `https://graph.facebook.com/v21.0/${A}/subscriptions?access_token=${at}`;
  const ver = async () => ((await (await fetch(url)).json()).data || []).find(x => x.object === 'whatsapp_business_account'), y = await ver(); if (!y) { console.error('No hay webhook de WhatsApp'); process.exit(1); }
  const tiene = y.fields.map(f => f.name), quiere = [...new Set([...tiene, 'messages', 'smb_message_echoes', 'account_update'])]; console.log('Avisos antes:', tiene.join(', '));
  if (quiere.length > tiene.length) { const r = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ object: 'whatsapp_business_account', callback_url: y.callback_url, verify_token: V, fields: quiere.join(',') }) })).json(); console.log('Cambio:', r.error ? 'ERROR ' + r.error.code + ' ' + (r.error.error_subcode || '') : r.success); }
  console.log('Avisos ahora:', (await ver()).fields.map(f => f.name).join(', ')); process.exit(0);
}
if (ACCION === 'conexion') {
  const k = (await g(`debug_token?input_token=${encodeURIComponent(T)}`)).data || {}; // solo permisos: nunca imprime la llave
  console.log('Llave:', k.is_valid ? 'válida' : 'NO válida', '| permisos:', (k.scopes || []).join(', ')); for (const x of k.granular_scopes || []) console.log('Permiso', x.scope, '→', (x.target_ids || ['todas']).join(', '));
  const apps = async () => { const r = await g(`${WABA}/subscribed_apps`); return r.error ? 'ERROR ' + r.error.code : (r.data || []).map(x => x.whatsapp_business_api_data?.name).join(', ') || 'ninguna'; };
  console.log('Apps enlazadas antes:', await apps());
  const s = await g(`${WABA}/subscribed_apps`, { method: 'POST' }); console.log('Enlazar:', s.error ? `ERROR ${s.error.code} ${s.error.error_subcode || ''}` : s.success);
  console.log('Apps enlazadas ahora:', await apps());
  const n = await g(`${WABA}/phone_numbers?fields=id,status,platform_type,code_verification_status,name_status,quality_rating,webhook_configuration`);
  for (const x of n.data || []) console.log('Número', x.id, x.status, x.platform_type, x.code_verification_status, x.name_status, x.quality_rating, JSON.stringify(x.webhook_configuration || {})); if (n.error) console.log('Números: ERROR', n.error.code);
  process.exit(0);
}
const l = await g(`${WABA}/message_templates?fields=name,status,rejected_reason&limit=200`); if (l.error) { console.error('Meta:', l.error.code, l.error.type); process.exit(1); }
const hay = Object.fromEntries(l.data.map(x => [x.name, x]));
for (const k of Object.keys(WA)) { const p = plantillaWA(k), y = hay[p.name];
  if (y) console.log(p.name, y.status, y.rejected_reason && y.rejected_reason !== 'NONE' ? y.rejected_reason : ''); else if (ACCION === 'crear') { const r = await g(`${WABA}/message_templates`, { method: 'POST', body: JSON.stringify(p) }); console.log(p.name, r.error ? 'ERROR ' + (r.error.error_user_msg || r.error.code) : r.status); } else console.log(p.name, 'sin crear'); }
