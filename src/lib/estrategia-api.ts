import { apiDownload, apiRequest, apiRequestMultipart } from './api';
import type { AccionDeEstrategia, ColumnaDeRol, Matriz, PermisosDeEstrategia, TipoDeCliente } from './roles-estrategia-logic';

/** «Roles y permisos» de Estrategia (solo superadmin). */
export interface TablaDeRoles {
  acciones: { id: AccionDeEstrategia; titulo: string; ayuda?: string }[];
  tipos: { id: TipoDeCliente; nombre: string; ayuda: string; tiendas: number; matriz: Matriz; aplica: Matriz; cambiado: { por: string | null; cuando: string } | null }[];
  tiendas: { id: string; name: string; cuenta: string; tipo: TipoDeCliente }[];
}
export interface PersonaDeTienda {
  id: string; name: string; email: string; lado: 'synkro' | 'cliente'; area: string | null;
  columna: ColumnaDeRol | 'superadmin'; role: 'owner' | 'editor' | 'viewer' | null; roleName: string; customRoleId: string | null;
}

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
  origin: 'manual' | 'reunion' | 'solicitud' | 'cliente';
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
  /** La creó quien mira: puede cambiarla (el cliente solo cambia lo que él creó). */
  mia?: boolean;
}

/** Un mensaje del tablón de un proyecto; las respuestas van dentro del mensaje inicial. */
export interface MensajeDelTablon {
  id: string;
  title: string | null;
  body: string;
  authorName: string | null;
  authorSide: 'synkro' | 'cliente';
  createdAt: string;
  puedeBorrar: boolean;
}

/** Un check-in semanal con las respuestas de esta ronda y de la anterior. */
export interface CheckinDelProyecto {
  id: string;
  question: string;
  weekday: number;
  cuando: string;
  ronda: string;
  respuestas: { id: string; body: string; authorName: string | null; side: 'synkro' | 'cliente'; createdAt: string; mia: boolean }[];
  anteriores: { id: string; body: string; authorName: string | null; side: 'synkro' | 'cliente'; createdAt: string; mia: boolean }[];
}

export interface EspacioDeProyecto {
  colina: { id: string; label: string; position: number }[];
  mensajes: (MensajeDelTablon & { respuestas: MensajeDelTablon[] })[];
  documentos: { id: string; title: string; url: string | null; archivo: { nombre: string; tamano: number | null; tipo: string | null } | null; addedByName: string | null; side: 'synkro' | 'cliente'; createdAt: string; puedeBorrar: boolean }[];
  ultimaActividad: string | null;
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
  /** Lo que su rol le permite en esta tienda. */
  puede?: PermisosDeEstrategia;
  /** Puede dar por buenas las entregas: el cliente o el responsable de la tienda. */
  revisa?: boolean;
  resumen: ResumenDeTareas;
  tareas: Tarea[];
  personas?: { synkro: { id: string; name: string; principal: boolean }[]; cliente: PersonaDelCliente[] };
  /** Para el cliente: a quién de su equipo puede asignarle una tarea. */
  equipo?: { id: string; name: string }[];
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
  puede?: PermisosDeEstrategia;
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
  minutes: number;
  withName: string | null;
  taskId: string | null;
  taskTitle: string | null;
  topic: string | null;
}

/** Lo que se puede elegir al reservar, además del horario. */
export interface OpcionesDeReserva {
  minutes?: number;
  withUserId?: string;
  taskId?: string;
  topic?: string;
}

/** Un campo de una solicitud de una tienda gestionada: el formulario lo dibuja y el chat lo llena. */
export interface CampoDeSolicitud {
  clave: string;
  etiqueta: string;
  tipo: 'texto' | 'texto_largo' | 'numero' | 'canales' | 'fotos' | 'fecha' | 'opciones';
  requerido: boolean;
  ayuda?: string;
  opciones?: { valor: string; etiqueta: string }[];
  /** Solo fotos: cuántas hacen falta como mínimo. */
  minimo?: number;
}

export type DatosDeSolicitud = Record<string, unknown>;

/** Un turno del chat con IA: lo que entendió y lo que falta. Nada se guarda hasta enviar la solicitud. */
export interface RespuestaDeChat {
  respuesta: string;
  tipo: string | null;
  tipoEtiqueta: string | null;
  datos: DatosDeSolicitud;
  /** Claves de los campos que todavía faltan. */
  faltan: string[];
  listo: boolean;
}

/** Una tarea que la IA propone sobre los productos: se ve qué pasaría, una persona con permiso la aplica y se puede deshacer. */
export type EstadoDeTareaIa = 'propuesta' | 'por_aprobar' | 'aplicando' | 'aplicada' | 'descartada' | 'deshecha';

export interface ItemDeTareaIa {
  productId: string;
  sku: string;
  name: string;
  antes: string;
  despues: string;
  /** Se guarda al momento, queda por aprobar en Revisión, o no se toca. */
  destino: 'inmediato' | 'revision' | 'no';
  motivo?: string;
  aviso?: string;
}

export interface ResultadoDeTareaIa {
  productId: string;
  sku: string;
  resultado: string;
  detalle?: string;
}

export interface TareaIa {
  id: string;
  instruction: string;
  action: 'precio' | 'descuento' | 'stock' | 'renombrar' | 'contenido' | 'apagar' | 'prender';
  actionLabel: string;
  summary: string;
  status: EstadoDeTareaIa;
  items: ItemDeTareaIa[];
  result: ResultadoDeTareaIa[] | null;
  undoResult: ResultadoDeTareaIa[] | null;
  limits: { productosPorTarea: number; descuentoMaximo: number };
  createdAt: string;
  createdByName: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  appliedAt: string | null;
  undoneAt: string | null;
}

export interface Solicitud {
  id: string;
  type: string;
  typeLabel: string;
  title: string;
  description: string;
  /** Los campos del tipo (tienda gestionada), con las direcciones de las fotos. */
  data?: DatosDeSolicitud | null;
  urgency: 'normal' | 'semana' | 'urgente';
  status: 'recibida' | 'en_proceso' | 'terminada' | 'cancelada';
  response: string | null;
  createdBy: string | null;
  createdAt: string;
  /** El pendiente que nació de la solicitud y el proyecto en que está (tiendas en gestión). */
  task?: { id: string; projectId: string | null; projectName: string | null } | null;
}

export interface SolicitudDeLaBandeja extends Solicitud {
  storeId: string;
  storeName: string;
  managed: boolean;
  email: string | null;
}

export interface SolicitudDto {
  type: string;
  /** Con `data` el título y el detalle se arman solos. */
  title?: string;
  description?: string;
  data?: DatosDeSolicitud;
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

/** De dónde sale solo el «vamos en» de un resultado. */
export interface FuenteDeResultado {
  tipo: 'ventas' | 'pedidos' | 'canales' | 'productos';
  /** Vacío = todos los canales. «web» agrupa WooCommerce y Shopify. */
  canales?: string[];
  /** Solo ventas y pedidos: desde qué día (AAAA-MM-DD). */
  desde?: string;
}

export interface ResultadoClave {
  title: string;
  current: number;
  target: number;
  unit?: string;
  /** Con fuente, «vamos en» se calcula solo con los datos de la plataforma. */
  fuente?: FuenteDeResultado;
}

export interface ResultadoEnVivo extends ResultadoClave {
  automatico: boolean;
  periodo?: { desde: string; hasta: string | null };
  avance: number;
}

/** Un objetivo que escribió el cliente y espera a la agencia (o que ella devolvió con un comentario). */
export interface PropuestaDeObjetivo {
  title: string;
  dueDate: string | null;
  status: 'pendiente' | 'rechazada';
  comment: string | null;
  proposedByName: string | null;
  proposedAt: string;
  results: ResultadoEnVivo[];
}

/** Lo que la IA entendió de lo que se escribió: nada se guarda hasta que la persona lo confirma. */
export interface ObjetivoEntendido {
  title: string;
  dueDate: string | null;
  canales: string[];
  results: (ResultadoEnVivo & { motivo: string | null })[];
}

export interface Plan {
  agencia: boolean;
  puede?: PermisosDeEstrategia;
  objetivo: { title: string; dueDate: string | null; avance: number | null; results: ResultadoEnVivo[] } | null;
  propuesta: PropuestaDeObjetivo | null;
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
  rolesDeEstrategia: () => apiRequest<TablaDeRoles>('/admin/estrategia/roles', { method: 'GET' }),
  guardarRoles: (tipo: TipoDeCliente, matriz: Matriz) => apiRequest<TablaDeRoles>(`/admin/estrategia/roles/${tipo}`, { method: 'PUT', body: JSON.stringify({ matriz }) }),
  restaurarRoles: (tipo: TipoDeCliente) => apiRequest<TablaDeRoles>(`/admin/estrategia/roles/${tipo}`, { method: 'DELETE' }),
  personasDeEstrategia: (storeId: string) => apiRequest<{ id: string; name: string; tipo: TipoDeCliente; personas: PersonaDeTienda[] }>(`/admin/estrategia/roles/tiendas/${storeId}`, { method: 'GET' }),
  realizadas: (storeId: string) => apiRequest<ReunionRealizada[]>('/estrategia/reuniones/realizadas', en(storeId, { method: 'GET' })),
  detalleDeReunion: (storeId: string, id: string) => apiRequest<DetalleDeReunion>(`/estrategia/reuniones/${id}/detalle`, en(storeId, { method: 'GET' })),
  transcripcion: (storeId: string, id: string) => apiRequest<{ transcript: string }>(`/estrategia/reuniones/${id}/transcripcion`, en(storeId, { method: 'GET' })),
  buscarTranscripcion: (storeId: string, id: string) =>
    apiRequest<{ status: ReunionRealizada['status'] }>(`/estrategia/reuniones/${id}/transcripcion`, en(storeId, { method: 'POST' })),
  reuniones: (storeId: string) =>
    apiRequest<{ disponible: boolean; puedeBuscar?: boolean; motivos: Record<string, string>; duracion: number; duraciones: number[]; equipo: { id: string; name: string; principal: boolean }[]; tareas: { id: string; title: string }[]; reuniones: Reunion[] }>('/estrategia/reuniones', en(storeId, { method: 'GET' })),
  horarios: (storeId: string, minutos?: number) => apiRequest<string[]>(`/estrategia/reuniones/horarios${minutos ? `?minutos=${minutos}` : ''}`, en(storeId, { method: 'GET' })),
  reservar: (storeId: string, start: string, reason: string, opciones: OpcionesDeReserva = {}) => apiRequest<Reunion>('/estrategia/reuniones', en(storeId, { method: 'POST', body: JSON.stringify({ start, reason, ...opciones }) })),
  espacio: (storeId: string, proyectoId: string) => apiRequest<EspacioDeProyecto>(`/estrategia/espacio/${proyectoId}`, en(storeId, { method: 'GET' })),
  escribirMensaje: (storeId: string, proyectoId: string, dto: { title?: string; body: string; parentId?: string }) =>
    apiRequest<{ id: string }>(`/estrategia/espacio/${proyectoId}/mensajes`, en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  borrarMensaje: (storeId: string, proyectoId: string, id: string) => apiRequest<{ deleted: boolean }>(`/estrategia/espacio/${proyectoId}/mensajes/${id}`, en(storeId, { method: 'DELETE' })),
  agregarDocumento: (storeId: string, proyectoId: string, dto: { title: string; url: string }) =>
    apiRequest<{ id: string }>(`/estrategia/espacio/${proyectoId}/documentos`, en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  subirArchivo: (storeId: string, proyectoId: string, archivo: File, titulo?: string) => {
    const form = new FormData();
    form.append('archivo', archivo);
    if (titulo?.trim()) form.append('title', titulo.trim());
    return apiRequestMultipart<{ id: string }>(`/estrategia/espacio/${proyectoId}/documentos/archivo`, form, 'POST', { 'X-Store-Id': storeId });
  },
  descargarArchivo: (storeId: string, proyectoId: string, id: string, nombre: string) =>
    apiDownload(`/estrategia/espacio/${proyectoId}/documentos/${id}/archivo`, nombre, { headers: { 'X-Store-Id': storeId } }),
  guardarColina: (storeId: string, proyectoId: string, puntos: { label: string; position: number }[]) =>
    apiRequest<{ puntos: number }>(`/estrategia/espacio/${proyectoId}/colina`, en(storeId, { method: 'PUT', body: JSON.stringify({ puntos }) })),
  checkins: (storeId: string, proyectoId: string) => apiRequest<{ puedeGestionar: boolean; checkins: CheckinDelProyecto[] }>(`/estrategia/checkins/${proyectoId}`, en(storeId, { method: 'GET' })),
  crearCheckin: (storeId: string, proyectoId: string, dto: { question: string; weekday: number }) =>
    apiRequest<{ id: string }>(`/estrategia/checkins/${proyectoId}`, en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  borrarCheckin: (storeId: string, proyectoId: string, id: string) => apiRequest<{ deleted: boolean }>(`/estrategia/checkins/${proyectoId}/${id}`, en(storeId, { method: 'DELETE' })),
  responderCheckin: (storeId: string, proyectoId: string, id: string, body: string) =>
    apiRequest<{ id?: string; cambiada: boolean }>(`/estrategia/checkins/${proyectoId}/${id}/respuesta`, en(storeId, { method: 'POST', body: JSON.stringify({ body }) })),
  borrarDocumento: (storeId: string, proyectoId: string, id: string) => apiRequest<{ deleted: boolean }>(`/estrategia/espacio/${proyectoId}/documentos/${id}`, en(storeId, { method: 'DELETE' })),
  cancelarReunion: (storeId: string, id: string) => apiRequest<{ cancelled: boolean }>(`/estrategia/reuniones/${id}`, en(storeId, { method: 'DELETE' })),
  solicitudes: (storeId: string) =>
    apiRequest<{ managed: boolean; tipos: Record<string, string>; esquemas: Record<string, CampoDeSolicitud[]>; canales: { valor: string; etiqueta: string }[]; solicitudes: Solicitud[] }>('/estrategia/solicitudes', en(storeId, { method: 'GET' })),
  tareasIa: (storeId: string) => apiRequest<TareaIa[]>('/estrategia/tareas-ia', en(storeId, { method: 'GET' })),
  prepararTareaIa: (storeId: string, instruccion: string) => apiRequest<TareaIa>('/estrategia/tareas-ia/preparar', en(storeId, { method: 'POST', body: JSON.stringify({ instruccion }) })),
  aplicarTareaIa: (storeId: string, id: string) => apiRequest<TareaIa>(`/estrategia/tareas-ia/${id}/aplicar`, en(storeId, { method: 'POST' })),
  pedirAprobacionTareaIa: (storeId: string, id: string) => apiRequest<TareaIa>(`/estrategia/tareas-ia/${id}/pedir-aprobacion`, en(storeId, { method: 'POST' })),
  descartarTareaIa: (storeId: string, id: string) => apiRequest<TareaIa>(`/estrategia/tareas-ia/${id}/descartar`, en(storeId, { method: 'POST' })),
  deshacerTareaIa: (storeId: string, id: string) => apiRequest<TareaIa>(`/estrategia/tareas-ia/${id}/deshacer`, en(storeId, { method: 'POST' })),
  chatDeSolicitud: (storeId: string, dto: { mensajes: { rol: 'usuario' | 'asistente'; texto: string }[]; tipo: string | null; datos: DatosDeSolicitud }) =>
    apiRequest<RespuestaDeChat>('/estrategia/solicitudes/chat', en(storeId, { method: 'POST', body: JSON.stringify({ ...dto, tipo: dto.tipo ?? undefined }) })),
  convertirSolicitud: (storeId: string, id: string, projectId: string) =>
    apiRequest<Solicitud>(`/estrategia/solicitudes/${id}/convertir`, en(storeId, { method: 'POST', body: JSON.stringify({ projectId }) })),
  enviarSolicitud: (storeId: string, dto: SolicitudDto) => apiRequest<Solicitud>('/estrategia/solicitudes', en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  /** Solo superadmin. */
  bandeja: () => apiRequest<SolicitudDeLaBandeja[]>('/admin/solicitudes', { method: 'GET' }),
  responderSolicitud: (id: string, status: Solicitud['status'], response?: string) =>
    apiRequest<Solicitud>(`/admin/solicitudes/${id}`, { method: 'PATCH', body: JSON.stringify({ status, ...(response?.trim() ? { response: response.trim() } : {}) }) }),
  /** Con `comoCliente` la agencia ve lo que ve el cliente (solo quita, nunca agrega). */
  plan: (storeId: string, comoCliente = false) => apiRequest<Plan>(`/estrategia/plan${comoCliente ? '?comoCliente=1' : ''}`, en(storeId, { method: 'GET' })),
  guardarObjetivo: (storeId: string, dto: ObjetivoDto) => apiRequest<Plan>('/estrategia/plan/objetivo', en(storeId, { method: 'PUT', body: JSON.stringify(dto) })),
  entenderObjetivo: (storeId: string, texto: string) => apiRequest<ObjetivoEntendido>('/estrategia/plan/objetivo/entender', en(storeId, { method: 'POST', body: JSON.stringify({ texto }) })),
  /** La agencia lo deja en vigor; el cliente lo deja como propuesta por aprobar. */
  proponerObjetivo: (storeId: string, dto: ObjetivoDto) => apiRequest<Plan>('/estrategia/plan/objetivo/proponer', en(storeId, { method: 'POST', body: JSON.stringify(dto) })),
  aprobarPropuesta: (storeId: string) => apiRequest<Plan>('/estrategia/plan/objetivo/propuesta/aprobar', en(storeId, { method: 'POST' })),
  rechazarPropuesta: (storeId: string, comentario: string) =>
    apiRequest<Plan>('/estrategia/plan/objetivo/propuesta/rechazar', en(storeId, { method: 'POST', body: JSON.stringify({ comentario }) })),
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
