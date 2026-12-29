// node scripts/probar-menu.ts
import assert from 'node:assert/strict';
import { armarMenu, buscarEnElMenu, lugarActual, pestanasDeLaBarra, type QuienVeElMenu } from '../src/lib/menu.ts';

const base: QuienVeElMenu = { rol: 'cliente', ve: () => true, verCanales: true, verVentas: true, tienda: { managed: true, responsable: false }, agencia: false, contadores: {} };
const ids = (q: Partial<QuienVeElMenu>) => armarMenu({ ...base, ...q }).map((g) => [g.titulo, g.items.map((i) => i.id)]);
const noCliente = (s: string) => s !== 'referidos';
const admin: Partial<QuienVeElMenu> = { rol: 'superadmin', agencia: true, ve: noCliente };

assert.deepEqual(ids(admin), [
  ['Agencia', ['dashboard', 'cartera', 'estrategia', 'finanzas', 'superadmin']],
  ['Tienda', ['resumen', 'conecta-ia', 'products', 'ai-products', 'linea', 'marketplaces', 'analytics']],
]);
assert.deepEqual(ids({}), [
  ['Mi tienda', ['dashboard', 'conecta-ia', 'estrategia', 'products', 'ai-products', 'linea', 'marketplaces', 'analytics', 'crm']],
  ['Crece con Synkro', ['referidos']],
]);
const contador = ids({ rol: 'contador', ve: (s) => noCliente(s) && s !== 'estrategia' });
assert.deepEqual(contador[0], ['Agencia', ['finanzas', 'facturacion']]);
assert.ok(!(contador[1][1] as string[]).includes('estrategia'));
// Un cliente nunca ve lo de la agencia, aunque «ve» dijera que sí a todo.
assert.ok(!JSON.stringify(ids({})).match(/cartera|finanzas|superadmin/));
// Un responsable (no superadmin) conserva Estrategia en su tienda, con el portafolio.
const resp = armarMenu({ ...base, agencia: true }).flatMap((g) => g.items).find((i) => i.id === 'estrategia')!;
assert.deepEqual(resp.hijos, [], 'sin ser responsable de la tienda activa solo está el portafolio, sin submenú');

const menu = armarMenu({ ...base, ...admin, contadores: { cobros: 6, errores: 1200, altas: 0 } });
const item = (id: string) => menu.flatMap((g) => g.items).find((i) => i.id === id)!;
assert.equal(item('cartera').contador?.texto, '6');
assert.equal(item('products').contador?.texto, '999+');
assert.equal(item('superadmin').hijos.find((h) => h.id === 'solicitudes')!.contador, undefined);
assert.deepEqual(item('estrategia').hijos.map((h) => h.id), ['cuentas', 'objetivos', 'proyectos', 'reuniones', 'solicitudes', 'roles']);
assert.ok(!JSON.stringify(armarMenu({ ...base, agencia: true, tienda: { managed: true, responsable: true } })).includes('Roles y permisos'), 'solo el superadmin cambia los roles');

assert.deepEqual(lugarActual(menu, 'admin', { admin: 'finanzas' }), { item: 'finanzas', hijo: null });
assert.deepEqual(lugarActual(menu, 'admin', { admin: 'gestion' }), { item: 'superadmin', hijo: 'gestion' });
assert.deepEqual(lugarActual(menu, 'marketplaces', { marketplaces: 'ventas' }), { item: 'marketplaces', hijo: 'ventas' });
assert.deepEqual(lugarActual(menu, 'settings', {}), { item: null, hijo: null });

assert.deepEqual(pestanasDeLaBarra(menu, 'superadmin').map((b) => b.etiqueta), ['Inicio', 'Cartera', 'Tienda']);
assert.deepEqual(pestanasDeLaBarra(armarMenu({ ...base, ve: (s) => s !== 'products' }), 'cliente').map((b) => b.id), ['dashboard', 'marketplaces', 'analytics']);

const busca = (t: string) => buscarEnElMenu(menu, t).map((r) => r.clave);
assert.ok(busca('facturacion').includes('superadmin.facturacion'), 'sin tildes');
assert.ok(busca('marketplaces').includes('marketplaces'), 'el nombre de antes sigue sirviendo');
assert.deepEqual(busca('por cobrar'), ['finanzas.por-cobrar']);
assert.ok(busca('chatgpt').includes('conecta-ia'));
assert.deepEqual(busca('zzz'), []);
assert.ok(buscarEnElMenu(menu, '').every((r) => !r.dentroDe));
console.log('Menú: bien');
