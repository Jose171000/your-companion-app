// Prueba de la pestaña «Gestión» (agrupar por cuenta, filtros, a quién se puede asignar). Se ejecuta con: node scripts/probar-gestion.ts
import { agruparPorCuenta, candidatos, resumenDeGestion } from '../src/lib/gestion-logic.ts';
import type { AdminClient, TiendaEnGestion } from '../src/lib/admin-api.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};

const tienda = (id: string, owner: string, managed: boolean, resp: string[] = []): TiendaEnGestion => ({
  id, name: id, managed, porAsignar: managed && !resp.length,
  owner: { id: owner, name: owner, company: owner === 'c1' ? 'Zeta SAC' : null, email: `${owner}@x.test` },
  responsables: resp.map((n, i) => ({ userId: n, name: n, email: `${n}@x.test`, area: null, principal: i === 0 })),
});
const TIENDAS = [tienda('Calzado', 'c1', true, ['Márta']), tienda('Outlet', 'c1', false), tienda('Hogar', 'c2', false), tienda('Moda', 'c3', true)];

igual('resumen', resumenDeGestion(TIENDAS), { gestionadas: 2, sync: 2, porAsignar: 1 });
igual('las cuentas con gestión van primero', agruparPorCuenta(TIENDAS, 'todas', '').map((c) => c.nombre), ['c3', 'Zeta SAC', 'c2']);
igual('el filtro oculta tiendas pero la cuenta recuerda cuántas tiene', agruparPorCuenta(TIENDAS, 'gestionadas', '').map((c) => [c.nombre, c.total, c.tiendas.map((t) => t.id)]),
  [['c3', 1, ['Moda']], ['Zeta SAC', 2, ['Calzado']]]);
igual('por asignar', agruparPorCuenta(TIENDAS, 'por-asignar', '').flatMap((c) => c.tiendas.map((t) => t.id)), ['Moda']);
igual('busca por responsable sin tildes', agruparPorCuenta(TIENDAS, 'todas', 'marta').flatMap((c) => c.tiendas.map((t) => t.id)), ['Calzado']);
igual('busca por razón social', agruparPorCuenta(TIENDAS, 'todas', 'zeta').flatMap((c) => c.tiendas.map((t) => t.id)), ['Calzado', 'Outlet']);

const cuenta = (id: string, role: string, isActive = true) => ({ id, name: id, lastName: '', email: `${id}@x.test`, role, isActive }) as AdminClient;
const GENTE = [cuenta('c1', 'user'), cuenta('ana', 'user'), cuenta('jefe', 'admin'), cuenta('baja', 'user', false), cuenta('Márta', 'user')];
igual('superadmin, equipo y al final clientes; sin inactivos ni ya asignados', candidatos(GENTE, TIENDAS, ['Márta'], '').map((c) => [c.id, c.tipo]),
  [['jefe', 'superadmin'], ['ana', 'equipo'], ['c1', 'cliente']]);
igual('busca candidatos por correo', candidatos(GENTE, TIENDAS, [], 'ANA@').map((c) => c.id), ['ana']);

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
