/**
 * Cuándo saluda Synkrito por su cuenta y qué dice. Son mensajes fijos: no gastan IA. Sin nada de pantalla (se prueba con
 * scripts/probar-synkrito.ts).
 */
const MIN = 60_000;

/** Sin mover el ratón, tocar ni escribir. */
export const QUIETO = 90_000;
/** Saltar de pantalla en pantalla (o de pestaña en pestaña) sin escribir ni guardar nada. */
export const VENTANA_DE_SALTOS = 2 * MIN;
export const SALTOS_PERDIDO = 5;
/** Aunque no pase nada de lo anterior. */
export const CADA_TANTO = 25 * MIN;
/** Entre un saludo y otro, pase lo que pase. */
export const ENTRE_SALUDOS = 6 * MIN;
/** Si la persona lo cierra con la X, no vuelve a saludar en este tiempo. */
export const CALLADO_TRAS_CERRAR = 60 * MIN;
export const MAX_SALUDOS_AL_DIA = 8;
/** Recién escribió: no se le interrumpe. */
const ESCRIBIENDO = 15_000;

export type Motivo = 'quieto' | 'perdido' | 'cada-tanto';

export interface Situacion {
  ahora: number;
  /** Cuándo empezó a usar la app (o volvió a ella). */
  inicio: number;
  ultimaActividad: number;
  ultimaEscritura: number;
  /** Cuándo cambió de pantalla o de pestaña desde lo último que hizo. */
  saltos: readonly number[];
  ultimoSaludo: number;
  calladoHasta: number;
  saludosDeHoy: number;
  /** El chat está abierto, hay una ventana encima o la app no se ve. */
  ocupado: boolean;
}

export function motivoParaSaludar(s: Situacion): Motivo | null {
  if (s.ocupado || s.saludosDeHoy >= MAX_SALUDOS_AL_DIA || s.ahora < s.calladoHasta) return null;
  if (s.ultimoSaludo && s.ahora - s.ultimoSaludo < ENTRE_SALUDOS) return null;
  if (s.ahora - s.ultimaEscritura < ESCRIBIENDO) return null;
  if (s.saltos.filter((t) => s.ahora - t <= VENTANA_DE_SALTOS).length >= SALTOS_PERDIDO) return 'perdido';
  // Una vez por cada rato quieto: hasta que no vuelva a moverse, no se repite.
  if (s.ahora - s.ultimaActividad >= QUIETO && s.ultimoSaludo < s.ultimaActividad) return 'quieto';
  if (s.ahora - Math.max(s.inicio, s.ultimoSaludo) >= CADA_TANTO && s.ultimoSaludo < s.ultimaActividad) return 'cada-tanto';
  return null;
}

const DE_PANTALLA: Record<string, string> = {
  dashboard: '¿Quieres que revisemos cómo va tu tienda?',
  products: '¿Te ayudo con tus productos?',
  'ai-products': '¿Te ayudo a crear tu producto?',
  marketplaces: '¿Te ayudo con tus canales, precios o ventas?',
  analytics: '¿Te ayudo a entender tus números?',
  estrategia: '¿Te ayudo con tus reuniones o solicitudes?',
};

export function saludoPara(motivo: Motivo, pantalla: string, nombre?: string | null): { titulo: string; texto: string } {
  const titulo = nombre?.trim() ? `¡Hola, ${nombre.trim().split(/\s+/)[0]}!` : '¡Hola!';
  if (motivo === 'perdido') return { titulo, texto: '¿Buscas algo? Dime qué necesitas y te digo dónde está, o te guío paso a paso.' };
  if (motivo === 'quieto') return { titulo, texto: `${DE_PANTALLA[pantalla] ?? '¿Todo bien por ahí?'} Puedo guiarte o ayudarte en lo que necesites.` };
  return { titulo, texto: 'Soy Synkrito. Si necesitas algo, pídemelo: te guío, busco tus datos y te ayudo a hacer cambios.' };
}
