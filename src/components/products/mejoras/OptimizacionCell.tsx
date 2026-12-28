import { createContext, useContext } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { nivelDe, type PuntoDeRevision, type RevisionDeFicha } from "@/lib/mejoras-logic";
import { cn } from "@/lib/utils";

/** El puntaje de cada ficha visible y cómo abrir «Mejorar fichas». Lo da la lista de productos; fuera de ella no hay nada que mostrar. */
export const OptimizacionContext = createContext<{ fichas: Record<string, RevisionDeFicha>; mejorar?: (productId: string) => void }>({ fichas: {} });

const BARRA = { bien: "bg-green-500", regular: "bg-yellow-500", bajo: "bg-red-500" };
const TEXTO = { bien: "text-green-700 dark:text-green-400", regular: "text-yellow-700 dark:text-yellow-400", bajo: "text-red-600 dark:text-red-400" };

export function BarraDePuntaje({ puntaje, className, ancha }: { puntaje: number; className?: string; ancha?: boolean }) {
  const nivel = nivelDe(puntaje);
  if (ancha) {
    return (
      <span className={cn("block space-y-1", className)}>
        <span className="flex justify-between gap-2 text-xs"><span className="text-muted-foreground">Optimización</span><span className={cn("font-bold tabular-nums", TEXTO[nivel])}>{puntaje}%</span></span>
        <span className="block h-1.5 overflow-hidden rounded-full bg-foreground/10" aria-hidden><span className={cn("block h-full rounded-full", BARRA[nivel])} style={{ width: `${puntaje}%` }} /></span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
        <span className={cn("block h-full rounded-full", BARRA[nivel])} style={{ width: `${puntaje}%` }} />
      </span>
      <span className={cn("text-xs font-semibold tabular-nums", TEXTO[nivel])}>{puntaje}%</span>
    </span>
  );
}

/** Cada punto de la ficha, con «OK» o lo que falta. */
export function ListaDeRevision({ revision, className }: { revision: PuntoDeRevision[]; className?: string }) {
  return (
    <ul className={cn("space-y-1.5 text-xs", className)}>
      {revision.map((r) => (
        <li key={r.clave} className="flex gap-2">
          {r.ok
            ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-600 dark:text-green-400" aria-label="Bien" />
            : <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" aria-label="Falta" />}
          <span className="min-w-0">
            <span className="font-medium">{r.etiqueta}</span>
            {r.detalle && <span className="text-muted-foreground">: {r.detalle}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Qué tan completa está la ficha; al tocarla dice qué le falta y permite pedir las mejoras. */
export function OptimizacionCell({ productId, ancha }: { productId: string; ancha?: boolean }) {
  const { fichas, mejorar } = useContext(OptimizacionContext);
  const ficha = fichas[productId];
  if (!ficha) return null;
  const conIA = ficha.revision.some((r) => !r.ok && r.ia);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={ancha ? "block w-full rounded text-left" : "mt-1.5 block rounded"} onClick={(e) => e.stopPropagation()} aria-label={`Ficha completa al ${ficha.puntaje} %: ver qué falta`} title="Qué tan completa está la ficha">
          <BarraDePuntaje puntaje={ficha.puntaje} ancha={ancha} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] space-y-3" onClick={(e) => e.stopPropagation()}>
        <p className="text-sm font-semibold">Ficha completa al {ficha.puntaje}%</p>
        <ListaDeRevision revision={ficha.revision} />
        {mejorar && conIA && (
          <Button size="sm" className="gradient-primary w-full" onClick={() => mejorar(ficha.productId)}>
            <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Mejorar con IA
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
