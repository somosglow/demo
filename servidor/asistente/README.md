# Glow · Asistente IA (plan Pro)

Un solo servidor recibe los mensajes de **WhatsApp, Instagram y Facebook** de todos los negocios Pro, entiende lo que pide el cliente con IA (Claude) y agenda, cambia o cancela la cita directamente en la agenda del negocio. Los negocios con plan Esencial no pasan por aquí: sus mensajes los atiende el dueño.

En la demo (`plataforma/js/agente.js`) el mismo flujo funciona sin servidor, para probarlo en el panel: **Más → Asistente IA → Probarlo**.

## Cómo funciona

1. El cliente escribe al WhatsApp, Instagram o Facebook del salón.
2. Meta manda el mensaje a `https://<tu-worker>/webhook` (firmado; si la firma no cuadra, se rechaza).
3. Buscamos qué negocio es dueño de ese número o página. Si no es Pro o tiene el asistente apagado, no hace nada.
4. Claude responde usando 6 herramientas: ver servicios, horas libres, crear cita, buscar mi cita, cancelar y pasar a una persona.
5. La respuesta sale por el mismo canal. La cita aparece en la agenda, en recepción y le llegan las automatizaciones (confirmación, recordatorio, aviso al equipo).

Reglas que ya trae: dice que es un asistente virtual, nunca inventa precios ni horas, pide un "sí" antes de agendar, solo responde a quien escribió primero, y pasa a una persona si lo piden, hay una queja o un tema de pagos o salud.

## Lo que tienes que hacer tú (una sola vez)

Estas cuentas y claves son tuyas; yo no puedo crearlas ni manejarlas.

1. **Base de datos**: ya está lista en Firebase (proyecto `glow-plataforma`), la misma que usa la app. Solo falta crear la clave del servidor: Firebase → Configuración del proyecto → **Cuentas de servicio** → **Generar nueva clave privada**. Ese archivo es secreto: se carga como `FIREBASE_SERVICE_ACCOUNT` y nunca se sube al repositorio ni se pega en el chat.
2. **Meta for Developers**: crear una app tipo *Business* a nombre de Glow y agregarle los productos **WhatsApp**, **Messenger** e **Instagram**. Pasar la verificación del negocio (Glow) en el Business Manager.
3. **Clave de IA**: en console.anthropic.com crear una API key con un límite de gasto mensual (empieza con $10–20).
4. **Publicar el servidor** (Cloudflare Workers, gratis hasta 100 mil mensajes al día):
   ```
   cd servidor/asistente
   npx wrangler login
   npx wrangler secret put META_APP_SECRET
   npx wrangler secret put META_VERIFY_TOKEN
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put FIREBASE_SERVICE_ACCOUNT
   npx wrangler deploy
   ```
5. En la app de Meta → Webhooks: poner la URL `https://glow-asistente.<tu-cuenta>.workers.dev/webhook` y el mismo `META_VERIFY_TOKEN`. Suscribir `messages` (WhatsApp) y `messages` (Messenger e Instagram).

## Por cada salón Pro (en la instalación)

- **WhatsApp**: registrar el número del salón en WhatsApp Business Platform. Ese número deja de funcionar en la app normal de WhatsApp Business, así que conviene un número nuevo o pasarlo con calma.
- **Instagram y Facebook**: el dueño entra con su cuenta y le da permiso a la app de Glow sobre su página y su Instagram profesional (inicio de sesión de Meta; él aprueba los permisos).
- En el negocio (`negocios/{id}`), el campo público `cuentas`: `{ "whatsapp": "<phone_number_id>", "instagram": "<id>", "facebook": "<id de la página>" }`.
- Los tokens, en el documento privado `negocios/{id}/privado/canales`: `{ "whatsapp": { "token": "…" }, … }`. Solo lo leen el servidor y los miembros del negocio.

## Costos aproximados por salón al mes

- IA: unos $1–3 por cada 500 conversaciones (modelo Haiku).
- WhatsApp: responder dentro de las 24 h después de que el cliente escribe no cobra plantilla; los recordatorios que salen fuera de esa ventana sí se cobran por mensaje.
- Instagram y Facebook: sin costo por mensaje.

Con el plan Pro a $79, el margen sigue sano.

## Envío real de los avisos de WhatsApp (`envios.js`, rama de Max del 2 dic)

Las automatizaciones de la app (confirmación, recordatorios, "no vino", premio, etc.) dejan cada WhatsApp en `negocios/{id}/outbox` con estado **pendiente** cuando el negocio es real (en la demo se marcan "enviado" al instante). Este mismo Worker, cada 5 minutos (`[triggers] crons` en `wrangler.toml`), los envía:

- **Ensayo por defecto:** con `ENVIO_REAL = "0"` solo escribe en el log cuántos mandaría; no envía ni cambia nada. Se pasa a `"1"` solo con el ok de Wander.
- **Tope:** máximo 5 avisos al día por número de cliente (los demás quedan en estado `tope`). El conteo vive en `topes/{negocio}_{día}`, que solo usa el servidor.
- **Ventana de 24 h de Meta:** si el cliente escribió en las últimas 24 h va como texto; si no, con la plantilla aprobada (`WA_PLANTILLA`, o `privado/canales.whatsapp.plantilla` del negocio) con 2 variables: `{{1}}` negocio, `{{2}}` texto. Sin plantilla queda en `falta_plantilla` (no se pierde; se ve en el panel).
- **Desde qué número:** Pro con WhatsApp conectado → el número del negocio; si no → el número de Glow (`GLOW_WA_PHONE_ID` en `[vars]` y el secreto `GLOW_WA_TOKEN`).
- Pruebas sin red: `node --test servidor/asistente/envios.test.mjs`.

Para activarlo: crear en Meta la plantilla de categoría *Utilidad* (por ejemplo `glow_aviso`, cuerpo "Aviso de {{1}}: {{2}}"; Meta puede pedir un texto más específico), poner su nombre en `WA_PLANTILLA`, el `GLOW_WA_PHONE_ID`, `npx wrangler secret put GLOW_WA_TOKEN`, desplegar en ensayo, revisar el log y entonces `ENVIO_REAL = "1"`.

## Pagos en línea con PagueloFacil (pagos.js)

- **Abono de citas** (dinero directo al negocio): el dueño conecta su PagueloFacil en Ajustes → Pagos en línea (CCLW + Access Token API, modo prueba o real). Las llaves se guardan en `negocios/{tid}/privado/pagos` (solo el negocio y este servidor las leen). La app llama `POST /pagos/abono {tid, bid}`; el servidor calcula el monto con la cita guardada, crea el Enlace de Pago (LinkDeamon, 15 min) y devuelve la URL.
- **Cobros de Glow** (instalación y mensualidad): `POST /cobros/enlace {tid, c, guardar}` con las llaves de Glow (`PF_CCLW`, `PF_TOKEN`, `PF_ENTORNO`).
- **Regreso**: PagueloFacil devuelve al cliente a `GET /pagos/retorno`. Nunca confiamos en esos datos: consultamos la operación (`MerchantTransactions?filter=codOper::…`) y solo si está aprobada y el monto cuadra la registramos (una sola vez por operación). Luego el cliente vuelve a la app con `?pago=ok` o `?pago=no`.
- **Activar en la app**: cuando el servidor esté publicado, poner su dirección en `window.GLOW_SERVIDOR` (plataforma/index.html). Sin eso, la app sigue con el pago simulado del prototipo.
- Pruebas: `node --test servidor/asistente/*.test.mjs`.
