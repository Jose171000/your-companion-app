// Lógica de la sección «Estrategia», sin React, para poder probarla (node scripts/probar-estrategia.ts).
import type { CuentaDelPortafolio, EstadoDeTarea, Tarea, TiendaDeCuenta, ResultadoClave, CampoDeSolicitud, DatosDeSolicitud, ResultadoDeTareaIa, TareaIa } from './estrategia-api';

export const COLUMNAS: { estado: EstadoDeTarea; agencia: string; cliente: string }[] = [
  { estado: 'por_hacer', agencia: 'Por hacer', cliente: 'Por hacer' },
  { estado: 'en_curso', agencia: 'En curso', cliente: 'En curso' },
  { estado: 'revision_cliente', agencia: 'Revisión del cliente', cliente: 'Esperan tu revisión' },
  { estado: 'listo', agencia: 'Listo', cliente: 'Listo' },
];

/** Lo vencido primero, luego por fecha (sin fecha al final). Lo listo, lo más reciente tal como llega. */
export function ordenar(tareas: readonly Tarea[], estado: EstadoDeTarea): Tarea[] {
  const suyas = tareas.filter((t) => t.status === estado);
  if (estado === 'listo') return suyas;
  return [...suyas].sort((a, b) => Number(b.vencida) - Number(a.vencida) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
}

/** De quién es el pendiente, dicho para quien lo lee. */
export function deQuien(t: Pick<Tarea, 'side' | 'assigneeName'>, agencia: boolean): string {
  if (t.side === 'cliente') return t.assigneeName ?? (agencia ? 'Cliente' : 'Tu equipo');
  return t.assigneeName ?? 'Synkro';
}

/** Las horas se muestran siempre en la de Lima, esté donde esté quien mira. */
const LIMA = 'America/Lima';
export const horaDeLima = (iso: string) => new Intl.DateTimeFormat('es-PE', { timeZone: LIMA, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const claveDeDia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: LIMA }).format(new Date(iso));
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const tituloDeDia = (clave: string) => {
  const [a, m, d] = clave.split('-').map(Number);
  return `${DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]} ${fechaCorta(clave)}`;
};
export const fechaYHora = (iso: string) => `${tituloDeDia(claveDeDia(iso))}, ${horaDeLima(iso)}`;

/** Agrupa los huecos libres por día de Lima, en el orden en que llegan. */
export function diasDeHorarios(horarios: readonly string[]): { clave: string; titulo: string; horas: string[] }[] {
  const dias = new Map<string, string[]>();
  for (const h of horarios) {
    const c = claveDeDia(h);
    dias.set(c, [...(dias.get(c) ?? []), h]);
  }
  return [...dias.entries()].map(([clave, horas]) => ({ clave, titulo: tituloDeDia(clave), horas }));
}

const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
/** «2026-12-01» → «Diciembre 2026». */
export const tituloDeMes = (clave: string) => `${MESES_LARGOS[Number(clave.slice(5, 7)) - 1]} ${clave.slice(0, 4)}`;

/**
 * Las semanas completas (de lunes a domingo) que van del primer al último día con huecos. Cada casilla dice si ese día se puede
 * elegir. Son fechas sueltas, sin zona horaria: la cuenta se hace en UTC para que no se corran.
 */
export function semanasDe(claves: readonly string[]): { clave: string; numero: number; disponible: boolean }[][] {
  if (!claves.length) return [];
  const DIA = 24 * 3600 * 1000;
  const aTiempo = (c: string) => Date.parse(`${c}T00:00:00Z`);
  const lunesDe = (t: number) => t - ((new Date(t).getUTCDay() + 6) % 7) * DIA;
  const ordenadas = [...claves].sort();
  const libres = new Set(claves);
  const semanas = [];
  for (let lunes = lunesDe(aTiempo(ordenadas[0])); lunes <= aTiempo(ordenadas[ordenadas.length - 1]); lunes += 7 * DIA) {
    semanas.push(Array.from({ length: 7 }, (_, i) => {
      const clave = new Date(lunes + i * DIA).toISOString().slice(0, 10);
      return { clave, numero: Number(clave.slice(8)), disponible: libres.has(clave) };
    }));
  }
  return semanas;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
/** «2026-12-05» → «5 dic», sin pasar por fechas con zona horaria (que podrían correr el día). */
export function fechaCorta(iso: string): string {
  const [, mes, dia] = iso.split('-').map(Number);
  return `${dia} ${MESES[mes - 1]}`;
}

/** «hace 2 h», «hace 3 días»; pasada una semana, la fecha. */
export function haceCuanto(iso: string, ahora = new Date()): string {
  const min = Math.floor((ahora.getTime() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
  return fechaCorta(new Date(new Date(iso).getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10));
}

export interface ItemDeAgenda {
  fecha: string;
  titulo: string;
  tipo: 'reunion' | 'tarea' | 'cierre';
}

/** Lo que viene en un proyecto, en orden: reuniones de la tienda, pendientes con fecha y el cierre. `hoy` es AAAA-MM-DD en Lima. */
export function agendaDelProyecto(
  reuniones: readonly { startAt: string; reasonLabel: string }[],
  tareas: readonly Pick<Tarea, 'title' | 'dueDate' | 'status'>[],
  proyecto: { name: string; endDate: string | null } | undefined,
  hoy: string,
  maximo = 6,
): ItemDeAgenda[] {
  const items: ItemDeAgenda[] = [
    ...reuniones.map((r) => ({ fecha: new Date(new Date(r.startAt).getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10), titulo: r.reasonLabel, tipo: 'reunion' as const })),
    ...tareas.filter((t) => t.dueDate && t.status !== 'listo').map((t) => ({ fecha: t.dueDate as string, titulo: t.title, tipo: 'tarea' as const })),
    ...(proyecto?.endDate ? [{ fecha: proyecto.endDate, titulo: `Cierre de ${proyecto.name}`, tipo: 'cierre' as const }] : []),
  ];
  return items.filter((i) => i.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, maximo);
}

/** Los pendientes de un proyecto en listas, como las de Basecamp. Las vacías no salen. */
export function listasDelProyecto<T extends Pick<Tarea, 'status'>>(tareas: readonly T[], agencia: boolean): { titulo: string; tareas: T[] }[] {
  return [
    { titulo: 'Pendientes', tareas: tareas.filter((t) => t.status === 'por_hacer' || t.status === 'en_curso') },
    { titulo: agencia ? 'Esperan al cliente' : 'Esperan tu revisión', tareas: tareas.filter((t) => t.status === 'revision_cliente') },
    { titulo: 'Listas', tareas: tareas.filter((t) => t.status === 'listo') },
  ].filter((l) => l.tareas.length > 0);
}

/** Los días en que se puede preguntar un check-in (1 = lunes). */
export const DIAS_DE_CHECKIN = [
  { valor: 1, nombre: 'lunes' }, { valor: 2, nombre: 'martes' }, { valor: 3, nombre: 'miércoles' }, { valor: 4, nombre: 'jueves' },
  { valor: 5, nombre: 'viernes' }, { valor: 6, nombre: 'sábado' }, { valor: 7, nombre: 'domingo' },
];

const SALTO_X = 276 / 100;
/** Dónde cae un punto (0 a 100) sobre la colina dibujada en un lienzo de 300 × 120: sube hasta la cima en 50 y baja después. */
export function puntoEnLaColina(posicion: number): { x: number; y: number } {
  const p = Math.min(100, Math.max(0, posicion));
  return { x: Math.round((12 + p * SALTO_X) * 10) / 10, y: Math.round((96 - 78 * Math.sin((Math.PI * p) / 100)) * 10) / 10 };
}

/** La línea de la colina, para el trazo del dibujo. */
export function trazoDeLaColina(): string {
  return Array.from({ length: 51 }, (_, i) => puntoEnLaColina(i * 2)).map(({ x, y }) => `${x},${y}`).join(' ');
}

/** En qué momento va un punto de la colina, dicho con palabras. */
export const etapaDeLaColina = (posicion: number): string => (posicion < 45 ? 'Descubriendo cómo hacerlo' : posicion <= 55 ? 'En la cima: ya se sabe cómo' : 'Ejecutando');

export type PestanaDeEstrategia = 'resumen' | 'objetivos' | 'proyectos' | 'reuniones' | 'solicitudes' | 'vista';
export const PESTANAS_DE_TIENDA: { id: PestanaDeEstrategia; titulo: string; soloGestionada: boolean; para: 'agencia' | 'cliente' | 'todos' }[] = [
  { id: 'resumen', titulo: 'Resumen', soloGestionada: true, para: 'cliente' },
  { id: 'objetivos', titulo: 'Objetivos', soloGestionada: true, para: 'agencia' },
  { id: 'proyectos', titulo: 'Proyectos', soloGestionada: true, para: 'todos' },
  { id: 'reuniones', titulo: 'Reuniones', soloGestionada: false, para: 'todos' },
  { id: 'solicitudes', titulo: 'Solicitudes', soloGestionada: false, para: 'todos' },
  { id: 'vista', titulo: 'Vista del cliente', soloGestionada: true, para: 'agencia' },
];

/** Las pestañas de una tienda según quién mira: la agencia tiene Objetivos y «Vista del cliente»; el cliente, su Resumen (y Objetivos si su rol lo edita). */
export const pestanasDe = (managed: boolean, esAgencia: boolean, editaObjetivo = false) =>
  PESTANAS_DE_TIENDA.filter((p) => (managed || !p.soloGestionada) && (p.para === 'todos' || p.para === (esAgencia ? 'agencia' : 'cliente') || (editaObjetivo && p.id === 'objetivos')));

/** Cuántos pendientes hay en cada estado (y cuántos vencidos), para las cifras de un proyecto. */
export function contarPorEstado(tareas: readonly Pick<Tarea, 'status' | 'vencida'>[]) {
  const porEstado = { por_hacer: 0, en_curso: 0, revision_cliente: 0, listo: 0 } as Record<EstadoDeTarea, number>;
  for (const t of tareas) porEstado[t.status] += 1;
  return { porEstado, total: tareas.length, vencidas: tareas.filter((t) => t.vencida && t.status !== 'listo').length };
}

/** Cómo va un proyecto, en dos palabras. */
export function etiquetaDeProyecto(p: { enRiesgo: boolean; avance: number | null; total: number }): { texto: string; tono: 'riesgo' | 'bien' | 'neutro' } {
  if (p.enRiesgo) return { texto: 'En riesgo', tono: 'riesgo' };
  if (p.avance === 100) return { texto: 'Terminado', tono: 'bien' };
  return p.total === 0 ? { texto: 'Sin empezar', tono: 'neutro' } : { texto: 'En camino', tono: 'bien' };
}

export type FiltroDePortafolio = 'todas' | 'gestionadas' | 'sync' | 'riesgo';

const sinTildes = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Las cuentas con las tiendas que pasan el filtro y la búsqueda (por tienda, cuenta, RUC o responsable). Sin tiendas, la cuenta no sale. */
export function filtrarCuentas(cuentas: readonly CuentaDelPortafolio[], filtro: FiltroDePortafolio, busqueda: string): CuentaDelPortafolio[] {
  const termino = sinTildes(busqueda.trim());
  const pasa = (t: TiendaDeCuenta) =>
    filtro === 'todas' || (filtro === 'gestionadas' && t.managed) || (filtro === 'sync' && !t.managed) || (filtro === 'riesgo' && t.enRiesgo);
  return cuentas
    .map((c) => ({
      ...c,
      tiendas: c.tiendas.filter((t) => pasa(t) && (!termino || [c.name, c.ruc ?? '', t.name, ...t.responsables.map((r) => r.name)].some((v) => sinTildes(v).includes(termino)))),
    }))
    .filter((c) => c.tiendas.length);
}

/** Cómo va una tienda, en dos palabras. */
export function estadoDeTienda(t: Pick<TiendaDeCuenta, 'managed' | 'enRiesgo' | 'responsables' | 'proyectos' | 'total'>): { texto: string; tono: 'riesgo' | 'bien' | 'asignar' | 'sync' } {
  if (!t.managed) return { texto: 'Sin gestión', tono: 'sync' };
  if (!t.responsables.length) return { texto: 'Por asignar', tono: 'asignar' };
  if (t.enRiesgo) return { texto: 'En riesgo', tono: 'riesgo' };
  // Sin pendientes ni proyectos no se puede decir que va en camino.
  return !t.total && !t.proyectos ? { texto: 'Sin empezar', tono: 'sync' } : { texto: 'En camino', tono: 'bien' };
}

/**
 * Lo gestionado por un lado (cuentas con solo sus tiendas gestionadas) y lo de solo sincronización por otro, para que 19 tiendas
 * sin gestión no tapen las que se están trabajando.
 */
export function separarPortafolio(cuentas: readonly CuentaDelPortafolio[]): { gestionadas: CuentaDelPortafolio[]; sync: CuentaDelPortafolio[] } {
  const con = (managed: boolean) => cuentas.map((c) => ({ ...c, tiendas: c.tiendas.filter((t) => t.managed === managed) })).filter((c) => c.tiendas.length);
  return { gestionadas: con(true), sync: con(false) };
}

export const iniciales = (nombre: string) => nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');

/** Las líneas de una transcripción que tienen lo buscado, sin importar tildes ni mayúsculas (todas si no se busca nada). */
export function lineasQueCoinciden(texto: string, busqueda: string): string[] {
  const lineas = texto.split('\n').filter((l) => l.trim());
  const termino = sinTildes(busqueda.trim());
  return termino ? lineas.filter((l) => sinTildes(l).includes(termino)) : lineas;
}

const NOMBRES_DE_CANAL: Record<string, string> = { falabella: 'Falabella', mercadolibre: 'Mercado Libre', ripley: 'Ripley', intercorp: 'Intercorp', woocommerce: 'WooCommerce', shopify: 'Shopify', yavendio: 'Yavendió', web: 'la web' };
/** El nombre de un canal tal como se lee. */
export const nombreDeCanal = (c: string) => NOMBRES_DE_CANAL[c] ?? c;

/** Qué se está contando en un resultado que se mide solo, dicho en una frase: «Ventas de Falabella, desde el 1 dic hasta el 31 dic». */
export function describirFuente(fuente: NonNullable<ResultadoClave['fuente']>, periodo?: { desde: string; hasta: string | null }): string {
  const canales = (fuente.canales ?? []).map(nombreDeCanal);
  const de = canales.length ? ` de ${canales.join(' y ')}` : '';
  const lapso = periodo ? `, desde el ${fechaCorta(periodo.desde)}${periodo.hasta ? ` hasta el ${fechaCorta(periodo.hasta)}` : ''}` : '';
  if (fuente.tipo === 'ventas') return `Ventas${de}${lapso}`;
  if (fuente.tipo === 'pedidos') return `Pedidos${de}${lapso}`;
  if (fuente.tipo === 'canales') return 'Canales conectados';
  return `Productos publicados${de}`;
}

/** ¿Este campo ya tiene lo que necesita? Las fotos, su mínimo; lo demás, algún valor. */
export function campoCompleto(c: CampoDeSolicitud, datos: DatosDeSolicitud): boolean {
  const v = datos[c.clave];
  if (c.tipo === 'fotos') return (Array.isArray(v) ? v.length : 0) >= (c.minimo ?? (c.requerido ? 1 : 0));
  if (Array.isArray(v)) return v.length > 0;
  return v !== undefined && v !== null && String(v).trim() !== '';
}

/** Lo que falta para poder decir «está todo»: los campos obligatorios sin completar. */
export const camposQueFaltan = (campos: readonly CampoDeSolicitud[], datos: DatosDeSolicitud) => campos.filter((c) => (c.requerido || (c.tipo === 'fotos' && (c.minimo ?? 0) > 0)) && !campoCompleto(c, datos));

/** Los datos sin los campos vacíos, listos para enviar. */
export function datosParaEnviar(datos: DatosDeSolicitud): DatosDeSolicitud {
  return Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === '') && !(Array.isArray(v) && v.length === 0)));
}

const ETIQUETA_DE_RESULTADO: Record<string, string> = {
  aplicado: 'guardados', 'pendiente de aprobación': 'pendientes en Revisión', hecho: 'hechos', parcial: 'a medias', 'no se hizo': 'sin hacer', 'sin cambios': 'sin cambios',
  deshecho: 'deshechos', retirado: 'retirados de Revisión', 'ya enviado': 'ya enviados al canal', revisar: 'para revisar',
};

/** Lo que pasó con una tarea, en una frase: «3 guardados · 2 pendientes en Revisión · 1 no se hizo». */
export function resumenDeResultados(resultados: readonly Pick<ResultadoDeTareaIa, 'resultado'>[] | null): string {
  if (!resultados?.length) return '';
  const cuenta = new Map<string, number>();
  for (const r of resultados) cuenta.set(r.resultado, (cuenta.get(r.resultado) ?? 0) + 1);
  return [...cuenta.entries()].map(([k, n]) => `${n} ${ETIQUETA_DE_RESULTADO[k] ?? k}`).join(' · ');
}

/** Cómo se llama el estado de una tarea para quien la lee. */
export const ESTADO_DE_TAREA_IA: Record<TareaIa['status'], string> = {
  propuesta: 'Por aprobar', por_aprobar: 'Espera aprobación', aplicando: 'Aplicándose', aplicada: 'Aplicada', descartada: 'Descartada', deshecha: 'Deshecha',
};

/** Las tareas que todavía esperan decisión, y el resto (el registro). */
export function separarTareasIa(tareas: readonly TareaIa[]): { abiertas: TareaIa[]; registro: TareaIa[] } {
  return { abiertas: tareas.filter((t) => t.status === 'propuesta' || t.status === 'por_aprobar'), registro: tareas.filter((t) => t.status !== 'propuesta' && t.status !== 'por_aprobar') };
}
