/** El código de barras (UPC/EAN/GTIN) guardado en un producto, si tiene. Es el único código que usa Intercorp. */
export function upcDe(product: unknown): string {
  const a = (product as { aiAttributes?: { ean?: unknown; gtin?: unknown } | null })?.aiAttributes;
  return String(a?.ean || a?.gtin || "").trim();
}
