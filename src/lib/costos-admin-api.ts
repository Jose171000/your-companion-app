import { apiRequest } from './api';

/** Costo real de la IA, servidor repartido (estimado), ingreso y margen por tienda (solo superadmin; el servidor lo vuelve a exigir). Todo en dólares. */
export interface CostoDeTienda {
  /** null = lo que no se pudo asignar a una tienda. */
  storeId: string | null;
  tienda: string | null;
  duenoEmail: string | null;
  duenoNombre: string | null;
  llamadas: number;
  tokensEntrada: number;
  tokensSalida: number;
  /** Costo de IA. */
  costoUsd: number;
  costoPen: number;
  productosGenerados: number;
  costoPorProductoUsd: number | null;
  /** Parte del costo anotada directamente a la tienda; el resto se le asignó por ser la única de su dueño. */
  costoAnotadoUsd: number;
  preciosCompletos: boolean;
  /** Publicaciones activas o pausadas: con ellas se reparte el servidor. */
  publicaciones: number;
  servidorUsd: number;
  modeloDeCobro: 'ninguno' | 'fijo' | 'comision' | 'mixto';
  /** Lo que paga, sin IGV (null si no tiene plan de cobro). */
  ingresoUsd: number | null;
  ingresoFijoUsd: number | null;
  ingresoComisionUsd: number | null;
  ventasDelRango: number;
  margenUsd: number | null;
}

export interface ResumenDeCostos {
  from: string;
  to: string;
  dias: number;
  tipoDeCambioPen: number;
  servidorUsdMes: number;
  totales: { iaUsd: number; iaSinTiendaUsd: number; servidorUsd: number; ingresoUsd: number; margenUsd: number; tiendasConPlan: number };
  tiendas: CostoDeTienda[];
  sinTienda: { costoUsd: number; llamadas: number } | null;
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
  fijarServidor: (servidorUsdMes: number) =>
    apiRequest<{ servidorUsdMes: number }>('/admin/ai-usage/config', { method: 'PUT', body: JSON.stringify({ servidorUsdMes }) }),
};
