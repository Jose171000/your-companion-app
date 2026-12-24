import { apiRequest, apiRequestMultipart } from './api';
import type { BotonDeSynkrito, MensajeDelChat, PropuestaDeSynkrito } from './synkrito-logic';
import { paraEnviar } from './synkrito-logic';

export const synkritoApi = {
  /** La tienda va explícita: es la de la conversación, aunque la persona cambie de tienda mientras espera. */
  preguntar: (storeId: string, mensajes: readonly MensajeDelChat[], pantalla: string) =>
    apiRequest<{ texto: string; botones: BotonDeSynkrito[]; propuestas: Omit<PropuestaDeSynkrito, 'estado'>[] }>('/synkrito/mensajes', {
      method: 'POST',
      headers: { 'X-Store-Id': storeId },
      body: JSON.stringify({ mensajes: paraEnviar(mensajes), pantalla }),
    }),

  /** El clic de la persona. Cada propuesta sirve una sola vez. */
  confirmar: (storeId: string, id: string) =>
    apiRequest<{ bien: boolean; texto: string; botones: BotonDeSynkrito[] }>(`/synkrito/propuestas/${id}/confirmar`, { method: 'POST', headers: { 'X-Store-Id': storeId } }),

  subirFotos: (storeId: string, archivos: File[]) => {
    const form = new FormData();
    archivos.forEach((f) => form.append('files', f));
    return apiRequestMultipart<{ fotos: string[] }>('/synkrito/fotos', form, 'POST', { 'X-Store-Id': storeId });
  },
};
