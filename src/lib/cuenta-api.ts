import { apiRequest, apiRequestMultipart, authApi } from './api';
import { recorteCuadrado, type Canal, type Tema } from './cuenta-logic';

export interface Preferencia { tema: Tema; campana: EstadoDeCanal; correo: EstadoDeCanal }
export interface EstadoDeCanal { activo: boolean; modo: 'si' | 'fijo' | 'no' }

export interface MiCuenta {
  nombre: string; apellido: string; correo: string; celular: string; foto: string | null;
  /** null: trabaja en la tienda de otra persona y no lleva datos de facturación. */
  empresa: { ruc: string; razonSocial: string } | null;
  preferencias: Preferencia[];
  eliminacion: {
    disponible: boolean;
    tiendas: { id: string; nombre: string; productos: number }[];
    solicitud: { estado: 'pendiente' | 'mantenida'; fecha: string; respuesta: string | null } | null;
  };
}

export interface SolicitudDeEliminacion {
  id: string; userId: string; nombre: string; correo: string; celular: string | null; motivo: string | null; fecha: string;
  tiendas: { id: string; nombre: string; productos: number; publicaciones: number; cobro: { total: number; moneda: string; fecha: string | null } | null }[];
}

const cuerpo = (x: unknown) => JSON.stringify(x);

/** Pide el perfil antes (si el acceso venció, renueva la sesión) para mandar el token de la sesión que se queda abierta. */
async function sesionActual(): Promise<string | undefined> {
  await authApi.getProfile();
  return localStorage.getItem('refresh_token') ?? undefined;
}

export const cuentaApi = {
  ver: () => apiRequest<MiCuenta>('/account', { method: 'GET' }),
  guardar: (d: { name?: string; lastName?: string; cellPhone?: string; ruc?: string; businessName?: string }) => apiRequest<MiCuenta>('/account', { method: 'PATCH', body: cuerpo(d) }),
  subirFoto: (foto: File) => {
    const form = new FormData();
    form.append('file', foto);
    return apiRequestMultipart<{ foto: string }>('/account/photo', form);
  },
  quitarFoto: () => apiRequest<{ foto: null }>('/account/photo', { method: 'DELETE' }),
  preferencia: (tema: Tema, canal: Canal, activo: boolean) => apiRequest<Preferencia[]>('/account/notifications', { method: 'PATCH', body: cuerpo({ tema, canal, activo }) }),
  cambiarClave: async (currentPassword: string, newPassword: string) =>
    apiRequest<{ message: string; sesionesCerradas?: number }>('/auth/change-password', { method: 'PATCH', body: cuerpo({ currentPassword, newPassword, refreshToken: await sesionActual() }) }),
  cerrarOtras: async () => apiRequest<{ cerradas: number }>('/auth/sessions/close-others', { method: 'POST', body: cuerpo({ refreshToken: await sesionActual() }) }),
  pedirEliminacion: (motivo: string) => apiRequest<MiCuenta>('/account/deletion-request', { method: 'POST', body: cuerpo({ confirmacion: 'ELIMINAR', motivo: motivo.trim() || undefined }) }),
  cancelarEliminacion: () => apiRequest<MiCuenta>('/account/deletion-request', { method: 'DELETE' }),
  // Superadmin
  solicitudes: () => apiRequest<SolicitudDeEliminacion[]>('/admin/deletion-requests', { method: 'GET' }),
  mantener: (id: string, respuesta: string) => apiRequest<{ message: string }>(`/admin/deletion-requests/${id}/keep`, { method: 'POST', body: cuerpo({ respuesta: respuesta.trim() || undefined }) }),
};

/** Recorta al centro y achica la foto en el navegador: el servidor solo recibe un JPG pequeño, sea cual sea el original. */
export async function prepararFoto(archivo: File): Promise<File> {
  const imagen = await createImageBitmap(archivo).catch(() => null);
  if (!imagen) throw new Error('No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.');
  const { x, y, lado } = recorteCuadrado(imagen.width, imagen.height);
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = Math.min(512, lado);
  const c = lienzo.getContext('2d')!;
  c.fillStyle = '#ffffff'; // un PNG transparente saldría negro
  c.fillRect(0, 0, lienzo.width, lienzo.height);
  c.drawImage(imagen, x, y, lado, lado, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const jpg = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.86));
  if (!jpg) throw new Error('No se pudo preparar la foto.');
  return new File([jpg], 'perfil.jpg', { type: 'image/jpeg' });
}
