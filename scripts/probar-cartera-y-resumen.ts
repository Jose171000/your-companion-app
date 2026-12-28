import assert from "node:assert/strict";
import { avisoDeCobro, entraEn, filtrarCartera, inicialesDeTienda } from "../src/lib/cartera-logic.ts";
import { fraseDelResumen, porReponer } from "../src/lib/resumen-logic.ts";

const cliente = (nombre: string, modelo: string, estadoPago: string | null, diasParaPago: number | null) =>
  ({ nombre, dueno: `${nombre.toLowerCase()}@prueba.pe`, plan: { modelo, estadoPago, diasParaPago } }) as never as Parameters<typeof entraEn>[1];
const lista = [
  cliente("Zapatería Ñandú", "fijo", "vencido", -3), cliente("Hoy", "mixto", "vence_hoy", 0), cliente("Siete", "comision", "por_vencer", 7),
  cliente("Ocho", "fijo", "al_dia", 8), cliente("SinFecha", "fijo", null, null), cliente("SinPlan", "ninguno", null, null),
];
const ver = (f: Parameters<typeof entraEn>[0], q = "") => filtrarCartera(lista, f, q).map((c) => c.nombre);
assert.equal(ver("todas").length, 6);
assert.deepEqual(ver("vencidas"), ["Zapatería Ñandú"]);
assert.deepEqual(ver("hoy"), ["Hoy"]);
assert.deepEqual(ver("semana"), ["Hoy", "Siete"]);
assert.deepEqual(ver("sin-plan"), ["SinPlan"]);
assert.deepEqual(ver("todas", " zapateria nandu "), ["Zapatería Ñandú"]);
assert.deepEqual(ver("todas", "ocho@"), ["Ocho"]);
assert.deepEqual(ver("hoy", "ocho"), []);
assert.equal(inicialesDeTienda("Zapatería Prueba SAC"), "ZP");
assert.equal(inicialesDeTienda("laihome"), "LA");
assert.equal(inicialesDeTienda("  "), "?");
assert.match(avisoDeCobro("t", "vencido").body, /venció el \{fecha_cobro\}/);
assert.match(avisoDeCobro("t", "al_dia").body, /vence el \{fecha_cobro\}/);

const s = (n: Record<string, unknown> = {}) => ({
  ventas: { mes: { pedidos: 2, importe: 300 }, mesAnterior: { pedidos: 1, importe: 200 }, variacion: 50, porCanal: [] },
  stockBajo: [{ id: "1", name: "A", sku: "A", stock: 1 }], canales: [], catalogo: { conError: 0 }, ...n,
}) as never as Parameters<typeof fraseDelResumen>[0];
const i = { ganadoras: [{ sku: "A", reponer: true }, { sku: "B", reponer: true }, { sku: "C", reponer: false }], porDespachar: { total: 1, vencidos: 0, hoy: 1 }, pendientesDeRevision: 0 } as never as Parameters<typeof fraseDelResumen>[1];
const din = (n: number) => `S/ ${n}`;
assert.equal(porReponer(s(), i), 2);
assert.equal(fraseDelResumen(s(), i, din), "Este mes vendiste S/ 300 en 2 pedidos, 50 % más que el mes pasado. Tienes 1 venta por despachar y 2 productos por reponer.");
assert.equal(fraseDelResumen(s({ stockBajo: [], ventas: { mes: { pedidos: 0, importe: 0 }, variacion: null } }), null, din), "Este mes todavía no hay ventas. Todo lo demás está en orden.");
assert.match(fraseDelResumen(s({ stockBajo: [], canales: [{ status: "error" }], catalogo: { conError: 3 } }), null, din), /Tienes 1 canal por reconectar y 3 publicaciones con error\.$/);
console.log("Cartera y Resumen: bien");
