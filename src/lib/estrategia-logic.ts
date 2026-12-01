// Lógica de la sección «Estrategia», sin React, para poder probarla (node scripts/probar-estrategia.ts).
import type { CuentaDelPortafolio, EstadoDeTarea, Tarea, TiendaDeCuenta } from './estrategia-api';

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

/** Las horas se muestran siempre en la de Lima, esté donde esté quien mira. */
const LIMA = 'America/Lima';
export const horaDeLima = (iso: string) => new Intl.DateTimeFormat('es-PE', { timeZone: LIMA, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const claveDeDia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: LIMA }).format(new Date(iso));
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const tituloDeDia = (clave: string) => {
  const [a, m, d] = clave.split('-').map(Number);
  return `${DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]} ${fechaCorta(clave)}`;
};
export const fechaYHora = (iso: string) => `${tituloDeDia(claveDeDia(iso))}, ${horaDeLima(iso)}`;

/** Agrupa los huecos libres por día de Lima, en el orden en que llegan. */
export function diasDeHorarios(horarios: readonly string[]): { clave: string; titulo: string; horas: string[] }[] {
  const dias = new Map<string, string[]>();
  for (const h of horarios) {
    const c = claveDeDia(h);
    dias.set(c, [...(dias.get(c) ?? []), h]);
  }
  return [...dias.entries()].map(([clave, horas]) => ({ clave, titulo: tituloDeDia(clave), horas }));
}

const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
/** «2026-12-01» → «Diciembre 2026». */
export const tituloDeMes = (clave: string) => `${MESES_LARGOS[Number(clave.slice(5, 7)) - 1]} ${clave.slice(0, 4)}`;

/**
 * Las semanas completas (de lunes a domingo) que van del primer al último día con huecos. Cada casilla dice si ese día se puede
 * elegir. Son fechas sueltas, sin zona horaria: la cuenta se hace en UTC para que no se corran.
 */
export function semanasDe(claves: readonly string[]): { clave: string; numero: number; disponible: boolean }[][] {
  if (!claves.length) return [];
  const DIA = 24 * 3600 * 1000;
  const aTiempo = (c: string) => Date.parse(`${c}T00:00:00Z`);
  const lunesDe = (t: number) => t - ((new Date(t).getUTCDay() + 6) % 7) * DIA;
  const ordenadas = [...claves].sort();
  const libres = new Set(claves);
  const semanas = [];
  for (let lunes = lunesDe(aTiempo(ordenadas[0])); lunes <= aTiempo(ordenadas[ordenadas.length - 1]); lunes += 7 * DIA) {
    semanas.push(Array.from({ length: 7 }, (_, i) => {
      const clave = new Date(lunes + i * DIA).toISOString().slice(0, 10);
      return { clave, numero: Number(clave.slice(8)), disponible: libres.has(clave) };
    }));
  }
  return semanas;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
/** «2026-12-05» → «5 dic», sin pasar por fechas con zona horaria (que podrían correr el día). */
export function fechaCorta(iso: string): string {
  const [, mes, dia] = iso.split('-').map(Number);
  return `${dia} ${MESES[mes - 1]}`;
}

export type PestanaDeEstrategia = 'objetivos' | 'proyectos' | 'reuniones' | 'solicitudes';
export const PESTANAS_DE_TIENDA: { id: PestanaDeEstrategia; titulo: string; soloGestionada: boolean }[] = [
  { id: 'objetivos', titulo: 'Objetivos', soloGestionada: true },
  { id: 'proyectos', titulo: 'Proyectos', soloGestionada: true },
  { id: 'reuniones', titulo: 'Reuniones', soloGestionada: false },
  { id: 'solicitudes', titulo: 'Solicitudes', soloGestionada: false },
];

export type FiltroDePortafolio = 'todas' | 'gestionadas' | 'sync' | 'riesgo';

const sinTildes = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Las cuentas con las tiendas que pasan el filtro y la búsqueda (por tienda, cuenta, RUC o responsable). Sin tiendas, la cuenta no sale. */
export function filtrarCuentas(cuentas: readonly CuentaDelPortafolio[], filtro: FiltroDePortafolio, busqueda: string): CuentaDelPortafolio[] {
  const termino = sinTildes(busqueda.trim());
  const pasa = (t: TiendaDeCuenta) =>
    filtro === 'todas' || (filtro === 'gestionadas' && t.managed) || (filtro === 'sync' && !t.managed) || (filtro === 'riesgo' && t.enRiesgo);
  return cuentas
    .map((c) => ({
      ...c,
      tiendas: c.tiendas.filter((t) => pasa(t) && (!termino || [c.name, c.ruc ?? '', t.name, ...t.responsables.map((r) => r.name)].some((v) => sinTildes(v).includes(termino)))),
    }))
    .filter((c) => c.tiendas.length);
}

/** Cómo va una tienda, en dos palabras. */
export function estadoDeTienda(t: Pick<TiendaDeCuenta, 'managed' | 'enRiesgo' | 'responsables' | 'proyectos' | 'total'>): { texto: string; tono: 'riesgo' | 'bien' | 'asignar' | 'sync' } {
  if (!t.managed) return { texto: 'Sin gestión', tono: 'sync' };
  if (!t.responsables.length) return { texto: 'Por asignar', tono: 'asignar' };
  if (t.enRiesgo) return { texto: 'En riesgo', tono: 'riesgo' };
  // Sin pendientes ni proyectos no se puede decir que va en camino.
  return !t.total && !t.proyectos ? { texto: 'Sin empezar', tono: 'sync' } : { texto: 'En camino', tono: 'bien' };
}

/**
 * Lo gestionado por un lado (cuentas con solo sus tiendas gestionadas) y lo de solo sincronización por otro, para que 19 tiendas
 * sin gestión no tapen las que se están trabajando.
 */
export function separarPortafolio(cuentas: readonly CuentaDelPortafolio[]): { gestionadas: CuentaDelPortafolio[]; sync: CuentaDelPortafolio[] } {
  const con = (managed: boolean) => cuentas.map((c) => ({ ...c, tiendas: c.tiendas.filter((t) => t.managed === managed) })).filter((c) => c.tiendas.length);
  return { gestionadas: con(true), sync: con(false) };
}

export const iniciales = (nombre: string) => nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
