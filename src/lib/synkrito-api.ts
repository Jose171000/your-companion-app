import { apiRequest } from './api';
import type { BotonDeSynkrito, MensajeDelChat } from './synkrito-logic';
import { paraEnviar } from './synkrito-logic';

export const synkritoApi = {
  /** La tienda va explícita: es la de la conversación, aunque la persona cambie de tienda mientras espera. */
  preguntar: (storeId: string, mensajes: readonly MensajeDelChat[], pantalla: string) =>
    apiRequest<{ texto: string; botones: BotonDeSynkrito[] }>('/synkrito/mensajes', {
      method: 'POST',
      headers: { 'X-Store-Id': storeId },
      body: JSON.stringify({ mensajes: paraEnviar(mensajes), pantalla }),
    }),
};
