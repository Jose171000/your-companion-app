/** Lógica del chat de Synkrito, sin nada de pantalla (se prueba con scripts/probar-synkrito.ts). */

export interface BotonDeSynkrito {
  texto: string;
  seccion: string;
  pestana?: 'canales' | 'tablero' | 'ventas' | 'revision';
}

export interface MensajeDelChat {
  de: 'persona' | 'synkrito';
  texto: string;
  botones?: BotonDeSynkrito[];
  /** La respuesta falló: se muestra, pero no se manda como parte de la conversación. */
  error?: boolean;
}

/** Los topes del servidor (src/synkrito/dto/mensaje.dto.ts). */
export const MAX_MENSAJES = 20;
export const MAX_TEXTO = 4000;

/** Lo que se manda: los últimos mensajes, sin los errores ni las preguntas que se quedaron sin respuesta. Termina en la pregunta. */
export function paraEnviar(mensajes: readonly MensajeDelChat[]): { de: 'persona' | 'synkrito'; texto: string }[] {
  const utiles = mensajes.filter((m, i) => !m.error && !mensajes[i + 1]?.error);
  const ultimos = utiles.slice(-MAX_MENSAJES);
  // No empieza por una respuesta suelta, sin su pregunta.
  const desde = ultimos.findIndex((m) => m.de === 'persona');
  return ultimos.slice(Math.max(desde, 0)).map((m) => ({ de: m.de, texto: m.texto.slice(0, MAX_TEXTO) }));
}

export interface Trozo { texto: string; negrita?: boolean }
export type Bloque =
  | { tipo: 'parrafo'; lineas: Trozo[][] }
  | { tipo: 'lista' | 'numerada'; desde: number; items: Trozo[][] };

const enTrozos = (linea: string): Trozo[] =>
  linea.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((t) => (/^\*\*[^*]+\*\*$/.test(t) ? { texto: t.slice(2, -2), negrita: true } : { texto: t }));

/** El texto de una respuesta en párrafos y listas. Solo eso: nada de enlaces, imágenes ni HTML, vengan de donde vengan. */
export function enBloques(texto: string): Bloque[] {
  const bloques: Bloque[] = [];
  let cortado = true;
  for (const cruda of texto.split('\n')) {
    const linea = cruda.trim();
    if (!linea) { cortado = true; continue; }
    const numero = /^(\d{1,3})[.)]\s+(.*)$/.exec(linea);
    const punto = /^[-•*]\s+(.*)$/.exec(linea);
    const anterior = bloques[bloques.length - 1];
    if (numero || punto) {
      const tipo = numero ? 'numerada' as const : 'lista' as const;
      const item = enTrozos(numero ? numero[2] : punto![1]);
      // Una línea en blanco entre los puntos no parte la lista.
      if (anterior && anterior.tipo === tipo) anterior.items.push(item);
      else bloques.push({ tipo, desde: numero ? Number(numero[1]) : 1, items: [item] });
    } else {
      const trozos = enTrozos(linea.replace(/^#{1,6}\s+/, ''));
      if (!cortado && anterior?.tipo === 'parrafo') anterior.lineas.push(trozos);
      else bloques.push({ tipo: 'parrafo', lineas: [trozos] });
    }
    cortado = false;
  }
  return bloques;
}

/** Preguntas para empezar: solo las que esta persona puede hacer. */
export function sugerenciasPara(puede: (permiso: string) => boolean): string[] {
  const todas: [string, string][] = [
    ['analiticas.ver', '¿Cuánto vendí esta semana?'],
    ['analiticas.ver', '¿Qué productos se están por agotar?'],
    ['productos.editar', '¿Cómo creo un producto?'],
    ['canales.publicar', '¿Cómo publico en Falabella?'],
    ['productos.ver', '¿Qué productos no están publicados?'],
    ['ventas.ver', '¿Qué ventas tengo por enviar?'],
  ];
  const suyas = todas.filter(([p]) => puede(p)).map(([, t]) => t).slice(0, 4);
  return suyas.length ? suyas : ['¿Qué puedo hacer en Synkro?'];
}
