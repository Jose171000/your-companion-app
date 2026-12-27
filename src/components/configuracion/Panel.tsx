import { cn } from "@/lib/utils";

/** Tarjeta de una sección de Configuración. */
export function Panel({ titulo, detalle, peligro, extra, children }: { titulo: string; detalle?: React.ReactNode; peligro?: boolean; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={cn("min-w-0 space-y-5 rounded-2xl border bg-card p-5 md:p-6", peligro ? "border-red-300 dark:border-red-500/40" : "border-border dark:border-white/10")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className={cn("text-xl font-semibold", peligro && "text-red-700 dark:text-red-400")}>{titulo}</h2>
          {detalle && <p className="mt-1 text-sm text-muted-foreground">{detalle}</p>}
        </div>
        {extra}
      </div>
      {children}
    </section>
  );
}
