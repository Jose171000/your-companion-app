import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { CheckinDelProyecto, estrategiaApi } from "@/lib/estrategia-api";
import { DIAS_DE_CHECKIN } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const MAXIMO = 3;

function Respuestas({ lista }: { lista: CheckinDelProyecto["respuestas"] }) {
  return (
    <ul className="space-y-1.5">
      {lista.map((r) => (
        <li key={r.id} className="text-sm">
          <span className="font-medium">{r.authorName ?? "Alguien"}</span> <span className="text-xs text-muted-foreground">· {r.side === "synkro" ? "Synkro" : "Cliente"}</span>
          <p className="whitespace-pre-line break-words text-muted-foreground">{r.body}</p>
        </li>
      ))}
    </ul>
  );
}

function UnCheckin({ c, storeId, proyectoId, puedeResponder, puedeGestionar }: { c: CheckinDelProyecto; storeId: string; proyectoId: string; puedeResponder: boolean; puedeGestionar: boolean }) {
  const queryClient = useQueryClient();
  const miRespuesta = c.respuestas.find((r) => r.mia);
  const [texto, setTexto] = useState(miRespuesta?.body ?? "");
  const [seguro, setSeguro] = useState(false);
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ["estrategia-checkins", storeId, proyectoId] });
  const responder = useMutation({
    mutationFn: () => exigir(estrategiaApi.responderCheckin(storeId, proyectoId, c.id, texto.trim())),
    onSuccess: () => toast.success(miRespuesta ? "Respuesta cambiada" : "Respuesta enviada"),
    onError: (e: Error) => toast.error(e.message),
    onSettled: refrescar,
  });
  const borrar = useMutation({ mutationFn: () => exigir(estrategiaApi.borrarCheckin(storeId, proyectoId, c.id)), onError: (e: Error) => toast.error(e.message), onSettled: refrescar });

  return (
    <div className="space-y-2 rounded-xl border border-border/60 bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold break-words">{c.question}</p>
        {puedeGestionar && (
          <Button size="sm" variant={seguro ? "destructive" : "ghost"} className="h-7 flex-none px-2 text-xs" disabled={borrar.isPending} aria-label={seguro ? "Confirmar que se quita" : `Quitar el check-in ${c.question}`} onClick={() => (seguro ? borrar.mutate() : setSeguro(true))}>
            {seguro ? "Sí, quitar" : <Trash2 className="h-3.5 w-3.5" />}
          </Button>
        )}
      </div>
      <Badge variant="outline" className="font-normal">Se pregunta {c.cuando}</Badge>

      {c.respuestas.length === 0 && <p className="text-xs text-muted-foreground">Nadie ha respondido esta semana.</p>}
      <Respuestas lista={c.respuestas} />

      {puedeResponder && (
        <div className="space-y-2 border-t border-border/60 pt-2">
          <Textarea aria-label={`Tu respuesta a: ${c.question}`} rows={2} maxLength={1500} placeholder="Cuéntanos en pocas palabras" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <Button size="sm" disabled={!texto.trim() || texto.trim() === miRespuesta?.body || responder.isPending} onClick={() => responder.mutate()}>
            {responder.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}{miRespuesta ? "Cambiar mi respuesta" : "Responder"}
          </Button>
        </div>
      )}

      {c.anteriores.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">Semana anterior ({c.anteriores.length})</summary>
          <div className="mt-1.5"><Respuestas lista={c.anteriores} /></div>
        </details>
      )}
    </div>
  );
}

/** Las preguntas que se repiten cada semana en un proyecto. La agencia las prepara; el equipo y el cliente las contestan aquí. */
export function ChecksInDelProyecto({ storeId, proyectoId, puedeResponder }: { storeId: string; proyectoId: string; puedeResponder: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["estrategia-checkins", storeId, proyectoId], queryFn: () => exigir(estrategiaApi.checkins(storeId, proyectoId)) });
  const [pregunta, setPregunta] = useState("");
  const [dia, setDia] = useState("1");
  const crear = useMutation({
    mutationFn: () => exigir(estrategiaApi.crearCheckin(storeId, proyectoId, { question: pregunta.trim(), weekday: Number(dia) })),
    onSuccess: () => { toast.success("Check-in listo: el primer aviso sale en la próxima ronda"); setPregunta(""); },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["estrategia-checkins", storeId, proyectoId] }),
  });

  if (query.isLoading) return <Skeleton className="h-24 w-full rounded-xl" />;
  if (query.isError || !query.data) return <p className="text-sm text-destructive">No se pudieron cargar los check-ins: {(query.error as Error | null)?.message}</p>;
  const { checkins, puedeGestionar } = query.data;

  return (
    <div className="space-y-3">
      {checkins.length === 0 && <p className="text-sm text-muted-foreground">{puedeGestionar ? "Prepara una pregunta que se haga sola cada semana, por ejemplo «¿Cómo va el lote 3?»." : "El equipo todavía no preparó check-ins para este proyecto."}</p>}
      {checkins.map((c) => <UnCheckin key={c.id} c={c} storeId={storeId} proyectoId={proyectoId} puedeResponder={puedeResponder} puedeGestionar={puedeGestionar} />)}
      {puedeGestionar && checkins.length < MAXIMO && (
        <div className="space-y-2 rounded-xl border border-dashed border-border/60 p-3">
          <Input aria-label="Pregunta del check-in" maxLength={200} placeholder="¿Cómo va el lote 3?" value={pregunta} onChange={(e) => setPregunta(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2">
            <Select value={dia} onValueChange={setDia}>
              <SelectTrigger className="h-9 w-40" aria-label="Día en que se pregunta"><SelectValue /></SelectTrigger>
              <SelectContent>{DIAS_DE_CHECKIN.map((d) => <SelectItem key={d.valor} value={String(d.valor)}>Cada {d.nombre} 9:00</SelectItem>)}</SelectContent>
            </Select>
            <Button size="sm" disabled={pregunta.trim().length < 5 || crear.isPending} onClick={() => crear.mutate()}>
              {crear.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Agregar check-in
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
