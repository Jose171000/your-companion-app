import { apiRequest } from './api';
import type { Marca } from './linea-logic';
import type { EstadoDeCampana, FechaComercial, ProximaFecha } from './fechas-logic';

export interface Campana {
  id: string; fecha: FechaComercial; nombre: string; mensaje: string; desde: string; hasta: string; enviar: boolean;
  estado: EstadoDeCampana; productos: number; puestas: number; omitidas: number;
  /** Por qué no se pudo en alguno. */
  aviso: string | null;
}
export interface VerArte { fecha: FechaComercial; mensaje: string; productId: string; formato: 'foto' | 'redes'; completa?: boolean; marca?: Marca | null }
export interface NuevaCampana { fecha: FechaComercial; mensaje: string; productIds: string[]; conVariantes: boolean; desde: string; hasta: string; enviar: boolean; marca?: Marca | null }

const enviar = <T>(ruta: string, cuerpo: unknown = {}) => apiRequest<T>(ruta, { method: 'POST', body: JSON.stringify(cuerpo) });

export const fechasApi = {
  ver: () => apiRequest<{ hoy: string; fechas: ProximaFecha[]; campanas: Campana[] }>('/commercial-dates', { method: 'GET' }),
  arte: (p: VerArte) => enviar<{ imagen: string }>('/commercial-dates/preview', p),
  crear: (c: NuevaCampana) => enviar<{ id: string; productos: number; empieza: boolean }>('/commercial-dates', c),
  terminar: (id: string) => apiRequest<{ ok: true }>(`/commercial-dates/${id}/finish`, { method: 'POST' }),
};
