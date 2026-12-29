export interface SkuAsignado { fila: number; sku: string; nombre: string }

/** Una celda de CSV: entre comillas si lleva coma, comilla o salto de línea; y sin que Excel la tome por una fórmula. */
function celda(valor: string | number): string {
  let t = String(valor ?? "");
  if (/^[=+\-@]/.test(t)) t = `'${t}`;
  return /[",\n\r;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Texto CSV (con separador «;» y BOM para que Excel en español lo abra en columnas y con tildes). */
export function csvDeSkusAsignados(lista: SkuAsignado[]): string {
  const filas = [["fila_del_excel", "sku_asignado", "nombre"], ...lista.map((x) => [x.fila, x.sku, x.nombre])];
  return "\uFEFF" + filas.map((f) => f.map(celda).join(";")).join("\r\n");
}

/** Descarga la lista de SKU que el sistema asignó solo, para que la persona la guarde o la pegue en su Excel. */
export function descargarSkusAsignados(lista: SkuAsignado[]): void {
  const blob = new Blob([csvDeSkusAsignados(lista)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "skus-asignados.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
