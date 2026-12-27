import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plural, type LoteDeMejoras, type ResumenDeOptimizacion } from "@/lib/mejoras-logic";
import { BarraDePuntaje } from "./OptimizacionCell";

/** Cómo están las fichas de la tienda y el acceso a «Mejorar fichas» (las que más lo necesitan primero). */
export function OptimizacionBanner({ resumen, lote, onMejorar, onVerPropuestas }: {
  resumen?: ResumenDeOptimizacion;
  lote?: LoteDeMejoras;
  /** Sin permiso para editar no se ofrece. */
  onMejorar?: (ids: string[]) => void;
  onVerPropuestas: () => void;
}) {
  if (!resumen || resumen.promedio === null) return null;
  const listas = lote?.items.filter((i) => i.estado === "propuesta").length ?? 0;
  const preparando = !!lote && !lote.terminado;
  const n = resumen.siguientes.length;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-border bg-card p-4 dark:border-white/10">
      <div className="min-w-[14rem] flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-sm font-semibold">Optimización de tus fichas</p>
          <BarraDePuntaje puntaje={resumen.promedio} />
        </div>
        <p className="text-xs text-muted-foreground">
          {resumen.porMejorar === 0 ? "Todas tus fichas están completas." : `${plural(resumen.porMejorar, "ficha", "fichas")} de ${resumen.total} por mejorar.`}
          {onMejorar && n > 0 && " La IA propone los títulos, descripciones y datos que faltan, y tú apruebas."}
        </p>
      </div>
      {onMejorar && (preparando || listas > 0) && (
        <Button size="sm" variant={preparando ? "outline" : "default"} className={preparando ? "" : "gradient-primary"} onClick={onVerPropuestas}>
          {preparando ? <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Preparando {lote!.terminados} de {lote!.total}</> : `Revisar ${plural(listas, "propuesta", "propuestas")}`}
        </Button>
      )}
      {onMejorar && !preparando && n > 0 && (
        <Button size="sm" variant={listas > 0 ? "outline" : "default"} className={listas > 0 ? "" : "gradient-primary"} onClick={() => onMejorar(resumen.siguientes)}>
          <Sparkles className="mr-1.5 h-3.5 w-3.5" /> {n < resumen.conAyudaDeIA ? `Mejorar las ${n} más incompletas` : `Mejorar ${plural(n, "ficha", "fichas")}`}
        </Button>
      )}
    </div>
  );
}
