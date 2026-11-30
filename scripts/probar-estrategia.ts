// Prueba de la sección «Estrategia» (orden de las columnas y textos). Se ejecuta con: node scripts/probar-estrategia.ts
import { deQuien, diasDeHorarios, fechaCorta, fechaYHora, ordenar, semanasDe, tituloDeMes } from '../src/lib/estrategia-logic.ts';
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

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
