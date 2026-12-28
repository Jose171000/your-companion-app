import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Una sección de Analíticas que se abre y se cierra. `data-plegar` deja que el menú la abra al llevar hasta ella. */
export function SeccionPlegable({ id, titulo, detalle, acciones, className, children }: {
  id?: string; titulo: string; detalle?: React.ReactNode; acciones?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  const [abierta, setAbierta] = useState(true);
  const cuerpo = useId();
  return (
    <section id={id} className={cn("min-w-0 scroll-mt-28 rounded-2xl border border-border bg-card dark:border-white/10", className)}>
      <h3>
        <button type="button" data-plegar aria-expanded={abierta} aria-controls={cuerpo} onClick={() => setAbierta((v) => !v)} className="flex w-full items-start justify-between gap-3 rounded-2xl p-5 text-left md:px-6">
          <span className="min-w-0">
            <span className="block text-lg font-bold leading-tight">{titulo}</span>
            {detalle && <span className="mt-0.5 block font-sans text-xs font-normal text-muted-foreground">{detalle}</span>}
          </span>
          <ChevronDown aria-hidden className={cn("mt-0.5 h-5 w-5 shrink-0 text-muted-foreground transition-transform", abierta && "rotate-180")} />
        </button>
      </h3>
      {abierta && (
        <div id={cuerpo} className="px-5 pb-5 md:px-6 md:pb-6">
          {acciones && <div className="mb-4">{acciones}</div>}
          {children}
        </div>
      )}
    </section>
  );
}
