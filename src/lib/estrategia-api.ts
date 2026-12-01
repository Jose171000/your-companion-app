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
  /** Lo que se dijo en la reunión de la que salió. */
  quote?: string | null;
  projectId?: string | null;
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

export interface TiendaDeCuenta extends ResumenDeTareas {
  id: string;
  name: string;
  managed: boolean;
  responsables: { userId: string; name: string; principal: boolean }[];
  /** `avance` es el del objetivo; si no hay objetivo, el de los pendientes. */
  avanceDelObjetivo: boolean;
  proyectos: number;
  enRiesgo: boolean;
  proximaReunion: string | null;
  solicitudes: number;
  pidioGestion: boolean;
}

export interface CuentaDelPortafolio {
  id: string;
  name: string;
  ruc: string | null;
  avance: number | null;
  tiendas: TiendaDeCuenta[];
}

export interface ResumenDelPortafolio {
  superadmin: boolean;
  cifras: Record<'cuentas' | 'gestionadas' | 'soloSync' | 'proyectos' | 'enRiesgo' | 'aprobaciones' | 'solicitudes' | 'reunionesSemana', number>;
  cuentas: CuentaDelPortafolio[];
  carga: { userId: string; name: string; proyectos: number }[];
}

export interface AcuerdoDeReunion {
  id: string;
  title: string;
  status: EstadoDeTarea;
  side: 'synkro' | 'cliente';
  assigneeName: string | null;
  needsConfirmation: boolean;
  quote: string | null;
  dueDate: string | null;
  projectName: string | null;
}

export interface DetalleDeReunion {
  id: string;
  reasonLabel: string;
  startAt: string;
  endAt: string;
  status: 'pendiente' | 'procesando' | 'lista' | 'sin_transcripcion' | 'sin_resumen';
  summary: string | null;
  keyPoints: string[];
  hasTranscript: boolean;
  agencia: boolean;
  participantes: { nombre: string; lado: 'synkro' | 'cliente' | null }[];
  acuerdos: AcuerdoDeReunion[];
}

export interface ReunionRealizada {
  id: string;
  reasonLabel: string;
  startAt: string;
  status: 'pendiente' | 'procesando' | 'lista' | 'sin_transcripcion' | 'sin_resumen';
  summary: string | null;
  keyPoints: string[];
  hasTranscript: boolean;
}

export interface Reunion {
  id: string;
  reason: string;
  reasonLabel: string;
  startAt: string;
  endAt: string;
  meetUrl: string | null;
  createdBy: string | null;
  transcriptionOn: boolean;
}

export interface Solicitud {
  id: string;
  type: string;
  typeLabel: string;
  title: string;
  description: string;
  urgency: 'normal' | 'semana' | 'urgente';
  status: 'recibida' | 'en_proceso' | 'terminada' | 'cancelada';
  response: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface SolicitudDeLaBandeja extends Solicitud {
  storeId: string;
  storeName: string;
  managed: boolean;
  email: string | null;
}

export interface SolicitudDto {
  type: string;
  title: string;
  description: string;
  urgency: Solicitud['urgency'];
}

export interface ProyectoDelPlan {
  id: string;
  name: string;
  ownerId: string | null;
  ownerName: string | null;
  startDate: string | null;
  endDate: string | null;
  total: number;
  listas: number;
  avance: number | null;
  enRiesgo: boolean;
}

export interface ResultadoClave {
  title: string;
  current: number;
  target: number;
  unit?: string;
}

export interface Plan {
  agencia: boolean;
  objetivo: { title: string; dueDate: string | null; avance: number | null; results: (ResultadoClave & { avance: number })[] } | null;
  proyectos: ProyectoDelPlan[];
}

export interface ObjetivoDto {
  title: string;
  dueDate: string | null;
  results: ResultadoClave[];
}

export interface ProyectoDto {
  name: string;
  ownerId: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface TareaDto {
  projectId?: string | null;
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
  realizadas: (storeId: string) => apiRequest<ReunionRealizada[]>('/estrategia/reuniones/realizadas', en(storeId, { method: 'GET' })),
  detalleDeReunion: (storeId: string, id: string) => apiRequest<DetalleDeReunion>(`/estrategia/reuniones/${id}/detalle`, en(storeId, { method: 'GET' })),
  transcripcion: (storeId: string, id: string) => apiRequest<{ transcript: string }>(`/estrategia/reuniones/${id}/transcripcion`, en(storeId, { method: 'GET' })),
  buscarTranscripcion: (storeId: string, id: string) =>
    apiRequest<{ status: ReunionRealizada['status'] }>(`/estrategia/reuniones/${id}/transcripcion`, en(storeId, { method: 'POST' })),
  reuniones: (storeId: string) =>
    apiRequest<{ disponible: boolean; motivos: Record<string, string>; duracion: number; reuniones: Reunion[] }>('/estrategia/reuniones', en(storeId, { method: 'GET' })),
  horarios: (storeId: string) => apiRequest<string[]>('/estrategia/reuniones/horarios', en(storeId, { method: 'GET' })),
  reservar: (storeId: string, start: string, reason: string) => apiRequest<Reunion>('/estrategia/reuniones', en(storeId, { method: 'POST', body: JSON.stringify({ start, reason }) })),
  cancelarReunion: (storeId: string, id: string) => apiRequest<{ cancelled: boolean }>(`/estrategia/reuniones/${id}`, en(storeId, { method: 'DELETE' })),
  solicitudes: (storeId: string) =>
    apiRequest<{ managed: boolean; tipos: Record<string, string>; solicitudes: Solicitud[] }>('/estrategia/solicitudes', en(storeId, { method: 'GET' })),
  enviarSolicitud: (storeId: string, dto: SolicitudDto) => apiRequest<Solicitud>('/estrategia/solicitudes', en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  /** Solo superadmin. */
  bandeja: () => apiRequest<SolicitudDeLaBandeja[]>('/admin/solicitudes', { method: 'GET' }),
  responderSolicitud: (id: string, status: Solicitud['status'], response?: string) =>
    apiRequest<Solicitud>(`/admin/solicitudes/${id}`, { method: 'PATCH', body: JSON.stringify({ status, ...(response?.trim() ? { response: response.trim() } : {}) }) }),
  /** Con `comoCliente` la agencia ve lo que ve el cliente (solo quita, nunca agrega). */
  plan: (storeId: string, comoCliente = false) => apiRequest<Plan>(`/estrategia/plan${comoCliente ? '?comoCliente=1' : ''}`, en(storeId, { method: 'GET' })),
  guardarObjetivo: (storeId: string, dto: ObjetivoDto) => apiRequest<Plan>('/estrategia/plan/objetivo', en(storeId, { method: 'PUT', body: JSON.stringify(dto) })),
  crearProyecto: (storeId: string, dto: ProyectoDto) => apiRequest<Plan>('/estrategia/plan/proyectos', en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  actualizarProyecto: (storeId: string, id: string, dto: ProyectoDto) =>
    apiRequest<Plan>(`/estrategia/plan/proyectos/${id}`, en(storeId, { method: 'PATCH', body: JSON.stringify(dto) })),
  eliminarProyecto: (storeId: string, id: string) => apiRequest<Plan>(`/estrategia/plan/proyectos/${id}`, en(storeId, { method: 'DELETE' })),
  resumenDelPortafolio: () => apiRequest<ResumenDelPortafolio>('/estrategia/portafolio/resumen', { method: 'GET' }),
  tablero: (storeId: string, comoCliente = false) => apiRequest<Tablero>(`/estrategia/tareas${comoCliente ? '?comoCliente=1' : ''}`, en(storeId, { method: 'GET' })),
  crear: (storeId: string, dto: TareaDto) => apiRequest<Tarea>('/estrategia/tareas', en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  actualizar: (storeId: string, id: string, dto: TareaDto) =>
    apiRequest<Tarea>(`/estrategia/tareas/${id}`, en(storeId, { method: 'PATCH', body: JSON.stringify(dto) })),
  eliminar: (storeId: string, id: string) => apiRequest<{ removed: boolean }>(`/estrategia/tareas/${id}`, en(storeId, { method: 'DELETE' })),
  revisar: (storeId: string, id: string, aprobar: boolean, comentario?: string) =>
    apiRequest<Tarea>(`/estrategia/tareas/${id}/revision`, en(storeId, { method: 'POST', body: JSON.stringify({ aprobar, ...(comentario ? { comentario } : {}) }) })),
};
