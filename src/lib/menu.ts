import type { ConPestanas } from './pestanas';

/** El menú de la app: qué grupos y submenús ve cada quien. Lo usan el menú lateral, el buscador y la barra del celular. */

export interface Lugar {
  seccion: string;
  pestana?: [ConPestanas, string];
  /** Parte de la pantalla hasta la que se baja. */
  ancla?: string;
}
export interface Contador { texto: string; tono: 'error' | 'aviso' | 'nuevo'; detalle?: string }
export interface Hijo { id: string; etiqueta: string; lugar: Lugar; contador?: Contador }
export interface ItemDeMenu { id: string; etiqueta: string; lugar: Lugar; hijos: Hijo[]; contador?: Contador }
export interface GrupoDeMenu { titulo: string; conTienda?: boolean; items: ItemDeMenu[] }

export interface QuienVeElMenu {
  rol: 'superadmin' | 'contador' | 'cliente';
  /** ¿Puede ver esta sección? (su cuenta y su rol en la tienda activa) */
  ve: (seccion: string) => boolean;
  verCanales: boolean;
  verVentas: boolean;
  tienda: { managed: boolean; responsable: boolean } | null;
  /** Lleva el portafolio de Estrategia: superadmin o responsable de alguna tienda. */
  agencia: boolean;
  contadores: { cobros?: number; estrategia?: number; altas?: number; errores?: number };
}

const contador = (n: number | undefined, tono: Contador['tono'], detalle: string): Contador | undefined =>
  n ? { texto: n > 999 ? '999+' : String(n), tono, detalle: `${n} ${detalle}` } : undefined;

const FINANZAS: Hijo[] = [
  { id: 'control', etiqueta: 'Control de dinero', lugar: { seccion: 'admin', pestana: ['admin', 'finanzas'], ancla: 'fin-control' } },
  { id: 'por-cobrar', etiqueta: 'Por cobrar', lugar: { seccion: 'admin', pestana: ['admin', 'finanzas'], ancla: 'fin-por-cobrar' } },
  { id: 'por-pagar', etiqueta: 'Por pagar', lugar: { seccion: 'admin', pestana: ['admin', 'finanzas'], ancla: 'fin-por-pagar' } },
  { id: 'movimientos', etiqueta: 'Movimientos', lugar: { seccion: 'admin', pestana: ['admin', 'finanzas'], ancla: 'fin-movimientos' } },
];

export const PESTANAS_DE_SUPERADMIN: { id: string; titulo: string }[] = [
  { id: 'notificaciones', titulo: 'Notificaciones' },
  { id: 'clientes', titulo: 'Clientes' },
  { id: 'facturacion', titulo: 'Facturación' },
  { id: 'solicitudes', titulo: 'Solicitudes' },
  { id: 'crm', titulo: 'CRM' },
  { id: 'referidos', titulo: 'Referidos' },
  { id: 'gestion', titulo: 'Gestión' },
  { id: 'actividad', titulo: 'Actividad' },
  { id: 'costos', titulo: 'Costos' },
  { id: 'claves-mcp', titulo: 'Claves MCP' },
];

export function armarMenu(q: QuienVeElMenu): GrupoDeMenu[] {
  const { contadores: c } = q;
  const suelto = (id: string, etiqueta: string, extra: Partial<ItemDeMenu> = {}): ItemDeMenu => ({ id, etiqueta, lugar: { seccion: id }, hijos: [], ...extra });
  const enEstrategia = (id: string, etiqueta: string): Hijo => ({ id, etiqueta, lugar: { seccion: 'estrategia', pestana: ['estrategia', id] } });

  // Dentro de una cuenta solo se entra desde aquí a la tienda activa, si le corresponde.
  const susCuentas = q.rol === 'superadmin' || !!q.tienda?.responsable;
  const estrategia = suelto('estrategia', 'Estrategia', {
    hijos: q.agencia
      ? [
          enEstrategia('cuentas', 'Todas las cuentas'),
          ...(q.tienda && susCuentas
            ? [...(q.tienda.managed ? [enEstrategia('objetivos', 'Objetivos'), enEstrategia('proyectos', 'Tareas y proyectos')] : []), enEstrategia('reuniones', 'Reuniones'), enEstrategia('solicitudes', 'Solicitudes')]
            : []),
          ...(q.rol === 'superadmin' ? [enEstrategia('roles', 'Roles y permisos')] : []),
        ]
      : q.tienda?.managed
        ? [enEstrategia('resumen', 'Resumen'), enEstrategia('proyectos', 'Tareas y proyectos'), enEstrategia('reuniones', 'Reuniones'), enEstrategia('solicitudes', 'Solicitudes')]
        : [],
    contador: contador(c.estrategia, 'aviso', 'por atender: tareas por confirmar y solicitudes'),
  });
  if (estrategia.hijos.length === 1) estrategia.hijos = [];

  const enCanales = (id: string, etiqueta: string): Hijo => ({ id, etiqueta, lugar: { seccion: 'marketplaces', pestana: ['marketplaces', id] } });
  const deLaTienda: ItemDeMenu[] = [
    q.rol === 'superadmin' ? suelto('resumen', 'Resumen') : suelto('dashboard', q.rol === 'contador' ? 'Inicio' : 'Resumen'),
    suelto('conecta-ia', 'Conecta tu IA', { contador: { texto: 'Nuevo', tono: 'nuevo' } }),
    ...(q.agencia && q.rol !== 'cliente' ? [] : [estrategia]),
    suelto('products', 'Productos', { contador: contador(c.errores, 'aviso', 'productos con error en algún canal') }),
    suelto('ai-products', 'IA Productos'),
    suelto('linea', 'Línea gráfica'),
    suelto('marketplaces', 'Canales', {
      hijos: [
        ...(q.verCanales ? [enCanales('canales', 'Canales'), enCanales('tablero', 'Tablero')] : []),
        ...(q.verVentas ? [enCanales('ventas', 'Ventas')] : []),
        ...(q.verCanales ? [enCanales('revision', 'Revisión')] : []),
      ],
    }),
    suelto('analytics', 'Analíticas', {
      hijos: [
        { id: 'ventas', etiqueta: 'Ventas del periodo', lugar: { seccion: 'analytics', pestana: ['analytics', 'plataforma'], ancla: 'ana-ventas' } },
        { id: 'evolucion', etiqueta: 'Evolución de ventas', lugar: { seccion: 'analytics', pestana: ['analytics', 'plataforma'], ancla: 'ana-evolucion' } },
        { id: 'ganadores', etiqueta: 'Productos ganadores', lugar: { seccion: 'analytics', pestana: ['analytics', 'plataforma'], ancla: 'ana-ganadores' } },
      ],
    }),
    // El superadmin lo tiene en su propio submenú.
    ...(q.rol === 'superadmin' ? [] : [suelto('crm', 'CRM')]),
  ];

  const finanzas: ItemDeMenu = { id: 'finanzas', etiqueta: 'Finanzas', lugar: { seccion: 'admin', pestana: ['admin', 'finanzas'] }, hijos: FINANZAS };
  const enAdmin = (id: string): Lugar => ({ seccion: 'admin', pestana: ['admin', id] });
  const agencia: ItemDeMenu[] =
    q.rol === 'superadmin'
      ? [
          suelto('dashboard', 'Inicio'),
          suelto('cartera', 'Cartera y cobros', { contador: contador(c.cobros, 'error', 'cobros vencidos o de hoy') }),
          estrategia,
          finanzas,
          {
            id: 'superadmin', etiqueta: 'Superadmin', lugar: { seccion: 'admin', pestana: ['admin', 'clientes'] },
            hijos: PESTANAS_DE_SUPERADMIN.map((p) => ({ id: p.id, etiqueta: p.titulo, lugar: enAdmin(p.id), ...(p.id === 'solicitudes' ? { contador: contador(c.altas, 'aviso', 'cuentas por aprobar') } : {}) })),
          },
        ]
      : q.rol === 'contador'
        ? [finanzas, { id: 'facturacion', etiqueta: 'Facturación', lugar: enAdmin('facturacion'), hijos: [] }]
        : [];

  const grupos: GrupoDeMenu[] = [
    { titulo: 'Agencia', items: agencia },
    { titulo: q.rol === 'cliente' ? 'Mi tienda' : 'Tienda', conTienda: true, items: deLaTienda },
    { titulo: 'Crece con Synkro', items: [suelto('referidos', 'Referidos', { contador: { texto: 'Gana 15%', tono: 'nuevo' } })] },
  ];
  return grupos.map((g) => ({ ...g, items: g.items.filter((i) => q.ve(i.lugar.seccion)) })).filter((g) => g.items.length);
}

/** El sitio del menú que corresponde a lo que se está viendo. */
export function lugarActual(menu: readonly GrupoDeMenu[], seccion: string, pestanas: Partial<Record<ConPestanas, string>>): { item: string | null; hijo: string | null } {
  const items = menu.flatMap((g) => g.items).filter((i) => i.lugar.seccion === seccion);
  if (!items.length) return { item: null, hijo: null };
  const abierta = (l: Lugar) => !!l.pestana && pestanas[l.pestana[0]] === l.pestana[1];
  // Finanzas y Superadmin son la misma sección: la pestaña abierta dice cuál es.
  const item = items.find((i) => abierta(i.lugar) || i.hijos.some((h) => abierta(h.lugar))) ?? items[0];
  // Un enlace a una parte de la pantalla no se marca: al bajar con la rueda dejaría de ser cierto.
  return { item: item.id, hijo: item.hijos.find((h) => !h.lugar.ancla && abierta(h.lugar))?.id ?? null };
}

export const EN_LA_BARRA = 3;
/** Las pestañas de abajo en el celular; la última siempre es «Más», que abre el menú completo. */
export function pestanasDeLaBarra(menu: readonly GrupoDeMenu[], rol: QuienVeElMenu['rol']): { id: string; etiqueta: string; lugar: Lugar }[] {
  const items = menu.flatMap((g) => g.items);
  const orden: [string, string][] =
    rol === 'superadmin' ? [['dashboard', 'Inicio'], ['cartera', 'Cartera'], ['resumen', 'Tienda'], ['finanzas', 'Finanzas']]
      : rol === 'contador' ? [['dashboard', 'Inicio'], ['finanzas', 'Finanzas'], ['facturacion', 'Facturación']]
        : [['dashboard', 'Inicio'], ['products', 'Productos'], ['marketplaces', 'Canales'], ['analytics', 'Analíticas'], ['estrategia', 'Estrategia']];
  return orden.flatMap(([id, etiqueta]) => { const i = items.find((x) => x.id === id); return i ? [{ id, etiqueta, lugar: i.lugar }] : []; }).slice(0, EN_LA_BARRA);
}

const plano = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const coincide = (texto: string, busqueda: string) => { const t = plano(texto); return plano(busqueda).split(/\s+/).every((p) => t.includes(p)); };

/** Con otras palabras también se llega: así busca la gente. */
const TAMBIEN: Record<string, string> = {
  dashboard: 'dashboard portada', resumen: 'dashboard', cartera: 'clientes planes cuotas comisiones pagos', marketplaces: 'marketplaces conectar mercado libre falabella ripley',
  tablero: 'precio stock publicaciones errores', revision: 'aprobar cambios', ventas: 'pedidos', analytics: 'reportes', 'ai-products': 'crear producto carga masiva inteligencia artificial',
  linea: 'logo colores marca', referidos: 'comision recomendar', 'conecta-ia': 'claude chatgpt mcp conector asistente inteligencia artificial', settings: 'perfil contraseña equipo sesiones notificaciones', finanzas: 'dinero caja', estrategia: 'gestion',
};

export interface Resultado { clave: string; etiqueta: string; dentroDe: string | null; lugar: Lugar }
/** Todo lo que el buscador puede abrir del menú. */
export function buscarEnElMenu(menu: readonly GrupoDeMenu[], busqueda: string): Resultado[] {
  const todo: (Resultado & { palabras: string })[] = menu.flatMap((g) => g.items).flatMap((i) => [
    { clave: i.id, etiqueta: i.etiqueta, dentroDe: null, lugar: i.lugar, palabras: `${i.etiqueta} ${TAMBIEN[i.id] ?? ''}` },
    ...i.hijos.map((h) => ({ clave: `${i.id}.${h.id}`, etiqueta: h.etiqueta, dentroDe: i.etiqueta, lugar: h.lugar, palabras: `${i.etiqueta} ${h.etiqueta} ${TAMBIEN[h.id] ?? ''}` })),
  ]);
  todo.push({ clave: 'settings', etiqueta: 'Configuración', dentroDe: null, lugar: { seccion: 'settings' }, palabras: `Configuración ${TAMBIEN.settings}` });
  const sirven = busqueda.trim() ? todo.filter((r) => coincide(r.palabras, busqueda)) : todo.filter((r) => !r.dentroDe);
  return sirven.map(({ palabras: _, ...r }) => r);
}
