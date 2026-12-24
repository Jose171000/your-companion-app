// Prueba del chat de Synkrito (qué se manda y cómo se muestra). Se ejecuta con: node scripts/probar-synkrito.ts
import { enBloques, MAX_MENSAJES, MAX_TEXTO, paraEnviar, sugerenciasPara } from '../src/lib/synkrito-logic.ts';
import type { MensajeDelChat } from '../src/lib/synkrito-logic.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};
const p = (texto: string): MensajeDelChat => ({ de: 'persona', texto });
const s = (texto: string, error = false): MensajeDelChat => ({ de: 'synkrito', texto, ...(error ? { error } : {}) });

igual('no se mandan los errores ni la pregunta que falló', paraEnviar([p('a'), s('b'), p('c'), s('falló', true), p('d')]).map((m) => m.texto), ['a', 'b', 'd']);
const larga = Array.from({ length: 31 }, (_, i) => (i % 2 ? s(`r${i}`) : p(`p${i}`)));
const enviados = paraEnviar(larga);
igual('no pasa del tope, empieza en una pregunta y termina en la última', [enviados.length <= MAX_MENSAJES, enviados[0].de, enviados[enviados.length - 1].texto], [true, 'persona', 'p30']);
igual('un texto larguísimo se recorta', paraEnviar([p('x'.repeat(MAX_TEXTO + 50))])[0].texto.length, MAX_TEXTO);
igual('los botones no se mandan', paraEnviar([{ ...s('b'), botones: [] }, p('a')]), [{ de: 'persona', texto: 'a' }]);

igual('pasos numerados con líneas en blanco son una sola lista', enBloques('Haz esto:\n\n1. Uno\n\n2. **Dos** más').map((b) => [b.tipo, b.tipo === 'parrafo' ? b.lineas.length : b.items.length]), [['parrafo', 1], ['numerada', 2]]);
igual('las negritas se separan', enBloques('Ve a **Productos** ya'), [{ tipo: 'parrafo', lineas: [[{ texto: 'Ve a ' }, { texto: 'Productos', negrita: true }, { texto: ' ya' }]] }]);
igual('un enlace o un HTML se queda como texto', enBloques('[x](http://malo.pe) <b>hola</b>'), [{ tipo: 'parrafo', lineas: [[{ texto: '[x](http://malo.pe) <b>hola</b>' }]] }]);
igual('una línea que empieza en negrita no es una lista', enBloques('**Total:** S/ 10')[0].tipo, 'parrafo');

igual('las sugerencias son de lo que puede hacer', sugerenciasPara((x) => x === 'productos.ver'), ['¿Qué productos no están publicados?']);
igual('sin permisos hay una para empezar', sugerenciasPara(() => false).length, 1);

console.log(fallos ? `\n${fallos} con problemas` : '\nTODO BIEN');
if (fallos) process.exit(1);
