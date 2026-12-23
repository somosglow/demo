/* «Pide tu lugar favorito»: el cliente dice qué negocio le falta en Glow y se lo cuenta él mismo por WhatsApp.
   El servidor solo cuenta cuántas personas pidieron cada negocio (nada de datos de quien pide). Wander lo ve en Prospectos. */
import { $, esc, ic, sheet, toast, vibrar } from './ui.js';
export const linkDemo = n => 'https://somosglowapp.com/?negocio=' + encodeURIComponent(n) + '&o=cliente';
export const mensaje = n => `¡Hola! Me gustaría reservar con ustedes por Glow, así veo las horas libres sin tener que escribir. Miren cómo se vería ${n}: ${linkDemo(n)}`;
const K = 'glow.pedidos', ya = () => { try { return JSON.parse(localStorage.getItem(K)) || []; } catch (e) { return []; } };
export function pedir(nombre = '') {
  sheet(`<h2>¿Qué lugar te falta aquí?</h2><p class="mut sm" style="margin:6px 0 16px">Dinos dónde te atiendes. Lo invitamos a entrar, y así reservas sin llamar.</p>
    <form id="pd"><div class="field"><label for="pd-n">Nombre del negocio</label><input id="pd-n" maxlength="60" required value="${esc(nombre)}" placeholder="Ej. la barbería de siempre"></div>
    <div class="field"><label for="pd-z">¿En qué zona queda?</label><input id="pd-z" maxlength="40" placeholder="Ej. San Miguelito"></div><button class="btn w">Pedirlo</button></form>`);
  $('#pd').onsubmit = e => { e.preventDefault(); const n = $('#pd-n').value.trim().replace(/\s+/g, ' '), z = $('#pd-z').value.trim(); if (n.length < 3) return toast('Escribe el nombre del negocio', 'x');
    const k = n.toLowerCase(), l = ya(); if (!l.includes(k)) { try { localStorage.setItem(K, JSON.stringify([...l, k].slice(-50))); } catch (x) {} import('./pagos.js').then(P => P.servidor() && fetch(P.servidor() + '/mercado/pedir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: n, zona: z }) })).catch(() => {}); }
    vibrar(20); sheet(`<h2>Anotado: ${esc(n)}</h2><p class="mut" style="margin:6px 0 16px">Tu mensaje pesa más que el nuestro. Mándaselo tú: lleva un link para que vea su app ya con su nombre.</p>
      <div class="card flat sm" style="overflow-wrap:anywhere" id="pd-m">${esc(mensaje(n))}</div><a class="btn w" style="margin-top:14px" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(mensaje(n))}">${ic('wa', 17)} Enviárselo por WhatsApp</a><button class="btn ghost w" style="margin-top:8px" id="pd-c">Copiar el mensaje</button>`);
    $('#pd-c').onclick = () => navigator.clipboard?.writeText(mensaje(n)).then(() => toast('Mensaje copiado', 'check')); };
}
