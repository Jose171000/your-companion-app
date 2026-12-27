// Prueba de las reglas de Fechas comerciales. Se ejecuta con: node scripts/probar-fechas.ts
import { cuandoCae, detalleDeCampana, diaCorto, loQueFalta } from '../src/lib/fechas-logic.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};
const hoy = '2026-12-27';
igual('el año solo si es otro', [diaCorto('2026-12-31', hoy), diaCorto('2027-02-14', hoy)], ['31 dic', '14 feb 2027']);
const f = (id: any, dia: string | null, hasta: string | null) => ({ id, nombre: '', mensaje: '', dia, desde: dia, hasta });
igual('cuándo cae', [cuandoCae(f('cyber', null, null), hoy), cuandoCae(f('verano', '2027-01-01', '2027-03-20'), hoy), cuandoCae(f('madre', '2027-05-09', '2027-05-09'), hoy)], ['Tú eliges los días', 'Hasta el 20 mar 2027', '9 may 2027']);
const p = { productos: 1, mensaje: 'Hola', desde: hoy, hasta: '2027-01-02' };
igual('completo', loQueFalta(p, hoy), null);
igual('lo que falta', [loQueFalta({ ...p, productos: 0 }, hoy), loQueFalta({ ...p, mensaje: ' a ' }, hoy), loQueFalta({ ...p, hasta: '' }, hoy), loQueFalta({ ...p, hasta: '2026-12-01' }, hoy), loQueFalta({ ...p, desde: '2026-12-01', hasta: '2026-12-02' }, hoy)], ['Elige al menos un producto.', 'Escribe el mensaje de la imagen.', 'Elige desde y hasta qué día se muestran.', 'El último día no puede ser antes del primero.', 'Esos días ya pasaron.']);
const c = { estado: 'activa' as const, desde: '2026-12-27', hasta: '2027-01-02', productos: 3, puestas: 1, omitidas: 2 };
igual('detalle', [detalleDeCampana(c, hoy), detalleDeCampana({ ...c, estado: 'poniendo' }, hoy)], ['1 producto · del 27 dic al 2 ene 2027 · en 2 no se pudo', '1 de 3 productos · del 27 dic al 2 ene 2027']);
console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN');
process.exitCode = fallos ? 1 : 0;
