// Lógica de la sección «Estrategia», sin React, para poder probarla (node scripts/probar-estrategia.ts).
import type { EstadoDeTarea, Tarea } from './estrategia-api';

export const COLUMNAS: { estado: EstadoDeTarea; agencia: string; cliente: string }[] = [
  { estado: 'por_hacer', agencia: 'Por hacer', cliente: 'Por hacer' },
  { estado: 'en_curso', agencia: 'En curso', cliente: 'En curso' },
  { estado: 'revision_cliente', agencia: 'Revisión del cliente', cliente: 'Esperan tu revisión' },
  { estado: 'listo', agencia: 'Listo', cliente: 'Listo' },
];

/** Lo vencido primero, luego por fecha (sin fecha al final). Lo listo, lo más reciente tal como llega. */
export function ordenar(tareas: readonly Tarea[], estado: EstadoDeTarea): Tarea[] {
  const suyas = tareas.filter((t) => t.status === estado);
  if (estado === 'listo') return suyas;
  return [...suyas].sort((a, b) => Number(b.vencida) - Number(a.vencida) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
}

/** De quién es el pendiente, dicho para quien lo lee. */
export function deQuien(t: Pick<Tarea, 'side' | 'assigneeName'>, agencia: boolean): string {
  if (t.side === 'cliente') return t.assigneeName ?? (agencia ? 'Cliente' : 'Tu equipo');
  return t.assigneeName ?? 'Synkro';
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
/** «2026-12-05» → «5 dic», sin pasar por fechas con zona horaria (que podrían correr el día). */
export function fechaCorta(iso: string): string {
  const [, mes, dia] = iso.split('-').map(Number);
  return `${dia} ${MESES[mes - 1]}`;
}
