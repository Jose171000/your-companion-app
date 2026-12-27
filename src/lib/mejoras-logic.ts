/** Mejorar fichas: puntaje de cada ficha y propuestas de la IA que la persona aprueba. Lógica pura, sin React. */

export interface PuntoDeRevision {
  clave: string;
  etiqueta: string;
  ok: boolean;
  detalle: string | null;
  /** true: la IA puede proponerlo; false: le toca a la persona. */
  ia: boolean;
}

export interface RevisionDeFicha {
  clave: string;
  productId: string;
  ids: string[];
  grupoId: string | null;
  sku: string;
  nombre: string;
  puntaje: number;
  revision: PuntoDeRevision[];
}

export interface ResumenDeOptimizacion {
  total: number;
  promedio: number | null;
  porMejorar: number;
  conAyudaDeIA: number;
  /** Las que más lo necesitan primero, hasta el tope de una tanda. */
  siguientes: string[];
  maximo: number;
}

export interface CampoPropuesto {
  id: string;
  tipo: "titulo" | "descripcion" | "html" | "marca" | "categoria" | "atributo" | "medidas";
  etiqueta: string;
  antes: string | null;
  despues: string;
  /** Por qué conviene confirmarlo (es una estimación); null si no hace falta. */
  dudoso: string | null;
}

export type EstadoDeMejora = "en_cola" | "preparando" | "propuesta" | "sin_ia" | "sin_cambios" | "aplicada" | "error";

export interface ItemDeMejora extends RevisionDeFicha {
  variantes: number;
  estado: EstadoDeMejora;
  mensaje: string | null;
  campos: CampoPropuesto[];
}

export interface LoteDeMejoras {
  id: string;
  total: number;
  terminados: number;
  terminado: boolean;
  items: ItemDeMejora[];
}

export interface MejoraAprobada { clave: string; campos: string[]; titulo?: string; descripcion?: string }
/** Casillas que la persona cambió («clave|campo» → marcada). Lo que no está aquí sigue su valor inicial. */
export type Casillas = Record<string, boolean>;
export type Correcciones = Record<string, { titulo?: string; descripcion?: string }>;

export type Nivel = "bien" | "regular" | "bajo";
export const nivelDe = (puntaje: number): Nivel => (puntaje >= 90 ? "bien" : puntaje >= 75 ? "regular" : "bajo");

/** Un dato estimado empieza sin marcar: se aplica solo si la persona lo confirma. */
export const estaMarcado = (item: ItemDeMejora, campo: CampoPropuesto, casillas: Casillas): boolean => casillas[`${item.clave}|${campo.id}`] ?? !campo.dudoso;

/** Lo que se manda al aplicar: solo fichas con propuesta y algo marcado. Una corrección vacía o igual a la propuesta no se manda. */
export function aprobadas(items: ItemDeMejora[], casillas: Casillas, correcciones: Correcciones): MejoraAprobada[] {
  return items.filter((i) => i.estado === "propuesta").flatMap((i) => {
    const marcados = i.campos.filter((c) => estaMarcado(i, c, casillas));
    if (!marcados.length) return [];
    const corregido = (id: "titulo" | "descripcion") => {
      const campo = marcados.find((c) => c.id === id);
      const nuevo = correcciones[i.clave]?.[id]?.trim();
      return campo && nuevo && nuevo !== campo.despues ? nuevo : undefined;
    };
    const titulo = corregido("titulo");
    const descripcion = corregido("descripcion");
    return [{ clave: i.clave, campos: marcados.map((c) => c.id), ...(titulo ? { titulo } : {}), ...(descripcion ? { descripcion } : {}) }];
  });
}

/** El texto de una descripción con formato, para leerla sin sus etiquetas. */
export function sinEtiquetas(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(p|div|h[1-6]|ul|ol|tr|table)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{2,}/g, "\n").trim();
}

export const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;
