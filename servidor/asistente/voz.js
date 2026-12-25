/* Notas de voz: se baja el audio de Meta, se pasa a texto con Whisper (Workers AI, misma cuenta de Cloudflare) y la IA contesta como si lo hubieran escrito.
   El audio nunca se guarda: solo queda el texto, marcado con 🎤, en el mismo chat. */
const GRAPH = 'https://graph.facebook.com/v21.0', MODELO = '@cf/openai/whisper-large-v3-turbo', MAX = 6 * 1024 * 1024, MARCA = '🎤 ';
export const NOTA_VOZ = '[nota de voz]';
export const RESPUESTA_VOZ = 'No pude escuchar bien tu nota de voz 🙏 ¿Me la mandas otra vez o me lo escribes cortito?';
export const PISTA_VOZ = '\nLos mensajes que empiezan con 🎤 son notas de voz pasadas a texto: puede haber palabras mal escuchadas. Contesta con naturalidad por escrito, sin mencionar la transcripción. Si un nombre, un día, una hora o un servicio no quedó claro, pregúntalo antes de agendar, cambiar o cancelar.';
// Lo que Whisper inventa cuando solo hay silencio o ruido.
const INVENTO = /amara\.org|subt[ií]tulos? (realizados?|por|creados?)|gracias por ver|suscr[ií]bete|thanks for watching/i;
const deMeta = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(fbcdn\.net|fbsbx\.com|facebook\.com|cdninstagram\.com)$/.test(x.hostname); } catch (e) { return false; } };
export function aBase64(buf) { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }

async function bajar(m, token, f) {
  const senal = () => AbortSignal.timeout(12000), h = { authorization: `Bearer ${token}`, 'user-agent': 'glow/1.0' }; let url = m.audio?.url || '', conLlave = false;
  if (m.audio?.id) {
    const r = await f(`${GRAPH}/${encodeURIComponent(m.audio.id)}`, { headers: h, signal: senal() }), j = await r.json().catch(() => ({}));
    if (!r.ok || !j.url) throw new Error(`Meta no dio el audio (${j.error?.code || r.status})`); if (+j.file_size > MAX) throw new Error('audio muy largo'); url = j.url; conLlave = true;
  }
  if (!deMeta(url)) throw new Error('audio sin dirección de Meta');
  const r = await f(url, { headers: conLlave ? h : {}, signal: senal() }); if (!r.ok) throw new Error(`no bajó el audio (${r.status})`);
  if (+(r.headers?.get?.('content-length') || 0) > MAX) throw new Error('audio muy largo');
  const b = await r.arrayBuffer(); if (!b.byteLength || b.byteLength > MAX) throw new Error(b.byteLength ? 'audio muy largo' : 'audio vacío'); return b;
}
/** Convierte la nota de voz de m en texto (cambia m). Si no se puede, m queda como estaba y se pide que la repita. Devuelve '' o el motivo. */
export async function escuchar(env, m, token, { f = fetch } = {}) {
  if (!m.voz) return ''; if (!env.AI) return 'sin transcriptor';
  try {
    const audio = aBase64(await bajar(m, token, f));
    let tope; const r = await Promise.race([env.AI.run(MODELO, { audio, language: 'es', vad_filter: true, condition_on_previous_text: false }), new Promise((_, no) => { tope = setTimeout(() => no(new Error('la transcripción tardó mucho')), 25000); })]).finally(() => clearTimeout(tope));
    const t = String(r?.text || '').replace(/\s+/g, ' ').trim(); if (!/[\p{L}\p{N}]/u.test(t) || (INVENTO.test(t) && t.length < 90)) return 'no se entendió nada';
    m.texto = (MARCA + t).slice(0, 1500); m.voz = false; return '';
  } catch (e) { const x = String(e.message).replace(/\d{7,}/g, '#').slice(0, 160); console.error('nota de voz', x); return x; }
}
