// Genera los datos del "Salón de prueba Glow" con la misma lógica de la app (store.js), para subirlos a Firestore.
globalThis.addEventListener = () => {}; globalThis.location = { search: "", hash: "" }; globalThis.window = globalThis; const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const S = await import('../../plataforma/js/store.js');
const t = S.crearNegocio({ nombre: 'Salon de prueba Glow', tipo: 'salon', zona: 'Panamá', plan: 'Básico', inst: 'express', tel: '', equipo: ['Prueba'] });
S.saveTenant({ id: t.id, slug: 'prueba-glow', nombre: 'Salón de prueba Glow', publico: false, prueba: true, deposito: { activo: true, modo: 'obligatorio', tipo: 'fijo', monto: 1, pct: 20, a: 'todos', metodos: ['Tarjeta'] }, pagos: { enLinea: true, proveedor: 'tilopay', desde: S.iso(new Date()) } });
const out = { tenant: S.tenant(t.id) };
for (const c of ['services', 'staff']) out[c] = S[c](t.id);
console.log(JSON.stringify(out, null, 1));
process.exit(0);
