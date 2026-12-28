/** La cuadrícula de productos: los canales de cada tarjeta y qué vista se recuerda. Lógica pura, sin React. */

export type Vista = "cuadricula" | "lista";
export type TonoDeCanal = "ok" | "error" | "pendiente" | "pausado" | "falta";
export interface PastillaDeCanal { clave: string; texto: string; tono: TonoDeCanal; detalle: string }

interface Publicacion { marketplace: string; channel: string; account: string | null; status: string; statusLabel: string; error: string | null }

const TONO: Record<string, TonoDeCanal> = { published: "ok", error: "error", paused: "pausado" };
// Con varias variantes manda lo que necesita atención.
const PESO: TonoDeCanal[] = ["error", "pendiente", "pausado", "ok"];

/**
 * Una pastilla por canal: primero donde ya está (con cuántas variantes, si tiene) y luego los conectados donde falta.
 * Si la tienda tiene dos cuentas de un canal, cada una lleva la suya con su nombre.
 */
export function pastillasDeCanal(productos: { channels: Publicacion[] }[], total: number, conectados: { id: string; nombre: string }[]): PastillaDeCanal[] {
  const filas = new Map<string, Publicacion[]>();
  for (const p of productos) for (const c of p.channels) {
    const clave = `${c.marketplace}|${c.account ?? ""}`;
    filas.set(clave, [...(filas.get(clave) ?? []), c]);
  }
  const cuentasDe = new Map<string, number>();
  for (const [c] of filas.values()) cuentasDe.set(c.marketplace, (cuentasDe.get(c.marketplace) ?? 0) + 1);

  const publicadas = [...filas.entries()].map(([clave, pubs]): PastillaDeCanal => {
    const [c] = pubs;
    const nombre = cuentasDe.get(c.marketplace)! > 1 && c.account ? `${c.channel} · ${c.account}` : c.channel;
    const tonos = pubs.map((p) => TONO[p.status] ?? "pendiente");
    const activas = tonos.filter((t) => t === "ok").length;
    const peor = PESO.find((t) => tonos.includes(t))!;
    const tono = peor === "ok" && activas < total ? "pendiente" : peor;
    const estados = [...new Set(pubs.map((p) => p.statusLabel))].join(", ");
    const error = pubs.find((p) => p.error)?.error;
    return {
      clave, tono,
      texto: total > 1 ? `${nombre} ${activas}/${total}` : nombre,
      detalle: `${nombre}: ${total > 1 ? `${activas} de ${total} variantes publicadas` : estados}${error ? `. ${error}` : ""}`,
    };
  });
  const presentes = new Set([...filas.values()].map(([c]) => c.marketplace));
  const faltan = conectados.filter((c) => !presentes.has(c.id)).map((c): PastillaDeCanal => ({ clave: c.id, texto: c.nombre, tono: "falta", detalle: `${c.nombre}: sin publicar` }));
  return [...publicadas.sort((a, b) => a.texto.localeCompare(b.texto, "es")), ...faltan];
}

/** «S/ 254.30», o de menor a mayor si las variantes no cuestan lo mismo. */
export function precioDeTarjeta(precio?: number | string | null, minimo?: number | null, maximo?: number | null): string {
  const s = (v: number | string) => `S/ ${Number(v).toFixed(2)}`;
  if (minimo != null && maximo != null && Number(minimo) !== Number(maximo)) return `${s(minimo)} – ${Number(maximo).toFixed(2)}`;
  const v = minimo ?? precio;
  return v == null ? "Sin precio" : s(v);
}

/** Desde aquí el stock se pinta de rojo. */
export const POCO_STOCK = 10;

export const TAMANOS: Record<Vista, number[]> = { cuadricula: [12, 24, 48, 96], lista: [10, 25, 50, 100] };
/** Al cambiar de vista se conserva más o menos cuántos se ven. */
export const tamanoAlCambiar = (a: Vista, actual: number): number => TAMANOS[a].reduce((m, n) => (Math.abs(n - actual) < Math.abs(m - actual) ? n : m));

const LLAVE = "synkro-vista-productos";
export function leerVista(): Vista {
  try { return localStorage.getItem(LLAVE) === "lista" ? "lista" : "cuadricula"; } catch { return "cuadricula"; }
}
export function recordarVista(v: Vista) {
  try { localStorage.setItem(LLAVE, v); } catch { /* sin almacenamiento: vale mientras la página esté abierta */ }
}
