/* Ayuda de Glow dentro de la app: el asistente de Glow resuelve dudas por escrito o hablando. donde = 'panel' (negocio) o 'clientes' (quien reserva). */
import { ic } from './ui.js';
import { abrir as conversar, pide } from './llamada.js';

const K = 'glow.ayuda.id'; let ID = '';
const id = () => { if (ID) return ID; try { ID = sessionStorage.getItem(K) || ''; } catch (e) {} if (!ID) { ID = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem(K, ID); } catch (e) {} } return ID; };
const MODO = {
  panel: ['¿En qué te ayudo con tu app? Pregúntame cómo se hace cualquier cosa.', ['¿Cómo cambio mis precios?', '¿Cómo bloqueo una hora?', '¿Cómo paso mis clientes?']],
  clientes: ['Pregúntame lo que quieras sobre cómo reservar, tus citas o tus tarjetas de sellos.', ['¿Cómo cambio mi cita?', '¿Tengo que pagar algo?', 'Tengo un negocio']],
};
export function abrir(donde = 'clientes', negocio = '') {
  const [d, ejemplos] = MODO[donde], txt = encodeURIComponent(`Hola Glow${negocio ? `, soy de ${negocio}` : ''}, necesito ayuda.`);
  conversar({ titulo: 'Ayuda de Glow', saludo: 'Hola, soy el asistente virtual de Glow. ' + d, ejemplos, responde: (_, texto, voz) => pide('/glow/ayuda', { id: id(), texto, donde, negocio, voz }),
    pie: `<p class="c sm" style="margin:14px 0 0"><a href="https://wa.me/50760029723?text=${txt}" target="_blank" rel="noopener">${ic('wa', 15)} Mejor por WhatsApp</a></p>` });
}
