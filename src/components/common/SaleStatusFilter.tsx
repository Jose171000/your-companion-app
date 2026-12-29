import { Pildora } from "./Chip";
import { cn } from "@/lib/utils";
import { SALE_STATES, SaleState } from "@/lib/sale-status";

/**
 * Filtro por estado de la venta (sin pagar, pendiente, enviado, entregado, cancelado, devuelto). Se pueden marcar varios;
 * sin ninguno marcado se muestran todas. Cada opción muestra cuántas ventas hay en ese estado.
 */
export function SaleStatusFilter({ value, onChange, counts, enFila }: {
  value: SaleState[];
  onChange: (next: SaleState[]) => void;
  counts?: Partial<Record<SaleState, number>>;
  /** En una sola fila que se desliza, con los estados sin ventas más tenues. */
  enFila?: boolean;
}) {
  const toggle = (e: SaleState) => onChange(value.includes(e) ? value.filter((x) => x !== e) : [...value, e]);
  return (
    <div className={cn("flex items-center gap-1.5", enFila ? "-mx-4 overflow-x-auto px-4 py-1 sin-barra md:mx-0 md:px-0" : "flex-wrap")} role="group" aria-label="Filtrar por estado de la venta">
      <Pildora activa={value.length === 0} onClick={() => onChange([])}>Todas</Pildora>
      {SALE_STATES.map((e) => {
        const activo = value.includes(e.value);
        return (
          <button
            key={e.value}
            type="button"
            aria-pressed={activo}
            onClick={() => toggle(e.value)}
            className={cn("h-9 shrink-0 whitespace-nowrap px-3.5 rounded-full border text-[13px] font-medium transition-colors tabular-nums", activo ? e.clase : "border-border bg-card hover:border-[#111111]/40 dark:border-white/15 dark:hover:border-white/40", enFila && !activo && counts?.[e.value] === 0 && "text-muted-foreground")}
          >
            {e.label}{counts?.[e.value] != null ? ` · ${counts[e.value]}` : ""}
          </button>
        );
      })}
    </div>
  );
}
