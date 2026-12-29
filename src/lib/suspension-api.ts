import { apiRequest } from './api';

/** Lo que ve quien entra a una tienda suspendida. El monto y cómo pagar solo llegan al dueño. */
export interface PagoPendiente {
  tienda: string;
  suspendida: boolean;
  esDueno: boolean;
  vencio?: string | null;
  monto?: string | null;
  instrucciones?: string | null;
}

export type TipoDeRegistro = 'antes' | 'hoy' | 'atraso' | 'ultimo' | 'suspender' | 'reactivada' | 'activada' | 'desactivada' | 'prorroga'
  | 'pago' | 'rechazo' | 'retirada' | 'en_revision' | 'sin_mp';

export interface TiendaConPlazo {
  id: string;
  nombre: string;
  autoSuspend: boolean;
  vence: string | null;
  /** Último día para pagar antes de la suspensión. */
  limite: string | null;
  prorroga: string | null;
  suspendida: boolean;
  fueraDePlazo: boolean;
  /** Su tarjeta en Mercado Pago; nulo si paga de otra forma. */
  tarjeta?: 'activa' | 'pausada' | 'retirada' | null;
}

export const TARJETA = { activa: 'se cobra a su tarjeta', pausada: 'cobro automático en pausa', retirada: 'quitó su tarjeta' } as const;

export interface RegistroDeSuspension {
  id: string;
  kind: TipoDeRegistro;
  day: string;
  detail: string | null;
  simulated: boolean;
  sent: boolean;
  tienda: string;
  quien: string | null;
}

export interface AjustesDeSuspension { active: boolean; instructions: string | null }
export interface PanelDeSuspension extends AjustesDeSuspension { hoy: string; tiendas: TiendaConPlazo[]; registro: RegistroDeSuspension[] }

export const QUE_PASO: Record<TipoDeRegistro, [real: string, simulado: string]> = {
  antes: ['Aviso 5 días antes', 'Se avisaría 5 días antes'],
  hoy: ['Aviso del vencimiento', 'Se avisaría el día del vencimiento'],
  atraso: ['Aviso de pago atrasado', 'Se avisaría el atraso'],
  ultimo: ['Último aviso', 'Se mandaría el último aviso'],
  suspender: ['Suspendida', 'Se suspendería'],
  reactivada: ['Reactivada', 'Reactivada'],
  activada: ['Incluida en la suspensión', 'Incluida en la suspensión'],
  desactivada: ['Sacada de la suspensión', 'Sacada de la suspensión'],
  prorroga: ['Prórroga', 'Prórroga'],
  pago: ['Pago recibido', 'Pago recibido'],
  rechazo: ['Aviso de cobro rechazado', 'Se avisaría el cobro rechazado'],
  retirada: ['Aviso de tarjeta retirada', 'Se avisaría que quitó su tarjeta'],
  en_revision: ['No se suspendió todavía', 'No se suspendería todavía'],
  sin_mp: ['No se suspendió: no se pudo confirmar su pago', 'No se suspendería: no se pudo confirmar su pago'],
};

export type EstadoDePlazo = { texto: string; tono: 'neutro' | 'bien' | 'aviso' | 'mal' };

export function estadoDePlazo(t: TiendaConPlazo, hoy: string, activo: boolean): EstadoDePlazo {
  if (!t.autoSuspend) return { texto: 'No se suspende', tono: 'neutro' };
  if (!t.vence) return { texto: 'Sin fecha de cobro', tono: 'aviso' };
  if (t.suspendida) return { texto: 'Suspendida', tono: 'mal' };
  if (t.fueraDePlazo) return { texto: activo ? 'Por suspender' : 'Se suspendería', tono: 'mal' };
  if (t.vence < hoy) return { texto: 'Pago atrasado', tono: 'aviso' };
  return { texto: 'Al día', tono: 'bien' };
}

const enviar = <T>(ruta: string, method: string, cuerpo?: unknown) =>
  apiRequest<T>(ruta, { method, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) });

async function exigir<T>(p: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await p;
  if (r.error || r.data === undefined) throw new Error(r.error ?? 'No se pudo completar.');
  return r.data;
}

export const suspensionApi = {
  pagoPendiente: (storeId: string) => exigir(enviar<PagoPendiente>(`/stores/${storeId}/pago-pendiente`, 'GET')),
  panel: () => exigir(enviar<PanelDeSuspension>('/admin/suspension', 'GET')),
  ajustes: (a: Partial<{ active: boolean; instructions: string }>) => exigir(enviar<AjustesDeSuspension>('/admin/suspension/ajustes', 'PATCH', a)),
  tienda: (id: string, c: { autoSuspend?: boolean; graceUntil?: string | null }) => exigir(enviar<{ id: string }>(`/admin/suspension/tiendas/${id}`, 'PATCH', c)),
};
