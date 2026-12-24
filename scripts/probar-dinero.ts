// Prueba del control de dinero (fechas, importes y textos). Se ejecuta con: node scripts/probar-dinero.ts
import { detalleDeFila, diaCorto, dinero, hoyEnLima, leerImporte, moverPeriodo, movimientosDe, nombreDePeriodo } from '../src/lib/dinero-logic.ts';
import type { Fila } from '../src/lib/dinero-logic.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};
const f = (x: Partial<Fila>): Fila => ({ clave: 'x', origen: 'apunte', id: '1', storeId: null, recurringId: null, nombre: 'x', categoria: 'Oficina', monto: 10, moneda: 'PEN', estimado: false, vence: '2026-12-05', hecho: false, pagadoEl: null, cuentaId: null, marcable: true, atrasado: false, ...x });

igual('el mes cambia de año en los dos sentidos', [moverPeriodo('2026-12', 1), moverPeriodo('2026-01', -1)], ['2027-01', '2025-12']);
igual('nombre del mes', nombreDePeriodo('2026-09'), 'Setiembre 2026');
igual('de noche en Perú sigue siendo el mismo día', hoyEnLima(new Date('2027-01-01T03:00:00Z')), '2026-12-31');
igual('el año se dice solo si es otro', [diaCorto('2026-12-05', '2026-12'), diaCorto('2025-12-05', '2026-12')], ['5 dic', '5 dic 2025']);
igual('importes que se aceptan', ['1250.5', '1,250.50', '99,90', 'S/ 420', ' 7 ', '$ 20'].map((t) => leerImporte(t)), [1250.5, 1250.5, 99.9, 420, 7, 20]);
igual('importes que no', ['', 'abc', '0', '-5', '1.234', '1,25,3', '1e5'].map((t) => leerImporte(t)), [null, null, null, null, null, null, null]);
igual('un saldo puede ser cero o negativo', [leerImporte('0', true), leerImporte('-50.5', true)], [0, -50.5]);
igual('dinero negativo y en dólares', [dinero(-5), dinero(20, 'USD')], ['− S/ 5.00', '$ 20.00']);
igual('detalle pendiente, atrasado y hecho', [
  detalleDeFila(f({}), '2026-12', 'gasto'),
  detalleDeFila(f({ atrasado: true, recurringId: 'r' }), '2026-12', 'gasto'),
  detalleDeFila(f({ hecho: true, pagadoEl: '2026-12-09' }), '2026-12', 'ingreso'),
], ['Oficina · vence el 5 dic', 'Oficina · venció el 5 dic · fijo', 'Oficina · cobrado el 9 dic']);
igual('la comisión sin cerrar avisa que es estimada', [detalleDeFila(f({ estimado: true }), '2026-12', 'ingreso'), detalleDeFila(f({ estimado: true, monto: 0 }), '2026-12', 'ingreso')],
  ['Oficina · vence el 5 dic · estimado con lo vendido hasta hoy', 'Oficina · vence el 5 dic · según lo que venda']);
igual('movimientos: solo lo hecho, lo último primero', movimientosDe([f({ id: 'a', hecho: true, pagadoEl: '2026-12-01' }), f({ id: 'b' })], [f({ id: 'c', hecho: true, pagadoEl: '2026-12-03' })]).map((m) => [m.id, m.tipo]), [['c', 'gasto'], ['a', 'ingreso']]);

if (fallos) { console.error(`${fallos} fallos`); process.exit(1); }
