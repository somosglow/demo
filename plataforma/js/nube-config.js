/* Configuración de Firebase de Glow (proyecto glow-plataforma). Estos datos no son secretos: la seguridad la dan las reglas (firestore.rules).
   Para volver al modo demo (todo en el navegador), cambia la última línea por: export default null; */
const firebaseConfig = {
  apiKey: 'AIzaSyCl2o3JH7IY__3DtsHfe4mUfzniBODYdJk',
  authDomain: 'glow-plataforma.firebaseapp.com',
  projectId: 'glow-plataforma',
  storageBucket: 'glow-plataforma.firebasestorage.app',
  messagingSenderId: '447941059395',
  appId: '1:447941059395:web:7965b2a6f1f19f27a5c5f6',
};
/* La nube se usa solo cuando el enlace trae ?nube=1 o cuando el negocio ya es real (no demo). Así la demo sigue funcionando igual. */
/* ?nube=0 apaga la nube desde esta misma carga (antes solo se apagaba al recargar). */
const pide = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('nube') : null;
let guardada = false; try { guardada = localStorage.getItem('glow.nube') === '1'; } catch (e) {}
const quiere = pide === '1' || (pide !== '0' && guardada);
try { if (pide === '0') localStorage.removeItem('glow.nube'); else if (quiere) localStorage.setItem('glow.nube', '1'); } catch (e) {}
/* Botones de entrada rápida que se muestran. 'apple' se agrega aquí cuando esté conectado en Firebase (necesita cuenta Apple Developer). */
export const PROVEEDORES = ['google'];
export default quiere ? firebaseConfig : null;
