import { apiRequest } from './api';
import type { EstadoDeReferido, Necesidad, PorMoneda } from './referidos-logic';

export interface MisReferidos {
  codigo: string;
  porcentaje: number;
  resumen: { registrados: number; conversando: number; cerrados: number; porCobrar: PorMoneda; cobrado: PorMoneda };
  referidos: { id: string; nombre: string; empresa: string | null; necesita: Necesidad; porEnlace: boolean; estado: EstadoDeReferido; desde: string; porCobrar: PorMoneda; cobrado: PorMoneda }[];
}

export interface NuevoReferido { name: string; company?: string; phone: string; need: Necesidad }

export interface ReferidoDeAgencia {
  id: string;
  nombre: string;
  empresa: string | null;
  telefono: string | null;
  necesita: Necesidad;
  porEnlace: boolean;
  /** Con pagos sale «cerrado» aunque nadie lo haya marcado. */
  estado: EstadoDeReferido;
  desde: string;
  cuentaDesde: string;
  referrerId: string | null;
  persona: string;
  correo: string | null;
  storeId: string | null;
  tienda: string | null;
  porPagar: PorMoneda;
  pagado: PorMoneda;
}
export interface ReferidosDeAgencia {
  porcentaje: number;
  porPagar: PorMoneda;
  pagado: PorMoneda;
  tiendas: { id: string; nombre: string; dueno: string }[];
  personas: { id: string; nombre: string; email: string }[];
  referidos: ReferidoDeAgencia[];
}

/** `apiRequest` devuelve el error como dato: aquí se lanza para que React Query lo trate como tal. */
async function enviar<T = { message: string }>(ruta: string, method = 'GET', cuerpo?: unknown): Promise<T> {
  const r = await apiRequest<T>(ruta, { method, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) });
  if (r.error || r.data === undefined) throw new Error(r.error ?? 'No se pudo completar.');
  return r.data;
}

export const referidosApi = {
  mios: () => enviar<MisReferidos>('/referidos'),
  registrar: (r: NuevoReferido) => enviar('/referidos', 'POST', r),
  todos: () => enviar<ReferidosDeAgencia>('/admin/referidos'),
  registrarPara: (r: NuevoReferido & { referrerId: string }) => enviar('/admin/referidos', 'POST', r),
  editar: (id: string, c: { status?: EstadoDeReferido; storeId?: string | null; startsAt?: string }) => enviar(`/admin/referidos/${id}`, 'PATCH', c),
};
