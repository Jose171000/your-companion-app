// Prueba del chat de Synkrito (qué se manda y cómo se muestra). Se ejecuta con: node scripts/probar-synkrito.ts
import { altoValido, conEstado, enBloques, ESPERA_MAXIMA, idNuevo, sigueRespondiendo, resumenDeRespuesta, MAX_MENSAJES, MAX_TEXTO, paraEnviar, sugerenciasPara } from '../src/lib/synkrito-logic.ts';
import type { MensajeDelChat } from '../src/lib/synkrito-logic.ts';
import { CADA_TANTO, ENTRE_SALUDOS, MAX_SALUDOS_AL_DIA, motivoParaSaludar, QUIETO, SALTOS_PERDIDO, saludoPara, VENTANA_DE_SALTOS } from '../src/lib/synkrito-saludos.ts';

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

const tarjeta = { id: 'x', titulo: 'Crear', filas: [], avisos: [], boton: 'Crear', delicada: false, estado: 'haciendo' as const };
igual('las tarjetas viajan con su título y en qué quedaron', paraEnviar([p('a'), { ...s('b'), propuestas: [tarjeta] }, p('c')])[1], { de: 'synkrito', texto: 'b', propuestas: [{ titulo: 'Crear', estado: 'pendiente' }] });
igual('si falla al confirmar, la tarjeta no se pierde', paraEnviar([p('a'), { ...s('b'), propuestas: [{ ...tarjeta, estado: 'fallida' }] }, s('falló', true), p('c')]).map((m) => m.texto), ['a', 'b', 'c']);
igual('cambiar el estado de una tarjeta no toca las demás', conEstado([{ ...s('b'), propuestas: [tarjeta, { ...tarjeta, id: 'y' }] }], 'x', 'hecha')[0].propuestas!.map((q) => q.estado), ['hecha', 'haciendo']);

igual('resumen de una respuesta para el aviso', [resumenDeRespuesta('Hola **Ana**.\n\n1. Uno\n2. Dos'), resumenDeRespuesta('palabra '.repeat(40), 20)], ['Hola Ana. Uno · Dos', 'palabra palabra…']);
igual('el alto del chat no se pasa ni desaparece', [altoValido(0.4, 800), altoValido(2, 800), altoValido(0, 750), altoValido(NaN, 800), altoValido(0.1, 100)], [0.4, 0.85, 0.2, 0.5, 0.85]);

const hace = (ms: number, ...mensajes: MensajeDelChat[]) => sigueRespondiendo({ mensajes, actualizada: new Date(5e11 - ms).toISOString() }, 5e11);
igual('recargar a mitad: espera la respuesta solo si aún puede llegar', [hace(5000, p('a')), hace(5000, p('a'), s('b')), hace(ESPERA_MAXIMA, p('a')), hace(0)], [true, false, false, false]);
igual('el identificador sirve para el servidor', [/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(idNuevo()), idNuevo() !== idNuevo()], [true, true]);

const T = 1_000_000_000;
const base = { ahora: T, inicio: T - 60_000, ultimaActividad: T, ultimaEscritura: 0, saltos: [], ultimoSaludo: 0, calladoHasta: 0, saludosDeHoy: 0, ocupado: false };
const saltos = Array.from({ length: SALTOS_PERDIDO }, (_, i) => T - i * 10_000);
igual('quien trabaja normal no recibe saludos', motivoParaSaludar(base), null);
igual('quieto un rato', motivoParaSaludar({ ...base, ultimaActividad: T - QUIETO }), 'quieto');
igual('quieto: solo una vez hasta que se mueva', motivoParaSaludar({ ...base, ultimaActividad: T - 3 * CADA_TANTO, inicio: 0, ultimoSaludo: T - 2 * CADA_TANTO }), null);
igual('saltando entre pantallas sin hacer nada', motivoParaSaludar({ ...base, saltos }), 'perdido');
igual('pocos saltos, o de hace rato, no cuentan', [motivoParaSaludar({ ...base, saltos: saltos.slice(1) }), motivoParaSaludar({ ...base, saltos: saltos.map((t) => t - VENTANA_DE_SALTOS) })], [null, null]);
igual('cada cierto tiempo', motivoParaSaludar({ ...base, inicio: T - CADA_TANTO }), 'cada-tanto');
igual('no interrumpe: escribiendo, ocupado, recién saludó, lo cerraron o ya fueron muchos', [
  { ultimaEscritura: T - 2000 }, { ocupado: true }, { ultimoSaludo: T - ENTRE_SALUDOS + 1 }, { calladoHasta: T + 1 }, { saludosDeHoy: MAX_SALUDOS_AL_DIA },
].map((c) => motivoParaSaludar({ ...base, saltos, ...c })), [null, null, null, null, null]);
igual('saluda por su nombre y ofrece ayuda', saludoPara('quieto', 'products', 'Ana María'), { titulo: '¡Hola, Ana!', texto: '¿Te ayudo con tus productos? Puedo guiarte o ayudarte en lo que necesites.' });
igual('sin nombre también saluda', saludoPara('perdido', 'x', ' ').titulo, '¡Hola!');

console.log(fallos ? `\n${fallos} con problemas` : '\nTODO BIEN');
if (fallos) process.exit(1);
