/** Reglas puras de la pantalla Configuración. */
export type Tema = 'cobros' | 'stock' | 'ventas' | 'novedades';
export type Canal = 'campana' | 'correo';

export const TEXTO_DE_TEMA: Record<Tema, { titulo: string; detalle: string }> = {
  cobros: { titulo: 'Cobros y pagos', detalle: 'Recordatorios de tu plan. En la campana llegan siempre.' },
  stock: { titulo: 'Stock por agotarse', detalle: 'Cuando a un producto publicado le quedan pocas unidades o ninguna.' },
  ventas: { titulo: 'Ventas nuevas', detalle: 'Cada venta que entra en tus canales.' },
  novedades: { titulo: 'Novedades de Synkro', detalle: 'Funciones nuevas y anuncios.' },
};

export interface DatosDePerfil { nombre: string; apellido: string; celular: string; ruc: string; razonSocial: string }
type Errores = Partial<Record<keyof DatosDePerfil, string>>;

export const cambiosDePerfil = (antes: DatosDePerfil, ahora: DatosDePerfil) =>
  (Object.keys(antes) as (keyof DatosDePerfil)[]).filter((k) => antes[k].trim() !== ahora[k].trim());

/** Solo revisa lo que la persona cambió: un RUC antiguo mal escrito no debe impedirle corregir su nombre. */
export function erroresDePerfil(antes: DatosDePerfil, ahora: DatosDePerfil): Errores {
  const e: Errores = {};
  const cambio = new Set(cambiosDePerfil(antes, ahora));
  const v = (k: keyof DatosDePerfil) => ahora[k].trim();
  if (cambio.has('nombre') && v('nombre').length < 2) e.nombre = 'Escribe tu nombre.';
  if (cambio.has('apellido') && v('apellido').length < 2) e.apellido = 'Escribe tu apellido.';
  if (cambio.has('celular') && v('celular') && !/^\+?[\d\s()-]{6,20}$/.test(v('celular'))) e.celular = 'Escribe un celular válido, por ejemplo +51 987 654 321.';
  if (cambio.has('ruc') && !/^(10|15|16|17|20)\d{9}$/.test(v('ruc'))) e.ruc = 'El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.';
  if (cambio.has('razonSocial') && v('razonSocial').length < 3) e.razonSocial = 'Escribe la razón social completa.';
  return e;
}

export function problemaDeClave(actual: string, nueva: string, repetida: string): string | null {
  if (!actual) return 'Escribe tu contraseña actual.';
  if (nueva.length < 8 || !/\d/.test(nueva)) return 'La nueva contraseña necesita al menos 8 caracteres y un número.';
  if (nueva === actual) return 'La nueva contraseña debe ser distinta de la actual.';
  if (nueva !== repetida) return 'Las contraseñas no coinciden.';
  return null;
}

/** El cuadrado central de una foto, para que la cara no salga aplastada. */
export function recorteCuadrado(ancho: number, alto: number) {
  const lado = Math.min(ancho, alto);
  return { x: Math.round((ancho - lado) / 2), y: Math.round((alto - lado) / 2), lado };
}

export const inicialesDe = (nombre?: string | null, apellido?: string | null) => `${nombre?.trim()[0] ?? ''}${apellido?.trim()[0] ?? ''}`.toUpperCase() || 'U';

/** «Joli Joli», «A y B», «A, B y C». */
export const enLista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
