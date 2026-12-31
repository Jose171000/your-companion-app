// node scripts/probar-conecta-ia.ts
import assert from 'node:assert/strict';
import { ASISTENTES, conexionesActivas, EJEMPLOS, ejemplosPara, loQueSeCopia, nombreDeConexion, recienConectadas } from '../src/lib/conecta-ia-logic.ts';

import { accesoALaAgencia, alternarAgencia, alternarPermiso, conAccesoALaAgencia, conDelicado, esDelicado } from '../src/lib/mcp-permisos.ts';

const url = 'https://x.pe/api/v1/mcp';
assert.deepEqual(ASISTENTES.map((a) => a.id), ['claude', 'chatgpt', 'claude-code', 'otra']);
assert.equal(loQueSeCopia(ASISTENTES[0], url), url);
assert.equal(loQueSeCopia(ASISTENTES[2], url), `claude mcp add --transport http synkro ${url}`);
for (const a of ASISTENTES) if (a.abrir) assert.ok(a.abrir.url.startsWith('https://'));

assert.deepEqual(ejemplosPara(() => true), EJEMPLOS);
assert.deepEqual(ejemplosPara(() => false), []);
assert.deepEqual(ejemplosPara((p) => p === 'inventario.editar').map((g) => g.ejemplos.length), [1], 'sin permiso, su grupo no sale');

const c = (id: string, revokedAt: string | null = null, expiresAt: string | null = null) => ({ id, revokedAt, expiresAt });
const ahora = Date.parse('2026-12-29T12:00:00Z');
const todas = [c('a'), c('b', '2026-12-01T00:00:00Z'), c('c', null, '2026-12-29T11:00:00Z'), c('d', null, '2027-01-01T00:00:00Z')];
assert.deepEqual(conexionesActivas(todas, ahora).map((x) => x.id), ['a', 'd']);
assert.deepEqual(recienConectadas(null, todas), [], 'la primera mirada no avisa de lo que ya estaba');
assert.deepEqual(recienConectadas(new Set(['a', 'b', 'c']), todas).map((x) => x.id), ['d']);
assert.equal(nombreDeConexion('Claude (OAuth)'), 'Claude');
assert.equal(nombreDeConexion('Mi bot'), 'Mi bot');
assert.deepEqual([...alternarAgencia(new Set(), 'agencia.cambiar', true)].sort(), ['agencia.cambiar', 'agencia.ver'], 'cambiar necesita ver');
assert.deepEqual([...alternarAgencia(new Set(['agencia.ver', 'agencia.cambiar']), 'agencia.ver', false)], [], 'sin ver no queda cambiar');
assert.deepEqual([...alternarAgencia(new Set(['agencia.ver', 'agencia.cambiar']), 'agencia.cambiar', false)], ['agencia.ver']);
assert.deepEqual(conAccesoALaAgencia(['productos.ver', 'agencia.ver', 'agencia.cambiar'], 'nada'), ['productos.ver']);
for (const a of ['nada', 'ver', 'cambiar'] as const) assert.equal(accesoALaAgencia(conAccesoALaAgencia(['ventas.ver'], a)), a);
assert.deepEqual([...alternarPermiso(new Set(), 'cambios.aprobar', true)].sort(), ['cambios.aprobar', 'canales.ver'], 'aprobar necesita ver');
assert.deepEqual([...alternarPermiso(new Set(['productos.ver', 'productos.eliminar']), 'productos.ver', false)], []);
assert.deepEqual(conDelicado(['ventas.ver'], 'productos.eliminar', true), ['ventas.ver', 'productos.eliminar']);
assert.deepEqual(conDelicado(['ventas.ver', 'productos.eliminar'], 'productos.eliminar', false), ['ventas.ver']);
assert.ok(esDelicado('estrategia.aprobar') && !esDelicado('productos.editar'));
console.log('Conecta tu IA: bien');
