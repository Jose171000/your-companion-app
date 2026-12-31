import { apiRequest, apiRequestMultipart } from './api';
import type { Borrador, Colores, Logo } from './linea-logic';

export interface Linea extends Borrador {
  logos: Logo[];
  guardada: boolean;
  opciones: { letras: { id: string; nombre: string }[]; tonos: { id: string; nombre: string }[] };
}
export type Propuesta = Omit<Borrador, 'fotos'> & { coloresDelLogo: boolean };
export type Muestra = { antes?: string; foto: string; redes: string; producto: string } | { sinProducto: true };

export const lineaApi = {
  ver: () => apiRequest<Linea>('/brand', { method: 'GET' }),
  guardar: (b: Borrador) => apiRequest<Linea>('/brand', { method: 'PUT', body: JSON.stringify(b) }),
  subirLogo: (archivo: File, uso: Logo['uso'], nombre?: string) => {
    const form = new FormData();
    form.append('uso', uso);
    if (nombre) form.append('nombre', nombre);
    form.append('file', archivo);
    return apiRequestMultipart<Linea>('/brand/logos', form);
  },
  quitarLogo: (id: string) => apiRequest<Linea>(`/brand/logos/${id}`, { method: 'DELETE' }),
  muestra: (p: { colores: Colores; letra: string | null; sello: string | null }) => apiRequest<Muestra>('/brand/preview', { method: 'POST', body: JSON.stringify(p) }),
  proponer: () => apiRequest<Propuesta>('/brand/propose', { method: 'POST' }),
};

export const datosDe = <T,>(r: { data?: T; error?: string }): T => {
  if (r.error || r.data === undefined) throw new Error(r.error ?? 'No se pudo completar');
  return r.data as T;
};
