// Prueba de Referidos (importes, enlaces y código guardado). Se ejecuta con: node scripts/probar-referidos.ts
import { enlaceDe, enlaceDeWhatsApp, guardarCodigo, hayImporte, importes, leerCodigo, telefonoValido } from '../src/lib/referidos-logic.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};

igual('sin nada', importes({}).replace(/\u00a0/g, ' '), 'S/ 0.00');
igual('soles', importes({ PEN: 150 }).replace(/\u00a0/g, ' '), 'S/ 150.00');
igual('dos monedas, soles primero', importes({ USD: 20, PEN: 150 }).replace(/\u00a0/g, ' '), 'S/ 150.00 + $ 20.00');
igual('hay importe', [hayImporte({}), hayImporte({ PEN: 0 }), hayImporte({ USD: 1 })], [false, false, true]);
igual('enlace', enlaceDe('https://x.pe', 'ana-ab12'), 'https://x.pe/r/ana-ab12');
igual('whatsapp lleva el enlace codificado', enlaceDeWhatsApp('https://x.pe/r/a').endsWith('https%3A%2F%2Fx.pe%2Fr%2Fa'), true);
igual('teléfonos', ['+51 987 654 321', '12345', '', '1'.repeat(16)].map(telefonoValido), [true, false, false, false]);
const dia = 86_400_000;
igual('código vigente', leerCodigo(guardarCodigo('ana-ab12', 0), 29 * dia), 'ana-ab12');
igual('código vencido', leerCodigo(guardarCodigo('ana-ab12', 0), 31 * dia), null);
igual('sin código o dañado', [leerCodigo(null, 0), leerCodigo('{', 0), leerCodigo('{}', 0)], [null, null, null]);

if (fallos) { console.log(`\n${fallos} fallos`); process.exit(1); }
console.log('\nTodo bien');
