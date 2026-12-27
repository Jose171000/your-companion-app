// Prueba de Mejorar fichas (qué se manda al aplicar). Se ejecuta con: node scripts/probar-mejoras.ts
import { aprobadas, estaMarcado, nivelDe, plural, sinEtiquetas } from '../src/lib/mejoras-logic.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};
const campo = (id: string, dudoso: string | null = null): any => ({ id, tipo: 'atributo', etiqueta: id, antes: null, despues: `nuevo ${id}`, dudoso });
const item = (over: any = {}): any => ({ clave: 'p:1', estado: 'propuesta', campos: [campo('titulo'), campo('medidas', 'estimadas')], ...over });

igual('niveles', [100, 90, 89, 75, 74, 0].map(nivelDe), ['bien', 'bien', 'regular', 'regular', 'bajo', 'bajo']);
igual('lo estimado empieza sin marcar', item().campos.map((c: any) => estaMarcado(item(), c, {})), [true, false]);
igual('por defecto se manda lo seguro', aprobadas([item()], {}, {}), [{ clave: 'p:1', campos: ['titulo'] }]);
igual('se manda lo que la persona marca y no lo que desmarca', aprobadas([item()], { 'p:1|titulo': false, 'p:1|medidas': true }, {}), [{ clave: 'p:1', campos: ['medidas'] }]);
igual('sin nada marcado no se manda la ficha', aprobadas([item()], { 'p:1|titulo': false }, {}), []);
igual('una ficha ya aplicada no se vuelve a mandar', aprobadas([item({ estado: 'aplicada' })], {}, {}), []);
igual('va el título corregido', aprobadas([item()], {}, { 'p:1': { titulo: ' Mío ' } }), [{ clave: 'p:1', campos: ['titulo'], titulo: 'Mío' }]);
igual('una corrección vacía o igual no va', [aprobadas([item()], {}, { 'p:1': { titulo: ' ' } }), aprobadas([item()], {}, { 'p:1': { titulo: 'nuevo titulo' } })], [[{ clave: 'p:1', campos: ['titulo'] }], [{ clave: 'p:1', campos: ['titulo'] }]]);
igual('no va la corrección de un campo desmarcado', aprobadas([item()], { 'p:1|titulo': false, 'p:1|medidas': true }, { 'p:1': { titulo: 'Mío' } }), [{ clave: 'p:1', campos: ['medidas'] }]);
igual('html a texto', sinEtiquetas('<style>x{}</style><h2>Uno</h2><ul><li>A &amp; B</li><li>C</li></ul>'), 'Uno\n• A & B\n• C');
igual('plural', [plural(1, 'ficha', 'fichas'), plural(3, 'ficha', 'fichas')], ['1 ficha', '3 fichas']);

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
