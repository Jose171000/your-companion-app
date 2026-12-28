import type { AgencyClient } from './dashboard-api';

export type FiltroDeCartera = 'todas' | 'vencidas' | 'hoy' | 'semana' | 'sin-plan';

export const FILTROS: { id: FiltroDeCartera; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'vencidas', label: 'Vencidas' },
  { id: 'hoy', label: 'Vencen hoy' },
  { id: 'semana', label: 'Esta semana' },
  { id: 'sin-plan', label: 'Sin plan' },
];

type Cliente = Pick<AgencyClient, 'nombre' | 'dueno'> & { plan: Pick<AgencyClient['plan'], 'modelo' | 'estadoPago' | 'diasParaPago'> };

/** «Esta semana» son los próximos 7 días, con hoy: lo mismo que «Por cobrar en 7 días». */
export function entraEn(filtro: FiltroDeCartera, { plan }: Cliente): boolean {
  const conPlan = plan.modelo !== 'ninguno';
  switch (filtro) {
    case 'todas': return true;
    case 'sin-plan': return !conPlan;
    case 'vencidas': return conPlan && plan.estadoPago === 'vencido';
    case 'hoy': return conPlan && plan.estadoPago === 'vence_hoy';
    case 'semana': return conPlan && plan.diasParaPago != null && plan.diasParaPago >= 0 && plan.diasParaPago <= 7;
  }
}

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filtrarCartera<T extends Cliente>(clientes: T[], filtro: FiltroDeCartera, busca: string): T[] {
  const q = llano(busca.trim());
  return clientes.filter((c) => entraEn(filtro, c) && (!q || llano(`${c.nombre} ${c.dueno}`).includes(q)));
}

export function inicialesDeTienda(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  const letras = palabras.length > 1 ? palabras[0][0] + palabras[1][0] : (palabras[0] ?? '?').slice(0, 2);
  return letras.toUpperCase();
}

/** El aviso de cobro a medio escribir: la persona lo revisa antes de enviarlo. */
export function avisoDeCobro(storeId: string, estado: AgencyClient['plan']['estadoPago']) {
  const frase = estado === 'vencido' ? 'venció el {fecha_cobro}' : estado === 'vence_hoy' ? 'vence hoy, {fecha_cobro}' : 'vence el {fecha_cobro}';
  return {
    kind: 'cobranza' as const,
    storeIds: [storeId],
    title: estado === 'vencido' ? 'Tienes un cobro pendiente' : 'Se acerca tu fecha de cobro',
    body: `Hola {cliente}, tu cobro de {monto} ${frase}. Si ya lo pagaste, envíanos tu comprobante para registrarlo.`,
  };
}
