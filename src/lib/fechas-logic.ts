/** Reglas de la pantalla de Fechas comerciales. Sin red ni React: se prueban con `node scripts/probar-fechas.ts`. */

import { fechaCorta } from './estrategia-logic.ts';

export type FechaComercial = 'navidad' | 'verano' | 'sanvalentin' | 'madre' | 'padre' | 'patrias' | 'cyber' | 'black';
export interface ProximaFecha { id: FechaComercial; nombre: string; mensaje: string; dia: string | null; desde: string | null; hasta: string | null }

export const MAX_MENSAJE = 60;
export const MAX_ELEGIDOS = 100;

/** «14 feb», y con el año si no es el de hoy. */
export function diaCorto(iso: string, hoy: string): string {
  const anio = iso.slice(0, 4);
  return `${fechaCorta(iso)}${anio === hoy.slice(0, 4) ? '' : ` ${anio}`}`;
}

/** Lo que dice el botón de cada fecha debajo de su nombre. */
export const cuandoCae = (f: ProximaFecha, hoy: string): string => (!f.dia ? 'Tú eliges los días' : f.id === 'verano' ? `Hasta el ${diaCorto(f.hasta!, hoy)}` : diaCorto(f.dia, hoy));

/** Lo que falta para poder poner las fotos; nulo si está todo. */
export function loQueFalta(p: { productos: number; mensaje: string; desde: string; hasta: string }, hoy: string): string | null {
  if (!p.productos) return 'Elige al menos un producto.';
  if (p.mensaje.trim().length < 3) return 'Escribe el mensaje de la imagen.';
  if (!p.desde || !p.hasta) return 'Elige desde y hasta qué día se muestran.';
  if (p.hasta < p.desde) return 'El último día no puede ser antes del primero.';
  if (p.hasta < hoy) return 'Esos días ya pasaron.';
  return null;
}

export type EstadoDeCampana = 'programada' | 'poniendo' | 'activa' | 'quitando' | 'terminada';
export const ESTADOS: Record<EstadoDeCampana, string> = { programada: 'Programada', poniendo: 'Poniendo fotos', activa: 'Puesta', quitando: 'Quitando fotos', terminada: 'Terminada' };

export function detalleDeCampana(c: { estado: EstadoDeCampana; desde: string; hasta: string; productos: number; puestas: number; omitidas: number }, hoy: string): string {
  const n = (x: number) => `${x} ${x === 1 ? 'producto' : 'productos'}`;
  const dias = `del ${diaCorto(c.desde, hoy)} al ${diaCorto(c.hasta, hoy)}`;
  if (c.estado === 'poniendo') return `${c.puestas} de ${n(c.productos)} · ${dias}`;
  return `${n(c.estado === 'activa' ? c.puestas : c.productos)} · ${dias}${c.omitidas ? ` · en ${c.omitidas} no se pudo` : ''}`;
}
