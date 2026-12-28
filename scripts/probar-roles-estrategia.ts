// node scripts/probar-roles-estrategia.ts
import assert from 'node:assert/strict';
import { alternar, cambiosEntre, type Matriz } from '../src/lib/roles-estrategia-logic.ts';

const no = { lider: false, dueno: false, editor: false, lector: false };
const m: Matriz = { ver: { ...no }, objetivo: { ...no }, proyectos: { ...no }, pendientes: { ...no }, mover: { ...no }, confirmar: { ...no }, reuniones: { ...no }, resumen: { ...no } };

const a = alternar(m, 'proyectos', 'dueno');
assert.equal(a.proyectos.dueno && a.ver.dueno, true, 'marcar proyectos marca ver');
assert.equal(a.ver.editor, false);
assert.equal(cambiosEntre(m, a), 2);
const b = alternar(a, 'ver', 'dueno');
assert.equal(cambiosEntre(m, b), 0, 'quitar ver quita lo que dependía de ella');
const c = alternar(alternar(m, 'reuniones', 'editor'), 'resumen', 'editor');
assert.equal(cambiosEntre(m, c), 0);
assert.equal(cambiosEntre(m, m), 0);
assert.equal(m.proyectos.dueno, false, 'no cambia la original');
console.log('Roles de Estrategia: bien');
