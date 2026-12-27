import { apiDownload, apiRequest } from './api';

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface ClientProfile {
  id: string;
  ruc?: string;
  businessName?: string;
  fiscalAddress?: string;
  clientType: 'agency' | 'saas';
  status: 'activo' | 'pausado' | 'perdido';
  contactName?: string;
  contactPhone?: string;
  sheetCsvUrl?: string;
  reportEmbedUrl?: string;
  reportEmbedTitle?: string;
  notes?: string;
}

/** Alguien que se registró y espera (o no obtuvo) la aprobación de un superadmin. */
export interface SignupRequest {
  id: string;
  nombre: string;
  email: string;
  tienda: string | null;
  razonSocial: string | null;
  ruc: string | null;
  web: string | null;
  telefono: string | null;
  pais: string | null;
  /** Quién la recomendó, si vino por un referido. */
  recomendadaPor?: string | null;
  estado: 'pending' | 'rejected';
  motivo: string | null;
  fecha: string;
}

export interface ClientStats {
  products: number;
  publishedListings: number;
  connectedMarketplaces: string[];
  totalPaid: number;
  lastPaymentAt: string | null;
}

export interface AdminClient {
  id: string;
  name: string;
  lastName: string;
  email: string;
  nameCompany?: string;
  cellPhone?: string;
  role: string;
  isActive: boolean;
  /** null o vacío = acceso completo */
  allowedSections?: string[] | null;
  createdAt: string;
  /** Tiendas ajenas a las que pertenece como editor o visor */
  teamOf?: { storeId: string; storeName: string; role: string }[];
  /** Solo es parte del equipo de tiendas de otros: no es un cliente */
  teamOnly?: boolean;
  profile: ClientProfile | null;
  stats: ClientStats;
}

/**
 * Secciones que el superadmin puede conceder o restringir.
 *
 * La lista NO se escribe aquí: se pide al servidor, que es donde vive la
 * única definición. Así, al añadir un módulo nuevo aparece solo en la
 * pantalla de permisos y no hay forma de olvidarse de él.
 */
export interface AppSectionDef {
  id: string;
  label: string;
  always: boolean;
}

export interface CreateClientDto {
  /** "contador" solo accede a finanzas y facturación */
  role?: "user" | "contador";
  name: string;
  lastName: string;
  email: string;
  password: string;
  nameCompany?: string;
  cellPhone?: string;
  allowedSections?: string[];
  clientType?: "agency" | "saas";
}

export interface UpdateAccessDto {
  allowedSections?: string[];
  isActive?: boolean;
}

export interface Payment {
  id: string;
  amount: number | string;
  currency: string;
  type: 'unico' | 'recurrente';
  frequency?: string;
  concept: string;
  method?: string;
  paidAt: string;
  receiptRef?: string;
  notes?: string;
  createdAt: string;
}

export interface ClientDetail extends Omit<AdminClient, 'stats'> {
  payments: Payment[];
}

export interface FinanceSummary {
  totalCollected: number;
  monthCollected: number;
  mrr: number;
  activeClients: number;
  totalClients: number;
  monthlyIncome: { month: string; total: number }[];
}

export interface CreatePaymentDto {
  amount: number;
  currency?: string;
  type: 'unico' | 'recurrente';
  frequency?: string;
  concept: string;
  method?: string;
  paidAt: string;
  notes?: string;
}

export type UpdateClientProfileDto = Partial<Omit<ClientProfile, 'id'>>;

/** Quién de la agencia está a cargo de una tienda gestionada. */
export interface Responsable {
  userId: string;
  name: string;
  email: string;
  area: string | null;
  principal: boolean;
}

/** Una tienda en el portafolio del superadmin: gestionada o solo con sincronización. */
export interface TiendaEnGestion {
  id: string;
  name: string;
  managed: boolean;
  /** Gestionada pero sin nadie a cargo. */
  porAsignar: boolean;
  owner: { id: string; name: string; company: string | null; email: string } | null;
  responsables: Responsable[];
}

// ─────────────────────────────────────────────
// Admin API
// ─────────────────────────────────────────────

export interface ObjetivoDeBorrado { tipo: 'cuenta' | 'tienda'; id: string }

export interface VistaDeBorrado {
  tiendas: { id: string; nombre: string; productos: number; retiro: { estado: 'en_curso' | 'terminado' | 'interrumpido'; fallos: { sku: string; canal: string; motivo: string }[] } | null }[];
  publicaciones: { tienda: string; canal: string; cuenta: string | null; tipo: 'retirable' | 'importada' | 'manual'; cantidad: number }[];
  retirosPorConfirmar: number;
  cargasEnCurso: number;
  quedanSinTienda: { name: string; email: string }[];
  skusEnConflicto: { sku: string; tienda: string }[];
}

export const adminApi = {
  /** Secciones sobre las que se puede dar o quitar acceso (definidas en el servidor) */
  getSections: () => apiRequest<AppSectionDef[]>('/admin/sections', { method: 'GET' }),

  /** Todos los clientes con estadísticas de uso y pagos */
  getClients: () => apiRequest<AdminClient[]>('/admin/clients', { method: 'GET' }),

  /** Detalle de un cliente con su historial de pagos */
  getClient: (id: string) => apiRequest<ClientDetail>(`/admin/clients/${id}`, { method: 'GET' }),

  /** Crea una cuenta con contraseña inicial y permisos de sección */
  createClient: (dto: CreateClientDto) =>
    apiRequest<AdminClient>('/admin/clients', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  /** Define a qué secciones accede el usuario y si su cuenta está activa */
  updateAccess: (id: string, dto: UpdateAccessDto) =>
    apiRequest<AdminClient>(`/admin/clients/${id}/access`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),

  /** Asigna una contraseña nueva. Sin newPassword, el servidor genera una. */
  resetPassword: (id: string, newPassword?: string) =>
    apiRequest<{ message: string; password: string }>(`/admin/clients/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify(newPassword ? { newPassword } : {}),
    }),

  /** Solicitudes de cuenta: las pendientes de aprobación, o las rechazadas. */
  getSignups: (status: 'pending' | 'rejected' = 'pending') =>
    apiRequest<{ conteo: { pendientes: number; rechazadas: number }; solicitudes: SignupRequest[] }>(
      `/admin/signups?status=${status}`,
      { method: 'GET' },
    ),

  /** Aprueba una solicitud: se crea su tienda y se le avisa por correo. */
  approveSignup: (id: string) =>
    apiRequest<{ message: string; storeId: string }>(`/admin/signups/${id}/approve`, { method: 'POST' }),

  /** Rechaza una solicitud, con un motivo opcional que recibe por correo. */
  rejectSignup: (id: string, reason?: string) =>
    apiRequest<{ message: string }>(`/admin/signups/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),

  /** Elimina una tienda con todo lo suyo: ventas, productos, canales y miembros. */
  deleteStore: (id: string, keepListings = false) =>
    apiRequest<{ message: string; resumen: { pedidos: number; productos: number; canales: number } }>(
      `/admin/stores/${id}${keepListings ? '?keepListings=true' : ''}`, { method: 'DELETE' }),

  /** Qué se eliminaría con una cuenta o una tienda. */
  deletionPreview: (o: ObjetivoDeBorrado) =>
    apiRequest<VistaDeBorrado>(`/admin/${o.tipo === 'cuenta' ? 'clients' : 'stores'}/${o.id}/deletion-preview`, { method: 'GET' }),

  /** Retira de los canales las publicaciones, antes de eliminar. */
  retireListings: (o: ObjetivoDeBorrado, includeImported: boolean) =>
    apiRequest<{ message: string; total: number }>(`/admin/${o.tipo === 'cuenta' ? 'clients' : 'stores'}/${o.id}/retire-listings`, {
      method: 'POST',
      body: JSON.stringify({ includeImported }),
    }),

  /** Cambia el rol de la cuenta (superadmin, contador o cliente) y cierra sus sesiones. */
  updateRole: (id: string, role: "admin" | "contador" | "user") =>
    apiRequest<{ message: string; role: string }>(`/admin/clients/${id}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),

  /** Cambia el correo con el que la cuenta inicia sesión, cierra sus sesiones y avisa a los dos correos. */
  cambiarCorreo: (id: string, email: string) =>
    apiRequest<{ message: string; email: string }>(`/admin/clients/${id}/email`, {
      method: "PATCH",
      body: JSON.stringify({ email }),
    }),

  /** Todas las tiendas con su cuenta y sus responsables (solo superadmin). */
  gestionTiendas: () => apiRequest<TiendaEnGestion[]>('/admin/gestion/tiendas', { method: 'GET' }),

  cambiarGestion: (storeId: string, managed: boolean) =>
    apiRequest<{ id: string; managed: boolean }>(`/admin/gestion/tiendas/${storeId}`, { method: 'PATCH', body: JSON.stringify({ managed }) }),

  asignarResponsable: (storeId: string, dto: { userId: string; area?: string; principal?: boolean }) =>
    apiRequest<{ userId: string }>(`/admin/gestion/tiendas/${storeId}/responsables`, { method: 'POST', body: JSON.stringify(dto) }),

  /** A todas las tiendas gestionadas de la cuenta. */
  asignarResponsableACuenta: (ownerId: string, dto: { userId: string; area?: string }) =>
    apiRequest<{ assigned: number }>(`/admin/gestion/cuentas/${ownerId}/responsables`, { method: 'POST', body: JSON.stringify(dto) }),

  quitarResponsable: (storeId: string, userId: string) =>
    apiRequest<{ removed: boolean }>(`/admin/gestion/tiendas/${storeId}/responsables/${userId}`, { method: 'DELETE' }),

  /** Varias tiendas a la vez: cambiar la gestión y/o asignar un responsable (todo o nada). */
  gestionEnLote: (dto: { storeIds: string[]; managed?: boolean; userId?: string; area?: string; principal?: boolean }) =>
    apiRequest<{ stores: number; changed: number; assigned: number }>('/admin/gestion/lote', { method: 'POST', body: JSON.stringify(dto) }),

  /** La cuenta de Google de la agencia (calendario y reuniones). */
  googleEstado: () => apiRequest<{ configured: boolean; connected: boolean; email: string | null; redirectUri: string }>('/admin/google', { method: 'GET' }),
  googleConectar: () => apiRequest<{ authUrl: string }>('/admin/google/conectar', { method: 'POST' }),
  googleDesconectar: () => apiRequest<{ connected: boolean }>('/admin/google', { method: 'DELETE' }),

  /** Elimina la cuenta, sus tiendas y sus datos; los pagos se conservan sin cuenta. */
  deleteClient: (id: string, keepListings = false) =>
    apiRequest<{ message: string }>(`/admin/clients/${id}${keepListings ? '?keepListings=true' : ''}`, { method: 'DELETE' }),

  /** Crea o actualiza el perfil comercial del cliente */
  updateProfile: (id: string, dto: UpdateClientProfileDto) =>
    apiRequest<ClientProfile>(`/admin/clients/${id}/profile`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),

  /** Registra un pago */
  addPayment: (id: string, dto: CreatePaymentDto) =>
    apiRequest<Payment>(`/admin/clients/${id}/payments`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  /** Elimina un pago registrado por error */
  removePayment: (paymentId: string) =>
    apiRequest<{ message: string }>(`/admin/payments/${paymentId}`, { method: 'DELETE' }),

  /** Panel financiero */
  getFinanceSummary: () =>
    apiRequest<FinanceSummary>('/admin/finance/summary', { method: 'GET' }),

  /** Comprueba si una URL se puede mostrar embebida antes de guardarla */
  checkEmbeddable: (url: string) =>
    apiRequest<{
      embeddable: boolean;
      status: number | null;
      xFrameOptions: string | null;
      frameAncestors: string | null;
      reason: string | null;
    }>(`/admin/embed-check?url=${encodeURIComponent(url)}`, { method: 'GET' }),

  // ── Claves del MCP (todas, de tiendas y de plataforma) ──

  /** TODAS las claves del MCP, con su tienda y su creador. Nunca el valor de la clave. */
  mcpKeys: (filtro: { kind?: string; estado?: string; storeId?: string } = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(filtro)) if (v) q.set(k, v);
    const s = q.toString();
    return apiRequest<ClaveMcpAdmin[]>(`/admin/api-keys${s ? `?${s}` : ''}`, { method: 'GET' });
  },

  mcpPlatformPermissions: () => apiRequest<PermisosDePlataforma>('/admin/api-keys/permissions', { method: 'GET' }),

  /** Crea una clave de plataforma. Caduca obligatoriamente. La clave completa viene UNA sola vez, en `key`. */
  createPlatformKey: (cuerpo: { name: string; permissions: string[]; expiresInDays: number }) =>
    apiRequest<ClaveMcpAdmin & { key: string }>('/admin/api-keys', { method: 'POST', body: JSON.stringify(cuerpo) }),

  /** Edita cualquier clave o conexión activa: nombre, permisos, caducidad o tiendas (conexiones de asistente). */
  updateMcpKey: (id: string, cuerpo: { name?: string; permissions?: string[]; expiresInDays?: number; storeIds?: string[] }) =>
    apiRequest<ClaveMcpAdmin>(`/admin/api-keys/${id}`, { method: 'PATCH', body: JSON.stringify(cuerpo) }),

  /** Revoca cualquier clave del MCP. */
  revokeMcpKey: (id: string) => apiRequest<{ id: string; revoked: boolean }>(`/admin/api-keys/${id}`, { method: 'DELETE' }),
};

/** Una clave del MCP vista por un superadmin. */
export interface ClaveMcpAdmin {
  id: string;
  kind: 'store' | 'user' | 'platform';
  name: string;
  prefix: string;
  permissions: string[];
  /** Conexión de un asistente por OAuth: sus tiendas. */
  viaOauth?: boolean;
  stores?: { id: string; name: string | null }[];
  estado: 'activa' | 'revocada' | 'caducada';
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  store: { id: string; name: string } | null;
  createdBy: { id: string; email: string; name: string } | null;
}

export interface PermisosDePlataforma {
  permissions: { clave: string; titulo: string; ayuda: string; sensible: boolean }[];
  defaults: string[];
  maxDays: number;
  maxActive: number;
}

// ─────────────────────────────────────────────
// Reports API (cliente ve sus propias ventas)
// ─────────────────────────────────────────────

import type { ResumenDeCupones, ResumenDeEnvio } from '@/components/analytics/EnviosYCupones';

export interface SalesReport {
  range: { from: string; to: string };
  totals: { sales: number; orders: number; avgTicket: number };
  byDay: { date: string; sales: number; orders: number }[];
  byChannel: { channel: string; sales: number; orders: number; source: string }[];
  /** Desglose por cuenta del canal: una tienda puede tener varias del mismo marketplace */
  byAccount?: { connectionId: string | null; channel: string; label: string | null; sales: number; orders: number }[];
  /** Si las ventas incluyen lo que el cliente pagó por el envío */
  includeShipping?: boolean;
  /** true si esta persona no tiene «costos.ver»: el envío y los cupones vienen vacíos y no se muestran */
  costsHidden?: boolean;
  /** Cómo se pagó el envío y cuánto costó cuando el canal lo informa */
  shipping?: ResumenDeEnvio;
  /** Cupones y descuentos del canal al comprador */
  discounts?: ResumenDeCupones;
  /** Ventas por día de la semana (0 = domingo) y hora, en hora de Lima */
  heatmap?: { dow: number; hour: number; orders: number; sales: number }[];
  /** Ventas y monto por estado en el rango (sin aplicar el filtro de estado) */
  byStatus?: { status: string; orders: number; sales: number }[];
  /** Estados que se están filtrando (vacío = todos) */
  statusFilter?: string[];
  /** Canal que se está filtrando (null = todos) y todos los canales con ventas en el rango, también los personalizados */
  channelFilter?: string | null;
  availableChannels?: string[];
  /** Cuándo entró la última venta de la tienda */
  lastOrderAt?: string | null;
  sources: { marketplaces: boolean; sheets: boolean; sheetError: string | null };
}

export interface ReportConfig {
  embedUrl: string | null;
  embedTitle: string;
}

export type EstadoDeStock = 'agotado' | 'critico' | 'pronto' | 'suficiente' | 'sin_ventas';
export type OrdenDeGanadores = 'units' | 'revenue' | 'days';

export interface ProductoGanador {
  productId: string | null;
  sku: string | null;
  name: string;
  variant: string | null;
  imageUrl: string | null;
  units: number;
  revenue: number;
  orders: number;
  /** Qué parte de los ingresos del periodo representa (en %) */
  share: number;
  /** Stock en Synkro; null si el producto ya no está en el catálogo */
  stock: number | null;
  estimate: {
    estado: EstadoDeStock;
    /** Unidades por día según los últimos 30 días */
    porDia: number;
    /** En cuántos días se agota al ritmo actual (null si ya está agotado o no tiene ventas) */
    dias: number | null;
    agotaEl: string | null;
    /** Unidades a pedir para cubrir los próximos 30 días */
    sugerido: number;
    recomendacion: string;
  };
}

export interface ProductosGanadoresInforme {
  range: { from: string; to: string };
  sort: OrdenDeGanadores;
  paceWindowDays: number;
  totals: { units: number; revenue: number; products: number };
  items: ProductoGanador[];
}

export const reportsApi = {
  /** Productos más vendidos del periodo, con su stock y en cuánto tiempo se agotaría */
  getTopProducts: (from?: string, to?: string, status?: string, canal?: string) => {
    const params = new URLSearchParams({ limit: '200' });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (status) params.set('status', status);
    if (canal) params.set('canal', canal);
    return apiRequest<ProductosGanadoresInforme>(`/reports/top-products?${params}`, { method: 'GET' });
  },

  /** Descarga el reporte de analíticas (ventas del periodo y productos ganadores) en Excel o PDF */
  downloadReport: (format: 'xlsx' | 'pdf', opts: { from?: string; to?: string; status?: string; includeShipping?: boolean; sort?: OrdenDeGanadores; canal?: string }) => {
    const params = new URLSearchParams({ format });
    if (opts.from) params.set('from', opts.from);
    if (opts.to) params.set('to', opts.to);
    if (opts.status) params.set('status', opts.status);
    if (opts.includeShipping === false) params.set('includeShipping', 'false');
    if (opts.sort) params.set('sort', opts.sort);
    if (opts.canal) params.set('canal', opts.canal);
    return apiDownload(`/reports/export?${params}`, `analiticas${opts.canal ? `_${opts.canal}` : ''}_${opts.from ?? ''}_${opts.to ?? ''}.${format}`);
  },

  /** Reporte externo que el admin configuró para este usuario */
  getConfig: () => apiRequest<ReportConfig>('/reports/config', { method: 'GET' }),

  getSales: (from?: string, to?: string, status?: string, includeShipping = true, canal?: string) => {
    const params = new URLSearchParams();
    if (canal) params.set('canal', canal);
    if (!includeShipping) params.set('includeShipping', 'false');
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (status) params.set('status', status);
    const qs = params.toString();
    return apiRequest<SalesReport>(`/reports/sales${qs ? `?${qs}` : ''}`, { method: 'GET' });
  },
};
