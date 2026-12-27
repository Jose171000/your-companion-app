// Prueba de las reglas de combos y packs. Se ejecuta con: node scripts/probar-combos.ts
import { ahorroDe, conDescuento, elQueLimita, leerPrecio, loQueFalta, paraEnviar, TODAS } from '../src/lib/combos-logic.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};
const item = (productId: string, over: any = {}): any => ({ productId, nombre: productId, imagen: null, cantidad: 1, ...over });

igual('manda la variante elegida', paraEnviar('combo', [item('a', { groupId: 'g', variante: 'a38' }), item('b', { cantidad: 2 })]), [{ productId: 'a38', cantidad: 1 }, { productId: 'b', cantidad: 2 }]);
igual('todas las variantes', paraEnviar('pack', [item('a', { groupId: 'g', variante: TODAS, cantidad: 2 }), item('b')]), [{ productId: 'a', cantidad: 2, todasLasVariantes: true }]);
igual('sin productos', loQueFalta('combo', []), 'Elige los productos.');
igual('combo de uno solo', loQueFalta('combo', [item('a', { cantidad: 3 })]), 'Agrega otro producto: un combo lleva al menos 2 distintos.');
igual('pack de una unidad', loQueFalta('pack', [item('a')]), 'Un pack lleva 2 o más unidades.');
igual('falta elegir la variante', loQueFalta('combo', [item('a', { groupId: 'g' }), item('b')]), 'Elige la variante de «a».');
igual('dos con todas', loQueFalta('combo', [item('a', { groupId: 'g', variante: TODAS }), item('b', { groupId: 'h', variante: TODAS })]), 'Solo un producto puede ir con todas sus variantes: en los demás elige cuál.');
igual('listo', [loQueFalta('combo', [item('a'), item('b')]), loQueFalta('pack', [item('a', { cantidad: 2 })]), loQueFalta('regalo', [item('a'), item('b')])], [null, null, null]);
igual('descuento', [conDescuento(479.8, 10), conDescuento(99.99, 15)], [431.82, 84.99]);
igual('ahorro', [ahorroDe(431.82, 479.8), ahorroDe(500, 479.8)?.bien, ahorroDe(479.8, 479.8)?.bien, ahorroDe(null, 10), ahorroDe(10, null)], [{ texto: 'El comprador ahorra S/ 47.98 (10 %)', bien: true }, false, false, null, null]);
igual('precio escrito', [leerPrecio('12,5'), leerPrecio(''), leerPrecio('-3'), leerPrecio('abc')], [12.5, null, null, null]);
igual('el que limita', [elQueLimita([{ alcanzaPara: 3 }, { alcanzaPara: 9 }])?.alcanzaPara, elQueLimita([{ alcanzaPara: 3 }, { alcanzaPara: 3 }]), elQueLimita([{ alcanzaPara: 3 }])], [3, null, null]);

console.log(fallos ? `${fallos} fallo(s)` : 'Todo bien');
process.exit(fallos ? 1 : 0);
