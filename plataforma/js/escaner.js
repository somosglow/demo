/* Lector de QR con la cámara. Usa el del navegador si existe; en iPhone (que no lo trae) carga jsQR. */
export const hayCamara = () => !!navigator.mediaDevices?.getUserMedia;
/** Enciende la cámara en `caja` y llama a alLeer(texto) hasta que devuelva true. Devuelve la función para apagarla. */
export async function escanear(caja, alLeer) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  const parar = () => stream.getTracks().forEach(t => t.stop());
  caja.hidden = false; const v = caja.querySelector('video'); v.srcObject = stream; await v.play();
  let leer;
  if ('BarcodeDetector' in window) { const d = new BarcodeDetector({ formats: ['qr_code'] }); leer = async () => (await d.detect(v))[0]?.rawValue; }
  else { const m = await import('../vendor/jsqr.mjs'), jsQR = m.default?.default || m.default; const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    leer = async () => { if (!v.videoWidth) return ''; const k = Math.min(1, 480 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height); return jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data; }; }
  let vivo = true; const ciclo = async () => { if (!vivo) return; if (!v.isConnected) return parar(); try { const t = await leer(); if (t && alLeer(t)) { vivo = false; return parar(); } } catch (e) {} setTimeout(ciclo, 140); };
  ciclo(); return () => { vivo = false; parar(); };
}
