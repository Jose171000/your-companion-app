/** Reglas de las pantallas de Referidos, sin React ni red: se prueban con `node scripts/probar-referidos.ts`. */
import { dinero } from './dinero-logic.ts';

export type EstadoDeReferido = 'registrado' | 'conversacion' | 'cerrado' | 'perdido';
export type Necesidad = 'gestion' | 'app' | 'apertura' | 'asesoria';
export type PorMoneda = Record<string, number>;

export const ESTADOS: Record<EstadoDeReferido, string> = { registrado: 'Registrado', conversacion: 'En conversación', cerrado: 'Cerrado', perdido: 'No continuó' };
export const NECESIDADES: Record<Necesidad, string> = {
  gestion: 'Gestión mensual (Agencia)',
  app: 'Solo la app',
  apertura: 'Apertura de cuenta en un marketplace',
  asesoria: 'No sé, que lo asesoren',
};

/** «S/ 150.00» o «S/ 150.00 + $ 20.00»: nunca se suman monedas distintas. */
export function importes(t: PorMoneda): string {
  const partes = Object.entries(t).filter(([, n]) => n > 0).sort(([a], [b]) => (a === 'PEN' ? -1 : b === 'PEN' ? 1 : a.localeCompare(b)));
  return partes.length ? partes.map(([m, n]) => dinero(n, m).replace(" ", "\u00a0")).join(' + ') : dinero(0).replace(" ", "\u00a0");
}

export const hayImporte = (t: PorMoneda) => Object.values(t).some((n) => n > 0);

export const enlaceDe = (origen: string, codigo: string) => `${origen}/r/${codigo}`;

export const enlaceDeWhatsApp = (enlace: string) =>
  `https://wa.me/?text=${encodeURIComponent(`Yo uso Synkro para vender en varios marketplaces desde un solo lugar. Pide tu cuenta aquí: ${enlace}`)}`;

/** Un teléfono que el servidor aceptará: entre 7 y 15 cifras. */
export const telefonoValido = (t: string) => { const n = t.replace(/\D/g, '').length; return n >= 7 && n <= 15; };

const VIGENCIA_MS = 30 * 86_400_000;

/** El código con el que alguien llegó, guardado por si se registra otro día. */
export const guardarCodigo = (codigo: string, ahora: number) => JSON.stringify({ codigo, ahora });
export function leerCodigo(guardado: string | null, ahora: number): string | null {
  try {
    const { codigo, ahora: cuando } = JSON.parse(guardado ?? '');
    return typeof codigo === 'string' && codigo.length <= 60 && ahora - cuando < VIGENCIA_MS ? codigo : null;
  } catch { return null; }
}
export const CLAVE_DEL_CODIGO = 'synkro:referido';
