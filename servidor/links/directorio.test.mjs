import test from 'node:test'; import assert from 'node:assert/strict'; import { directorio } from './directorio.mjs';
const H = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, d ? [['09:00', '19:00']] : []]));
const n = (slug, x = {}) => ({ slug, nombre: 'Negocio ' + slug, tipo: 'barberia', zona: 'Coronado, Panamá', estado: 'activo', publico: true, color: '#151515', horario: H, geo: [8.5, -79.9], sucursales: [{ dir: 'Plaza Rey' }], mk: { s: [{ id: 'a', nombre: 'Corte <b>', precio: 12, dur: 30 }], r: 0, rn: 0 }, ...x });
const OF = { barberia: 'Barbería', salon: 'Salón de belleza', cafeteria: 'Cafetería' };
test('Directorio: zona y oficio con 2 negocios; ficha con precios escapados; nada de ejemplos, pruebas ni ocultos', () => {
  const { out, urls } = directorio([n('a'), n('b'), n('c', { tipo: 'cafeteria', modo: 'fidelidad', zona: 'Obarrio, Panamá' }), n('d', { demo: true }), n('e', { publico: false }), n('f', { mercado: false }), n('g', { nombre: 'Prueba x' }), n('h', { estado: 'pausado' })], OF);
  assert.deepEqual(Object.keys(out).sort(), ['directorio/', 'directorio/coronado/', 'directorio/coronado/barberias/', 'directorio/negocio/a/', 'directorio/negocio/b/', 'directorio/negocio/c/']); assert.equal(urls.length, 6);
  const f = out['directorio/negocio/a/']; assert.match(f, /Corte &lt;b&gt;/); assert.doesNotMatch(f, /Corte <b>/); assert.match(f, /\/a\/\?via=google/); assert.match(f, /Cerrado/); assert.doesNotMatch(f, /location\.replace|aggregateRating/); assert.match(out['directorio/negocio/c/'], /tarjeta de sellos/);
});
test('Directorio: con un solo negocio no hay páginas de zona', () => { assert.deepEqual(Object.keys(directorio([n('a')], OF).out), ['directorio/', 'directorio/negocio/a/']); assert.deepEqual(directorio([], OF).urls, []); });
