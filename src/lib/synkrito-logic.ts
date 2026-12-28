/** Lógica del chat de Synkrito, sin nada de pantalla (se prueba con scripts/probar-synkrito.ts). */

export interface BotonDeSynkrito {
  texto: string;
  seccion: string;
  pestana?: 'canales' | 'tablero' | 'ventas' | 'revision';
}

export type EstadoDePropuesta = 'pendiente' | 'haciendo' | 'hecha' | 'fallida' | 'descartada' | 'caducada';

/** Un cambio que Synkrito preparó y espera el clic de la persona. */
export interface PropuestaDeSynkrito {
  id: string;
  titulo: string;
  filas: { titulo: string; detalles: string[] }[];
  avisos: string[];
  boton: string;
  delicada: boolean;
  estado: EstadoDePropuesta;
}

export interface MensajeDelChat {
  de: 'persona' | 'synkrito';
  texto: string;
  botones?: BotonDeSynkrito[];
  propuestas?: PropuestaDeSynkrito[];
  /** Direcciones de las fotos que adjuntó la persona. */
  fotos?: string[];
  /** La respuesta falló: se muestra, pero no se manda como parte de la conversación. */
  error?: boolean;
}

export interface ConversacionGuardada {
  id: string;
  titulo: string;
  actualizada: string;
  mensajes: MensajeDelChat[];
}

/** Una respuesta tarda como mucho esto: pasado, la pregunta se quedó sin respuesta. */
export const ESPERA_MAXIMA = 120_000;

/** Se recargó la página mientras Synkrito respondía: la respuesta todavía puede llegar. */
export const sigueRespondiendo = (c: Pick<ConversacionGuardada, 'mensajes' | 'actualizada'>, ahora: number): boolean =>
  c.mensajes[c.mensajes.length - 1]?.de === 'persona' && ahora - Date.parse(c.actualizada) < ESPERA_MAXIMA;

/** Un identificador nuevo. `randomUUID` no existe fuera de https (por ejemplo, al probar en la red local). */
export function idNuevo(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** En el celular el chat va pegado abajo y la persona elige su alto (parte de la pantalla, de 0 a 1). */
export const ALTO_INICIAL = 0.5;
export const ALTO_MAXIMO = 0.85;
export const ALTO_MINIMO_PX = 150;
/** Por debajo de esto se esconde el cuadro de texto: el poco espacio es para leer. */
export const ALTO_COMPACTO_PX = 270;

export function altoValido(alto: number, pantalla: number): number {
  if (!Number.isFinite(alto)) return ALTO_INICIAL;
  return Math.min(ALTO_MAXIMO, Math.max(alto, Math.min(ALTO_MAXIMO, ALTO_MINIMO_PX / Math.max(pantalla, 1))));
}

/** Los topes del servidor (src/synkrito/dto/mensaje.dto.ts). */
export const MAX_MENSAJES = 20;
export const MAX_TEXTO = 4000;
export const MAX_FOTOS = 8;

export interface MensajeParaEnviar {
  de: 'persona' | 'synkrito';
  texto: string;
  fotos?: string[];
  propuestas?: { titulo: string; estado: Exclude<EstadoDePropuesta, 'haciendo'> }[];
}

/** Lo que se manda: los últimos mensajes, sin los errores ni las preguntas que se quedaron sin respuesta. Termina en la pregunta. */
export function paraEnviar(mensajes: readonly MensajeDelChat[]): MensajeParaEnviar[] {
  const utiles = mensajes.filter((m, i) => !m.error && !(m.de === 'persona' && mensajes[i + 1]?.error));
  const ultimos = utiles.slice(-MAX_MENSAJES);
  // No empieza por una respuesta suelta, sin su pregunta.
  const desde = ultimos.findIndex((m) => m.de === 'persona');
  return ultimos.slice(Math.max(desde, 0)).map((m) => ({
    de: m.de,
    texto: m.texto.slice(0, MAX_TEXTO),
    ...(m.fotos?.length ? { fotos: m.fotos } : {}),
    ...(m.propuestas?.length ? { propuestas: m.propuestas.map((p) => ({ titulo: p.titulo.slice(0, 120), estado: p.estado === 'haciendo' ? 'pendiente' as const : p.estado })) } : {}),
  }));
}

/** La misma conversación con una propuesta en otro estado. */
export const conEstado = (mensajes: readonly MensajeDelChat[], id: string, estado: EstadoDePropuesta): MensajeDelChat[] =>
  mensajes.map((m) => (m.propuestas?.some((p) => p.id === id) ? { ...m, propuestas: m.propuestas.map((p) => (p.id === id ? { ...p, estado } : p)) } : m));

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

/** El comienzo de una respuesta en una línea, para avisar de ella con el chat cerrado. */
export function resumenDeRespuesta(texto: string, max = 140): string {
  const linea = enBloques(texto)
    .flatMap((b) => (b.tipo === 'parrafo' ? b.lineas : b.items))
    .map((l) => l.map((t) => t.texto).join('').trim()).filter(Boolean)
    .reduce((todo, l) => (!todo ? l : `${todo}${/[.:;,!?…]$/.test(todo) ? ' ' : ' · '}${l}`), '');
  if (linea.length <= max) return linea;
  const corte = linea.slice(0, max);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > max / 2 ? corte.slice(0, espacio) : corte).replace(/[\s,.;:]+$/, '')}…`;
}

/** Preguntas para empezar: solo las que esta persona puede hacer. */
export function sugerenciasPara(puede: (permiso: string) => boolean): string[] {
  const todas: [string, string][] = [
    ['analiticas.ver', '¿Cuánto vendí esta semana?'],
    ['analiticas.ver', '¿Qué productos se están por agotar?'],
    ['productos.editar', 'Ayúdame a crear un producto'],
    ['canales.publicar', '¿Cómo publico en Falabella?'],
    ['productos.ver', '¿Qué productos no están publicados?'],
    ['ventas.ver', '¿Qué ventas tengo por enviar?'],
  ];
  const suyas = todas.filter(([p]) => puede(p)).map(([, t]) => t).slice(0, 4);
  return suyas.length ? suyas : ['¿Qué puedo hacer en Synkro?'];
}
