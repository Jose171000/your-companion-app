/** Reglas de Fotos con IA que no dependen de la pantalla (probadas con scripts/probar-fotos-ia.ts). */
export type EstadoDeFoto = 'pendiente' | 'generando' | 'lista' | 'error';
export interface Toma { id: string; nombre: string; detalle: string; blanco: boolean; imagina: boolean }
export interface FotoIa { id: string; toma: string; estado: EstadoDeFoto; url: string | null; aviso: string | null; nota: string | null }

export const enCurso = (fotos: FotoIa[]) => fotos.filter((f) => f.estado === 'pendiente' || f.estado === 'generando');

/** Por qué no se puede pedir todavía; nulo si se puede. */
export function porQueNoPedir(x: { base: number; tomas: number; quedan: number }): string | null {
  if (!x.base) return 'Este producto no tiene fotos reales. Sube al menos una.';
  if (x.quedan <= 0) return 'La tienda ya usó sus fotos con IA de este mes.';
  if (!x.tomas) return 'Marca al menos una foto.';
  return x.tomas > x.quedan ? `Este mes ${x.quedan === 1 ? 'queda 1 foto' : `quedan ${x.quedan} fotos`}.` : null;
}

/** Las elegidas que siguen listas, con la principal solo si sigue elegida. */
export function eleccionVigente(fotos: FotoIa[], elegidas: string[], principal: string | null) {
  const listas = new Set(fotos.filter((f) => f.estado === 'lista').map((f) => f.id));
  const ids = elegidas.filter((id) => listas.has(id));
  return { ids, principal: principal && ids.includes(principal) ? principal : null };
}

export const porQueNoUsar = (elegidas: number, libres: number): string | null =>
  elegidas > libres ? (libres ? `Al producto solo le ${libres === 1 ? 'cabe 1 foto' : `caben ${libres} fotos`} más.` : 'El producto ya tiene 10 fotos: quita alguna para agregar otras.') : null;

export const cuantas = (n: number) => `${n} ${n === 1 ? 'foto' : 'fotos'}`;
