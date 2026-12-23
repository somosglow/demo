/* Glow · "Conectar WhatsApp" desde el panel del negocio (Embedded Signup de Meta con coexistencia).
   El dueño entra con su Facebook, elige su número y escanea un QR desde WhatsApp Business: su número sigue en su teléfono
   y queda conectado a Glow (recordatorios desde su número + asistente con IA). El código que da Meta solo lo canjea el
   servidor de Glow; aquí nunca se ve ni se guarda un token. */
import * as PG from './pagos.js';
import * as N from './nube.js';

/* Identificadores públicos de la app de Glow en Meta. «solo»: mientras Meta revisa la app, únicamente estos negocios ven el botón. Al aprobarla, se quita. */
const META = { appId: '1473286254918287', configId: '1325911843034273', solo: ['prueba-glow'] };
const meta = () => window.GLOW_META || META;
export const disponible = t => !!(meta().appId && meta().configId && PG.real(t) && N.activa() && (!meta().solo || meta().solo.includes(t.slug)));

let sdk;
function cargarSDK() {
  if (sdk) return sdk;
  sdk = new Promise((ok, mal) => {
    window.fbAsyncInit = () => { window.FB.init({ appId: meta().appId, autoLogAppEvents: true, xfbml: false, version: 'v21.0' }); ok(window.FB); };
    const s = document.createElement('script'); s.src = 'https://connect.facebook.net/es_LA/sdk.js'; s.async = true; s.crossOrigin = 'anonymous';
    s.onerror = () => { sdk = null; mal(new Error('No se pudo abrir Facebook. Revisa tu internet.')); }; document.head.appendChild(s);
  });
  return sdk;
}

/** Abre el registro de Meta y conecta el número al negocio. Devuelve { numero }. */
export async function conectar(t) {
  if (!disponible(t)) throw new Error('La conexión con WhatsApp se activa cuando Glow encienda tu cuenta real.');
  const FB = await cargarSDK(); let datos = {};
  const oir = e => {   // Meta avisa por mensaje qué cuenta y número eligió el dueño
    if (!/^https:\/\/([\w-]+\.)?facebook\.com$/.test(e.origin)) return;
    try { const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; if (d?.type !== 'WA_EMBEDDED_SIGNUP') return;
      if (/^FINISH/.test(d.event)) datos = { waba_id: d.data?.waba_id, phone_number_id: d.data?.phone_number_id, coexistencia: d.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' };
      else if (d.event === 'CANCEL') datos = { cancelado: true, paso: d.data?.current_step };
    } catch (_) {}
  };
  window.addEventListener('message', oir);
  try {
    const code = await new Promise((ok, mal) => FB.login(r => r.authResponse?.code ? ok(r.authResponse.code) : mal(new Error('Conexión cancelada')), {
      config_id: meta().configId, response_type: 'code', override_default_response_type: true,
      extras: { setup: {}, featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3' } }));
    await new Promise(r => setTimeout(r, 800));   // el mensaje con el número a veces llega justo después
    if (datos.cancelado || !datos.waba_id) throw new Error('No terminaste de elegir el número. Intenta de nuevo.');
    const token = await N.user()?.getIdToken?.(); if (!token) throw new Error('Inicia sesión otra vez para conectar WhatsApp.');
    const r = await fetch(PG.servidor() + '/whatsapp/conectar', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ tid: t.id, code, ...datos }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'No se pudo conectar. Intenta de nuevo.');
    return j;
  } finally { window.removeEventListener('message', oir); }
}
