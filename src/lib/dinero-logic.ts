/** Reglas de la pantalla «Control de dinero», sin React ni red: se prueban con `node scripts/probar-dinero.ts`. */

export type TipoDeMovimiento = 'ingreso' | 'gasto';
export type FrecuenciaDeFijo = 'mensual' | 'trimestral' | 'anual';

export interface Fila {
  clave: string;
  origen: 'plan' | 'proyecto' | 'pago' | 'apunte' | 'fijo' | 'referido';
  id: string;
  storeId: string | null;
  recurringId: string | null;
  nombre: string;
  categoria: string;
  monto: number;
  moneda: string;
  estimado: boolean;
  vence: string | null;
  hecho: boolean;
  pagadoEl: string | null;
  cuentaId: string | null;
  marcable: boolean;
  atrasado: boolean;
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Hoy en Perú (UTC-5), sin depender del reloj del equipo. */
export const hoyEnLima = (ahora = new Date()) => new Date(ahora.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);

export function moverPeriodo(periodo: string, meses: number): string {
  const [a, m] = periodo.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + meses, 1)).toISOString().slice(0, 7);
}

export function nombreDePeriodo(periodo: string): string {
  const [a, m] = periodo.split('-');
  return `${MESES[Number(m) - 1]} ${a}`;
}

/** «5 dic» o, si es de otro año que el que se está viendo, «5 dic 2025». */
export function diaCorto(dia: string, periodo?: string): string {
  const [a, m, d] = dia.slice(0, 10).split('-');
  const texto = `${Number(d)} ${MESES[Number(m) - 1].slice(0, 3).toLowerCase()}`;
  return periodo && a === periodo.slice(0, 4) ? texto : `${texto} ${a}`;
}

export function dinero(n: number, moneda = 'PEN'): string {
  const texto = Math.abs(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? '− ' : ''}${moneda === 'USD' ? '$' : moneda === 'PEN' ? 'S/' : moneda} ${texto}`;
}

/** Lo que alguien escribe como importe: admite «1,250.50» y «99,90». Nulo si no es un importe válido. */
export function leerImporte(texto: string, negativo = false): number | null {
  let t = texto.replace(/[\sS/$]/gi, '');
  if (/^-?\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return negativo || n > 0 ? n : null;
}

/** La línea pequeña de cada fila: qué es y cuándo toca o cuándo se movió. */
export function detalleDeFila(f: Fila, periodo: string, tipo: TipoDeMovimiento): string {
  const partes = [f.categoria];
  if (f.hecho) partes.push(`${tipo === 'gasto' ? 'pagado' : 'cobrado'} el ${diaCorto(f.pagadoEl!, periodo)}`);
  else if (f.vence) partes.push(`${f.atrasado ? 'venció' : 'vence'} el ${diaCorto(f.vence, periodo)}`);
  if (f.recurringId) partes.push('fijo');
  if (f.estimado && !f.hecho) partes.push(f.monto > 0 ? 'estimado con lo vendido hasta hoy' : 'según lo que venda');
  return partes.join(' · ');
}

export interface Movimiento extends Fila { tipo: TipoDeMovimiento }

/** Lo que de verdad se movió en el mes, lo último primero. */
export function movimientosDe(cobros: Fila[], pagos: Fila[]): Movimiento[] {
  return [
    ...cobros.filter((f) => f.hecho).map((f) => ({ ...f, tipo: 'ingreso' as const })),
    ...pagos.filter((f) => f.hecho).map((f) => ({ ...f, tipo: 'gasto' as const })),
  ].sort((a, b) => b.pagadoEl!.localeCompare(a.pagadoEl!));
}
