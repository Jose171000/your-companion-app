// Lógica de la pestaña «Gestión» del superadmin, sin React, para poder probarla (node scripts/probar-gestion.ts).
import type { AdminClient, TiendaEnGestion } from './admin-api';

export type FiltroDeGestion = 'todas' | 'gestionadas' | 'sync' | 'por-asignar';

export interface CuentaEnGestion {
  id: string;
  nombre: string;
  email: string;
  /** Todas sus tiendas, aunque el filtro muestre solo algunas. */
  total: number;
  gestionadas: number;
  tiendas: TiendaEnGestion[];
}

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function resumenDeGestion(tiendas: readonly TiendaEnGestion[]) {
  const gestionadas = tiendas.filter((t) => t.managed);
  return { gestionadas: gestionadas.length, sync: tiendas.length - gestionadas.length, porAsignar: tiendas.filter((t) => t.porAsignar).length };
}

const pasa = (t: TiendaEnGestion, filtro: FiltroDeGestion) =>
  filtro === 'todas' || (filtro === 'gestionadas' && t.managed) || (filtro === 'sync' && !t.managed) || (filtro === 'por-asignar' && t.porAsignar);

/** Agrupa las tiendas por cuenta dueña; las cuentas con tiendas gestionadas van primero. */
export function agruparPorCuenta(tiendas: readonly TiendaEnGestion[], filtro: FiltroDeGestion, busqueda: string): CuentaEnGestion[] {
  const cuentas = new Map<string, CuentaEnGestion & { todas: TiendaEnGestion[] }>();
  for (const t of tiendas) {
    const id = t.owner?.id ?? 'sin-cuenta';
    let c = cuentas.get(id);
    if (!c) {
      c = { id, nombre: t.owner?.company || t.owner?.name || 'Sin cuenta', email: t.owner?.email ?? '', total: 0, gestionadas: 0, tiendas: [], todas: [] };
      cuentas.set(id, c);
    }
    c.todas.push(t);
    c.total++;
    if (t.managed) c.gestionadas++;
  }
  const termino = normalizar(busqueda.trim());
  return [...cuentas.values()]
    .map(({ todas, ...c }) => ({
      ...c,
      tiendas: todas.filter((t) => pasa(t, filtro) && (!termino
        || [c.nombre, c.email, t.name, t.owner?.name ?? '', ...t.responsables.map((r) => r.name)].some((v) => normalizar(v).includes(termino)))),
    }))
    .filter((c) => c.tiendas.length)
    .sort((a, b) => Number(b.gestionadas > 0) - Number(a.gestionadas > 0) || a.nombre.localeCompare(b.nombre, 'es'));
}

export interface Candidato {
  id: string;
  nombre: string;
  email: string;
  /** Superadmins primero; las cuentas dueñas de su propia tienda son clientes y conviene no asignarlas. */
  tipo: 'superadmin' | 'equipo' | 'cliente';
}

/** A quién se puede poner de responsable: cuentas activas que aún no lo son de esa tienda. */
export function candidatos(clientes: readonly AdminClient[], tiendas: readonly TiendaEnGestion[], yaAsignados: readonly string[], busqueda: string): Candidato[] {
  const duenos = new Set(tiendas.map((t) => t.owner?.id));
  const orden = { superadmin: 0, equipo: 1, cliente: 2 };
  const termino = normalizar(busqueda.trim());
  return clientes
    .filter((c) => c.isActive && !yaAsignados.includes(c.id))
    .map((c): Candidato => ({
      id: c.id,
      nombre: `${c.name} ${c.lastName}`.trim(),
      email: c.email,
      tipo: c.role === 'admin' ? 'superadmin' : duenos.has(c.id) ? 'cliente' : 'equipo',
    }))
    .filter((c) => !termino || [c.nombre, c.email].some((v) => normalizar(v).includes(termino)))
    .sort((a, b) => orden[a.tipo] - orden[b.tipo] || a.nombre.localeCompare(b.nombre, 'es'));
}
