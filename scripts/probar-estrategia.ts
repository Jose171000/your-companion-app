// Prueba de la sección «Estrategia» (orden de las columnas y textos). Se ejecuta con: node scripts/probar-estrategia.ts
import { deQuien, fechaCorta, ordenar } from '../src/lib/estrategia-logic.ts';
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

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
