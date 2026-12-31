import { useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { guiaDe, type Guia, type GuiaId } from "@/lib/guias";
import { cn } from "@/lib/utils";

export function PasosDeGuia({ guia }: { guia: Guia }) {
  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {guia.pasos.map((p, i) => (
          <li key={p.titulo} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-[#FFD21E] dark:bg-[#FFD21E] dark:text-[#111111]">{i + 1}</span>
            <span className="min-w-0"><span className="block text-sm font-semibold">{p.titulo}</span><span className="block text-sm text-muted-foreground">{p.detalle}</span></span>
          </li>
        ))}
      </ol>
      <div className="rounded-lg bg-secondary/60 p-3">
        <p className="pb-1 text-xs font-semibold">Bueno saber</p>
        <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">{guia.buenoSaber.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
    </div>
  );
}

/** «¿Cómo funciona?» dentro de una ventana: abre los pasos ahí mismo, sin taparla con otra. */
export function ComoFunciona({ id, className }: { id: GuiaId; className?: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className={cn("space-y-3", className)}>
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className="flex items-center gap-1.5 rounded text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <BookOpen className="h-4 w-4" />¿Cómo funciona?<ChevronDown className={cn("h-3.5 w-3.5 transition-transform", abierto && "rotate-180")} />
      </button>
      {abierto && <div className="rounded-xl border border-border p-4 dark:border-white/10"><PasosDeGuia guia={guiaDe(id)} /></div>}
    </div>
  );
}
