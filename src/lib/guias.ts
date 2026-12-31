/** Las guías de la app: qué hace cada herramienta y cómo se usa, con los nombres que hoy tienen sus botones. Si cambia una pantalla, se cambia aquí. */
export type GuiaId = 'linea' | 'fechas' | 'fotos-ia' | 'combos' | 'mejoras' | 'referidos' | 'configuracion' | 'finanzas';
export interface Guia {
  id: GuiaId;
  titulo: string;
  /** Para qué sirve, en una frase. */
  para: string;
  pasos: { titulo: string; detalle: string }[];
  /** Lo que la gente suele preguntar o dar por hecho mal. */
  buenoSaber: string[];
  /** Sección del menú donde está, y la herramienta que se abre al llegar. */
  donde: { seccion: 'linea' | 'products' | 'referidos' | 'settings' | 'admin'; abrir?: 'combo' | 'fechas'; texto: string };
}

export const GUIAS: readonly Guia[] = [
  {
    id: 'linea', titulo: 'Línea gráfica',
    para: 'Guardas una vez tu logo, tus colores y tu letra, y Synkro los pone en las imágenes que crea para tu tienda.',
    pasos: [
      { titulo: 'Sube tu logo', detalle: 'Mejor en PNG o SVG con fondo transparente. Se guarda al subirlo.' },
      { titulo: 'Elige tus colores y tu letra', detalle: 'Si no los tienes claros, pulsa «Que Synkrito la proponga»: los saca de tu logo y de tus productos. La muestra cambia mientras eliges. Al terminar, «Guardar».' },
      { titulo: 'Úsala en una fecha comercial', detalle: 'En Productos › «Fechas comerciales», la imagen ya sale con tu logo y tus colores. Ahí mismo puedes quitarlos.' },
    ],
    buenoSaber: [
      'No cambia las fotos que ya tienes: solo se usa en las imágenes nuevas que creas con Synkro.',
      'La foto principal nunca lleva logo ni texto, porque los marketplaces la rechazan.',
      'El tono decide cómo escribe la IA tus fichas y combos. Todo es opcional: lo que dejes vacío lo decide Synkro.',
    ],
    donde: { seccion: 'linea', texto: 'Ir a Línea gráfica' },
  },
  {
    id: 'fechas', titulo: 'Fechas comerciales',
    para: 'Pone en tus productos una foto de Navidad, Cyber Wow, Día de la Madre y otras fechas, y la quita sola cuando termina.',
    pasos: [
      { titulo: 'Ábrela en Productos', detalle: 'En el panel negro «Mejorar con IA», toca «Fechas comerciales».' },
      { titulo: 'Elige la fecha y los productos', detalle: 'Verás al momento cómo queda la imagen de cada uno.' },
      { titulo: 'Revisa el mensaje y los días', detalle: 'Puedes cambiar los dos. Desde y hasta deciden cuándo aparece y cuándo se va.' },
      { titulo: 'Pulsa «Poner las fotos ahora» o «Programar para la fecha»', detalle: 'La imagen entra como segunda foto. También puedes descargar una para tus redes.' },
    ],
    buenoSaber: [
      'Tu foto principal no cambia.',
      'Si marcas «Enviar también a los canales», la foto llega a los canales donde está publicado el producto. Un canal puede rechazar fotos con texto.',
      'Para quitarla antes: abre Fechas comerciales, baja a «Tus fechas» y pulsa «Quitar fotos».',
    ],
    donde: { seccion: 'products', abrir: 'fechas', texto: 'Abrir Fechas comerciales' },
  },
  {
    id: 'fotos-ia', titulo: 'Fotos con IA',
    para: 'Crea fotos nuevas de un producto a partir de las que ya tiene: fondo blanco, de lado, de cerca o en uso.',
    pasos: [
      { titulo: 'Marca un producto que ya tenga foto', detalle: 'La IA parte de una foto real. Se hace un producto a la vez.' },
      { titulo: 'Toca «Fotos con IA»', detalle: 'Está en el panel negro «Mejorar con IA» de Productos y en el menú de los tres puntos de cada producto.' },
      { titulo: 'Elige qué fotos quieres y pulsa «Crear»', detalle: 'Tardan uno o dos minutos. Puedes cerrar la ventana: seguirán ahí.' },
      { titulo: 'Revisa y agrega solo las buenas', detalle: 'Compáralas con tu foto real. Las que no elijas no se usan.' },
    ],
    buenoSaber: [
      'La IA puede inventar detalles, sobre todo de lados que tus fotos no muestran.',
      'Cada tienda tiene un número de fotos al mes; la ventana dice cuántas van.',
      'En Línea gráfica › «Más opciones» puedes decirle a la IA qué mostrar y qué no.',
    ],
    donde: { seccion: 'products', texto: 'Ir a Productos' },
  },
  {
    id: 'combos', titulo: 'Combos y packs',
    para: 'Junta varios productos, o varias unidades de uno, y los vende como uno solo.',
    pasos: [
      { titulo: 'Ábrelo en Productos', detalle: 'En el panel negro «Mejorar con IA», toca «Combos y packs».' },
      { titulo: 'Elige los productos y cuántas unidades lleva', detalle: 'Verás cuánto cuestan por separado y cuántos combos puedes armar con tu stock.' },
      { titulo: 'Pon el precio y el nombre', detalle: 'Los botones −5, −10 y −15 % calculan el descuento. «Escribir con IA» redacta el nombre y la descripción.' },
      { titulo: 'Pulsa «Crear» y publícalo', detalle: 'Queda sin publicar: ábrelo con «Gestionar» y elige los canales.' },
    ],
    buenoSaber: [
      'El stock del combo se calcula solo. Al vender uno, se descuentan los productos que lleva.',
      'La portada se arma sola con las fotos de los productos sobre fondo blanco.',
    ],
    donde: { seccion: 'products', abrir: 'combo', texto: 'Crear un combo' },
  },
  {
    id: 'mejoras', titulo: 'Mejorar fichas',
    para: 'La IA completa los títulos, las descripciones y los datos que les faltan a tus productos.',
    pasos: [
      { titulo: 'Mira el porcentaje de cada producto', detalle: 'Dice qué tan completa está su ficha. Tócalo para ver qué le falta.' },
      { titulo: 'Toca «Mejorar fichas»', detalle: 'En el panel negro de Productos. Toma los que marcaste o, si no marcaste ninguno, los que más lo necesitan.' },
      { titulo: 'Revisa cada propuesta y pulsa «Aplicar»', detalle: 'Nada cambia hasta que lo apliques.' },
    ],
    buenoSaber: ['Una ficha completa ayuda a que el canal acepte tu producto y a que lo encuentren.'],
    donde: { seccion: 'products', texto: 'Ir a Productos' },
  },
  {
    id: 'referidos', titulo: 'Referidos',
    para: 'Recomiendas Synkro a otro negocio y ganas una parte de lo que pague.',
    pasos: [
      { titulo: 'Comparte tu enlace o registra a la persona', detalle: 'Regístrala antes de que hable con nosotros: así la comisión es tuya.' },
      { titulo: 'Nosotros la atendemos', detalle: 'En «Tus referidos» ves en qué va cada una.' },
      { titulo: 'Cobras cuando paga', detalle: 'Con un plan mensual, ganas cada mes mientras dure.' },
    ],
    buenoSaber: ['Solo cuentan negocios nuevos, que nadie registró antes.'],
    donde: { seccion: 'referidos', texto: 'Ir a Referidos' },
  },
  {
    id: 'configuracion', titulo: 'Configuración',
    para: 'Tus datos, tu contraseña, tu equipo y qué notificaciones recibes.',
    pasos: [
      { titulo: 'Completa «Mi perfil»', detalle: 'El RUC y la razón social son los que usamos en tus comprobantes de pago.' },
      { titulo: 'Invita a tu equipo', detalle: 'En «Mi equipo» escribes el correo y eliges el rol, que decide qué puede ver y cambiar. La invitación dura 7 días.' },
      { titulo: 'Elige tus notificaciones', detalle: 'En la campana, por correo o en los dos. Solo cambia lo que recibes tú.' },
    ],
    buenoSaber: ['Si entraste desde un equipo que no reconoces, ve a «Contraseña y seguridad» y pulsa «Cerrar las demás sesiones».'],
    donde: { seccion: 'settings', texto: 'Ir a Configuración' },
  },
  {
    id: 'finanzas', titulo: 'Finanzas',
    para: 'Lo que entra y sale de la agencia cada mes, y cuánto queda.',
    pasos: [
      { titulo: 'Marca lo que ya cobraste', detalle: 'En «Por cobrar» salen solas las cuotas de tus clientes de este mes.' },
      { titulo: 'Anota los gastos', detalle: 'Con «Gasto». Si se repite, saldrá solo cada mes.' },
      { titulo: 'Mira lo que queda', detalle: '«Queda en el mes» resta los gastos a los ingresos, con lo pendiente incluido.' },
    ],
    buenoSaber: ['Lo que cuesta cada tienda y el margen que deja están en Superadmin › Costos.'],
    donde: { seccion: 'admin', texto: 'Ir a Finanzas' },
  },
];

export const guiaDe = (id: GuiaId): Guia => GUIAS.find((g) => g.id === id)!;

/** La guía que toca abrir según la pantalla en la que está la persona. */
export function guiaDeSeccion(seccion: string): GuiaId | null {
  // En Productos hay varias: se elige de la lista.
  if (seccion === 'products') return null;
  return GUIAS.find((g) => g.donde.seccion === seccion)?.id ?? null;
}
