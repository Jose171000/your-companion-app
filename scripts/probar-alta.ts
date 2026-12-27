// node scripts/probar-alta.ts
import assert from "node:assert/strict";
import { enlaceDeAlta } from "../src/lib/alta.ts";

const PAGO = "https://supersynkroai.com/onboarding";
assert.equal(enlaceDeAlta(undefined, "ana-1"), null, "sin configurar, sigue el formulario");
assert.equal(enlaceDeAlta("  ", null), null);
assert.equal(enlaceDeAlta(PAGO, null), PAGO);
assert.equal(enlaceDeAlta(PAGO, "ana-1"), `${PAGO}?ref=ana-1`);
assert.equal(enlaceDeAlta(`${PAGO}?interno=0`, "a&b=c"), `${PAGO}?interno=0&ref=a%26b%3Dc`, "el código no agrega otros datos");
assert.equal(enlaceDeAlta("http://supersynkroai.com", null), null, "solo https");
assert.equal(enlaceDeAlta("javascript:alert(1)", null), null);
assert.equal(enlaceDeAlta("no es una dirección", null), null);
console.log("Alta: todo bien");
