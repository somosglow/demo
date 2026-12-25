import test from 'node:test';
import assert from 'node:assert/strict';
import { escuchar, aBase64, NOTA_VOZ } from './voz.js';
const meta = (o = {}) => { const log = []; return { log, f: async (u, i = {}) => { log.push([u, i.headers?.authorization || '']); if (u.startsWith('https://graph.facebook.com/')) return Response.json(o.info || { url: 'https://lookaside.fbsbx.com/x', file_size: 5 }, { status: o.st || 200 }); return new Response(new Uint8Array([1, 2, 3, 4, 5])); } }; };
const ia = (texto, log = []) => ({ AI: { run: async (mod, x) => { log.push([mod, x]); return { text: texto }; } } });
const wa = () => ({ canal: 'whatsapp', texto: NOTA_VOZ, voz: true, audio: { id: '55' } });
test('WhatsApp: baja el audio con la llave, lo pasa a texto en español y lo marca', async () => {
  const k = meta(), log = [], m = wa(); assert.equal(await escuchar(ia(' Quiero un corte  mañana a las tres. ', log), m, 'TK', k), '');
  assert.equal(m.texto, '🎤 Quiero un corte mañana a las tres.'); assert.equal(m.voz, false); assert.deepEqual(k.log.map(x => x[1]), ['Bearer TK', 'Bearer TK']); assert.equal(log[0][1].audio, 'AQIDBAU='); assert.equal(log[0][1].language, 'es');
});
test('Instagram: usa la dirección del adjunto sin mandar la llave, y solo si es de Meta', async () => {
  const k = meta(), m = { texto: NOTA_VOZ, voz: true, audio: { url: 'https://lookaside.fbsbx.com/ig?a=1' } }; assert.equal(await escuchar(ia('hola'), m, 'TK', k), ''); assert.deepEqual(k.log, [['https://lookaside.fbsbx.com/ig?a=1', '']]);
  for (const url of ['https://malo.com/a', 'http://x.fbsbx.com/a', 'https://fbsbx.com.malo.com/a', '']) { const q = meta(), n = { texto: NOTA_VOZ, voz: true, audio: { url } }; assert.match(await escuchar(ia('hola'), n, 'TK', q), /sin dirección/); assert.equal(q.log.length, 0); assert.equal(n.voz, true); }
});
test('si no se puede escuchar, queda como nota de voz y se pide repetir', async () => {
  let m = wa(); assert.match(await escuchar(ia('x'), m, 'TK', meta({ info: { error: { code: 100 } }, st: 400 })), /Meta no dio el audio \(100\)/); assert.equal(m.voz, true);
  m = wa(); assert.match(await escuchar(ia('x'), m, 'TK', meta({ info: { url: 'https://lookaside.fbsbx.com/x', file_size: 9e6 } })), /muy largo/);
  for (const t of ['', ' ... ', 'Subtítulos realizados por la comunidad de Amara.org', '¡Gracias por ver el video!']) { m = wa(); assert.match(await escuchar(ia(t), m, 'TK', meta()), /no se entendió/); assert.equal(m.texto, NOTA_VOZ); }
  assert.equal(await escuchar({}, wa(), 'TK', meta()), 'sin transcriptor'); m = wa(); assert.equal(await escuchar({ AI: { run: async () => { throw new Error('cupo del día'); } } }, m, 'TK', meta()), 'cupo del día'); assert.equal(m.voz, true);
});
test('un texto normal no se toca y los audios grandes se codifican bien', async () => {
  const m = { texto: 'hola' }; assert.equal(await escuchar(ia('otro'), m, 'TK', meta()), ''); assert.equal(m.texto, 'hola');
  const b = new Uint8Array(200001).map((_, i) => i % 251); assert.equal(aBase64(b.buffer), Buffer.from(b).toString('base64'));
});
test('los mensajes de los tres canales traen de dónde bajar el audio', async () => {
  const { entrantes } = await import('./worker.js'), { deGlow } = await import('./glow.js');
  const w = { object: 'whatsapp_business_account', entry: [{ changes: [{ value: { metadata: { phone_number_id: '9' }, messages: [{ from: '50761111111', id: 'a', type: 'audio', audio: { id: '77', voice: true } }] } }] }] };
  assert.equal(entrantes(w)[0].audio.id, '77'); assert.equal(deGlow({ GLOW_WA_PHONE_ID: '9' }, w).mensajes[0].audio.id, '77');
  const g = { object: 'page', entry: [{ id: '7', messaging: [{ sender: { id: '2' }, message: { mid: 'x', attachments: [{ type: 'audio', payload: { url: 'https://cdn.fbsbx.com/v' } }] } }] }] };
  assert.equal(entrantes(g)[0].audio.url, 'https://cdn.fbsbx.com/v'); assert.equal(deGlow({ GLOW_FB_PAGE_ID: '7' }, g).mensajes[0].audio.url, 'https://cdn.fbsbx.com/v');
});
