import assert from "node:assert/strict";
import { estadoDeCuenta } from "../src/lib/canales-logic.ts";

const p = (marketplace: string, connectionId: string | null, syncStatus: string, lastSyncedAt?: string) => ({ marketplace, connectionId, syncStatus, lastSyncedAt }) as never;
const lista = [
  p("falabella", "a", "published", "2026-12-01T10:00:00Z"), p("falabella", "a", "error", "2026-12-02T10:00:00Z"), p("falabella", "b", "published"),
  p("falabella", null, "published"), p("falabella", "a", "pending"), p("falabella", "a", "removed"), p("ripley", "a", "published"), p("ripley", null, "paused"),
];
assert.deepEqual(estadoDeCuenta({ id: "a", marketplace: "falabella" }, lista, 2), { activas: 1, conError: 1, enProceso: 1, pausadas: 0, ultima: "2026-12-02T10:00:00Z" });
assert.equal(estadoDeCuenta({ id: "a", marketplace: "falabella" }, lista, 1).activas, 2);
assert.deepEqual(estadoDeCuenta({ id: "r", marketplace: "ripley" }, lista, 1), { activas: 0, conError: 0, enProceso: 0, pausadas: 1, ultima: null });
console.log("Canales: bien");
