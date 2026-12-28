/** La tabla «Roles y permisos» de Estrategia: marcar y quitar casillas. Lógica pura; el servidor repite las mismas reglas. */

export type AccionDeEstrategia = 'ver' | 'objetivo' | 'proyectos' | 'pendientes' | 'mover' | 'confirmar' | 'reuniones' | 'resumen';
export type ColumnaDeRol = 'lider' | 'dueno' | 'editor' | 'lector';
export type TipoDeCliente = 'agencia' | 'herramienta' | 'unico';
export type Matriz = Record<AccionDeEstrategia, Record<ColumnaDeRol, boolean>>;
export type PermisosDeEstrategia = Record<AccionDeEstrategia, boolean>;

export const COLUMNAS_DE_ROL: { id: ColumnaDeRol; nombre: string; lado: 'synkro' | 'cliente' }[] = [
  { id: 'lider', nombre: 'Líder de gestión', lado: 'synkro' },
  { id: 'dueno', nombre: 'Dueño', lado: 'cliente' },
  { id: 'editor', nombre: 'Editor', lado: 'cliente' },
  { id: 'lector', nombre: 'Solo lectura', lado: 'cliente' },
];

const NECESITA: Partial<Record<AccionDeEstrategia, AccionDeEstrategia>> = { objetivo: 'ver', proyectos: 'ver', pendientes: 'ver', mover: 'ver', confirmar: 'ver', reuniones: 'resumen' };

/** Al marcar algo se marca lo que necesita; al quitarlo se quita lo que no puede vivir sin ello. */
export function alternar(m: Matriz, accion: AccionDeEstrategia, columna: ColumnaDeRol): Matriz {
  const valor = !m[accion][columna];
  const cambian = new Set<AccionDeEstrategia>([accion]);
  if (valor) { const base = NECESITA[accion]; if (base) cambian.add(base); }
  else (Object.keys(NECESITA) as AccionDeEstrategia[]).filter((a) => NECESITA[a] === accion).forEach((a) => cambian.add(a));
  return Object.fromEntries((Object.keys(m) as AccionDeEstrategia[]).map((a) => [a, cambian.has(a) ? { ...m[a], [columna]: valor } : m[a]])) as Matriz;
}

/** Cuántas casillas cambian respecto a lo guardado. */
export const cambiosEntre = (a: Matriz, b: Matriz): number =>
  (Object.keys(a) as AccionDeEstrategia[]).reduce((n, x) => n + COLUMNAS_DE_ROL.filter((c) => a[x][c.id] !== b[x][c.id]).length, 0);
