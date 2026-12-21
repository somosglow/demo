/* Países donde puede operar un negocio en Glow: moneda, impuesto por defecto, zona horaria y código telefónico.
   Las tasas son la tasa general de cada país como referencia; cada negocio puede cambiar la suya en Ajustes (lo confirma con su contador). */
export const PAISES = {
  PA: { nombre: 'Panamá', moneda: 'USD', simbolo: '$', dec: 2, impuesto: 'ITBMS', tasa: 0.07, tz: 'America/Panama', tel: '507', idioma: 'es' },
  CR: { nombre: 'Costa Rica', moneda: 'CRC', simbolo: '₡', dec: 0, impuesto: 'IVA', tasa: 0.13, tz: 'America/Costa_Rica', tel: '506', idioma: 'es' },
  CO: { nombre: 'Colombia', moneda: 'COP', simbolo: '$', dec: 0, impuesto: 'IVA', tasa: 0.19, tz: 'America/Bogota', tel: '57', idioma: 'es' },
  MX: { nombre: 'México', moneda: 'MXN', simbolo: '$', dec: 2, impuesto: 'IVA', tasa: 0.16, tz: 'America/Mexico_City', tel: '52', idioma: 'es' },
  DO: { nombre: 'República Dominicana', moneda: 'DOP', simbolo: 'RD$', dec: 2, impuesto: 'ITBIS', tasa: 0.18, tz: 'America/Santo_Domingo', tel: '1', idioma: 'es' },
  GT: { nombre: 'Guatemala', moneda: 'GTQ', simbolo: 'Q', dec: 2, impuesto: 'IVA', tasa: 0.12, tz: 'America/Guatemala', tel: '502', idioma: 'es' },
  SV: { nombre: 'El Salvador', moneda: 'USD', simbolo: '$', dec: 2, impuesto: 'IVA', tasa: 0.13, tz: 'America/El_Salvador', tel: '503', idioma: 'es' },
  HN: { nombre: 'Honduras', moneda: 'HNL', simbolo: 'L', dec: 2, impuesto: 'ISV', tasa: 0.15, tz: 'America/Tegucigalpa', tel: '504', idioma: 'es' },
  NI: { nombre: 'Nicaragua', moneda: 'NIO', simbolo: 'C$', dec: 2, impuesto: 'IVA', tasa: 0.15, tz: 'America/Managua', tel: '505', idioma: 'es' },
  EC: { nombre: 'Ecuador', moneda: 'USD', simbolo: '$', dec: 2, impuesto: 'IVA', tasa: 0.15, tz: 'America/Guayaquil', tel: '593', idioma: 'es' },
  PE: { nombre: 'Perú', moneda: 'PEN', simbolo: 'S/', dec: 2, impuesto: 'IGV', tasa: 0.18, tz: 'America/Lima', tel: '51', idioma: 'es' },
  CL: { nombre: 'Chile', moneda: 'CLP', simbolo: '$', dec: 0, impuesto: 'IVA', tasa: 0.19, tz: 'America/Santiago', tel: '56', idioma: 'es' },
  AR: { nombre: 'Argentina', moneda: 'ARS', simbolo: '$', dec: 0, impuesto: 'IVA', tasa: 0.21, tz: 'America/Argentina/Buenos_Aires', tel: '54', idioma: 'es' },
  UY: { nombre: 'Uruguay', moneda: 'UYU', simbolo: '$', dec: 0, impuesto: 'IVA', tasa: 0.22, tz: 'America/Montevideo', tel: '598', idioma: 'es' },
  PY: { nombre: 'Paraguay', moneda: 'PYG', simbolo: '₲', dec: 0, impuesto: 'IVA', tasa: 0.10, tz: 'America/Asuncion', tel: '595', idioma: 'es' },
  BO: { nombre: 'Bolivia', moneda: 'BOB', simbolo: 'Bs', dec: 2, impuesto: 'IVA', tasa: 0.13, tz: 'America/La_Paz', tel: '591', idioma: 'es' },
  VE: { nombre: 'Venezuela', moneda: 'USD', simbolo: '$', dec: 2, impuesto: 'IVA', tasa: 0.16, tz: 'America/Caracas', tel: '58', idioma: 'es' },
  PR: { nombre: 'Puerto Rico', moneda: 'USD', simbolo: '$', dec: 2, impuesto: 'IVU', tasa: 0.115, tz: 'America/Puerto_Rico', tel: '1', idioma: 'es' },
  BR: { nombre: 'Brasil', moneda: 'BRL', simbolo: 'R$', dec: 2, impuesto: 'ISS', tasa: 0, tz: 'America/Sao_Paulo', tel: '55', idioma: 'pt' },
  ES: { nombre: 'España', moneda: 'EUR', simbolo: '€', dec: 2, impuesto: 'IVA', tasa: 0.21, tz: 'Europe/Madrid', tel: '34', idioma: 'es', simboloDespues: true },
  US: { nombre: 'Estados Unidos', moneda: 'USD', simbolo: '$', dec: 2, impuesto: 'Sales tax', tasa: 0, tz: 'America/New_York', tel: '1', idioma: 'es' },
};
/** Configuración efectiva de un negocio: país + lo que el negocio cambió (moneda, impuesto, tasa, zona horaria). */
export function confPais(t) {
  const p = PAISES[t?.pais] || PAISES.PA;
  return { codigo: PAISES[t?.pais] ? t.pais : 'PA', ...p, tz: t?.tz || p.tz, impuesto: t?.impuesto?.nombre || p.impuesto, tasa: typeof t?.impuesto?.tasa === 'number' ? t.impuesto.tasa : p.tasa };
}
/** Formatea un monto en la moneda del país: $1,250 · ₡15.000 · 12,50 € */
export function formatear(n, c = PAISES.PA) {
  const v = Math.round((+n || 0) * 10 ** c.dec) / 10 ** c.dec; const entero = Number.isInteger(v);
  const txt = v.toLocaleString(c.codigo === 'PA' || c.moneda === 'USD' || c.codigo === 'MX' || c.codigo === 'DO' || c.codigo === 'PR' || c.codigo === 'US' ? 'en-US' : 'es-ES', { minimumFractionDigits: entero || !c.dec ? 0 : c.dec, maximumFractionDigits: c.dec, useGrouping: Math.abs(v) >= 10000 || c.dec === 0 });
  return c.simboloDespues ? `${txt} ${c.simbolo}` : `${c.simbolo}${txt}`;
}
