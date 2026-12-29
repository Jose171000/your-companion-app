// node scripts/probar-conecta-ia.ts
import assert from 'node:assert/strict';
import { ASISTENTES, conexionesActivas, EJEMPLOS, ejemplosPara, loQueSeCopia, nombreDeConexion, recienConectadas } from '../src/lib/conecta-ia-logic.ts';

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
console.log('Conecta tu IA: bien');
