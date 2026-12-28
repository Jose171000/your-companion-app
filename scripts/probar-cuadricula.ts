import assert from "node:assert/strict";
import { pastillasDeCanal, precioDeTarjeta, tamanoAlCambiar } from "../src/lib/cuadricula-logic.ts";

const pub = (marketplace: string, status: string, account: string | null = null, error: string | null = null) =>
  ({ marketplace, channel: marketplace === "falabella" ? "Falabella" : "Ripley", account, status, statusLabel: status, error });
const conectados = [{ id: "falabella", nombre: "Falabella" }, { id: "mercadolibre", nombre: "Mercado Libre" }];
const ver = (...a: Parameters<typeof pastillasDeCanal>) => pastillasDeCanal(...a).map((p) => [p.texto, p.tono]);

assert.deepEqual(ver([{ channels: [pub("falabella", "published")] }], 1, conectados), [["Falabella", "ok"], ["Mercado Libre", "falta"]]);
assert.deepEqual(ver([{ channels: [] }], 1, []), []);
// Grupo: cuenta las publicadas; un error manda sobre lo demás.
assert.deepEqual(ver([{ channels: [pub("falabella", "published")] }, { channels: [pub("falabella", "published")] }], 2, []), [["Falabella 2/2", "ok"]]);
assert.deepEqual(ver([{ channels: [pub("falabella", "published")] }, { channels: [] }], 2, []), [["Falabella 1/2", "pendiente"]]);
const conError = pastillasDeCanal([{ channels: [pub("falabella", "published")] }, { channels: [pub("falabella", "error", null, "Falta la marca")] }], 2, []);
assert.equal(conError[0].tono, "error");
assert.match(conError[0].detalle, /1 de 2 variantes publicadas\. Falta la marca/);
// Dos cuentas del mismo canal van por separado; una sola no lleva su nombre.
assert.deepEqual(ver([{ channels: [pub("falabella", "published", "A"), pub("falabella", "paused", "B")] }], 1, conectados.slice(0, 1)), [["Falabella · A", "ok"], ["Falabella · B", "pausado"]]);
assert.deepEqual(ver([{ channels: [pub("ripley", "pending", "A")] }], 1, []), [["Ripley", "pendiente"]]);

assert.equal(precioDeTarjeta("254.3"), "S/ 254.30");
assert.equal(precioDeTarjeta(null), "Sin precio");
assert.equal(precioDeTarjeta(10, 10, 10), "S/ 10.00");
assert.equal(precioDeTarjeta(10, 10, 12.5), "S/ 10.00 – 12.50");
assert.equal(tamanoAlCambiar("cuadricula", 10), 12);
assert.equal(tamanoAlCambiar("lista", 96), 100);
console.log("Cuadrícula: bien");
