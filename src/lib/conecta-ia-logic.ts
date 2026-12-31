/** «Conecta tu IA»: pasos, ejemplos y reglas que no dependen de la pantalla (probado con scripts/probar-conecta-ia.ts). */
import type { Permiso } from './store-permissions';

export type IdDeIa = 'claude' | 'chatgpt' | 'claude-code' | 'otra';
export interface Asistente {
  id: IdDeIa;
  nombre: string;
  /** Dónde se agrega la dirección, si tiene una página propia. */
  abrir?: { texto: string; url: string };
  /** Lo que se hace en el asistente después de copiar la dirección. */
  pasos: string[];
  nota?: string;
  /** Lo que se copia en lugar de la dirección. */
  comando?: (direccion: string) => string;
}

/** Pasos según la ayuda oficial de cada asistente (revisada en diciembre de 2026). El nombre en inglés va al lado: su menú puede estar en ese idioma. */
export const ASISTENTES: readonly Asistente[] = [
  {
    id: 'claude',
    nombre: 'Claude',
    abrir: { texto: 'Abrir los conectores de Claude', url: 'https://claude.ai/customize/connectors' },
    pasos: [
      'Pulsa «Agregar» (Add) y luego «Agregar conector personalizado» (Add custom connector).',
      'Pega la dirección, pulsa «Continuar» (Continue) y luego «Agregar» (Add).',
      'Busca Synkro en tu lista de conectores y pulsa «Conectar» (Connect).',
    ],
    nota: 'Funciona con el plan gratis, que admite un solo conector de este tipo. En cuentas de empresa, primero lo agrega el dueño de la cuenta de Claude. Una vez conectado, también sirve en la app del celular.',
  },
  {
    id: 'chatgpt',
    nombre: 'ChatGPT',
    abrir: { texto: 'Abrir los plugins de ChatGPT', url: 'https://chatgpt.com/plugins' },
    pasos: [
      'Pulsa el botón «+» y luego «Agregar servidor MCP personalizado» (Add custom MCP server).',
      'Escribe «Synkro» como nombre, pega la dirección en «URL del servidor» (Server URL) y deja la autenticación en OAuth.',
      'Acepta el aviso, pulsa «Crear como plugin» (Create as a plugin) e instálalo.',
      'En el chat, escribe @ y elige Synkro.',
    ],
    nota: 'Se hace en la web de ChatGPT, no en la app del celular. Si no ves la opción, tu plan no la incluye o la controla el administrador de tu cuenta de ChatGPT.',
  },
  {
    id: 'claude-code',
    nombre: 'Claude Code',
    comando: (direccion) => `claude mcp add --transport http synkro ${direccion}`,
    pasos: ['Pega el comando en tu terminal.', 'Abre Claude Code, escribe /mcp, elige synkro e inicia sesión.'],
  },
  {
    id: 'otra',
    nombre: 'Otra IA',
    pasos: [
      'En sus ajustes, busca «conectores», «integraciones» o «servidor MCP remoto».',
      'Agrega uno nuevo de tipo HTTP y pega la dirección.',
      'Si pregunta cómo iniciar sesión, elige OAuth.',
    ],
    nota: 'Sirve cualquier asistente que acepte servidores MCP remotos con inicio de sesión (OAuth).',
  },
];

export const loQueSeCopia = (a: Asistente, direccion: string) => (a.comando ? a.comando(direccion) : direccion);

export interface Ejemplo { texto: string; permiso: Permiso }
/** Solo lo que las herramientas del MCP ya hacen hoy. */
export const EJEMPLOS: readonly { titulo: string; ejemplos: readonly Ejemplo[] }[] = [
  {
    titulo: 'Pregúntale por tu negocio',
    ejemplos: [
      { texto: '¿Qué vendí esta semana y en qué canal?', permiso: 'analiticas.ver' },
      { texto: '¿Cuáles son mis productos ganadores de este mes?', permiso: 'analiticas.ver' },
      { texto: '¿Qué productos tienen poco stock?', permiso: 'productos.ver' },
    ],
  },
  {
    titulo: 'Arregla tus fichas',
    ejemplos: [
      { texto: '¿Qué le falta a este producto para publicarlo en Falabella?', permiso: 'canales.publicar' },
      { texto: 'Cambia el material a «cuero» en Mercado Libre', permiso: 'productos.editar' },
      { texto: '¿Qué fichas están más incompletas? Prepara mejoras con IA', permiso: 'productos.editar' },
    ],
  },
  {
    titulo: 'Fotos, combos y marca',
    ejemplos: [
      { texto: 'Crea una foto con fondo blanco de este producto', permiso: 'productos.editar' },
      { texto: 'Arma un combo con el bolso y la billetera', permiso: 'productos.editar' },
      { texto: 'Haz la guía de tallas de estas sandalias', permiso: 'productos.editar' },
    ],
  },
  {
    titulo: 'Ventas y campañas',
    ejemplos: [
      { texto: 'Registra una venta por WhatsApp: 2 sandalias a 89 soles', permiso: 'ventas.registrar' },
      { texto: 'Prepara las fotos de Navidad para mis bolsos', permiso: 'productos.editar' },
      { texto: 'Dame el Excel de las ventas de este mes', permiso: 'ventas.descargar' },
    ],
  },
  {
    titulo: 'Tu estrategia',
    ejemplos: [
      { texto: '¿Cómo va mi objetivo y qué pendientes están vencidos?', permiso: 'estrategia.ver' },
      { texto: 'Pídele a Synkro 4 publicaciones para la campaña de verano', permiso: 'solicitudes.crear' },
      { texto: 'Reserva una reunión con mi equipo de Synkro esta semana', permiso: 'reuniones.reservar' },
    ],
  },
  {
    titulo: 'Pídele que trabaje por ti',
    ejemplos: [
      { texto: 'Crea un producto nuevo y dame un enlace para subir sus fotos', permiso: 'productos.editar' },
      { texto: 'Publica este producto en Falabella y Ripley', permiso: 'canales.publicar' },
      { texto: 'Baja 10% el precio de mis zapatillas', permiso: 'inventario.editar' },
      { texto: 'Muéstrame los cambios por aprobar y aprueba los de precio', permiso: 'cambios.aprobar' },
    ],
  },
];

/** Solo para superadmins: el trabajo de la agencia. */
export const EJEMPLOS_DE_AGENCIA = {
  titulo: 'Tu agencia',
  ejemplos: [
    '¿Qué tengo que atender hoy en la agencia?',
    '¿Qué clientes tienen el cobro vencido y cuánto deben?',
    'Anota que Tienda Luna pagó hoy su plan, a la cuenta BCP',
    '¿Cuánto me queda este mes después de los gastos?',
    'Avisa a todas las tiendas que el lunes no atendemos',
  ],
} as const;

/** Los ejemplos que el rol de la persona permite: pedir lo que no puede hacer solo daría un error. */
export const ejemplosPara = (puede: (p: Permiso) => boolean) =>
  EJEMPLOS.map((g) => ({ ...g, ejemplos: g.ejemplos.filter((e) => puede(e.permiso)) })).filter((g) => g.ejemplos.length);

type Conexion = { id: string; revokedAt: string | null; expiresAt: string | null };
export const conexionesActivas = <C extends Conexion>(todas: readonly C[], ahora = Date.now()): C[] =>
  todas.filter((c) => !c.revokedAt && !(c.expiresAt && new Date(c.expiresAt).getTime() <= ahora));

/** «Claude (OAuth)» → «Claude»: el detalle técnico no le dice nada a la persona. */
export const nombreDeConexion = (nombre: string) => nombre.replace(/\s*\(OAuth\)$/i, '');

/** Las que aparecieron desde la última vez que se miró. Sin una mirada anterior no hay ninguna «nueva». */
export const recienConectadas = <C extends { id: string }>(antes: ReadonlySet<string> | null, activas: readonly C[]): C[] =>
  antes ? activas.filter((c) => !antes.has(c.id)) : [];
