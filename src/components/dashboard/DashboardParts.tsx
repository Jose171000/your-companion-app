import { Skeleton } from "@/components/ui/skeleton";
import type { Tono } from "@/components/common/Chip";
import { cn } from "@/lib/utils";
import { moneyIn, TotalConIgv } from "@/lib/dashboard-api";

/** Piezas compartidas por los paneles del dashboard (cliente y agencia). */

/** La caja de una tarjeta. */
export const CAJA = "rounded-2xl border border-border bg-card dark:border-white/10";

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn(CAJA, "p-4 md:p-5", className)}>{children}</div>;
}

/** Una tarjeta con su título y, si hace falta, una acción a la derecha. */
export function Tarjeta({ titulo, detalle, accion, className, children, ...props }: { titulo: string; detalle?: React.ReactNode; accion?: React.ReactNode } & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  return (
    <section className={cn(CAJA, "min-w-0 p-5", className)} aria-label={titulo} {...props}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold leading-tight">{titulo}</h3>
          {detalle && <p className="mt-0.5 text-xs text-muted-foreground">{detalle}</p>}
        </div>
        {accion && <div className="shrink-0">{accion}</div>}
      </div>
      {children}
    </section>
  );
}

const TONO_DE_CIFRA = { default: "", warning: "text-[#8A4B06] dark:text-amber-300", danger: "text-[#C8331F] dark:text-red-300", success: "text-[#1A6B43] dark:text-emerald-300" };

export function Kpi({ label, value, hint, tone = "default" }: { label: string; value: string; hint?: React.ReactNode; tone?: keyof typeof TONO_DE_CIFRA }) {
  return (
    <div className={cn(CAJA, "min-w-0 p-4 md:p-5")}>
      <p className="text-xs text-muted-foreground">{label}</p>
      {/* El valor se muestra completo (nunca con «…»): si es largo baja de tamaño y, de ser necesario, pasa a otra línea. */}
      <p className={cn("mt-1 font-['Space_Grotesk'] font-bold leading-tight tracking-tight tabular-nums break-words", value.length > 12 ? "text-xl" : value.length > 9 ? "text-xl md:text-2xl" : "text-2xl md:text-[28px]", TONO_DE_CIFRA[tone])}>
        {value}
      </p>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-3">
      <h3 className="text-lg font-bold">{title}</h3>
      {subtitle && <p className="text-xs md:text-sm text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

export function LoadingGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i}>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-20 mt-2" />
        </Card>
      ))}
    </div>
  );
}

/** Fecha corta «15 nov. 2026» a partir de YYYY-MM-DD (sin saltos de zona horaria). */
export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
}

/** Texto del estado de un pago: «Vence en 4 días», «Venció hace 2 días»… */
export function textoDePago(estado: string | null, dias: number | null): string {
  if (estado === null || dias === null) return "Sin fecha";
  if (estado === "vence_hoy") return "Vence hoy";
  if (estado === "vencido") return `Venció hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día" : "días"}`;
  return `Vence en ${dias} ${dias === 1 ? "día" : "días"}`;
}

export const TONO_DE_PAGO: Record<string, Tono> = { al_dia: "verde", por_vencer: "ambar", vence_hoy: "ambar", vencido: "rojo" };

export const NOMBRE_DE_MODELO: Record<string, string> = {
  ninguno: "Sin plan",
  fijo: "Cuota fija",
  comision: "Comisión",
  mixto: "Cuota + comisión",
};

export const NOMBRE_DE_FRECUENCIA: Record<string, string> = {
  mensual: "al mes",
  trimestral: "por trimestre",
  anual: "al año",
};

/** Etiqueta de cómo se pactó un monto: «IGV incluido» o «+ IGV». */
export function etiquetaIgv(incluyeIgv: boolean): string {
  return incluyeIgv ? "IGV incluido" : "+ IGV";
}

/** Lo mismo que hace el servidor, para mostrar en el formulario cuánto sería el IGV de lo que se escribe. */
export function desglosarIgv(monto: number, incluyeIgv: boolean, porcentaje = 18): TotalConIgv {
  const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const factor = 1 + porcentaje / 100;
  const pactado = redondear(Math.max(0, monto || 0));
  const subtotal = incluyeIgv ? redondear(pactado / factor) : pactado;
  const total = incluyeIgv ? pactado : redondear(pactado * factor);
  return { subtotal, igv: redondear(total - subtotal), total };
}

/** Subtotal + IGV = total, con la moneda del plan. Deja claro cuánto es el IGV y que el total lo incluye. */
export function DesgloseIgv({
  importe,
  moneda,
  porcentaje = 18,
  className,
}: {
  importe: TotalConIgv;
  moneda: string;
  porcentaje?: number;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl bg-[#F7F6F2] dark:bg-white/5 p-3 text-sm space-y-1", className)}>
      <div className="flex justify-between gap-3">
        <span className="text-muted-foreground">Subtotal (sin IGV)</span>
        <span className="font-medium tabular-nums">{moneyIn(importe.subtotal, moneda)}</span>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-muted-foreground">IGV ({porcentaje}%)</span>
        <span className="font-medium tabular-nums">{moneyIn(importe.igv, moneda)}</span>
      </div>
      <div className="flex justify-between gap-3 border-t border-border dark:border-white/10 pt-1">
        <span className="font-semibold">Total (IGV incluido)</span>
        <span className="font-bold tabular-nums">{moneyIn(importe.total, moneda)}</span>
      </div>
    </div>
  );
}
