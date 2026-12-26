import * as S from './store.js';
import { setBrand } from './ui.js';

/* Términos del servicio de Glow para los negocios (salones, barberías, spas, uñas).
   Si cambias el texto, sube VERSION: el registro guarda qué versión aceptó cada dueño. */
export const VERSION = '2026-12d';

export function render(el) {
  setBrand(null); document.title = 'Términos del servicio · Glow';
  const p = S.PRECIOS || {}; const $$ = n => '$' + n;
  el.innerHTML = `<main class="wrap" style="padding-top:36px;padding-bottom:60px;max-width:700px;line-height:1.65">
    <a href="javascript:history.back()" class="sm">‹ Volver</a>
    <h1 style="font-size:30px;margin:14px 0 6px">Términos del servicio de Glow</h1>
    <p class="mut sm">Versión ${VERSION} · Última actualización: diciembre de 2026.</p>
    <p>Estos términos son el acuerdo entre tu negocio y Glow. Glow es el nombre comercial de Wander Núñez, persona natural con aviso de operación en Panamá ("Glow", "nosotros"). Al crear tu app o pagar una mensualidad aceptas estos términos.</p>

    <h3 style="margin-top:22px">1. Qué es Glow</h3>
    <p>Glow es una plataforma en línea para que tu negocio reciba citas, envíe recordatorios, lleve clientes, ventas, fidelidad, tarjetas de regalo y cobre abonos. Funciona en el navegador; no hay que instalar nada ni firmar contrato de permanencia.</p>

    <h3>2. Prueba gratis</h3>
    <p>Tienes 15 días gratis desde que creas tu app. Antes de que terminen te avisamos. Si no pagas la primera mensualidad, la reserva en línea se pausa, pero tus datos se guardan 90 días por si vuelves.</p>

    <h3>3. Planes y pagos</h3>
    <p>Precios mensuales: Personal ${$$(p.Personal ?? 25)}, Básico ${$$(p['Básico'] ?? 49)}, Pro ${$$(p.Pro ?? 79)} y Business ${$$(p.Business ?? 119)}, más ITBMS cuando corresponda. La mensualidad se paga por adelantado y te enviamos tu factura. Los mensajes de WhatsApp y de campañas tienen un límite por plan; si lo pasas, el extra se suma a tu próxima mensualidad según los precios que ves en tu panel, en Mi plan Glow.</p>
    <p><b>Cobro automático.</b> Si guardas tu tarjeta y lo aceptas al pagar, autorizas a Glow a cobrar tu mensualidad a esa tarjeta cada 30 días, hasta que canceles. Te avisamos por correo 3 días antes de cada cobro y te enviamos el comprobante. La tarjeta la guarda Tilopay, no Glow. Si el cobro es rechazado te enviamos un link para pagar y lo intentamos dos veces más, a los 3 y a los 5 días; si tampoco pasa, pausamos la reserva en línea hasta que pagues. Puedes apagar el cobro automático cuando quieras en Mi plan Glow.</p>
    <p>Si pagas mes a mes sin cobro automático y te atrasas, te avisamos. Con más de 10 días de atraso podemos pausar la reserva en línea hasta que te pongas al día. Si cambiamos los precios, te avisamos con al menos 30 días.</p>

    <h3>4. Cancelar</h3>
    <p>Puedes cancelar cuando quieras escribiéndonos o desde tu panel. Sigues usando Glow hasta el final del mes que ya pagaste; no devolvemos meses parciales. Durante 90 días después puedes pedir tus datos (clientes, citas y ventas) en un archivo; luego se borran, salvo lo que la ley obligue a guardar.</p>

    <h3>5. Abonos y pagos de tus clientes</h3>
    <p>Los abonos, tarjetas de regalo y pagos de tus clientes van directo a tu cuenta (tu Yappy Comercial o tu pasarela de pago). Glow no recibe, guarda ni maneja ese dinero, ni ve los datos de las tarjetas. Las devoluciones, cancelaciones y reclamos de tus clientes los resuelves tú con ellos, según tus propias políticas.</p>

    <h3>6. Lo que te toca a ti</h3>
    <p>Dar información verdadera de tu negocio; tener permiso de tus clientes para guardar sus datos y escribirles; no usar Glow para enviar mensajes masivos a personas que no te lo pidieron; subir solo fotos, logos y textos que sean tuyos o que tengas derecho a usar; y cuidar tu PIN y tu acceso. Eres responsable de lo que hagan las personas a las que des acceso a tu panel.</p>

    <h3>7. Datos de tus clientes</h3>
    <p>Tu negocio es el responsable de los datos de sus clientes y Glow los trata solo por encargo tuyo, para darte el servicio, conforme a la Ley 81 de 2019 de protección de datos personales. No los vendemos ni los compartimos con otros negocios. Los guardamos en servicios en la nube con acceso restringido a tu negocio y usamos proveedores como Google (Firebase), Cloudflare, WhatsApp y las pasarelas de pago solo para que Glow funcione. Tus clientes pueden ver cómo usas sus datos en tu página de privacidad.</p>
    <p>De ti, como dueño, guardamos tu nombre, correo, teléfono, datos del negocio y tu historial de pagos con Glow, para darte el servicio, facturarte y darte soporte.</p>

    <h3>8. Glow es nuestro: qué puedes hacer y qué no</h3>
    <p>El programa, el diseño, las pantallas, las animaciones, los dibujos, los textos, las guías, los videos, el nombre y el logo de Glow son de Glow o los usamos con permiso. Mientras tu cuenta esté activa te damos permiso para usarlos solo para atender tu negocio. Ese permiso es personal: no lo puedes vender, alquilar ni pasar a otra persona. Las piezas de terceros y de código abierto que usamos siguen sus propias licencias.</p>
    <p>Lo que es tuyo sigue siendo tuyo: tu marca, tus fotos, tus precios y los datos de tu negocio.</p>
    <p>No está permitido, ni a ti ni a nadie a quien le des acceso:</p>
    <ul style="padding-left:20px;margin:0 0 12px"><li>Copiar, clonar o adaptar el código, el diseño, los textos o las pantallas de Glow, completos o por partes.</li><li>Crear o usar una cuenta, una prueba gratis o el acceso de otro negocio con el fin de hacer un servicio que compita con Glow, o de ayudar a otro a hacerlo.</li><li>Desarmar el programa para sacar su código o su funcionamiento interno, salvo en lo que la ley lo permita.</li><li>Sacar información de Glow con robots u otros programas automáticos, o copiar en masa los negocios, precios o reseñas que aparecen en Glow.</li><li>Quitar los avisos de propiedad, presentar Glow como tuyo o usar su nombre o logo sin permiso escrito.</li><li>Prestar tu acceso a personas que no trabajan en tu negocio, o intentar entrar a datos de otros negocios.</li></ul>
    <p>Si alguien incumple esta sección podemos suspender su cuenta y tomar las medidas legales que correspondan, incluido pedir que se retire lo copiado y que se paguen los daños. Si la cuenta es de un negocio, antes de cerrarla le avisamos y le entregamos sus datos, salvo que haya un riesgo para otros. Si nos envías una idea para mejorar Glow, podemos usarla sin pagarte por ella.</p>

    <h3>9. Disponibilidad y responsabilidad</h3>
    <p>Trabajamos para que Glow esté siempre disponible, pero puede haber pausas por mantenimiento o fallas de proveedores. Glow no responde por pérdidas indirectas, como ventas o citas perdidas. En cualquier caso, nuestra responsabilidad máxima es lo que nos pagaste en los últimos 3 meses.</p>

    <h3>10. Cambios a estos términos</h3>
    <p>Si cambiamos algo importante te avisamos por WhatsApp o correo antes de que aplique. Si sigues usando Glow después, aceptas la nueva versión.</p>

    <h3>11. Ley aplicable y contacto</h3>
    <p>Estos términos se rigen por las leyes de la República de Panamá. Para cualquier duda, soporte o reclamo: WhatsApp <a href="https://wa.me/50760029723" target="_blank" rel="noopener noreferrer">+507 6002-9723</a> o <a href="mailto:somosglowapp@gmail.com">somosglowapp@gmail.com</a>.</p>
  </main>`;
}
