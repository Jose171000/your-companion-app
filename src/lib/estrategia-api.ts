import { apiRequest } from './api';

export type EstadoDeTarea = 'por_hacer' | 'en_curso' | 'revision_cliente' | 'listo';

export interface Tarea {
  id: string;
  title: string;
  description: string | null;
  status: EstadoDeTarea;
  side: 'synkro' | 'cliente';
  assigneeId: string | null;
  assigneeName: string | null;
  executor: 'persona' | 'ia';
  origin: 'manual' | 'reunion' | 'solicitud';
  dueDate: string | null;
  vencida: boolean;
  needsConfirmation: boolean;
  reviewComment: string | null;
  /** Solo llegan a la agencia. */
  internalNote?: string | null;
  visibleToClient?: boolean;
}

export interface ResumenDeTareas {
  total: number;
  porEstado: Record<EstadoDeTarea, number>;
  /** null cuando no hay pendientes. */
  avance: number | null;
  vencidas: number;
  porConfirmar: number;
}

/** Alguien del equipo del cliente en esta tienda (solo lo recibe la agencia). */
export interface PersonaDelCliente {
  id: string;
  name: string;
  email?: string;
  rol?: string;
  /** Puede aprobar entregas. */
  aprueba?: boolean;
}

export interface Tablero {
  agencia: boolean;
  /** Puede dar por buenas las entregas: el cliente o el responsable de la tienda. */
  revisa?: boolean;
  resumen: ResumenDeTareas;
  tareas: Tarea[];
  personas?: { synkro: { id: string; name: string; principal: boolean }[]; cliente: PersonaDelCliente[] };
}

export interface TiendaDelPortafolio extends ResumenDeTareas {
  id: string;
  name: string;
  account: string;
  responsables: { userId: string; name: string; principal: boolean }[];
}

export interface TareaDto {
  title?: string;
  description?: string;
  internalNote?: string;
  status?: EstadoDeTarea;
  side?: 'synkro' | 'cliente';
  assigneeId?: string | null;
  executor?: 'persona' | 'ia';
  dueDate?: string | null;
  visibleToClient?: boolean;
  needsConfirmation?: boolean;
}

/** La tienda del tablero viaja en la petición: la agencia puede ver una que no sea la activa. */
const en = (storeId: string, opciones: RequestInit) => ({ ...opciones, headers: { 'X-Store-Id': storeId } });

export const estrategiaApi = {
  portafolio: () => apiRequest<TiendaDelPortafolio[]>('/estrategia/portafolio', { method: 'GET' }),
  tablero: (storeId: string) => apiRequest<Tablero>('/estrategia/tareas', en(storeId, { method: 'GET' })),
  crear: (storeId: string, dto: TareaDto) => apiRequest<Tarea>('/estrategia/tareas', en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  actualizar: (storeId: string, id: string, dto: TareaDto) =>
    apiRequest<Tarea>(`/estrategia/tareas/${id}`, en(storeId, { method: 'PATCH', body: JSON.stringify(dto) })),
  eliminar: (storeId: string, id: string) => apiRequest<{ removed: boolean }>(`/estrategia/tareas/${id}`, en(storeId, { method: 'DELETE' })),
  revisar: (storeId: string, id: string, aprobar: boolean, comentario?: string) =>
    apiRequest<Tarea>(`/estrategia/tareas/${id}/revision`, en(storeId, { method: 'POST', body: JSON.stringify({ aprobar, ...(comentario ? { comentario } : {}) }) })),
};
