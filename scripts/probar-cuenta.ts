// node scripts/probar-cuenta.ts
import assert from 'node:assert/strict';
import { cambiosDePerfil, enLista, erroresDePerfil, inicialesDe, problemaDeClave, recorteCuadrado } from '../src/lib/cuenta-logic.ts';

const a = { nombre: 'Ana', apellido: 'Paz', celular: '', ruc: '123', razonSocial: '' };
assert.deepEqual(cambiosDePerfil(a, { ...a, nombre: 'Ana ' }), []);
assert.deepEqual(erroresDePerfil(a, { ...a, nombre: 'Anita' }), {}, 'un RUC antiguo malo no bloquea lo demás');
assert.deepEqual(Object.keys(erroresDePerfil(a, { ...a, nombre: '', celular: 'abc', ruc: '99123456789' })), ['nombre', 'celular', 'ruc']);
assert.deepEqual(erroresDePerfil(a, { ...a, celular: '+51 987 654 321', ruc: '20123456789' }), {});
assert.equal(problemaDeClave('vieja123', 'nueva1234', 'nueva1234'), null);
assert.match(problemaDeClave('x', 'sinnumero', 'sinnumero')!, /número/);
assert.match(problemaDeClave('vieja123', 'vieja123', 'vieja123')!, /distinta/);
assert.match(problemaDeClave('x', 'nueva1234', 'otra12345')!, /coinciden/);
assert.deepEqual(recorteCuadrado(400, 200), { x: 100, y: 0, lado: 200 });
assert.equal(inicialesDe('ana', null), 'A');
assert.equal(inicialesDe('', ''), 'U');
assert.equal(enLista(['A', 'B', 'C']), 'A, B y C');
console.log('cuenta: todo bien');
