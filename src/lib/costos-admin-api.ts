import { apiRequest } from './api';

/** Costo real de la IA por tienda (solo superadmin; el servidor lo vuelve a exigir). */
export interface CostoDeTienda {
  /** null = lo que no se pudo asignar a una tienda. */
  storeId: string | null;
  tienda: string | null;
  duenoEmail: string | null;
  duenoNombre: string | null;
  llamadas: number;
  tokensEntrada: number;
  tokensEnCache: number;
  tokensSalida: number;
  costoUsd: number;
  costoPen: number;
  productosGenerados: number;
  costoPorProductoUsd: number | null;
  /** Parte del costo anotada directamente a la tienda; el resto se le asignó por ser la única de su dueño. */
  costoAnotadoUsd: number;
  preciosCompletos: boolean;
}

export interface ResumenDeCostos {
  from: string | null;
  to: string | null;
  tipoDeCambioPen: number;
  totalUsd: number;
  totalPen: number;
  tiendas: CostoDeTienda[];
}

export interface OperacionDeCosto {
  operation: string;
  model: string;
  llamadas: number;
  tokensEntrada: number;
  tokensSalida: number;
  costoUsd: number;
}

export interface DetalleDeCostos {
  storeId: string | null;
  operaciones: OperacionDeCosto[];
}

const rango = (from: string, to: string) => `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

export const costosAdminApi = {
  porTienda: (from: string, to: string) => apiRequest<ResumenDeCostos>(`/admin/ai-usage/stores?${rango(from, to)}`, { method: 'GET' }),
  detalle: (storeId: string | null, from: string, to: string) =>
    apiRequest<DetalleDeCostos>(`/admin/ai-usage/stores/${storeId ?? 'none'}?${rango(from, to)}`, { method: 'GET' }),
};
