import { apiRequest } from './api';

export type ModoDeBoletas = 'sandbox' | 'produccion';
export interface CanalDeBoletas { canal: string; disponible: boolean; activo: boolean; desde: string | null; subir: boolean }
export interface ConfigDeBoletas {
  modo: ModoDeBoletas;
  serie: string;
  tieneToken: Record<ModoDeBoletas, boolean>;
  siguiente: Record<ModoDeBoletas, number | null>;
  produccionDisponible: boolean;
  canales: CanalDeBoletas[];
}
export type EstadoDeBoleta = 'por_emitir' | 'pendiente' | 'aceptada' | 'rechazada' | 'revisar' | 'anulando' | 'anulada';
export interface Boleta {
  id: string;
  orderNumber: string | null;
  canal: string;
  modo: ModoDeBoletas;
  estado: EstadoDeBoleta;
  numero: string | null;
  fecha: string | null;
  total: number | null;
  motivo: string | null;
  pdfUrl: string | null;
  subida: 'no' | 'pendiente' | 'subida' | 'error';
  motivoSubida: string | null;
  sePuedeAnular: boolean;
}
export interface BoletaDeVenta { modo: ModoDeBoletas; canal: string; boleta: Boleta | null; sePuedeEmitir: boolean }

const enviar = <T,>(ruta: string, method: 'POST' | 'PUT', cuerpo?: unknown) =>
  apiRequest<T>(ruta, { method, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) });

export const boletasApi = {
  config: () => apiRequest<ConfigDeBoletas>('/boletas/config', { method: 'GET' }),
  guardar: (c: { token?: string; serie?: string; siguiente?: number; modo?: ModoDeBoletas }) => enviar<ConfigDeBoletas>('/boletas/config', 'PUT', c),
  canal: (canal: string, c: { activo?: boolean; subir?: boolean }) => enviar<ConfigDeBoletas>(`/boletas/canal/${canal}`, 'PUT', c),
  lista: () => apiRequest<Boleta[]>('/boletas', { method: 'GET' }),
  deVenta: (orderId: string) => apiRequest<BoletaDeVenta>(`/boletas/venta/${orderId}`, { method: 'GET' }),
  emitir: (orderId: string) => enviar<BoletaDeVenta>(`/boletas/venta/${orderId}`, 'POST'),
  reintentar: (id: string) => enviar<Boleta>(`/boletas/${id}/reintentar`, 'POST'),
  anular: (id: string) => enviar<Boleta>(`/boletas/${id}/anular`, 'POST'),
};

export const TEXTO_DE_ESTADO: Record<EstadoDeBoleta, { texto: string; tono: string }> = {
  por_emitir: { texto: 'Por emitir', tono: 'bg-secondary text-foreground' },
  pendiente: { texto: 'Esperando a SUNAT', tono: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  aceptada: { texto: 'Aceptada', tono: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  rechazada: { texto: 'Rechazada', tono: 'bg-red-500/15 text-red-700 dark:text-red-300' },
  revisar: { texto: 'Necesita revisión', tono: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  anulando: { texto: 'Anulando', tono: 'bg-secondary text-foreground' },
  anulada: { texto: 'Anulada', tono: 'bg-secondary text-muted-foreground' },
};
/** Todavía va a cambiar sola: conviene volver a preguntar. */
export const enMarcha = (b?: Boleta | null) => !!b && (['por_emitir', 'pendiente', 'anulando'].includes(b.estado) || b.subida === 'pendiente');
