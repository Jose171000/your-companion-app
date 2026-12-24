import { apiRequest } from './api';

export type TipoDeAviso = 'cobranza' | 'aviso' | 'novedad' | 'mantenimiento';
export type Audiencia = 'todas' | 'tiendas' | 'plan';
export type PlanDeTienda = 'fijo' | 'comision' | 'mixto' | 'ninguno';

export const TIPOS: { id: TipoDeAviso; nombre: string; chip: string }[] = [
  { id: 'cobranza', nombre: 'Cobranza', chip: 'bg-[#FBE3DF] text-[#A3261A]' },
  { id: 'aviso', nombre: 'Aviso', chip: 'bg-[#FDEBC8] text-[#8A4B06]' },
  { id: 'novedad', nombre: 'Novedad', chip: 'bg-[#FFF3C4] text-[#5A4500]' },
  { id: 'mantenimiento', nombre: 'Mantenimiento', chip: 'bg-[#EEF2FF] text-[#2F4BB3]' },
];
export const tipoDe = (id: unknown) => TIPOS.find((t) => t.id === id) ?? TIPOS[1];

export const PLANES: { id: PlanDeTienda; nombre: string }[] = [
  { id: 'fijo', nombre: 'Cuota fija' },
  { id: 'comision', nombre: 'Comisión' },
  { id: 'mixto', nombre: 'Cuota + comisión' },
  { id: 'ninguno', nombre: 'Sin plan' },
];

export interface ContenidoDeAviso {
  kind: TipoDeAviso;
  title: string;
  body: string;
  audience: Audiencia;
  storeIds?: string[];
  plans?: PlanDeTienda[];
  byEmail: boolean;
}

export interface AvisoGuardado extends Omit<ContenidoDeAviso, 'storeIds' | 'plans'> {
  id: string;
  storeIds: string[] | null;
  plans: PlanDeTienda[] | null;
  status: 'draft' | 'scheduled' | 'sending' | 'sent';
  scheduledAt: string | null;
  sentAt: string | null;
  automatic: boolean;
  storesCount: number;
  personas: number;
  leidas: number;
  correosEnviados: number;
  correosConError: number;
  createdAt: string;
}

export interface VistaPrevia {
  tiendas: number;
  personas: number;
  omitidas: { nombre: string; motivo: string }[];
  desconocidas: string[];
  ejemplo: { tienda: string | null; titulo: string; cuerpo: string } | null;
}

export interface Recordatorios { dueSoon: boolean; overdue: boolean; byEmail: boolean }
export interface TiendaParaAviso { id: string; nombre: string; plan: PlanDeTienda; fechaCobro: string | null }

const enviar = <T>(ruta: string, method: string, cuerpo?: unknown) =>
  apiRequest<T>(`/admin/avisos${ruta}`, { method, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) });

/** `apiRequest` devuelve el error como dato: aquí se lanza para que React Query lo trate como tal. */
async function exigir<T>(p: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await p;
  if (r.error || r.data === undefined) throw new Error(r.error ?? 'No se pudo completar.');
  return r.data;
}

export const avisosApi = {
  listar: () => exigir(enviar<{ pendientes: AvisoGuardado[]; enviados: AvisoGuardado[] }>('', 'GET')),
  opciones: () => exigir(enviar<{ tiendas: TiendaParaAviso[]; correoDePrueba: boolean }>('/opciones', 'GET')),
  vistaPrevia: (c: ContenidoDeAviso) => exigir(enviar<VistaPrevia>('/vista-previa', 'POST', c)),
  guardar: (c: ContenidoDeAviso & { accion: 'borrador' | 'enviar' | 'programar'; scheduledAt?: string }, id?: string) =>
    exigir(enviar<{ id: string; message: string }>(id ? `/${id}` : '', id ? 'PATCH' : 'POST', c)),
  cancelar: (id: string) => exigir(enviar<{ message: string }>(`/${id}/cancelar`, 'POST')),
  eliminar: (id: string) => exigir(enviar<{ message: string }>(`/${id}`, 'DELETE')),
  recordatorios: () => exigir(enviar<Recordatorios>('/recordatorios', 'GET')),
  cambiarRecordatorios: (r: Partial<Recordatorios>) => exigir(enviar<Recordatorios>('/recordatorios', 'PATCH', r)),
};
