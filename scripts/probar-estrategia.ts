// Prueba de la sección «Estrategia» (orden de las columnas y textos). Se ejecuta con: node scripts/probar-estrategia.ts
import { etapaDeLaColina, puntoEnLaColina, trazoDeLaColina, agendaDelProyecto, haceCuanto, listasDelProyecto, resumenDeResultados, separarTareasIa, campoCompleto, camposQueFaltan, datosParaEnviar, contarPorEstado, describirFuente, nombreDeCanal, deQuien, etiquetaDeProyecto, lineasQueCoinciden, pestanasDe, diasDeHorarios, estadoDeTienda, fechaCorta, fechaYHora, filtrarCuentas, iniciales, ordenar, semanasDe, separarPortafolio, tituloDeMes } from '../src/lib/estrategia-logic.ts';
import type { Tarea } from '../src/lib/estrategia-api.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};

const t = (id: string, dueDate: string | null, vencida = false, status = 'por_hacer') => ({ id, dueDate, vencida, status }) as Tarea;
igual('vencidas primero, luego por fecha y sin fecha al final', ordenar([t('sin', null), t('dic', '2026-12-01'), t('vieja', '2026-01-01', true), t('otra', '2026-12-02', false, 'listo')], 'por_hacer').map((x) => x.id), ['vieja', 'dic', 'sin']);
igual('de quién: sin persona del equipo es Synkro', deQuien({ side: 'synkro', assigneeName: null }, false), 'Synkro');
igual('de quién: lo del cliente, dicho al cliente', deQuien({ side: 'cliente', assigneeName: null }, false), 'Tu equipo');
igual('de quién: lo del cliente, dicho a la agencia', deQuien({ side: 'cliente', assigneeName: null }, true), 'Cliente');
igual('la fecha no se corre de día', [fechaCorta('2026-12-01'), fechaCorta('2026-01-31')], ['1 dic', '31 ene']);

igual('los huecos se agrupan por día de Lima (las 23:00 de Lima ya son el día siguiente en UTC)', diasDeHorarios(['2026-12-01T14:00:00Z', '2026-12-02T04:00:00Z', '2026-12-02T14:00:00Z']).map((d) => [d.titulo, d.horas.length]), [['mar 1 dic', 2], ['mié 2 dic', 1]]);
igual('fecha y hora de Lima', fechaYHora('2026-12-01T14:30:00Z'), 'mar 1 dic, 09:30');

const semanas = semanasDe(['2026-12-01', '2026-12-08']);
igual('semanas completas de lunes a domingo, cruzando de mes', [semanas.length, semanas[0][0].clave, semanas[1][6].clave], [2, '2026-11-30', '2026-12-13']);
igual('solo se pueden elegir los días con huecos', semanas.flat().filter((d) => d.disponible).map((d) => d.numero), [1, 8]);
igual('sin huecos no hay calendario', semanasDe([]), []);
igual('título del mes', tituloDeMes('2026-12-01'), 'Diciembre 2026');

const tienda = (name: string, managed: boolean, enRiesgo: boolean, responsables: string[] = ['Ana Torres'], total = 1) => ({ name, managed, enRiesgo, total, proyectos: 0, responsables: responsables.map((n) => ({ userId: n, name: n, principal: true })) }) as any;
const cuentas = [{ id: '1', name: 'Casa Norte', ruc: '20601234567', avance: 1, tiendas: [tienda('Calzado', true, false), tienda('Outlet', true, true), tienda('Web', false, false, [])] }] as any;
const nombres = (c: any[]) => c.flatMap((x) => x.tiendas.map((y: any) => y.name));
igual('filtros del portafolio', [nombres(filtrarCuentas(cuentas, 'gestionadas', '')), nombres(filtrarCuentas(cuentas, 'sync', '')), nombres(filtrarCuentas(cuentas, 'riesgo', ''))], [['Calzado', 'Outlet'], ['Web'], ['Outlet']]);
igual('busca por RUC, responsable o tienda, sin tildes', [nombres(filtrarCuentas(cuentas, 'todas', '2060')).length, nombres(filtrarCuentas(cuentas, 'todas', 'ana tórres')), nombres(filtrarCuentas(cuentas, 'todas', 'nadie'))], [3, ['Calzado', 'Outlet'], []]);
igual('estado de una tienda', [estadoDeTienda(tienda('a', false, true)).texto, estadoDeTienda(tienda('a', true, true, [])).texto, estadoDeTienda(tienda('a', true, true)).texto, estadoDeTienda(tienda('a', true, false)).texto], ['Sin gestión', 'Por asignar', 'En riesgo', 'En camino']);
igual('sin pendientes ni proyectos es «Sin empezar»', estadoDeTienda(tienda('a', true, false, ['x'], 0)).texto, 'Sin empezar');
igual('lo gestionado va aparte de lo de solo sincronización', [nombres(separarPortafolio(cuentas).gestionadas), nombres(separarPortafolio(cuentas).sync)], [['Calzado', 'Outlet'], ['Web']]);
igual('iniciales', [iniciales('ana maría torres'), iniciales('Luis')], ['AM', 'L']);

igual('pestañas del cliente y de la agencia', [pestanasDe(true, false).map((p) => p.id), pestanasDe(true, true).map((p) => p.id), pestanasDe(false, true).map((p) => p.id), pestanasDe(false, false).map((p) => p.id)], [['resumen', 'proyectos', 'reuniones', 'solicitudes'], ['objetivos', 'proyectos', 'reuniones', 'solicitudes', 'vista'], ['reuniones', 'solicitudes'], ['reuniones', 'solicitudes']]);
igual('el cliente que edita el objetivo tiene su pestaña', pestanasDe(true, false, true).map((p) => p.id), ['resumen', 'objetivos', 'proyectos', 'reuniones', 'solicitudes']);
igual('cifras de un proyecto', contarPorEstado([t('a', null, true, 'en_curso'), t('b', null, false, 'listo'), t('c', null, true, 'listo'), t('d', null, false, 'revision_cliente')] as any), { porEstado: { por_hacer: 0, en_curso: 1, revision_cliente: 1, listo: 2 }, total: 4, vencidas: 1 });
igual('etiqueta de un proyecto', [etiquetaDeProyecto({ enRiesgo: true, avance: 10, total: 3 }).texto, etiquetaDeProyecto({ enRiesgo: false, avance: 100, total: 3 }).texto, etiquetaDeProyecto({ enRiesgo: false, avance: null, total: 0 }).texto, etiquetaDeProyecto({ enRiesgo: false, avance: 30, total: 3 }).texto], ['En riesgo', 'Terminado', 'Sin empezar', 'En camino']);
igual('buscar en la transcripción', [lineasQueCoinciden('[10:00] Ana: Hola\n\n[10:01] José: Subimos el Banner de Navidad', 'navidad').length, lineasQueCoinciden('[10:00] Ana: Hola\n[10:01] José: Adiós', '').length, lineasQueCoinciden('[10:00] Ana: Reunión', 'reunion').length, lineasQueCoinciden('[10:00] Ana: Hola', 'zzz').length], [1, 2, 1, 0]);

igual('qué se está contando en un resultado', [
  describirFuente({ tipo: 'ventas', canales: ['falabella'] }, { desde: '2026-12-01', hasta: '2026-12-31' }),
  describirFuente({ tipo: 'ventas', canales: ['web', 'mercadolibre'] }, { desde: '2026-12-01', hasta: null }),
  describirFuente({ tipo: 'pedidos' }, { desde: '2026-11-15', hasta: '2026-12-31' }),
  describirFuente({ tipo: 'canales' }),
  describirFuente({ tipo: 'productos', canales: ['ripley'] }),
], ['Ventas de Falabella, desde el 1 dic hasta el 31 dic', 'Ventas de la web y Mercado Libre, desde el 1 dic', 'Pedidos, desde el 15 nov hasta el 31 dic', 'Canales conectados', 'Productos publicados de Ripley']);
igual('nombre de un canal', [nombreDeCanal('mercadolibre'), nombreDeCanal('otro')], ['Mercado Libre', 'otro']);

const campos = [
  { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
  { clave: 'canales', etiqueta: 'Canales', tipo: 'canales', requerido: true },
  { clave: 'fotos', etiqueta: 'Fotos', tipo: 'fotos', requerido: true, minimo: 3 },
  { clave: 'notas', etiqueta: 'Notas', tipo: 'texto_largo', requerido: false },
] as any[];
igual('qué falta en una solicitud', [camposQueFaltan(campos, {}).map((c) => c.clave), camposQueFaltan(campos, { nombre: 'x', canales: ['web'], fotos: ['a', 'b'] }).map((c) => c.clave), camposQueFaltan(campos, { nombre: 'x', canales: ['web'], fotos: ['a', 'b', 'c'] }).length], [['nombre', 'canales', 'fotos'], ['fotos'], 0]);
igual('campo completo', [campoCompleto(campos[0], { nombre: '  ' }), campoCompleto(campos[0], { nombre: 'x' }), campoCompleto(campos[1], { canales: [] }), campoCompleto(campos[2], { fotos: ['a', 'b', 'c'] })], [false, true, false, true]);
igual('datos para enviar sin vacíos', datosParaEnviar({ nombre: 'x', notas: '  ', canales: [], precio: 0, fotos: undefined }), { nombre: 'x', precio: 0 });

igual('resumen de lo que pasó con una tarea', [resumenDeResultados([{ resultado: 'aplicado' }, { resultado: 'aplicado' }, { resultado: 'pendiente de aprobación' }, { resultado: 'no se hizo' }]), resumenDeResultados([]), resumenDeResultados(null), resumenDeResultados([{ resultado: 'raro' }])], ['2 guardados · 1 pendientes en Revisión · 1 sin hacer', '', '', '1 raro']);
igual('tareas de la IA abiertas y registro', (() => { const r = separarTareasIa([{ status: 'propuesta' }, { status: 'aplicada' }, { status: 'por_aprobar' }, { status: 'deshecha' }] as any); return [r.abiertas.length, r.registro.map((t: any) => t.status)]; })(), [2, ['aplicada', 'deshecha']]);

const ahoraP = new Date('2026-12-01T20:00:00Z');
igual('hace cuánto', [haceCuanto('2026-12-01T19:59:40Z', ahoraP), haceCuanto('2026-12-01T19:15:00Z', ahoraP), haceCuanto('2026-12-01T18:00:00Z', ahoraP), haceCuanto('2026-11-30T20:00:00Z', ahoraP), haceCuanto('2026-11-27T20:00:00Z', ahoraP), haceCuanto('2026-11-10T20:00:00Z', ahoraP)], ['ahora', 'hace 45 min', 'hace 2 h', 'hace 1 día', 'hace 4 días', '10 nov']);
igual('agenda del proyecto: lo próximo en orden, sin lo pasado ni lo listo', agendaDelProyecto(
  [{ startAt: '2026-12-12T15:00:00Z', reasonLabel: 'Seguimiento' }, { startAt: '2026-11-20T15:00:00Z', reasonLabel: 'Vieja' }],
  [{ title: 'Entrega lote 3', dueDate: '2026-12-14', status: 'en_curso' }, { title: 'Ya hecha', dueDate: '2026-12-13', status: 'listo' }, { title: 'Sin fecha', dueDate: null, status: 'por_hacer' }],
  { name: 'Catálogo', endDate: '2026-12-20' }, '2026-12-01',
), [{ fecha: '2026-12-12', titulo: 'Seguimiento', tipo: 'reunion' }, { fecha: '2026-12-14', titulo: 'Entrega lote 3', tipo: 'tarea' }, { fecha: '2026-12-20', titulo: 'Cierre de Catálogo', tipo: 'cierre' }]);
igual('una reunión de las 22:00 de Lima cae en su día de Lima', agendaDelProyecto([{ startAt: '2026-12-13T03:00:00Z', reasonLabel: 'Tarde' }], [], undefined, '2026-12-01')[0].fecha, '2026-12-12');
igual('listas del proyecto, según quién mira, sin las vacías', [listasDelProyecto([{ status: 'por_hacer' }, { status: 'en_curso' }, { status: 'revision_cliente' }] as any, true).map((l) => [l.titulo, l.tareas.length]), listasDelProyecto([{ status: 'revision_cliente' }] as any, false)[0].titulo], [[['Pendientes', 2], ['Esperan al cliente', 1]], 'Esperan tu revisión']);

igual('la colina: el inicio abajo a la izquierda, la cima al centro y el final abajo a la derecha', [puntoEnLaColina(0), puntoEnLaColina(50), puntoEnLaColina(100)], [{ x: 12, y: 96 }, { x: 150, y: 18 }, { x: 288, y: 96 }]);
igual('un punto fuera de 0 a 100 se queda en el borde', [puntoEnLaColina(-30).x, puntoEnLaColina(250).x], [12, 288]);
igual('el trazo de la colina tiene 51 puntos y empieza en el inicio', [trazoDeLaColina().split(' ').length, trazoDeLaColina().split(' ')[0]], [51, '12,96']);
igual('etapas de la colina', [etapaDeLaColina(10), etapaDeLaColina(50), etapaDeLaColina(80)], ['Descubriendo cómo hacerlo', 'En la cima: ya se sabe cómo', 'Ejecutando']);

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
