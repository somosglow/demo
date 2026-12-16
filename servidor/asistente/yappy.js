/* Glow · Botón de Pago Yappy V2, directo al Yappy Comercial de CADA salón (sin Tilopay ni Glow en medio).
   Documentación oficial: yappy.com.pa/comercial/desarrolladores/boton-de-pago-yappy-nueva-integracion/
   - El dueño genera en Yappy Comercial → Métodos de cobro → Botón de Pago Yappy su ID de comercio y su clave secreta,
     y los pega en Glow (negocios/{tid}/privado/yappy). El dinero cae en su cuenta; Glow nunca lo toca.
   - Paso 1: POST /payments/validate/merchant { merchantId, urlDomain } → token de sesión.
   - Paso 2: POST /payments/payment-wc (Authorization: token) → { transactionId, token, documentName } para el botón del navegador.
   - Yappy avisa el resultado por GET al ipnUrl con orderId, status, domain y hash.
     hash = HMAC-SHA256(orderId + status + domain) con la primera parte (antes del ".") de la clave secreta decodificada en base64.
     Solo status "E" es un pago hecho. */

export const API = { prod: 'https://apipagosbg.bgeneral.cloud', uat: 'https://api-comecom-uat.yappycloud.com' };
export const CDN = { prod: 'https://bt-cdn.yappy.cloud/v1/cdn/web-component-btn-yappy.js', uat: 'https://bt-cdn-uat.yappycloud.com/v1/cdn/web-component-btn-yappy.js' };
export const DOMINIO = 'https://somosglow.github.io'; // lo que el dueño escribe como "sitio web" del botón en Yappy Comercial
export const ESTADOS = { E: 'pagado', R: 'rechazado', C: 'cancelado', X: 'vencido' };

const dinero = n => (Math.round(Number(n) * 100) / 100).toFixed(2);
/** orderId de Yappy: alfanumérico, máximo 15 caracteres, único por comercio. */
export const nuevaOrden = () => ('G' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).replace(/[^A-Za-z0-9]/g, '').slice(0, 15).toUpperCase();
export const telValido = t => /^[6]\d{7}$/.test(String(t || '').replace(/\D/g, '').slice(-8));

/** Clave secreta: texto base64 que al decodificarse trae partes separadas por "."; la primera es la llave del HMAC. */
export function llaveHmac(clave) {
  let txt = ''; try { txt = atob(String(clave || '').trim()); } catch (e) { return ''; }
  const k = txt.split('.')[0] || ''; return k.length >= 8 ? k : '';
}
export const credValida = c => /^[\w-]{4,80}$/.test(c?.merchantId || '') && !!llaveHmac(c?.clave);

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
export async function firma(llave, texto) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(llave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(texto)));
}
/** Verifica el aviso (IPN) de Yappy con la clave del salón. Comparación en tiempo constante. */
export async function ipnValido(cred, { orderId, status, domain, hash }) {
  const llave = llaveHmac(cred?.clave); if (!llave || !orderId || !status || !hash) return false;
  const f = await firma(llave, String(orderId) + String(status) + String(domain || ''));
  const h = String(hash).toLowerCase(); if (h.length !== f.length) return false;
  let d = 0; for (let i = 0; i < f.length; i++) d |= f.charCodeAt(i) ^ h.charCodeAt(i); return d === 0;
}

async function post(url, cuerpo, headers, fetcher) {
  const r = await fetcher(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', ...headers }, body: JSON.stringify(cuerpo) });
  return r.json().catch(() => ({}));
}
const ERRORES = { E005: 'Ese número no tiene Yappy. Revisa el número.', E007: 'Esa orden ya existe. Intenta de nuevo.', E009: 'Orden inválida.', E010: 'Monto incorrecto.', E011: 'El botón de Yappy del negocio no está bien configurado.' };
const error = (st, por) => { const c = String(st?.code || ''); const e = new Error(ERRORES[c] || st?.description || por); e.codigo = c; return e; };

/** Paso 1: valida el comercio (ID + dominio registrado) y devuelve el token de sesión. También sirve para probar las credenciales. */
export async function validar(cred, { entorno = 'prod', fetcher = fetch } = {}) {
  const j = await post(`${API[entorno]}/payments/validate/merchant`, { merchantId: cred.merchantId, urlDomain: cred.dominio || DOMINIO }, {}, fetcher);
  if (!j?.body?.token) throw error(j?.status, 'Yappy no reconoció el ID de comercio o el sitio web del botón');
  return { token: j.body.token, epoch: Number(j.body.epochTime) || Date.now() };
}

/** Pasos 1 y 2: crea la solicitud de pago para el número de Yappy del cliente. */
export async function crearOrden(cred, { monto, orden, tel, ipnUrl }, { entorno = 'prod', fetcher = fetch } = {}) {
  if (!(Number(monto) >= 0.01)) throw new Error('Monto inválido');
  if (!/^[A-Za-z0-9]{1,15}$/.test(orden || '')) throw new Error('Orden inválida');
  if (!telValido(tel)) throw new Error('Revisa tu número de Yappy (8 dígitos, empieza con 6)');
  const v = await validar(cred, { entorno, fetcher });
  const j = await post(`${API[entorno]}/payments/payment-wc`, {
    merchantId: cred.merchantId, orderId: orden, domain: cred.dominio || DOMINIO, paymentDate: v.epoch,
    aliasYappy: String(tel).replace(/\D/g, '').slice(-8), ipnUrl, discount: '0.00', taxes: '0.00', subtotal: dinero(monto), total: dinero(monto),
  }, { authorization: v.token }, fetcher);
  if (!j?.body?.transactionId) throw error(j?.status, 'Yappy no creó la solicitud de pago');
  return { transactionId: j.body.transactionId, token: j.body.token, documentName: j.body.documentName };
}
