import { apiRequest } from './api';
import { consultaDeActividad, FiltroDeActividad } from './activity-admin-api';
import type { MensajeDelChat } from './synkrito-logic';

/** Lo que las personas hablan con Synkrito (Superadmin › Actividad). Solo superadmin; el servidor lo vuelve a exigir. */
export interface ConversacionEnLista {
  id: string;
  titulo: string;
  userId: string;
  nombre: string;
  correo: string | null;
  tienda: string;
  preguntas: number;
  empezo: string;
  actualizada: string;
}

export interface HistorialDeSynkrito {
  total: number;
  pagina: number;
  porPagina: number;
  personas: { userId: string; nombre: string; correo: string | null; conversaciones: number; preguntas: number; ultima: string }[];
  conversaciones: ConversacionEnLista[];
}

export interface ConversacionCompleta extends Omit<ConversacionEnLista, 'preguntas'> {
  mensajes: (MensajeDelChat & { cuando: string })[];
}

export interface ResumenDeSynkrito {
  resumen: string;
  temas: { tema: string; veces: number; ejemplo: string }[];
  sinResolver: string[];
  sugerencias: string[];
  porPersona: { userId: string; resumen: string }[];
  /** Conversaciones del periodo y cuántas cupieron en el resumen. */
  conversaciones: number;
  incluidas: number;
  personas: { userId: string; nombre: string }[];
}

export const historialSynkritoApi = {
  listar: (f: FiltroDeActividad, buscar: string, pagina: number) =>
    apiRequest<HistorialDeSynkrito>(`/admin/synkrito/conversaciones?${consultaDeActividad(f, { pagina: String(pagina), ...(buscar ? { buscar } : {}) })}`, { method: 'GET' }),
  ver: (id: string) => apiRequest<ConversacionCompleta>(`/admin/synkrito/conversaciones/${id}`, { method: 'GET' }),
  resumir: (f: FiltroDeActividad) => apiRequest<ResumenDeSynkrito>(`/admin/synkrito/resumen?${consultaDeActividad(f)}`, { method: 'POST' }),
};
