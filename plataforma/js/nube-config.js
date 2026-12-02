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
const quiere = typeof location !== 'undefined' && (new URLSearchParams(location.search).get('nube') === '1' || localStorage.getItem('glow.nube') === '1');
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('nube') === '0') localStorage.removeItem('glow.nube');
else if (quiere) localStorage.setItem('glow.nube', '1');
export default quiere ? firebaseConfig : null;
