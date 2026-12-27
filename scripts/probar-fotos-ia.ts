// Prueba de las reglas de Fotos con IA. Se ejecuta con: node scripts/probar-fotos-ia.ts
import { eleccionVigente, enCurso, porQueNoPedir, porQueNoUsar } from '../src/lib/fotos-ia-logic.ts';
import { esDeTienda } from '../src/lib/rutas-de-tienda.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};
const f = (id: string, estado: any): any => ({ id, estado, toma: 'blanco', url: null, aviso: null, nota: null });
const fotos = [f('a', 'lista'), f('b', 'generando'), f('c', 'pendiente'), f('d', 'error'), f('e', 'lista')];
igual('en curso', enCurso(fotos).map((x) => x.id), ['b', 'c']);
igual('se puede pedir', porQueNoPedir({ base: 1, tomas: 2, quedan: 2 }), null);
igual('no se puede pedir', [{ base: 0, tomas: 1, quedan: 9 }, { base: 1, tomas: 0, quedan: 9 }, { base: 1, tomas: 1, quedan: 0 }, { base: 1, tomas: 3, quedan: 1 }].map((x) => !!porQueNoPedir(x)), [true, true, true, true]);
igual('lo elegido conserva el orden y pierde lo que ya no está', eleccionVigente(fotos, ['e', 'x', 'a', 'd'], 'a'), { ids: ['e', 'a'], principal: 'a' });
igual('la principal tiene que estar elegida', eleccionVigente(fotos, ['e'], 'a').principal, null);
igual('espacio en el producto', [porQueNoUsar(2, 2), !!porQueNoUsar(3, 2), !!porQueNoUsar(1, 0)], [null, true, true]);
igual('lleva la tienda activa', [esDeTienda('/ai-photos?productId=1'), esDeTienda('/ai-photos/use'), esDeTienda('/ai-photos')], [true, true, true]);
console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
