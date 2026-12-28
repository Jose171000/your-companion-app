import type { DashboardInsights, DashboardSummary } from './dashboard-api';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const unir = (p: string[]) => (p.length < 2 ? p.join('') : `${p.slice(0, -1).join(', ')} y ${p[p.length - 1]}`);

/** Los productos que conviene reponer: los publicados con poco stock y los que más venden, sin contar uno dos veces. */
export function porReponer(s: Pick<DashboardSummary, 'stockBajo'>, i?: Pick<DashboardInsights, 'ganadoras'> | null): number {
  return new Set([...s.stockBajo.map((p) => p.sku), ...(i?.ganadoras ?? []).filter((g) => g.reponer).map((g) => g.sku)]).size;
}

/** La frase de la bienvenida, solo con datos de la tienda. */
export function fraseDelResumen(
  s: Pick<DashboardSummary, 'ventas' | 'stockBajo' | 'canales' | 'catalogo'>,
  i: Pick<DashboardInsights, 'ganadoras' | 'porDespachar' | 'pendientesDeRevision'> | null | undefined,
  dinero: (n: number) => string,
): string {
  const { pedidos, importe } = s.ventas.mes;
  const v = s.ventas.variacion;
  const ventas = pedidos === 0
    ? 'Este mes todavía no hay ventas.'
    : `Este mes vendiste ${dinero(importe)} en ${plural(pedidos, 'pedido', 'pedidos')}${v ? `, ${Math.abs(v)} % ${v > 0 ? 'más' : 'menos'} que el mes pasado` : ''}.`;
  const reponer = porReponer(s, i);
  const caidos = s.canales.filter((c) => c.status !== 'active').length;
  const pendiente = [
    i?.porDespachar.total ? plural(i.porDespachar.total, 'venta por despachar', 'ventas por despachar') : null,
    reponer ? plural(reponer, 'producto por reponer', 'productos por reponer') : null,
    caidos ? plural(caidos, 'canal por reconectar', 'canales por reconectar') : null,
    s.catalogo.conError ? plural(s.catalogo.conError, 'publicación con error', 'publicaciones con error') : null,
  ].filter((x): x is string => !!x);
  return pendiente.length ? `${ventas} Tienes ${unir(pendiente)}.` : `${ventas} Todo lo demás está en orden.`;
}
