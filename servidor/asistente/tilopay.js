/* Glow · Motor de pagos con Tilopay (página de pago alojada de Tilopay: tarjeta, Amex y Yappy).
   Flujo: el servidor pide a Tilopay la URL de pago (processPayment), el cliente paga en la página de Tilopay
   (Glow nunca ve la tarjeta) y Tilopay lo devuelve a /pagos/retorno. NUNCA confiamos en lo que llega en esa URL:
   consultamos la orden en Tilopay (consult) y solo si está aprobada y el monto cuadra la registramos.
   Un mismo host para pruebas y producción: lo que decide es si la cuenta/llave está en modo prueba.
   Documentación: tilopay.com/developers → API · Autenticación, API · processPayment, API · consult. */

export const HOST = 'https://app.tilopay.com';
export const dinero = n => (Math.round(Number(n) * 100) / 100).toFixed(2);
/** El monto aprobado tiene que cubrir lo esperado (un centavo de tolerancia). */
export const montoCuadra = (pagado, esperado) => Number(pagado) + 0.01 >= Number(esperado);
const b64 = s => btoa(unescape(encodeURIComponent(String(s))));
const limpio = (s, n = 60) => String(s || '').replace(/[<>"'`]/g, '').trim().slice(0, n);

/** orderNumber es único para siempre en Tilopay: lo generamos y guardamos ANTES de llamar. */
export const nuevaOrden = (prefijo, id) => `${prefijo}-${String(id).replace(/[^\w]/g, '').slice(0, 24)}-${Date.now().toString(36)}`;

/** Separa "María José Pérez Gómez" → { FirstName, LastName }. */
export function nombreSeparado(nombre) {
  const p = limpio(nombre, 80).split(/\s+/).filter(Boolean);
  if (!p.length) return { FirstName: 'Cliente', LastName: 'Glow' };
  if (p.length === 1) return { FirstName: p[0], LastName: p[0] };
  return { FirstName: p.slice(0, Math.ceil(p.length / 2)).join(' '), LastName: p.slice(Math.ceil(p.length / 2)).join(' ') };
}

/** Cuerpo de processPayment. Tilopay exige todos los billTo*; en Panamá completamos dirección genérica de la ciudad. */
export function cuerpoPago({ key, monto, orden, retorno, webhook, cliente = {}, guardarTarjeta = false, datos }) {
  const m = Number(monto);
  if (!key) throw new Error('Falta la llave de integración de Tilopay');
  if (!(m >= 1)) throw new Error('El cobro mínimo es $1.00');
  if (!/^[\w-]{4,64}$/.test(orden || '')) throw new Error('Orden inválida');
  const { FirstName, LastName } = nombreSeparado(cliente.nombre);
  const tel = String(cliente.tel || '').replace(/\D/g, '').slice(-8) || '00000000';
  const c = {
    redirect: retorno, key, amount: dinero(m), currency: 'USD', orderNumber: orden, capture: '1',
    billToFirstName: FirstName, billToLastName: LastName, billToAddress: limpio(cliente.direccion, 60) || 'Ciudad de Panamá', billToAddress2: 'N/A',
    billToCity: 'Panamá', billToState: 'PA-8', billToZipPostCode: '0000', billToCountry: 'PA', billToTelephone: '507' + tel,
    billToEmail: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cliente.email || '') ? cliente.email : 'pagos@somosglow.app',
    subscription: guardarTarjeta ? '1' : '0', platform: 'Glow', hashVersion: 'V2', token_version: 'v2',
  };
  if (webhook) c.webhook = webhook;
  if (datos) c.returnData = b64(JSON.stringify(datos));
  return c;
}

/** En producción Tilopay devuelve la orden con un código delante («PFC033720-ab-…»); en modo prueba, tal cual. Nuestras órdenes son únicas y largas. */
export const mismaOrden = (suya, orden) => { const o = String(orden || ''), s = String(suya || ''); return o.length > 0 && (s === o || (o.length >= 12 && /^[A-Za-z0-9]{1,20}-$/.test(s.slice(0, -o.length)) && s.endsWith(o))); };
/** Lee la respuesta de consult: aprobada solo si code === "1" y es la orden pedida. Si hubo varios intentos con la misma orden, manda el aprobado. */
export function leerConsulta(j, orden) {
  const lista = Array.isArray(j?.response) ? j.response : [];
  const suyas = lista.filter(x => mismaOrden(x.orderNumber, orden)), op = suyas.find(x => String(x.code) === '1') || suyas[0];
  if (!op) return { aprobada: false, monto: 0, orden };
  return { aprobada: String(op.code) === '1', monto: Number(op.amount || 0), orden, id: String(op.id_tilopay || op.id || ''), auth: op.auth || '', ultimos: op.last || '', entorno: op.environment || '', moneda: op.currency || 'USD',
    capturada: op.capture == null ? null : /^capt/i.test(String(op.capture)) };
}

/* ---------- Llamadas a Tilopay ---------- */
const TOKENS = new Map(); // apiuser → { token, vence } (24 h; renovamos antes)
export async function token(cred, fetcher = fetch) {
  const t = TOKENS.get(cred.apiuser); if (t && t.vence > Date.now()) return t.token;
  const r = await fetcher(`${HOST}/api/v1/login`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ apiuser: cred.apiuser, password: cred.password }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('Tilopay no aceptó el usuario o la contraseña de API');
  TOKENS.set(cred.apiuser, { token: j.access_token, vence: Date.now() + Math.max(60, Number(j.expires_in || 3600) - 600) * 1000 });
  return j.access_token;
}
const llamar = async (cred, ruta, cuerpo, fetcher = fetch) => {
  const r = await fetcher(`${HOST}/api/v1/${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', authorization: 'bearer ' + await token(cred, fetcher) }, body: JSON.stringify(cuerpo) });
  return r.json().catch(() => ({}));
};
/** Token del SDK (pago dentro de Glow): POST /api/v1/loginSdk con apiuser, password y key. Lo usa el navegador para Tilopay.Init();
    la tarjeta va del navegador directo a Tilopay, nunca pasa por nuestro servidor. Lo reusamos unos minutos. */
const SDKT = new Map();
export async function tokenSdk(cred, fetcher = fetch) {
  const t = SDKT.get(cred.apiuser); if (t && t.vence > Date.now()) return t.token;
  const r = await fetcher(`${HOST}/api/v1/loginSdk`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ apiuser: cred.apiuser, password: cred.password, key: cred.key }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('Tilopay no abrió el pago seguro');
  SDKT.set(cred.apiuser, { token: j.access_token, vence: Date.now() + 5 * 60e3 });
  return j.access_token;
}
/** Datos para Tilopay.Init() en el navegador (mismos datos de cliente que la página alojada). */
export function datosSdk({ monto, orden, retorno, webhook, cliente = {}, emailRespaldo }) {
  if (!(Number(monto) >= 1)) throw new Error('El cobro mínimo es $1.00');
  const { FirstName, LastName } = nombreSeparado(cliente.nombre);
  const tel = String(cliente.tel || '').replace(/\D/g, '').slice(-8);
  const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cliente.email || '') ? cliente.email : emailRespaldo;
  return { monto: dinero(monto), orden, redirect: retorno, webhook: webhook || '', email, nombre: FirstName, apellido: LastName, tel: tel ? '507' + tel : '' };
}
/** Pide a Tilopay la URL de su página de pago. */
export async function crearPago(cred, datos, fetcher = fetch) {
  const j = await llamar(cred, 'processPayment', cuerpoPago({ key: cred.key, ...datos }), fetcher);
  if (String(j.type) !== '100' || !j.url) throw new Error('Tilopay no creó el pago: ' + (j.message || j.html || j.type || 'sin respuesta'));
  return { url: j.url };
}
/** Consulta el estado real de una orden en Tilopay. */
export async function consultar(cred, orden, fetcher = fetch) {
  return leerConsulta(await llamar(cred, 'consult', { key: cred.key, orderNumber: orden, merchantId: '' }, fetcher), orden);
}
/** Prueba credenciales (login): no crea ningún cobro. */
export async function probar(cred, fetcher = fetch) { TOKENS.delete(cred.apiuser); await token(cred, fetcher); return true; }

/** Correo con el que Tilopay guarda la tarjeta del negocio. Al cobrar cada mes hay que mandar EXACTAMENTE el mismo: si cambia, responde «card registered with the indicated email was not found». */
export const correoTarjeta = (tid, email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '') ? email : `negocio-${tid}@somosglow.app`;
/** Cobra a una tarjeta guardada (token v2 que Tilopay devuelve como "crd" al pagar con subscription=1).
    Después se confirma con consult: solo cuenta si Tilopay dice aprobada y el monto cuadra. */
export const tokenValido = t => /^[\w\-+/=.:]{8,500}$/.test(String(t || ''));
export async function cobrarGuardada(cred, { monto, orden, email, token }, fetcher = fetch) {
  if (!tokenValido(token)) throw new Error('Tarjeta guardada inválida');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) throw new Error('Falta el correo con el que se guardó la tarjeta');
  if (!(Number(monto) >= 1)) throw new Error('El cobro mínimo es $1.00');
  const j = await llamar(cred, 'processRecurrentPayment', { key: cred.key, amount: dinero(monto), currency: 'USD', orderNumber: orden, capture: '1',
    email, card: token, hashVersion: 'V2' }, fetcher);
  const v = await asegurarCaptura(cred, await consultar(cred, orden, fetcher), fetcher);
  return { ok: String(j.response) === '1' && v.aprobada && v.capturada !== false && montoCuadra(v.monto, monto), id: v.id || String(j.tilopayTransaction || ''), mensaje: j.description || j.result || j.message || '' };
}

/** Si Tilopay dejó el pago "aprobado no capturado", lo capturamos (processModification type 1) para que el dinero sí se cobre. */
export async function capturar(cred, orden, monto, fetcher = fetch) {
  const j = await llamar(cred, 'processModification', { key: cred.key, orderNumber: orden, type: '1', amount: dinero(monto) }, fetcher);
  return { ok: !['300', '400'].includes(String(j.type)) && String(j.ReasonCode || '') !== '3', codigo: String(j.ReasonCode || j.type || ''), mensaje: j.ReasonCodeDescription || j.message || '' };
}
/** Aprobado y capturado: captura si hace falta y devuelve la consulta final. */
export async function asegurarCaptura(cred, v, fetcher = fetch) {
  if (!v?.aprobada || v.capturada !== false) return v;
  const c = await capturar(cred, v.orden, v.monto, fetcher);
  if (!c.ok) console.error('captura', v.orden, c.codigo, c.mensaje);
  return { ...v, capturada: c.ok };
}
