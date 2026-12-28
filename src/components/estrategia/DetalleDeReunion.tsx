import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, Loader2, RefreshCw, Search } from "lucide-react";
import { estrategiaApi, ReunionRealizada } from "@/lib/estrategia-api";
import { COLUMNAS, fechaCorta, fechaYHora, lineasQueCoinciden } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ReservarDialog } from "./Reuniones";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const ESTADOS = { pendiente: "Esperando la transcripción", procesando: "Preparando el resumen", lista: "Resumen listo", sin_transcripcion: "Sin transcripción", sin_resumen: "Sin resumen" };
const LADO = { synkro: "Agencia", cliente: "Cliente" };
/** La página de una reunión: resumen, acuerdos que salieron de ella, quién habló y la transcripción con buscador. */
export function DetalleDeReunion({ storeId, id, esAgencia, puedeReservar = false, anteriores, onVolver, onAbrir }: {
  storeId: string;
  id: string;
  esAgencia: boolean;
  /** Puede agendar la siguiente reunión con el calendario del equipo. */
  puedeReservar?: boolean;
  /** Las demás reuniones ya realizadas de la tienda, para saltar a ellas. */
  anteriores: ReunionRealizada[];
  onVolver: () => void;
  onAbrir: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const clave = ["estrategia-detalle-reunion", storeId, id];
  const query = useQuery({ queryKey: clave, queryFn: () => exigir(estrategiaApi.detalleDeReunion(storeId, id)) });
  const [verTexto, setVerTexto] = useState(false);
  const [programando, setProgramando] = useState(false);
  const reuniones = useQuery({ queryKey: ["estrategia-reuniones", storeId], queryFn: () => exigir(estrategiaApi.reuniones(storeId)), enabled: puedeReservar });
  const [busqueda, setBusqueda] = useState("");
  const texto = useQuery({ queryKey: ["estrategia-transcripcion", storeId, id], queryFn: () => exigir(estrategiaApi.transcripcion(storeId, id)), enabled: verTexto });

  const refrescar = () => ["estrategia-detalle-reunion", "estrategia-tablero", "estrategia-plan", "estrategia-realizadas", "estrategia-portafolio"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
  const confirmar = useMutation({
    mutationFn: (tarea: string) => exigir(estrategiaApi.actualizar(storeId, tarea, { needsConfirmation: false })),
    onSuccess: () => toast.success("Confirmado"),
    onError: (e: Error) => toast.error(e.message),
    onSettled: refrescar,
  });
  const buscar = useMutation({
    mutationFn: () => exigir(estrategiaApi.buscarTranscripcion(storeId, id)),
    onSuccess: ({ status }) => (status === "lista" ? toast.success("Resumen listo") : toast.info("Google todavía no entrega la transcripción. Vuelve a intentarlo en unos minutos.")),
    onError: (e: Error) => toast.error(e.message),
    onSettled: refrescar,
  });

  const volver = <Button size="sm" variant="ghost" className="gap-1.5" onClick={onVolver}><ArrowLeft className="w-4 h-4" /> Reuniones</Button>;
  if (query.isLoading) return <div className="space-y-3">{volver}<Skeleton className="h-64 w-full rounded-2xl" /></div>;
  if (query.isError || !query.data) return <div className="space-y-3">{volver}<p className="text-sm text-destructive">No se pudo cargar la reunión: {(query.error as Error)?.message}</p></div>;
  const d = query.data;
  const lineas = verTexto && texto.data ? lineasQueCoinciden(texto.data.transcript, busqueda) : [];
  const otras = anteriores.filter((r) => r.id !== id).slice(0, 6);
  const porConfirmar = d.acuerdos.filter((a) => a.needsConfirmation && a.status !== "listo").length;

  return (
    <div className="space-y-3 min-w-0">
      {volver}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-bold break-words">{d.reasonLabel}</h3>
          <p className="text-sm text-muted-foreground">{fechaYHora(d.startAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-normal">{ESTADOS[d.status]}</Badge>
          {puedeReservar && reuniones.data?.disponible && (
            <Button size="sm" className="gap-1.5" onClick={() => setProgramando(true)}><CalendarClock className="w-4 h-4" /> Programar siguiente</Button>
          )}
        </div>
      </div>
      {programando && reuniones.data && (
        <ReservarDialog storeId={storeId} motivos={reuniones.data.motivos} motivoInicial={null} duracion={reuniones.data.duracion} onClose={() => setProgramando(false)} />
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
        <div className="space-y-4 min-w-0">
          <section className="glass rounded-2xl p-4 space-y-3" aria-label="Resumen">
            <h4 className="font-semibold">Resumen</h4>
            {d.summary ? <p className="text-sm whitespace-pre-line break-words">{d.summary}</p> : <p className="text-sm text-muted-foreground">Todavía no hay resumen de esta reunión.</p>}
            {d.keyPoints.length > 0 && (
              <div>
                <p className="text-xs font-semibold mb-1">Puntos importantes</p>
                <ul className="list-disc pl-5 text-sm space-y-0.5">{d.keyPoints.map((p, i) => <li key={i} className="break-words">{p}</li>)}</ul>
              </div>
            )}
            {(d.puede?.reuniones ?? esAgencia) && d.status !== "lista" && (
              <Button size="sm" variant="outline" className="gap-1.5" disabled={buscar.isPending} onClick={() => buscar.mutate()}>
                {buscar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Buscar ahora
              </Button>
            )}
          </section>

          {d.acuerdos.length > 0 && (
            <section className="glass rounded-2xl p-4 space-y-2" aria-label="Acuerdos">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-semibold">Acuerdos</h4>
                <p className="text-xs text-muted-foreground">Se crearon solos como pendientes{esAgencia && porConfirmar > 0 ? `; revisa los ${porConfirmar} «por confirmar»` : ""}.</p>
              </div>
              {d.acuerdos.map((a) => (
                <article key={a.id} className="rounded-xl border border-border/60 bg-card p-3 space-y-1.5">
                  <p className="text-sm font-medium break-words">{a.title}</p>
                  {a.quote && <p className="text-xs italic text-muted-foreground break-words">«{a.quote}»</p>}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="font-normal">{a.assigneeName ?? (a.side === "cliente" ? "Cliente" : "Synkro")}</Badge>
                    <Badge variant="outline" className="font-normal">{COLUMNAS.find((c) => c.estado === a.status)?.[esAgencia ? "agencia" : "cliente"]}</Badge>
                    {a.dueDate && <Badge variant="outline" className="font-normal">Vence {fechaCorta(a.dueDate)}</Badge>}
                    {a.projectName && <Badge variant="outline" className="font-normal">{a.projectName}</Badge>}
                    {a.needsConfirmation && a.status !== "listo" && <Badge variant="outline" className="font-normal border-yellow-500/40 text-yellow-600 dark:text-yellow-400">Por confirmar</Badge>}
                    {(d.puede?.confirmar ?? esAgencia) && a.needsConfirmation && a.status !== "listo" && (
                      <Button size="sm" variant="outline" className="h-7" disabled={confirmar.isPending} onClick={() => confirmar.mutate(a.id)}>Confirmar</Button>
                    )}
                  </div>
                </article>
              ))}
            </section>
          )}

          {d.hasTranscript && (
            <section className="glass rounded-2xl p-4 space-y-3" aria-label="Transcripción">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold">Transcripción</h4>
                <Button size="sm" variant="outline" aria-expanded={verTexto} onClick={() => setVerTexto(!verTexto)}>{verTexto ? "Ocultar" : "Ver transcripción"}</Button>
              </div>
              {verTexto && (
                <>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input className="pl-9" aria-label="Buscar en la transcripción" placeholder="Buscar en la transcripción…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
                  </div>
                  {texto.isLoading && <p className="text-xs text-muted-foreground">Cargando…</p>}
                  {texto.data && (
                    <div className="max-h-96 overflow-y-auto rounded-lg bg-muted/40 p-3 space-y-1.5">
                      {lineas.length === 0 && <p className="text-xs text-muted-foreground">{busqueda.trim() ? "Ninguna línea coincide." : "No hay texto."}</p>}
                      {lineas.map((l, i) => <p key={i} className="text-xs break-words">{l}</p>)}
                    </div>
                  )}
                  {texto.data && busqueda.trim() && <p className="text-xs text-muted-foreground">{lineas.length} {lineas.length === 1 ? "línea" : "líneas"}</p>}
                </>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-4 min-w-0">
          <section className="glass rounded-2xl p-4 space-y-2" aria-label="Participantes">
            <h4 className="font-semibold">Participantes</h4>
            {d.participantes.length === 0 && <p className="text-sm text-muted-foreground">No hay nombres: la reunión no tiene transcripción.</p>}
            {d.participantes.map((p) => (
              <div key={p.nombre} className="flex items-center justify-between gap-2">
                <span className="text-sm truncate">{p.nombre}</span>
                {p.lado && <Badge variant="outline" className={cn("font-normal shrink-0", p.lado === "synkro" && "border-[#FCCB34]/50")}>{LADO[p.lado]}</Badge>}
              </div>
            ))}
          </section>
          {otras.length > 0 && (
            <section className="glass rounded-2xl p-4 space-y-2" aria-label="Reuniones anteriores">
              <h4 className="font-semibold">Otras reuniones</h4>
              {otras.map((r) => (
                <button key={r.id} type="button" className="block w-full text-left text-sm hover:underline" onClick={() => onAbrir(r.id)}>
                  {r.reasonLabel} <span className="text-muted-foreground">· {fechaCorta(r.startAt.slice(0, 10))}</span>
                </button>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
