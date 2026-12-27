import { apiRequest } from './api';
import type { FotoIa, Toma } from './fotos-ia-logic';

export interface VistaDeFotosIa {
  tomas: Toma[]; sugeridas: string[]; tope: { usadas: number; max: number };
  /** Las fotos reales de las que parte la IA. */
  base: string[];
  publicado: boolean; variantesIguales: number; libres: number; fotos: FotoIa[];
}
const enviar = <T>(ruta: string, cuerpo: unknown) => apiRequest<T>(ruta, { method: 'POST', body: JSON.stringify(cuerpo) });

export const fotosIaApi = {
  ver: (productId: string) => apiRequest<VistaDeFotosIa>(`/ai-photos?productId=${productId}`, { method: 'GET' }),
  pedir: (p: { productId: string; tomas: string[]; nota?: string }) => enviar<{ pedidas: number }>('/ai-photos', p),
  usar: (p: { productId: string; ids: string[]; principal: string | null; conVariantes: boolean; enviar: boolean }) =>
    enviar<{ agregadas: number; productos: number; enviadoA: string[]; avisos: string[] }>('/ai-photos/use', p),
  descartar: (id: string) => apiRequest<{ ok: true }>(`/ai-photos/${id}`, { method: 'DELETE' }),
};
