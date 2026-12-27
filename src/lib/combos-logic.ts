/** Reglas de la pantalla de combos y packs, sin React (se prueban con scripts/probar-combos.ts). */
import { dinero } from './dinero-logic.ts';

export type TipoDeCombo = 'combo' | 'pack' | 'regalo';

export const TIPOS: { id: TipoDeCombo; nombre: string; detalle: string }[] = [
  { id: 'combo', nombre: 'Combo', detalle: 'Productos distintos que se venden juntos' },
  { id: 'pack', nombre: 'Pack', detalle: 'Varias unidades del mismo producto' },
  { id: 'regalo', nombre: 'Set de regalo', detalle: 'Productos presentados como regalo' },
];
export const nombreDeTipo = (t?: string | null) => (t === 'pack' ? 'Pack' : t === 'regalo' ? 'Set de regalo' : 'Combo');

export const MAX_PRODUCTOS = 8;
export const MAX_UNIDADES = 50;
export const TODAS = 'todas';

export interface ItemDePantalla {
  /** Lo que se eligió en el buscador: un producto suelto o un producto con variantes. */
  productId: string;
  nombre: string;
  imagen: string | null;
  cantidad: number;
  /** Solo si tiene variantes. */
  groupId?: string;
  /** La variante elegida, TODAS, o vacío si aún no se elige. */
  variante?: string;
}
export interface ItemDeCombo { productId: string; cantidad: number; todasLasVariantes?: boolean }

/** Lo que se manda al servidor. Un pack solo lleva el primer producto. */
export function paraEnviar(tipo: TipoDeCombo, items: ItemDePantalla[]): ItemDeCombo[] {
  return (tipo === 'pack' ? items.slice(0, 1) : items).map((i) => ({
    productId: i.groupId && i.variante && i.variante !== TODAS ? i.variante : i.productId,
    cantidad: i.cantidad,
    ...(i.groupId && i.variante === TODAS ? { todasLasVariantes: true } : {}),
  }));
}

/** Qué falta para poder armarlo; null si ya se puede. */
export function loQueFalta(tipo: TipoDeCombo, items: ItemDePantalla[]): string | null {
  const usados = tipo === 'pack' ? items.slice(0, 1) : items;
  if (!usados.length) return tipo === 'pack' ? 'Elige el producto del pack.' : 'Elige los productos.';
  const sinVariante = usados.find((i) => i.groupId && !i.variante);
  if (sinVariante) return `Elige la variante de «${sinVariante.nombre}».`;
  if (usados.filter((i) => i.variante === TODAS).length > 1) return 'Solo un producto puede ir con todas sus variantes: en los demás elige cuál.';
  const unidades = usados.reduce((s, i) => s + i.cantidad, 0);
  if (tipo === 'pack' && unidades < 2) return 'Un pack lleva 2 o más unidades.';
  if (tipo === 'combo' && new Set(paraEnviar(tipo, usados).map((i) => i.productId)).size < 2) return 'Agrega otro producto: un combo lleva al menos 2 distintos.';
  if (tipo === 'regalo' && unidades < 2) return 'Un set de regalo lleva al menos 2 unidades.';
  return null;
}

/** El precio con un descuento sobre la suma, a dos decimales. */
export const conDescuento = (suma: number, porcentaje: number) => Math.round(suma * (100 - porcentaje)) / 100;

export interface Ahorro { texto: string; bien: boolean }

/** Cuánto ahorra quien compra el combo. Avisa si sale más caro que por separado. */
export function ahorroDe(precio: number | null, suma: number | null): Ahorro | null {
  if (!precio || !suma) return null;
  const dif = Math.round((suma - precio) * 100) / 100;
  if (dif === 0) return { texto: 'Cuesta lo mismo que por separado', bien: false };
  if (dif < 0) return { texto: `Cuesta ${dinero(-dif)} más que por separado`, bien: false };
  const pct = Math.round((dif / suma) * 100);
  return { texto: `El comprador ahorra ${dinero(dif)}${pct ? ` (${pct} %)` : ''}`, bien: true };
}

export function leerPrecio(texto: string): number | null {
  const n = Number(texto.trim().replace(',', '.'));
  return texto.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** De dónde sale el stock: el producto que menos combos permite armar. */
export function elQueLimita<T extends { alcanzaPara: number }>(componentes: T[]): T | null {
  if (componentes.length < 2) return null;
  const min = Math.min(...componentes.map((c) => c.alcanzaPara));
  return componentes.every((c) => c.alcanzaPara === min) ? null : componentes.find((c) => c.alcanzaPara === min)!;
}
