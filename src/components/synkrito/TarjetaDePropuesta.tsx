import { Check, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PropuestaDeSynkrito } from "@/lib/synkrito-logic";

const CIERRE = { hecha: "Hecho", fallida: "No se hizo", descartada: "Descartado", caducada: "Caducó sin confirmarse: pídelo de nuevo" } as const;

/** Lo que va a cambiar, dicho por el servidor con los datos reales. Nada ocurre hasta que la persona pulsa el botón. */
export function TarjetaDePropuesta({ propuesta: p, bloqueada, onConfirmar, onDescartar }: { propuesta: PropuestaDeSynkrito; bloqueada: boolean; onConfirmar: () => void; onDescartar: () => void }) {
  const abierta = p.estado === "pendiente" || p.estado === "haciendo";
  return (
    <div role="group" aria-label={p.titulo} className={`rounded-2xl border bg-background p-3.5 ${abierta ? "border-[#FFD21E] shadow-sm" : "border-border opacity-75"}`}>
      <p className="font-semibold">{p.titulo}</p>
      <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto scrollbar-thin">
        {p.filas.map((f, i) => (
          <li key={i} className="border-t border-border pt-2">
            <p className="break-words font-medium">{f.titulo}</p>
            {f.detalles.map((d, j) => <p key={j} className="whitespace-pre-wrap break-words text-xs text-muted-foreground">{d}</p>)}
          </li>
        ))}
      </ul>
      {abierta && p.avisos.map((a, i) => (
        <p key={i} className="mt-2 flex gap-1.5 text-xs">
          {p.delicada && <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />}
          <span>{a}</span>
        </p>
      ))}
      {abierta ? (
        <div className="mt-3 flex gap-2">
          <Button size="sm" disabled={bloqueada} onClick={onConfirmar} className="flex-1 bg-[#FFD21E] text-[#111111] hover:bg-[#FFD21E]/85">
            {p.estado === "haciendo" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {p.estado === "haciendo" ? "Haciéndolo…" : p.boton}
          </Button>
          <Button size="sm" variant="outline" disabled={bloqueada} onClick={onDescartar}>Cancelar</Button>
        </div>
      ) : (
        <p className="mt-2 flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {p.estado === "hecha" && <Check className="h-3.5 w-3.5" />}{CIERRE[p.estado as keyof typeof CIERRE]}
        </p>
      )}
    </div>
  );
}
