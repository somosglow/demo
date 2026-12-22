# Seguridad y privacidad de Glow

Última revisión: 18 dic 2026. Cualquier cambio en la app debe respetar estas reglas (Max: revísalas antes de cada PR).

## Capas que ya están puestas

| Capa | Qué protege | Dónde |
| --- | --- | --- |
| HTTPS (GitHub Pages) y cifrado en reposo (Google Cloud) | Nadie lee los datos en el camino ni en los discos | Automático |
| Firebase Auth | El panel del negocio exige cuenta con correo y contraseña; el cliente entra como invitado anónimo | `js/nube.js`, `js/acceso.js` |
| Código de invitación de 6 letras | Solo el dueño real se une a su negocio | `firestore.rules` (miembros) |
| Reglas de Firestore | Cada negocio solo ve lo suyo; el cliente solo ve sus propias citas; los PIN están en `privado/` | `firestore.rules` |
| Anti-spam | Un cliente solo genera avisos de WhatsApp a su propio número o al profesional de su cita | `firestore.rules` (`avisoSano`) |
| Validación en las reglas | Un cliente no puede: crear citas ya cobradas, cambiar precios, darse sellos, crear cupones de más de 30%, bloquear la agenda, ponerse primero en la fila, dejar reseñas de más de 5 estrellas | `firestore.rules` (`creaLimpio`, `cambiaPoco`) |
| Escapado de HTML (`esc`) | Un nombre o reseña con código no se ejecuta (probado con `<img onerror>` en todas las pantallas) | `js/ui.js` |
| Content-Security-Policy | El navegador solo ejecuta scripts de Glow; bloquea scripts inyectados y conexiones a sitios extraños | `index.html` |
| Anti-clickjacking | La app no se deja meter dentro de otra página | `js/app.js` |
| Candado de PIN | 5 intentos fallidos = 5 min bloqueado (10 min la segunda vez) | `candado` en `js/ui.js` |
| Sin PIN por defecto | Recepción ya no abre con 0000 en negocios reales | `js/recepcion.js` |
| Firma de Meta | El servidor del asistente rechaza mensajes que no vengan firmados por Meta | `servidor/asistente/worker.js` |
| Secretos fuera del código | Cuenta de servicio, tokens de Meta y llave de Anthropic solo como secretos del Worker | `wrangler secret` |
| Privacidad (Ley 81 de 2019) | Página de privacidad, consentimiento para promociones desmarcado por defecto, botón para darse de baja | `js/privacidad.js`, `js/cliente.js` |

Prueba en vivo del 2 dic 2026 (cliente anónimo contra la base real): 15 de 15 ataques bloqueados y el flujo normal (reservar, cancelar, fila, reseña, sellos de bienvenida, cupón de referido) funciona.

Revisión del 18 dic 2026: el código de invitación de cada negocio estaba en la ficha pública. Ahora vive en `privado/acceso`, igual que el correo del dueño, y el dueño no puede cambiar su cobro, su estado ni sus datos de alta. Las reglas se prueban contra 14 casos y se publican con `.github/workflows/seguridad.yml`; si una prueba falla, no se publican.

Refuerzo del 22 dic 2026: comisión, teléfono y correo del equipo salieron de la ficha pública a `privado/equipo`; el cliente ya no puede confirmar una cita con abono pendiente ni mandar textos o duraciones exageradas (21 de 21 ataques bloqueados en `servidor/seguridad/aplicar.mjs`); `apartarHora` impide que dos personas tomen la misma hora; los datos que llegan de la nube pasan por `sano()`; la CSP solo deja hablar con el servidor de Glow; las automatizaciones de GitHub tienen permiso de solo lectura; cobros con candado contra doble cargo.

## Reglas para todo código nuevo

1. Todo texto que venga de un cliente o del negocio se pinta con `esc()`. Nunca `innerHTML` con datos sin escapar.
2. Nada de `onclick="..."` en el HTML ni `eval`: la CSP los bloquea. Usar `addEventListener` o `data-*`.
3. Una colección nueva que el cliente pueda escribir se agrega a `creaLimpio` y `cambiaPoco` en `firestore.rules` con sus límites.
4. Nunca subir al repo llaves, tokens, contraseñas ni la cuenta de servicio.
5. Datos personales: pedir solo lo necesario (nombre y WhatsApp). Nada de cédulas ni tarjetas en Glow.

## Pendiente (en orden)

- **Ficha pública del negocio:** todavía incluye el estado del cobro (`cobro`), el correo y el teléfono del negocio. Pasarlos a `privado/`.

- **Envío real del outbox:** las reglas ya impiden que un cliente cree avisos de WhatsApp a números ajenos (probado el 2 dic). Falta que el servidor, al enviar, ponga un máximo de 5 mensajes al día por cliente. *(Max, rama `max/2026-12-02-revision`: `servidor/asistente/envios.js` ya aplica el tope de 5 al día por número, en modo ensayo hasta que Wander ponga `ENVIO_REAL = "1"`.)*
- **Pagos:** cuando haya cobro en línea, la compra de promos, tarjetas de regalo y ventas debe confirmarla el servidor (aviso de Yappy o PagueloFácil), no el navegador del cliente.
- **Firebase App Check** (reCAPTCHA): que solo la app de Glow pueda hablar con la base.
- **Repositorio privado:** hoy `somosglow/demo` es público, así que cualquiera puede ver el código. Opciones: GitHub Pro (~$4/mes) para Pages privado, o pasar la app a Firebase Hosting (gratis) desde un repo privado.
- **Respaldo semanal** de Firestore (exportar a un archivo).
- Borrar el negocio "Prueba Glow" antes del lanzamiento (tiene datos de prueba de seguridad).
