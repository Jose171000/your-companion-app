import { apiRequest } from './api';
import type { PermisoDeAgencia, PermisoDelicado } from './mcp-permisos';
import type { Permiso, PermisoDelCatalogo, RolDeFabrica } from './store-permissions';

export type StoreRole = 'owner' | 'editor' | 'viewer';

export interface StoreSummary {
  id: string;
  name: string;
  role: StoreRole;
  /** Lo que puede hacer en esta tienda. Las versiones anteriores del servidor no lo mandan: se usan los de su rol. */
  permissions?: Permiso[];
  /** «Editor», «Lector», «Dueño» o el nombre de su rol personalizado. */
  roleName?: string;
  customRoleId?: string | null;
  publicEnabled: boolean;
  /** Suspendida por falta de pago: solo se ve la pantalla de pago pendiente. */
  suspendida?: boolean;
  /** La agencia gestiona esta tienda. */
  managed?: boolean;
  /** Quien la ve es responsable de la agencia en ella. */
  responsable?: boolean;
}

export interface StoreMemberInfo {
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  role: StoreRole;
  /** El nombre que se muestra: «Editor», «Lector», «Dueño» o el de su rol personalizado. */
  roleName?: string;
  customRoleId?: string | null;
}

export interface StoreInvitationInfo {
  id: string;
  email: string;
  role: 'editor' | 'viewer';
  roleName?: string;
  customRoleId?: string | null;
  expiresAt: string;
  expired: boolean;
}

/** Lo que cualquiera ve con el enlace público de una tienda (sin sesión). */
export interface PublicStoreSummary {
  name: string;
  channels: string[];
  publications: number;
  byStatus: Record<string, number>;
  averageQuality: number | null;
}

export interface StoreList {
  stores: StoreSummary[];
  /** false en las cuentas creadas por invitación */
  canCreateStores: boolean;
}

export interface InvitationInfo {
  storeName: string;
  role: 'editor' | 'viewer';
  roleName?: string;
  inviterName: string | null;
  email: string;
  expiresAt: string;
}

export const ROLE_LABELS: Record<StoreRole, string> = {
  owner: 'Dueño',
  editor: 'Editor',
  viewer: 'Lector',
};

/** A qué rol pasa una persona: uno de fábrica o un rol personalizado de la tienda (exactamente uno). */
export type AsignacionDeRol = { role: 'editor' | 'viewer' } | { customRoleId: string };

/** Un cambio hecho por un asistente a través del MCP. */
export interface CambioMcp {
  id: string;
  keyId: string;
  keyName: string;
  tool: string;
  resumen: { name?: string; sku?: string; parentSku?: string; id?: string; variantes?: number; campos?: string[]; productos?: number };
  estado: 'pendiente' | 'hecho' | 'error';
  mensaje: string | null;
  createdAt: string;
}

/** Una clave de acceso al MCP de la tienda. Nunca trae la clave completa (solo al crearla). */
export interface ClaveMcp {
  id: string;
  /** 'user': conexión de un asistente (OAuth), de una persona y varias tiendas. */
  kind?: 'store' | 'user';
  viaOauth?: boolean;
  storeIds?: string[];
  createdBy?: { id: string; email: string; name: string } | null;
  name: string;
  prefix: string;
  permissions: Permiso[];
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface TiendaDeConexion {
  id: string;
  name: string;
  role: string;
  permissions: Permiso[];
  /** El dueño siempre; un miembro, solo si el dueño dejó encendido el interruptor de asistentes del equipo. */
  puedeConectar: boolean;
}

export interface ConexionesMcp {
  connections: (ClaveMcp & { stores: { id: string; name: string | null }[] })[];
  stores: TiendaDeConexion[];
  /** Los permisos de agencia que esta persona puede dar; vacío si no es superadmin. */
  agencyPermissions?: PermisoDeAgencia[];
  /** Aprobar y borrar: los que su rol le permite dar. Un servidor anterior no lo manda. */
  delicatePermissions?: PermisoDelicado[];
}

export interface InfoDeAutorizacion {
  client: { name: string; redirectHost: string };
  stores: { id: string; name: string; role: string; canConnect: boolean; permissions: Permiso[] }[];
  /** `agency`: solo para un superadmin; se enseñan aparte y sin marcar. */
  permissions: { all: Permiso[]; defaults: Permiso[]; agency?: PermisoDeAgencia[] };
}

/** Lo que el servidor manda en `GET /stores/permissions/catalog`. */
export interface CatalogoDeRoles {
  permisos: PermisoDelCatalogo[];
  fabrica: RolDeFabrica[];
  maximoDeRoles: number;
}

export interface RolPersonalizado {
  id: string;
  name: string;
  permissions: Permiso[];
  /** Cuántas personas lo tienen y cuántas invitaciones pendientes. */
  people: number;
  invitations: number;
  createdAt: string;
}

export interface RolesDeLaTienda extends CatalogoDeRoles {
  personalizados: RolPersonalizado[];
}

/** Lo que devuelve crear o editar un rol: además, qué permisos se agregaron solos por depender de otros. */
export type RolGuardado = RolPersonalizado & { addedAutomatically: Permiso[] };

/** El nombre de un rol para mostrarlo: el que manda el servidor, o el de fábrica. */
export const nombreDeRol = (x: { role: StoreRole; roleName?: string }) => x.roleName ?? ROLE_LABELS[x.role];

export const storesApi = {
  /** Tiendas a las que el usuario tiene acceso */
  list: () => apiRequest<StoreList>('/stores', { method: 'GET' }),

  /** Con ownerId (solo superadmin) la tienda se crea a nombre de un cliente. */
  create: (name: string, ownerId?: string) =>
    apiRequest<{ id: string; name: string; role: StoreRole }>('/stores', {
      method: 'POST',
      body: JSON.stringify({ name, ...(ownerId ? { ownerId } : {}) }),
    }),

  rename: (storeId: string, name: string) =>
    apiRequest<{ id: string; name: string }>(`/stores/${storeId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),

  members: (storeId: string) =>
    apiRequest<StoreMemberInfo[]>(`/stores/${storeId}/members`, { method: 'GET' }),

  changeRole: (storeId: string, userId: string, asignacion: AsignacionDeRol) =>
    apiRequest<{ userId: string; role: string; roleName: string }>(`/stores/${storeId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(asignacion),
    }),

  /** Solo superadmin: otro miembro pasa a ser el dueño; el anterior queda como Editor. */
  changeOwner: (storeId: string, userId: string) =>
    apiRequest<{ ownerId: string; resumen: { productos: number; productosRepetidos: number; canales: number; pedidos: number } }>(
      `/stores/${storeId}/owner`,
      { method: 'POST', body: JSON.stringify({ userId }) },
    ),

  removeMember: (storeId: string, userId: string) =>
    apiRequest<{ removed: boolean }>(`/stores/${storeId}/members/${userId}`, { method: 'DELETE' }),

  invitations: (storeId: string) =>
    apiRequest<StoreInvitationInfo[]>(`/stores/${storeId}/invitations`, { method: 'GET' }),

  invite: (storeId: string, email: string, asignacion: AsignacionDeRol) =>
    apiRequest<{ email: string; role: string; roleName: string; expiresAt: string; emailSent: boolean; acceptUrl: string }>(
      `/stores/${storeId}/invitations`,
      { method: 'POST', body: JSON.stringify({ email, ...asignacion }) },
    ),

  revokeInvitation: (storeId: string, invitationId: string) =>
    apiRequest<{ revoked: boolean }>(`/stores/${storeId}/invitations/${invitationId}`, { method: 'DELETE' }),

  acceptInvitation: (token: string) =>
    apiRequest<{ storeId: string; name: string; role: StoreRole; roleName?: string }>('/stores/invitations/accept', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  // ── Roles personalizados (solo el dueño) ──────────────────────────────

  /** Permisos y roles de fábrica: no depende de la tienda. */
  catalog: () => apiRequest<CatalogoDeRoles>('/stores/permissions/catalog', { method: 'GET' }),

  roles: (storeId: string) => apiRequest<RolesDeLaTienda>(`/stores/${storeId}/roles`, { method: 'GET' }),

  createRole: (storeId: string, name: string, permissions: Permiso[]) =>
    apiRequest<RolGuardado>(`/stores/${storeId}/roles`, { method: 'POST', body: JSON.stringify({ name, permissions }) }),

  updateRole: (storeId: string, roleId: string, cambios: { name?: string; permissions?: Permiso[] }) =>
    apiRequest<RolGuardado>(`/stores/${storeId}/roles/${roleId}`, { method: 'PATCH', body: JSON.stringify(cambios) }),

  deleteRole: (storeId: string, roleId: string) =>
    apiRequest<{ removed: boolean }>(`/stores/${storeId}/roles/${roleId}`, { method: 'DELETE' }),

  /** Permisos que puede llevar una clave del MCP. */
  mcpPermissions: () => apiRequest<{ permissions: Permiso[] }>('/stores/mcp/permissions', { method: 'GET' }),

  apiKeys: (storeId: string) => apiRequest<ClaveMcp[]>(`/stores/${storeId}/api-keys`, { method: 'GET' }),

  /** Los últimos cambios hechos por asistentes en la tienda (solo el dueño). */
  mcpChanges: (storeId: string) => apiRequest<CambioMcp[]>(`/stores/${storeId}/mcp-changes`, { method: 'GET' }),

  /** La clave completa viene UNA sola vez, en `key`. */
  createApiKey: (storeId: string, cuerpo: { name: string; permissions: Permiso[]; expiresInDays?: number }) =>
    apiRequest<ClaveMcp & { key: string }>(`/stores/${storeId}/api-keys`, { method: 'POST', body: JSON.stringify(cuerpo) }),

  updateApiKey: (storeId: string, id: string, cuerpo: { name?: string; permissions?: Permiso[] }) =>
    apiRequest<ClaveMcp>(`/stores/${storeId}/api-keys/${id}`, { method: 'PATCH', body: JSON.stringify(cuerpo) }),

  /** ¿El equipo puede conectar asistentes de IA a esta tienda? (solo el dueño) */
  mcpTeam: (storeId: string) => apiRequest<{ mcpEquipo: boolean }>(`/stores/${storeId}/mcp-team`, { method: 'GET' }),
  setMcpTeam: (storeId: string, enabled: boolean) =>
    apiRequest<{ id: string; mcpEquipo: boolean }>(`/stores/${storeId}/mcp-team`, { method: 'PATCH', body: JSON.stringify({ enabled }) }),

  /** Mis conexiones de asistentes (una por asistente, con varias tiendas) y las tiendas que podría añadirles. */
  myMcpConnections: () => apiRequest<ConexionesMcp>('/mcp-connections', { method: 'GET' }),
  updateMcpConnection: (id: string, cuerpo: { name?: string; permissions?: (Permiso | PermisoDeAgencia)[]; storeIds?: string[] }) =>
    apiRequest<ClaveMcp>(`/mcp-connections/${id}`, { method: 'PATCH', body: JSON.stringify(cuerpo) }),
  revokeMcpConnection: (id: string) => apiRequest<{ id: string; revoked: boolean }>(`/mcp-connections/${id}`, { method: 'DELETE' }),

  /** Pantalla de permiso de un asistente (OAuth): lo que pide y las tiendas disponibles. */
  oauthInfo: (solicitud: Record<string, string>) =>
    apiRequest<InfoDeAutorizacion>(`/oauth/authorize/info?${new URLSearchParams(solicitud)}`, { method: 'GET' }),
  oauthApprove: (solicitud: Record<string, string>, eleccion: { storeIds: string[]; permissions: (Permiso | PermisoDeAgencia)[] }) =>
    apiRequest<{ redirectUrl: string }>('/oauth/authorize/approve', { method: 'POST', body: JSON.stringify({ ...solicitud, ...eleccion }) }),
  oauthDeny: (solicitud: Record<string, string>) =>
    apiRequest<{ redirectUrl: string }>('/oauth/authorize/deny', { method: 'POST', body: JSON.stringify(solicitud) }),

  revokeApiKey: (storeId: string, id: string) =>
    apiRequest<{ id: string; revoked: boolean; removedFromStore?: boolean }>(`/stores/${storeId}/api-keys/${id}`, { method: 'DELETE' }),

  /** Activa, apaga o regenera el enlace público de la tienda */
  setPublicLink: (storeId: string, enabled: boolean, regenerate = false) =>
    apiRequest<{ publicEnabled: boolean; url: string | null }>(`/stores/${storeId}/public-link`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled, regenerate }),
    }),

  /** A qué tienda lo invitan, con qué rol, quién y con qué correo (no requiere sesión; el código es el secreto) */
  invitationInfo: (token: string) =>
    apiRequest<InvitationInfo>(`/public/stores/invitations/${encodeURIComponent(token)}`, { method: 'GET' }),

  /** Información general pública de una tienda por su enlace (no requiere sesión) */
  publicSummary: (token: string) =>
    apiRequest<PublicStoreSummary>(`/public/stores/${encodeURIComponent(token)}`, { method: 'GET' }),
};
