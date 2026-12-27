import { apiRequest } from './api';
import type { ItemDeCombo, TipoDeCombo } from './combos-logic';

export interface VistaDeCombo {
  nombre: string;
  descripcion: string;
  /** Lo que cuestan por separado; distintos solo si las variantes tienen precios distintos. Nulo si falta algún precio. */
  sumaMinima: number | null;
  sumaMaxima: number | null;
  stock: number;
  /** Un combo por cada una; nulo si es uno solo. */
  variantes: { etiqueta: string; stock: number; suma: number | null }[] | null;
  avisos: string[];
}
export interface ContenidoDeCombo {
  tipo: TipoDeCombo | null;
  stock: number;
  componentes: { productId: string | null; sku: string | null; nombre: string; cantidad: number; stock: number; precio: number | null; imagen: string | null; alcanzaPara: number }[];
  usadoEn: { productId: string; nombre: string; sku: string; stock: number }[];
}
interface Pedido { tipo: TipoDeCombo; items: ItemDeCombo[] }
export interface NuevoCombo extends Pedido { nombre: string; descripcion: string; precio: number; sku?: string; portada?: boolean }

const enviar = <T>(ruta: string, cuerpo: unknown, method = 'POST') => apiRequest<T>(ruta, { method, body: JSON.stringify(cuerpo) });

/** Combos y packs. Solo `crear` y `cambiar` guardan algo. */
export const combosApi = {
  previsualizar: (p: Pedido) => enviar<VistaDeCombo>('/combos/preview', p),
  portada: (p: Pedido) => enviar<{ imagen: string | null }>('/combos/cover', p),
  escribir: (p: Pedido) => enviar<{ nombre: string; descripcion: string }>('/combos/text', p),
  crear: (c: NuevoCombo) => enviar<{ productId: string; groupId: string | null; variantes: number; portada: boolean }>('/combos', c),
  ver: (productId: string) => apiRequest<ContenidoDeCombo>(`/combos/${productId}`, { method: 'GET' }),
  cambiar: (productId: string, items: ItemDeCombo[]) => enviar<ContenidoDeCombo>(`/combos/${productId}/items`, { items }, 'PUT'),
};
