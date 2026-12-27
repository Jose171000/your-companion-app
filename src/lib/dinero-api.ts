import { apiRequest } from './api';
import type { Fila, FrecuenciaDeFijo, TipoDeMovimiento } from './dinero-logic';

export interface Cuenta { id: string; nombre: string; saldoInicial: number; archivada: boolean; saldo: number }

export interface MesDeDinero {
  periodo: string;
  hoy: string;
  resumen: { cobrado: number; porCobrar: number; pagado: number; porPagar: number; queda: number; enOtraMoneda: number };
  cobros: Fila[];
  pagos: Fila[];
  cuentas: Cuenta[];
  categorias: Record<TipoDeMovimiento, string[]>;
  tiendas: { id: string; nombre: string; moneda: string }[];
  sinFecha: string[];
}

export interface NuevoApunte {
  kind: TipoDeMovimiento;
  concept: string;
  category: string;
  amount: number;
  date: string;
  paid: boolean;
  accountId?: string;
  frequency?: FrecuenciaDeFijo;
}
export interface NuevoCobro {
  storeId: string;
  de: 'plan' | 'proyecto' | 'suelto';
  projectId?: string;
  dueDate?: string;
  concept?: string;
  paidAt: string;
  amount: number;
  accountId?: string;
}
export interface Marca { paidAt: string; amount: number; accountId?: string }

/** `apiRequest` devuelve el error como dato: aquí se lanza para que React Query lo trate como tal. */
async function enviar<T = { message: string }>(ruta: string, method: string, cuerpo?: unknown): Promise<T> {
  const r = await apiRequest<T>(`/admin/dinero${ruta}`, { method, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) });
  if (r.error || r.data === undefined) throw new Error(r.error ?? 'No se pudo completar.');
  return r.data;
}

export const dineroApi = {
  mes: (periodo: string) => enviar<MesDeDinero>(`?periodo=${periodo}`, 'GET'),
  cobrar: (c: NuevoCobro) => enviar('/cobros', 'POST', c),
  deshacerCobro: (id: string) => enviar(`/cobros/${id}`, 'DELETE'),
  cuentaDelCobro: (id: string, accountId: string | null) => enviar(`/cobros/${id}/cuenta`, 'PATCH', { accountId }),
  anotar: (a: NuevoApunte) => enviar('/apuntes', 'POST', a),
  editarApunte: (id: string, c: { concept?: string; category?: string; amount?: number; date?: string; accountId?: string | null }) => enviar(`/apuntes/${id}`, 'PATCH', c),
  eliminarApunte: (id: string) => enviar(`/apuntes/${id}`, 'DELETE'),
  pagarApunte: (id: string, m: Marca) => enviar(`/apuntes/${id}/pagar`, 'POST', m),
  deshacerApunte: (id: string) => enviar(`/apuntes/${id}/deshacer`, 'POST'),
  pagarReferido: (paymentId: string, m: Marca) => enviar(`/referidos/${paymentId}/pagar`, 'POST', m),
  editarFijo: (id: string, c: { concept: string; category: string; amount: number }) => enviar(`/fijos/${id}`, 'PATCH', c),
  pagarFijo: (id: string, m: Marca & { dueDate: string }) => enviar(`/fijos/${id}/pagar`, 'POST', m),
  omitirFijo: (id: string, dueDate: string) => enviar(`/fijos/${id}/omitir`, 'POST', { dueDate }),
  terminarFijo: (id: string, dueDate: string) => enviar(`/fijos/${id}/terminar`, 'POST', { dueDate }),
  crearCuenta: (c: { name: string; openingBalance: number }) => enviar('/cuentas', 'POST', c),
  editarCuenta: (id: string, c: { name?: string; openingBalance?: number; archived?: boolean }) => enviar(`/cuentas/${id}`, 'PATCH', c),
};
