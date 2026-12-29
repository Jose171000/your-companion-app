/**
 * Identificador de este navegador. Se guarda en el almacenamiento local, así que todas las pestañas del mismo navegador comparten
 * el mismo: para la «sesión única» son un solo dispositivo. Otro navegador, otro perfil u otro equipo tendrán el suyo.
 */
const CLAVE = 'synkro_dispositivo';
export const EVENTO_SESION_OCUPADA = 'synkro:sesion-ocupada';
export const CODIGO_SESION_OCUPADA = 'SESION_EN_OTRO_DISPOSITIVO';

let enMemoria: string | null = null;

function nuevoId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch { /* se usa el respaldo */ }
  return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export function obtenerDispositivo(): string {
  if (enMemoria) return enMemoria;
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado && /^[A-Za-z0-9_-]{8,64}$/.test(guardado)) return (enMemoria = guardado);
    const nuevo = nuevoId();
    localStorage.setItem(CLAVE, nuevo);
    return (enMemoria = nuevo);
  } catch {
    // Sin almacenamiento: un identificador por carga de la página (la sesión única se vuelve más estricta, pero no se rompe nada).
    return (enMemoria = nuevoId());
  }
}
