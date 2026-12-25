import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import worker from './worker.js';
/* El 25 dic /citas/mia tenía su función pero no estaba en la lista de entrada: los links de las citas fallaban. Esta prueba llama a cada dirección que usa la app. */
const js = new URL('../../plataforma/js/', import.meta.url);
const rutas = [...new Set(readdirSync(js).filter(f => f.endsWith('.js')).flatMap(f => [...readFileSync(new URL(f, js), 'utf8').matchAll(/servidor\(\)(?: \+ ['`]|\})(\/[a-z][a-z/-]*[a-z])/g)].map(m => m[1])))];
test('todas las direcciones que usa la app tienen entrada en el servidor', async () => {
  assert.ok(rutas.includes('/citas/mia') && rutas.length > 15, rutas.join());
  for (const r of rutas) { const x = await worker.fetch(new Request('https://glow-asistente.somosglowapp.workers.dev' + r, { method: 'OPTIONS', headers: { origin: 'https://somosglowapp.com', 'access-control-request-method': 'POST' } }), {}, { waitUntil() {} });
    assert.ok(x.status < 400, `${r} respondió ${x.status}`); if (r !== '/glow/mensajes') assert.ok(x.headers.get('access-control-allow-origin'), `${r} no deja entrar a la app`); }
});
