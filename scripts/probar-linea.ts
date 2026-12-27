// Prueba de las reglas de la Línea gráfica. Se ejecuta con: node scripts/probar-linea.ts
import { agregar, borradorDe, hayCambios, hexDe, marcaInicial, problemaDelLogo, sirveParaImagenes } from '../src/lib/linea-logic.ts';
import { esDeTienda } from '../src/lib/rutas-de-tienda.ts';

let fallos = 0;
const igual = (nombre: string, obtenido: unknown, esperado: unknown) => {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK ' : 'MAL'} ${nombre}${ok ? '' : ` -> ${JSON.stringify(obtenido)} (esperado ${JSON.stringify(esperado)})`}`);
};
const nada: any = { colores: { principal: null, secundario: null, fondo: null, texto: null }, letra: null, tono: null, sellos: [], mostrar: [], evitar: [], fotos: [], logos: [] };
const logo = (uso: any): any => ({ id: uso, uso, nombre: null, url: '', transparente: true });
igual('colores escritos a mano', ['c2183f', '#abc', ' #C2183F ', 'rojo', '#12'].map(hexDe), ['#C2183F', '#AABBCC', '#C2183F', null, null]);
igual('agregar sin repetir', agregar(['Cuero'], ' cuero ', 5), ['Cuero']);
igual('agregar limpia espacios', agregar(['Cuero'], ' Memory   foam ', 5), ['Cuero', 'Memory foam']);
igual('lista llena', agregar(['a', 'b'], 'c', 2), ['a', 'b']);
igual('mismo contenido no es un cambio', hayCambios(nada, { ...nada, colores: { texto: null, fondo: null, secundario: null, principal: null } }), false);
igual('el orden de los estilos no es un cambio', hayCambios({ ...nada, fotos: ['uso', 'portada'] }, { ...nada, fotos: ['portada', 'uso'] }), false);
igual('un sello nuevo sí es un cambio', hayCambios(nada, { ...nada, sellos: ['Cuero'] }), true);
igual('el borrador no lleva los logos', 'logos' in borradorDe(nada), false);
igual('logos aceptados', [{ name: 'a.PNG', size: 1 }, { name: 'a.svg', size: 1 }, { name: 'a.jpeg', size: 1 }].map(problemaDelLogo), [null, null, null]);
igual('logos rechazados', [{ name: 'a.pdf', size: 1 }, { name: 'a.png', size: 6e6 }].map((f) => !!problemaDelLogo(f)), [true, true]);
igual('vacía no se ofrece en las imágenes', [sirveParaImagenes(nada), sirveParaImagenes({ ...nada, logos: [logo('blanco')] }), sirveParaImagenes({ ...nada, logos: [logo('principal')] })], [false, false, true]);
igual('el logo principal va marcado de inicio', [marcaInicial(nada).logo, marcaInicial({ logos: [logo('principal')] }).logo], [null, 'principal']);
igual('estas rutas llevan la tienda activa', ['/brand', '/brand/logos', '/combos', '/combos/preview', '/commercial-dates', '/products?x=1', '/sync/orders', '/ai/products/1', '/dashboard/summary?d=1', '/bulk-upload/products'].filter((r) => !esDeTienda(r)), []);
igual('estas no', ['/auth/login', '/admin/clients', '/ai/otra', '/dashboard/agency', '/brandy', '/stores'].filter(esDeTienda), []);
console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
