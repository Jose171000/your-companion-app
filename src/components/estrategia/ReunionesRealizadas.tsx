import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { estrategiaApi, ReunionRealizada } from "@/lib/estrategia-api";
import { fechaYHora } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DetalleDeReunion } from "./DetalleDeReunion";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const ESTADOS: Record<ReunionRealizada["status"], string> = {
  pendiente: "Esperando la transcripción",
  procesando: "Preparando el resumen",
  lista: "Resumen listo",
  sin_transcripcion: "Sin transcripción",
  sin_resumen: "Sin resumen",
};

function Reunion({ storeId, r, puedeBuscar, onAbrir }: { storeId: string; r: ReunionRealizada; puedeBuscar: boolean; onAbrir: () => void }) {
  const queryClient = useQueryClient();
  const [abierta, setAbierta] = useState(false);
  // Los resúmenes largos (de reuniones anteriores) se leen en cuatro líneas y se despliegan.
  const [completo, setCompleto] = useState(false);
  const largo = (r.summary?.length ?? 0) > 320;
  const texto = useQuery({ queryKey: ["estrategia-transcripcion", storeId, r.id], queryFn: () => exigir(estrategiaApi.transcripcion(storeId, r.id)), enabled: abierta });
  const buscar = useMutation({
    mutationFn: () => exigir(estrategiaApi.buscarTranscripcion(storeId, r.id)),
    onSuccess: ({ status }) => {
      if (status === "lista") toast.success("Resumen listo");
      else toast.info("Google todavía no entrega la transcripción. Vuelve a intentarlo en unos minutos.");
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => ["estrategia-realizadas", "estrategia-tablero", "estrategia-plan"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k, storeId] })),
  });

  return (
    <article className="rounded-xl border border-border/60 bg-card p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{r.reasonLabel} · {fechaYHora(r.startAt)}</p>
        <Badge variant="outline" className="font-normal">{ESTADOS[r.status]}</Badge>
      </div>
      {r.summary && <p className={cn("text-sm whitespace-pre-line break-words", largo && !completo && "line-clamp-4")}>{r.summary}</p>}
      {largo && <button type="button" className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground" aria-expanded={completo} onClick={() => setCompleto(!completo)}>{completo ? "Ver menos" : "Ver resumen completo"}</button>}
      {r.keyPoints.length > 0 && (
        <div>
          <p className="text-xs font-semibold mb-1">Puntos importantes</p>
          <ul className="list-disc pl-5 text-sm space-y-0.5">{r.keyPoints.map((p, i) => <li key={i} className="break-words">{p}</li>)}</ul>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onAbrir}>Ver resumen y acuerdos</Button>
        {r.hasTranscript && (
          <Button size="sm" variant="outline" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>{abierta ? "Ocultar transcripción" : "Ver transcripción"}</Button>
        )}
        {puedeBuscar && r.status !== "lista" && (
          <Button size="sm" variant="ghost" className="gap-1.5" disabled={buscar.isPending} onClick={() => buscar.mutate()}>
            {buscar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Buscar ahora
          </Button>
        )}
      </div>
      {abierta && (
        <p className="max-h-80 overflow-y-auto rounded-lg bg-muted/40 p-3 text-xs whitespace-pre-line break-words">
          {texto.isLoading ? "Cargando…" : texto.data?.transcript || "No hay texto."}
        </p>
      )}
    </article>
  );
}

/** Las reuniones que ya pasaron: primero el resumen y los puntos importantes; la transcripción, plegada. */
export function ReunionesRealizadas({ storeId, esAgencia, puedeReservar = false, abierta, onAbrir }: { storeId: string; esAgencia: boolean; puedeReservar?: boolean; abierta: string | null; onAbrir: (id: string | null) => void }) {
  const query = useQuery({ queryKey: ["estrategia-realizadas", storeId], queryFn: () => exigir(estrategiaApi.realizadas(storeId)) });
  // Va en la misma lista de reuniones por venir de esta pestaña: no hace otra petición.
  const porVenir = useQuery({ queryKey: ["estrategia-reuniones", storeId], queryFn: () => exigir(estrategiaApi.reuniones(storeId)) });
  const filas = query.data ?? [];
  if (abierta) return <DetalleDeReunion storeId={storeId} id={abierta} esAgencia={esAgencia} puedeReservar={puedeReservar} anteriores={filas} onVolver={() => onAbrir(null)} onAbrir={onAbrir} />;
  if (!filas.length) return null;
  return (
    <section className="glass rounded-2xl p-4 space-y-3" aria-label="Reuniones realizadas">
      <h3 className="font-semibold">Reuniones realizadas</h3>
      {filas.map((r) => <Reunion key={r.id} storeId={storeId} r={r} puedeBuscar={porVenir.data?.puedeBuscar ?? esAgencia} onAbrir={() => onAbrir(r.id)} />)}
    </section>
  );
}
