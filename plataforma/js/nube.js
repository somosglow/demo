/* Glow · nube (Firebase). Si js/nube-config.js no tiene configuración, la app sigue en modo demo (todo en el navegador).
   Con configuración:
   - Panel, recepción, equipo, TV y Glow: inician sesión con Google o con correo y contraseña; ven y escriben los datos del negocio en tiempo real.
   - App del cliente: sesión anónima; lee lo público del negocio y las horas ocupadas, y crea sus reservas, filas y reseñas.
   Estructura: negocios/{tid} (datos públicos del negocio) · negocios/{tid}/{colección}/{id} · negocios/{tid}/ocupado/{id} (solo horas)
   · negocios/{tid}/privado/pins (PIN del equipo) · negocios/{tid}/miembros/{uid} · admins/{uid}. Reglas en firestore.rules. */
import * as S from './store.js';
import CFG from './nube-config.js';

export const activa = () => !!(CFG && CFG.projectId);
const PUBLICAS = ['services', 'staff', 'offers', 'promos', 'products', 'packages', 'reviews', 'disenos'];
const CLIENTE_ESCRIBE = ['bookings', 'clients', 'queue', 'waitlist', 'reviews', 'coupons', 'outbox', 'chats', 'vouchers', 'giftcards', 'sales'];
let fb, app, auth, fs, usuario = null, modo = null, subs = [], cola = new Map(), timer = null, listo = null;
export const user = () => usuario;
export const esAnonimo = () => !!usuario?.isAnonymous;

/* Ningún paso con la base espera para siempre: pasado el plazo se sigue y lo que falte llega después. */
const plazo = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
const sencillo = () => { try { return !!sessionStorage.getItem('glow.simple'); } catch (e) { return false; } }; // lo pone arranque.js si el celular se quedó trabado con lo guardado
export function iniciar() {
  if (!activa()) return Promise.resolve(null);
  if (listo) return listo;
  listo = (async () => {
    fb = await import('../vendor/firebase.mjs');
    app = fb.initializeApp(CFG);
    // sin el módulo de ventanas (Google/Apple): solo se carga en las pantallas que lo usan, para no frenar la reserva
    auth = fb.initializeAuth(app, { persistence: sencillo() ? [fb.browserLocalPersistence] : [fb.indexedDBLocalPersistence, fb.browserLocalPersistence] });
    let cache; if (!sencillo()) try { cache = fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }); } catch (e) {}
    fs = fb.initializeFirestore(app, cache ? { localCache: cache } : {});
    if (CFG.emulador) { fb.connectAuthEmulator(auth, 'http://' + CFG.emulador.auth, { disableWarnings: true }); const [h, p] = CFG.emulador.firestore.split(':'); fb.connectFirestoreEmulator(fs, h, +p); }
    await plazo(new Promise(r => { const off = fb.onAuthStateChanged(auth, u => { usuario = u; off(); r(); }); }), 5000);
    fb.onAuthStateChanged(auth, u => { usuario = u; });
    S._nube.hook = encolar;
    return usuario;
  })();
  return listo;
}

/* ---------- sesión ---------- */
export async function entrar(correo, clave) { await iniciar(); const r = await fb.signInWithEmailAndPassword(auth, correo.trim(), clave); usuario = r.user; return usuario; }
export async function crearCuenta(correo, clave, datos = {}) { await iniciar(); const r = await fb.createUserWithEmailAndPassword(auth, correo.trim(), clave); usuario = r.user;
  if (datos.nombre) await fb.updateProfile(usuario, { displayName: datos.nombre }).catch(() => {}); await guardarPerfil(datos); return usuario; }

/* ---------- entrar con Google (y Apple cuando esté conectado) ---------- */
let ventana = null;
/** Se llama al pintar el botón: deja lista la ventana para que el toque la abra al instante (Safari la bloquea si tarda). */
export async function prepararProveedor() { await iniciar(); if (ventana) return; const r = new fb.browserPopupRedirectResolver(); try { await r._initialize(auth); ventana = function () { return r; }; } catch (e) { console.warn('proveedor', e.code || e.message); } }
const proveedor = k => { const p = k === 'apple' ? new fb.OAuthProvider('apple.com') : new fb.GoogleAuthProvider(); if (k === 'apple') { p.addScope('email'); p.addScope('name'); } else p.setCustomParameters({ prompt: 'select_account' }); return p; };
/** Entra o se registra con Google/Apple. Si era un invitado con citas, la cuenta nueva se queda con ellas (mismo uid). */
export async function conProveedor(k = 'google') {
  const p = proveedor(k), v = ventana || fb.browserPopupRedirectResolver, C = k === 'apple' ? fb.OAuthProvider : fb.GoogleAuthProvider; let r;
  if (usuario?.isAnonymous) {
    try { r = await fb.linkWithPopup(usuario, p, v); if ((await r.user.getIdTokenResult(true)).signInProvider === 'anonymous') r = await fb.signInWithCredential(auth, C.credentialFromResult(r)); }
    catch (e) { const c = ['auth/credential-already-in-use', 'auth/email-already-in-use'].includes(e.code) && C.credentialFromError(e); if (!c) throw e; r = await fb.signInWithCredential(auth, c); }
  } else r = await fb.signInWithPopup(auth, p, v);
  usuario = r.user; await guardarPerfil({}); return usuario;
}
/** ¿Esta cuenta entra con contraseña? (si no, el PIN olvidado se confirma con Google) */
export const conClave = () => !!usuario?.providerData?.some(p => p.providerId === 'password');
export async function confirmarProveedor() { const k = usuario?.providerData?.some(p => p.providerId === 'apple.com') ? 'apple' : 'google'; await fb.reauthenticateWithPopup(usuario, proveedor(k), ventana || fb.browserPopupRedirectResolver); }
export const nombreCuenta = () => usuario?.displayName || usuario?.providerData?.find(p => p.displayName)?.displayName || '';
export const correoCuenta = () => usuario?.email || usuario?.providerData?.find(p => p.email)?.email || '';
/** Datos de la persona en la nube: usuarios/{uid} (solo ella y el equipo de Glow los leen). */
export async function guardarPerfil(datos = {}) {
  if (!usuario || usuario.isAnonymous) return; const corto = (v, n) => String(v || '').trim().slice(0, n);
  const d = { correo: corto(correoCuenta(), 120), entrada: corto(usuario.providerData?.[0]?.providerId, 30), ultimo: new Date().toISOString() };
  const n = corto(datos.nombre || nombreCuenta(), 80); if (n) d.nombre = n; if (datos.tel) d.tel = corto(datos.tel, 30); if (datos.pais) d.pais = corto(datos.pais, 5); if (datos.acepto) d.acepto = corto(datos.acepto, 30);
  if (usuario.metadata?.creationTime) d.creado = new Date(usuario.metadata.creationTime).toISOString();
  try { await Promise.race([fb.setDoc(fb.doc(fs, 'usuarios', usuario.uid), d, { merge: true }), new Promise(r => setTimeout(r, 2500))]); /* con señal mala no detiene la entrada: Firestore lo termina de guardar solo */ } catch (e) { console.warn('perfil', e.code || e.message); }
}
export async function perfil() { await iniciar(); if (!usuario || usuario.isAnonymous) return null; let p = {}; try { const x = await fb.getDoc(fb.doc(fs, 'usuarios', usuario.uid)); if (x.exists()) p = sano(x.data()); } catch (e) {} return { ...p, nombre: p.nombre || nombreCuenta(), correo: correoCuenta() }; }
/** Mi Glow: trae mis sellos y citas de los negocios donde ya soy cliente (como mucho 12, una sola lectura cada uno, sin quedarse escuchando).
    Con cuenta, la lista de negocios vive en mi perfil y me sigue a otro celular. Devuelve los negocios que quedaron al día. */
export async function refrescarMios(tids = [], mios = []) {
  if (!usuario) return []; const con = !usuario.isAnonymous; let l = [...new Set(tids)], m = new Set(mios);
  if (con) { const ref = fb.doc(fs, 'usuarios', usuario.uid); let g = []; try { g = ((await fb.getDoc(ref)).data()?.mios || []).filter(x => /^[\w-]{3,40}$/.test(x)); } catch (e) {}
    const todos = [...new Set([...mios, ...g])].slice(0, 60); if (todos.length > g.length) await fb.setDoc(ref, { mios: todos }, { merge: true }).catch(e => console.warn('mios', e.code)); g.forEach(x => m.add(x)); l = [...new Set([...l, ...g])]; }
  const ok = [], M = await import('./mio.js');
  await Promise.all(l.slice(0, 12).map(async tid => { try {
    if (!S.tenant(tid)) { const t = await fb.getDoc(fb.doc(fs, 'negocios', tid)); if (!t.exists()) return; S._remoto('tenants', [limpio({ id: t.id, ...t.data() })]); }
    if (!m.has(tid) || S.tenant(tid).demo) return; const q = c => fb.getDocs(fb.query(fb.collection(fs, 'negocios', tid, c), fb.where('_autor', '==', usuario.uid)));
    const [c, b] = await Promise.all([q('clients'), q('bookings')]); const cs = c.docs.filter(idSano).map(d => limpio({ id: d.id, ...d.data() }));
    S._remoto('clients', cs); S._remoto('bookings', b.docs.filter(idSano).map(d => limpio({ id: d.id, ...d.data() })));
    cs.forEach(d => { const p = d.ultPremio; if (p?.id && p.codigo) S._remoto('vouchers', [{ id: String(p.id), tid, cid: d.id, tipo: 'premio', titulo: p.titulo || '', codigo: String(p.codigo), estado: p.estado || 'activo', creado: p.creado || '', vence: p.vence || '' }]); });
    if (cs[0]) M.recordarme(tid, cs.sort((x, y) => String(y.creado).localeCompare(String(x.creado)))[0]); ok.push(tid);
  } catch (e) { console.warn('mio', tid, e.code || e.message); } }));
  return ok;
}
/* Quien reserva como cliente firma lo suyo, tenga cuenta o sea invitado (antes, el dueño de otro negocio no podía reservar). */
const esCliente = () => !!usuario && (usuario.isAnonymous || (modo || '').startsWith('cliente:'));
/** Token de sesión (Firebase) para que el servidor sepa quién es el dueño. Vacío si es invitado. */
export async function idToken() { await iniciar(); return usuario && !usuario.isAnonymous ? usuario.getIdToken() : ''; }
export async function olvide(correo) { await iniciar(); return fb.sendPasswordResetEmail(auth, correo.trim()); }
export async function salir() { await iniciar(); limpiarSubs(); await fb.signOut(auth); usuario = null; modo = null; }
export async function anonimo() { await iniciar(); if (!usuario) { try { const r = await fb.signInAnonymously(auth); usuario = r.user; } catch (e) { import('./pagos.js').then(P => P.reportar('nube-invitado', e)).catch(() => {}); throw e; } } return usuario; }

export async function esAdmin() { if (!usuario || usuario.isAnonymous) return false; try { return (await fb.getDoc(fb.doc(fs, 'admins', usuario.uid))).exists(); } catch (e) { return false; } }
export async function esMiembro(tid) { if (!usuario || usuario.isAnonymous) return false; if (await esAdmin()) return true; try { return (await fb.getDoc(fb.doc(fs, 'negocios', tid, 'miembros', usuario.uid))).exists(); } catch (e) { return false; } }
/** El dueño se une a su negocio con el código de invitación que le da Glow. */
/** Guarda datos privados del negocio (p. ej. datos de API de Tilopay) en negocios/{tid}/privado/{doc}: solo los miembros y el servidor los leen. */
/** Lee un documento privado del negocio (solo miembros y el equipo de Glow). */
export async function leerPrivado(tid, doc) { await iniciar(); try { const x = await fb.getDoc(fb.doc(fs, 'negocios', tid, 'privado', doc)); return x.exists() ? x.data() : null; } catch (e) { return null; } }
export async function guardarPrivado(tid, doc, datos) { await iniciar(); await fb.setDoc(fb.doc(fs, 'negocios', tid, 'privado', doc), datos, { merge: true }); }
export async function unirse(tid, codigo) { await fb.setDoc(fb.doc(fs, 'negocios', tid, 'miembros', usuario.uid), { codigo: String(codigo).trim().toUpperCase(), correo: usuario.email || '', rol: 'dueno', desde: new Date().toISOString() }); }

/* ---------- buscar el negocio por su enlace ---------- */
export async function tidPorSlug(slug) {
  const local = S.tenant(slug); if (local && !local.demo) return local.id; // un ejemplo con el mismo enlace no tapa al negocio real
  const q = await fb.getDocs(fb.query(fb.collection(fs, 'negocios'), fb.where('slug', '==', slug)));
  if (q.empty) return local?.id || null; const d = q.docs[0]; S._remoto('tenants', [limpio({ id: d.id, ...d.data() })]); return d.id;
}

/** Trae la ficha del negocio recién leída de la base (el precio y el plan de un link de pago no pueden salir de lo guardado en el celular). */
export async function refrescar(tid) { try { const d = await plazo(fb.getDoc(fb.doc(fs, 'negocios', tid)), 6000); if (d?.exists?.()) S._remoto('tenants', [limpio({ id: d.id, ...d.data() })]); } catch (e) { console.warn('refrescar', e.code || e.message); } }

/* ---------- suscripciones ---------- */
function limpiarSubs() { subs.forEach(f => { try { f(); } catch (e) {} }); subs = []; dirAbierto = false; }
/* Firestore no acepta listas dentro de listas (por ejemplo, el horario [["09:00","18:00"]]): se guardan como texto y se recuperan al leer. */
const empacar = v => Array.isArray(v) ? (v.some(Array.isArray) ? { _na: JSON.stringify(v) } : v.map(empacar)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, empacar(x)])) : v;
const desempacar = v => Array.isArray(v) ? v.map(desempacar) : v && typeof v === 'object' ? (typeof v._na === 'string' && Object.keys(v).length === 1 ? JSON.parse(v._na) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, desempacar(x)]))) : v;
/* Todo lo que llega de la nube pasa por aquí antes de pintarse. Los textos se escapan con esc() al mostrarlos; esto cubre lo que va dentro de
   estilos y atributos (imágenes, colores, identificadores y estados), para que nadie meta código por ahí. */
const IMG = /^(data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s"'()<>\\]+|img\/[\w./-]+)$/;
const FOTOS = ['logo', 'portada', 'foto', 'firma', 'fotoAntes', 'fotoDespues'], COLORES = ['color', 'color2'];
const CODIGOS = ['tid', 'cid', 'bid', 'pid', 'sid', 'staffId', 'slug', 'codigo', 'estado', 'origen', 'metodo', 'inicio', 'creado', 'fecha', 'vence', 'sucursal', 'tipo', 'plan', 'canal', 'para', 'flujo', 'cumple', 'hora', 'tel'];
export function sano(x, prof = 0) {
  if (Array.isArray(x)) return x.map(v => prof < 6 ? sano(v, prof + 1) : v); if (!x || typeof x !== 'object') return x;
  for (const k of Object.keys(x)) { const v = x[k];
    if (typeof v === 'string') { if (FOTOS.includes(k)) { if (v && !IMG.test(v)) x[k] = ''; } else if (COLORES.includes(k)) { if (!/^#[0-9a-f]{3,8}$/i.test(v)) x[k] = '#FF7A59'; } else if (CODIGOS.includes(k) && /[<>"'`]/.test(v)) x[k] = v.replace(/[<>"'`]/g, ''); }
    else if (k === 'galeria' && Array.isArray(v)) x[k] = v.filter(g => typeof g !== 'string' || IMG.test(g)).map(g => sano(g, prof + 1));
    else if (v && typeof v === 'object' && prof < 6) x[k] = sano(v, prof + 1); }
  return x;
}
const limpio = o => { const x = sano(desempacar({ ...o })); delete x._autor; return x; };
const idSano = d => /^[\w.:-]{1,120}$/.test(d.id);
function oir(ref, col, tid, mapa = d => d) {
  subs.push(fb.onSnapshot(ref, snap => {
    const docs = snap.docs.filter(idSano).map(d => mapa(limpio({ id: d.id, ...d.data() }))).filter(Boolean);
    docs.forEach(d => enNube.add(col + '|' + d.id)); S._remoto(col, docs, { reemplazarTid: tid });
  }, e => console.warn('nube', col, e.code || e.message)));
}
/** Panel del negocio (dueño, recepción, equipo, TV): todo el negocio en tiempo real. */
export async function abrirNegocio(tid) {
  if (modo === 'panel:' + tid) return; limpiarSubs(); modo = 'panel:' + tid;
  const t = await fb.getDoc(fb.doc(fs, 'negocios', tid));
  if (!t.exists() && S.tenant(tid)) await subirTodo(tid); // primera vez: sube lo que ya está en este equipo
  subs.push(fb.onSnapshot(fb.doc(fs, 'negocios', tid), d => { if (d.exists()) S._remoto('tenants', [limpio({ id: d.id, ...d.data() })]); }));
  let pins = {}, equipo = {}; // PIN, comisión, teléfono y correo del equipo viven en privado (la ficha pública solo lleva lo que ve el cliente)
  subs.push(fb.onSnapshot(fb.doc(fs, 'negocios', tid, 'privado', 'equipo'), d => { equipo = d.exists() ? sano(d.data()) : {}; S._remoto('staff', S._col('staff').filter(m => m.tid === tid && equipo[m.id]).map(m => ({ id: m.id, ...equipo[m.id] }))); }));
  subs.push(fb.onSnapshot(fb.doc(fs, 'negocios', tid, 'privado', 'pins'), d => { pins = d.exists() ? d.data() : {}; S._remoto('staff', S._col('staff').filter(m => m.tid === tid && pins[m.id]).map(m => ({ id: m.id, pin: pins[m.id] }))); }));
  S.COLECCIONES.filter(c => c !== 'tenants' && !DE_GLOW.includes(c)).forEach(c => oir(fb.collection(fs, 'negocios', tid, c), c, tid, c === 'staff' ? m => ({ ...m, ...(equipo[m.id] || {}), ...(pins[m.id] ? { pin: pins[m.id] } : {}) }) : undefined));
}
/** Lo propio del cliente en tiempo real: sus sellos, su premio y el estado de sus citas. Con cuenta (Google o correo) lo sigue a cualquier teléfono. */
export function abrirMias(tid) { if (!usuario) return; const mio = c => fb.query(fb.collection(fs, 'negocios', tid, c), fb.where('_autor', '==', usuario.uid));
  oir(mio('bookings'), 'bookings', null);
  oir(mio('clients'), 'clients', null, d => { const p = d.ultPremio; if (p?.id && p.codigo) S._remoto('vouchers', [{ id: String(p.id), tid, cid: d.id, tipo: 'premio', titulo: p.titulo || '', codigo: String(p.codigo), estado: p.estado || 'activo', creado: p.creado || '', vence: p.vence || '', ...(p.canjeado ? { canjeado: p.canjeado } : {}) }]); return d; }); }
/** App del cliente: lo público del negocio y las horas ocupadas (sin datos de otros clientes). */
export async function abrirCliente(tid) {
  if (modo === 'cliente:' + tid || (modo || '').startsWith('panel:' + tid)) return; limpiarSubs(); modo = 'cliente:' + tid; abrirMias(tid);
  subs.push(fb.onSnapshot(fb.doc(fs, 'negocios', tid), d => { if (d.exists()) S._remoto('tenants', [limpio({ id: d.id, ...d.data() })]); }));
  PUBLICAS.forEach(c => oir(fb.collection(fs, 'negocios', tid, c), c, tid));
  // solo desde ayer: el historial no hace falta para reservar y leerlo completo en cada visita agotaba la cuota de la base
  const desde = new Date(Date.now() - 36 * 3600e3).toISOString().slice(0, 10);
  subs.push(fb.onSnapshot(fb.query(fb.collection(fs, 'negocios', tid, 'ocupado'), fb.where('inicio', '>=', desde)), snap => {
    const mias = new Set(S._col('bookings').filter(b => b.tid === tid && b.cid).map(b => b.id));
    S._remoto('bookings', snap.docs.filter(d => idSano(d) && !mias.has(d.id)).map(d => ({ id: d.id, tid, ...sano(d.data()) }))); // sin reemplazar: no borra las citas propias del cliente
  }));
}
/** Panel de Glow (solo administradores): todos los negocios y los cobros, aliados y comisiones de Glow. */
export async function abrirGlow() {
  if (modo === 'glow') return; limpiarSubs(); modo = 'glow';
  S._purgar('aliados', a => a.demo); S._purgar('comisiones', c => !c.creadoNube && S.aliado(c.aliado) == null);
  subs.push(fb.onSnapshot(fb.collection(fs, 'negocios'), s => S._remoto('tenants', s.docs.map(d => limpio({ id: d.id, ...d.data() })))));
  [...DE_GLOW, 'outbox', 'pedidos'].forEach(c => oir(fb.collection(fs, 'negocios', 'glow', c), c, null));
}
/* ---------- aliados (por ejemplo, Diva's) ---------- */
export async function esCuentaAliado(cod) { if (!usuario || usuario.isAnonymous) return false; try { return (await fb.getDoc(fb.doc(fs, 'negocios', 'glow', 'aliados', cod.toUpperCase(), 'cuentas', usuario.uid))).exists(); } catch (e) { return false; } }
export async function unirseAliado(cod, codigo) { await fb.setDoc(fb.doc(fs, 'negocios', 'glow', 'aliados', cod.toUpperCase(), 'cuentas', usuario.uid), { codigo: String(codigo).trim().toUpperCase(), correo: usuario.email || '', desde: new Date().toISOString() }); }
/** Panel del aliado: su ficha, sus comisiones, los salones que trajo y sus avisos. */
export async function abrirAliado(cod) {
  cod = cod.toUpperCase(); if (modo === 'aliado:' + cod) return; limpiarSubs(); modo = 'aliado:' + cod;
  S._purgar('aliados', a => a.demo && a.codigo.toUpperCase() === cod);
  subs.push(fb.onSnapshot(fb.doc(fs, 'negocios', 'glow', 'aliados', cod), d => { if (d.exists()) S._remoto('aliados', [limpio({ id: d.id, ...d.data() })]); }, e => console.warn('nube aliado', e.code)));
  subs.push(fb.onSnapshot(fb.query(fb.collection(fs, 'negocios', 'glow', 'comisiones'), fb.where('aliado', '==', cod)), s => S._remoto('comisiones', s.docs.map(d => limpio({ id: d.id, ...d.data() }))), e => console.warn('nube comisiones', e.code)));
  subs.push(fb.onSnapshot(fb.query(fb.collection(fs, 'negocios'), fb.where('ref', '==', cod)), s => S._remoto('tenants', s.docs.map(d => limpio({ id: d.id, ...d.data() })))));
  subs.push(fb.onSnapshot(fb.collection(fs, 'negocios', 'glow', 'aliados', cod, 'avisos'), s => S._remoto('outbox', s.docs.map(d => limpio({ id: d.id, ...d.data() })))));
}
/** Lista pública de negocios (portada y mapa). */
let dirAbierto = false;
export async function abrirDirectorio() { if (dirAbierto) return; dirAbierto = true; if (!modo) modo = 'directorio'; /* también al volver desde un negocio (antes la portada quedaba vacía) */ subs.push(fb.onSnapshot(fb.query(fb.collection(fs, 'negocios'), fb.where('publico', '==', true)), { includeMetadataChanges: true }, s => {
  const l = s.docs.map(d => limpio({ id: d.id, ...d.data() })), hay = new Set(l.map(t => t.id));
  /* un negocio que se ocultó o cerró deja de salir también en los celulares que lo tenían guardado de antes */
  if (!s.metadata.fromCache) S.tenants().forEach(t => { if (!t.demo && t.publico !== false && !hay.has(t.id)) l.push({ id: t.id, publico: false }); });
  S._remoto('tenants', l);
})); }

/* ---------- escribir ---------- */
const DE_GLOW = ['aliados', 'pagos', 'comisiones', 'prospectos']; // viven en negocios/glow: solo los ve el equipo de Glow
const ruta = (col, o) => {
  if (col === 'tenants') return ['negocios', o.id];
  if (col === 'aliados') return ['negocios', 'glow', 'aliados', String(o.codigo).toUpperCase()]; // el código del aliado es su llave
  if (col === 'outbox' && String(o.tid).startsWith('aliado:')) return ['negocios', 'glow', 'aliados', o.tid.slice(7).toUpperCase(), 'avisos', o.id];
  return ['negocios', DE_GLOW.includes(col) ? 'glow' : o.tid, col, o.id];
};
/* Al guardar un cambio se sube solo lo que cambió, no la ficha entera: un celular con datos viejos pisaba lo que otro acababa de corregir
   (así volvió solo el horario de Vía España). `campos` = lo que tocó este cambio; null = documento nuevo, va completo. */
const enNube = new Set(); // lo que ya se vio en la base; si no consta, se sube completo para no crear documentos a medias
export function parte(col, o, campos) { if (!campos) return o; const x = { id: o.id }; if (o.tid !== undefined) x.tid = o.tid; campos.forEach(k => { if (o[k] !== undefined) x[k] = o[k]; }); return x; }
export function juntar(antes, campos) { return antes === undefined ? campos : !antes || !campos ? null : [...new Set([...antes, ...campos])]; }
function encolar(col, obj, campos = null) {
  if (!usuario || !obj?.id || (col !== 'tenants' && !obj.tid && !DE_GLOW.includes(col))) return;
  if (esCliente() && !CLIENTE_ESCRIBE.includes(col)) return; // el cliente no toca la configuración del negocio
  const k = col + '|' + obj.id, ya = cola.get(k); if (campos && col !== 'tenants' && !enNube.has(k)) campos = null;
  cola.set(k, [col, obj, juntar(ya ? ya[2] : undefined, campos)]); clearTimeout(timer); timer = setTimeout(vaciar, 350);
}
export async function vaciar() {
  if (!cola.size) return; const items = [...cola.values()]; cola.clear();
  for (let i = 0; i < items.length; i += 150) {
    const b = fb.writeBatch(fs);
    items.slice(i, i + 150).forEach(([col, o, c]) => escribir(b, col, o, c));
    try { await b.commit(); items.slice(i, i + 150).forEach(([c, o]) => { enNube.add(c + '|' + o.id); if (['services', 'promos', 'reviews'].includes(c)) avisarMercado(o.tid); if (c === 'outbox' && !o.visto && ['Equipo', 'Panel'].includes(o.canal) && !/^(glow$|aliado:)/.test(o.tid)) import('./avisos.js').then(A => A.empujar(o.tid)).catch(() => {}); }); } catch (e) { console.warn('nube: no se pudo guardar', e.code || e.message); import('./pagos.js').then(P => P.reportar('nube-guardar', e)).catch(() => {}); if (e.code === 'permission-denied') items.slice(i, i + 150).forEach(([c, o, p]) => reintentoSolo(c, o, p)); }
  }
}
/* El servidor rehace el resumen público del negocio (servicios, promos y estrellas) unos segundos después del último cambio. */
const porAvisar = new Map();
function avisarMercado(tid) { clearTimeout(porAvisar.get(tid)); porAvisar.set(tid, setTimeout(() => { porAvisar.delete(tid); import('./pagos.js').then(P => fetch(P.servidor() + '/mercado/actualizar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tid }) })).catch(() => {}); }, 5000)); }
function escribir(b, col, o, campos = null) {
  const d = empacar(JSON.parse(JSON.stringify(parte(col, o, campos)))); if (esCliente()) d._autor = usuario.uid;
  if (col === 'staff') { const pin = d.pin; delete d.pin; if (pin != null) b.set(fb.doc(fs, 'negocios', o.tid, 'privado', 'pins'), { [o.id]: String(pin) }, { merge: true });
    const priv = {}; ['comision', 'tel', 'email'].forEach(k => { if (d[k] != null) priv[k] = d[k]; delete d[k]; }); if (Object.keys(priv).length && !esCliente()) b.set(fb.doc(fs, 'negocios', o.tid, 'privado', 'equipo'), { [o.id]: priv }, { merge: true }); }
  if (col === 'tenants') { d.publico = o.demo ? false : o.publico !== false; if (campos && !campos.includes('publico') && !campos.includes('demo')) delete d.publico;
    // la ficha del negocio es pública: el código de invitación y el correo del dueño van aparte, en privado/acceso
    const inv = d.invitacion; ['invitacion', 'duenoCorreo', 'mk'].forEach(k => delete d[k]);
    if (inv && !esCliente()) b.set(fb.doc(fs, 'negocios', o.id, 'privado', 'acceso'), { invitacion: String(inv) }, { merge: true }); }
  b.set(fb.doc(fs, ...ruta(col, o)), d, { merge: true });
  if (col === 'bookings') b.set(fb.doc(fs, 'negocios', o.tid, 'ocupado', o.id), { staffId: o.staffId || null, inicio: o.inicio, dur: o.dur || 30, items: (o.items || []).slice(0, 10), estado: o.estado || 'confirmada', sucursal: o.sucursal || '', ...(esCliente() ? { _autor: usuario.uid } : {}) }, { merge: true });
}
/* Si un lote falla por permisos (por ejemplo, un cliente intentando cambiar algo que no puede), se reintenta documento por documento para no perder lo demás. */
async function reintentoSolo(col, o, campos) { const b = fb.writeBatch(fs); escribir(b, col, o, campos); try { await b.commit(); } catch (e) { console.warn('nube: sin permiso para', col, o.id);
  if (col === 'bookings' && o.estado === 'cancelada' && o.codigo && esCliente()) import('./pagos.js').then(P => P.miCita(o.tid, o, 'cancelar')).catch(() => {}); /* una cancelación nunca se pierde: la hace el servidor con el código */ } }
export async function subirTodo(tid) {
  const items = [['tenants', S.tenant(tid)], ...S.COLECCIONES.filter(c => c !== 'tenants' && !DE_GLOW.includes(c)).flatMap(c => S._col(c).filter(x => x.tid === tid).map(x => [c, x]))];
  items.forEach(([c, o]) => cola.set(c + '|' + o.id, [c, o, null])); await vaciar();
}
addEventListener('pagehide', () => { if (cola.size) vaciar(); });
