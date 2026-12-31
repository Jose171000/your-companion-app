/** Reglas de la Línea gráfica que no dependen de la pantalla (probadas con scripts/probar-linea.ts). */

export const COLORES = [
  { id: 'principal', nombre: 'Principal', uso: 'La franja donde va tu mensaje' },
  { id: 'secundario', nombre: 'Secundario', uso: 'Etiquetas y adornos' },
  { id: 'fondo', nombre: 'Fondo', uso: 'Detrás del producto' },
  { id: 'texto', nombre: 'Texto', uso: 'Las letras del mensaje' },
] as const;
export type ColorId = (typeof COLORES)[number]['id'];
export type Colores = Record<ColorId, string | null>;
export type EstiloDeFoto = 'portada' | 'detalle' | 'tomas' | 'uso';
export const ESTILOS: { id: EstiloDeFoto; nombre: string; detalle: string }[] = [
  { id: 'portada', nombre: 'Portada con fondo blanco', detalle: 'Lo que piden los marketplaces' },
  { id: 'detalle', nombre: 'Foto de detalle', detalle: 'Material, costuras o acabado de cerca' },
  { id: 'tomas', nombre: 'Varias tomas', detalle: 'De frente, de lado y por detrás' },
  { id: 'uso', nombre: 'Foto en uso', detalle: 'El producto en su ambiente' },
];

export const MAX_SELLOS = 10;
export const MAX_SELLO = 24;
export const MAX_REGLAS = 12;
export const MAX_REGLA = 80;
export const PESO_DE_LOGO = 5 * 1024 * 1024;
export const ACEPTAR_LOGOS = '.png,.svg,.webp,.jpg,.jpeg,image/png,image/svg+xml,image/webp,image/jpeg';

export interface Borrador { colores: Colores; letra: string | null; tono: string | null; sellos: string[]; mostrar: string[]; evitar: string[]; fotos: EstiloDeFoto[] }
export interface Logo { id: string; uso: 'principal' | 'blanco' | 'categoria'; nombre: string | null; url: string; transparente: boolean }

export const borradorDe = (l: Borrador): Borrador => ({
  colores: { principal: l.colores.principal, secundario: l.colores.secundario, fondo: l.colores.fondo, texto: l.colores.texto },
  letra: l.letra, tono: l.tono, sellos: l.sellos, mostrar: l.mostrar, evitar: l.evitar, fotos: ESTILOS.map((e) => e.id).filter((id) => l.fotos.includes(id)),
});
export const hayCambios = (a: Borrador, b: Borrador) => JSON.stringify(borradorDe(a)) !== JSON.stringify(borradorDe(b));

/** «c2183f» o «#c21» → «#C2183F»; nulo si no es un color. */
export function hexDe(texto: string): string | null {
  const t = texto.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(t)) return `#${[...t].map((c) => c + c).join('')}`.toUpperCase();
  return /^[0-9a-f]{6}$/i.test(t) ? `#${t.toUpperCase()}` : null;
}

/** Agrega a una lista sin repetir; devuelve la misma si no hay nada que agregar o ya está llena. */
export function agregar(lista: string[], texto: string, max: number): string[] {
  const t = texto.replace(/\s+/g, ' ').trim();
  return !t || lista.length >= max || lista.some((x) => x.toLowerCase() === t.toLowerCase()) ? lista : [...lista, t];
}

/** Por qué no se puede subir ese archivo; nulo si se puede. */
export function problemaDelLogo(f: { name: string; size: number }): string | null {
  if (!/\.(png|svg|webp|jpe?g)$/i.test(f.name)) return 'Usa un logo en PNG o SVG (también sirven WebP y JPG).';
  return f.size > PESO_DE_LOGO ? 'El logo pesa más de 5 MB.' : null;
}

export interface Marca { colores: boolean; logo: string | null; sello: string | null }
/** ¿Hay algo de la línea gráfica que se pueda poner en una imagen? */
export const sirveParaImagenes = (l: Pick<Borrador, 'colores' | 'letra' | 'sellos'> & { logos: Logo[] }) =>
  !!l.letra || l.sellos.length > 0 || l.logos.some((x) => x.uso !== 'blanco') || Object.values(l.colores).some(Boolean);
export const marcaInicial = (l: { logos: Logo[] }): Marca => ({ colores: true, logo: l.logos.some((x) => x.uso === 'principal') ? 'principal' : null, sello: null });
