import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarClock, Loader2, Video } from "lucide-react";
import { estrategiaApi } from "@/lib/estrategia-api";
import { diasDeHorarios, fechaCorta, fechaYHora, horaDeLima, semanasDe, tituloDeMes } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const NADIE = "__nadie";

/** Calendario a la izquierda, horas por mañana y tarde a la derecha; en el celular, una cosa debajo de la otra. */
export function ReservarDialog({ storeId, motivos, motivoInicial, horaInicial = null, duracion, onClose }: {
  storeId: string;
  motivos: Record<string, string>;
  motivoInicial: string | null;
  /** Un horario ya elegido (el «próximo horario libre» de la portada). */
  horaInicial?: string | null;
  duracion: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [motivo, setMotivo] = useState(motivoInicial && motivos[motivoInicial] ? motivoInicial : Object.keys(motivos)[0]);
  const [dia, setDia] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(horaInicial);
  const [minutos, setMinutos] = useState(duracion);
  const [conQuien, setConQuien] = useState(NADIE);
  const [tarea, setTarea] = useState(NADIE);
  const [tema, setTema] = useState("");
  // Con quién, qué duraciones y qué tareas se pueden elegir ya viajan con la lista de reuniones.
  const opciones = useQuery({ queryKey: ["estrategia-reuniones", storeId], queryFn: () => exigir(estrategiaApi.reuniones(storeId)) }).data;
  const query = useQuery({ queryKey: ["estrategia-horarios", storeId, minutos], queryFn: () => exigir(estrategiaApi.horarios(storeId, minutos)), staleTime: 0, gcTime: 0 });
  const dias = diasDeHorarios(query.data ?? []);
  const elegido = dias.find((d) => d.clave === dia) ?? (horaInicial ? dias.find((d) => d.horas.includes(horaInicial)) : undefined) ?? dias[0];
  const semanas = semanasDe(dias.map((d) => d.clave));
  const franjas = elegido
    ? [
        { titulo: "Mañana", horas: elegido.horas.filter((h) => horaDeLima(h) < "12:00") },
        { titulo: "Tarde", horas: elegido.horas.filter((h) => horaDeLima(h) >= "12:00") },
      ].filter((f) => f.horas.length)
    : [];

  const reservar = useMutation({
    mutationFn: () => exigir(estrategiaApi.reservar(storeId, hora!, motivo, {
      minutes: minutos,
      ...(conQuien !== NADIE ? { withUserId: conQuien } : {}),
      ...(tarea !== NADIE ? { taskId: tarea } : {}),
      ...(tema.trim() ? { topic: tema.trim() } : {}),
    })),
    onSuccess: () => { toast.success("Reunión reservada: te llegará la invitación por correo"); onClose(); },
    onError: (e: Error) => { toast.error(e.message); setHora(null); query.refetch(); },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["estrategia-reuniones", storeId] }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !reservar.isPending && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>Reservar una reunión</DialogTitle>
          <DialogDescription>{minutos} minutos por Google Meet · hora de Lima. La reunión se transcribe y el resumen queda en la plataforma.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 min-w-0">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Motivo">
            {Object.entries(motivos).map(([v, t]) => (
              <Button key={v} size="sm" className="rounded-full" variant={motivo === v ? "default" : "outline"} aria-pressed={motivo === v} onClick={() => setMotivo(v)}>{t}</Button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(opciones?.duraciones?.length ?? 0) > 1 && (
              <div className="space-y-1.5 sm:col-span-2">
                <p className="text-xs text-muted-foreground">Duración</p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Duración">
                  {opciones!.duraciones.map((d) => (
                    <Button key={d} size="sm" className="rounded-full" variant={minutos === d ? "default" : "outline"} aria-pressed={minutos === d} onClick={() => { setMinutos(d); setHora(null); }}>{d} min</Button>
                  ))}
                </div>
              </div>
            )}
            {(opciones?.equipo?.length ?? 0) > 0 && (
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs text-muted-foreground">Con quién</p>
                <Select value={conQuien} onValueChange={setConQuien}>
                  <SelectTrigger aria-label="Con quién"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NADIE}>Quien lleve mi tienda</SelectItem>
                    {opciones!.equipo.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}{p.principal ? " (principal)" : ""}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(opciones?.tareas?.length ?? 0) > 0 && (
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs text-muted-foreground">Tarea relacionada</p>
                <Select value={tarea} onValueChange={setTarea}>
                  <SelectTrigger aria-label="Tarea relacionada"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NADIE}>Ninguna</SelectItem>
                    {opciones!.tareas.map((t) => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <p className="text-xs text-muted-foreground">¿Qué quieres tratar? (opcional)</p>
              <Input value={tema} maxLength={300} onChange={(e) => setTema(e.target.value)} placeholder="Ej.: revisar las fotos de las sandalias nuevas" aria-label="Qué quieres tratar" />
            </div>
          </div>

          {query.isLoading && <Skeleton className="h-56 w-full" />}
          {query.isError && <p className="text-sm text-destructive">{(query.error as Error).message}</p>}
          {query.data && dias.length === 0 && <p className="text-sm text-muted-foreground">No quedan horarios libres en las próximas dos semanas.</p>}

          {elegido && (
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)] gap-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold mb-2">{tituloDeMes(elegido.clave)}</p>
                <div className="grid grid-cols-7 gap-1 text-center" role="group" aria-label="Día">
                  {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => <span key={i} className="text-[11px] text-muted-foreground" aria-hidden="true">{d}</span>)}
                  {semanas.flat().map((d) =>
                    d.disponible ? (
                      <Button
                        key={d.clave}
                        variant={d.clave === elegido.clave ? "default" : "outline"}
                        className="h-9 w-full min-w-0 px-0"
                        aria-label={fechaCorta(d.clave)}
                        aria-pressed={d.clave === elegido.clave}
                        onClick={() => { setDia(d.clave); setHora(null); }}
                      >
                        {d.numero}
                      </Button>
                    ) : (
                      <span key={d.clave} className="flex h-9 items-center justify-center text-sm text-muted-foreground/50">{d.numero}</span>
                    ),
                  )}
                </div>
              </div>

              <div className="min-w-0 space-y-2">
                <p className="text-sm font-semibold">{elegido.titulo}</p>
                {franjas.map((f) => (
                  <div key={f.titulo} role="group" aria-label={f.titulo}>
                    <p className="text-xs text-muted-foreground mb-1">{f.titulo}</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {f.horas.map((h) => (
                        <Button key={h} variant={hora === h ? "default" : "outline"} className="h-9 w-full min-w-0 px-0" aria-pressed={hora === h} onClick={() => setHora(h)}>
                          {horaDeLima(h)}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 border-t border-border/60 pt-3 sm:justify-between sm:items-center">
          <p className="text-sm text-muted-foreground">{hora ? `${motivos[motivo]} · ${fechaYHora(hora)}` : "Elige un día y una hora."}</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={reservar.isPending} onClick={onClose}>Cancelar</Button>
            <Button className="gap-1.5" disabled={!hora || reservar.isPending} onClick={() => reservar.mutate()}>
              {reservar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-4 h-4" />}
              Confirmar reunión
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Reuniones por venir de la tienda y la reserva de una nueva. Si la agencia no ha conectado su calendario, no ofrece reservar. */
export function ReunionesDeTienda({ storeId, puedeReservar, esAgencia = false }: { storeId: string; puedeReservar: boolean; esAgencia?: boolean }) {
  const queryClient = useQueryClient();
  const clave = ["estrategia-reuniones", storeId];
  const query = useQuery({ queryKey: clave, queryFn: () => exigir(estrategiaApi.reuniones(storeId)) });
  const [reservando, setReservando] = useState(false);
  const [porCancelar, setPorCancelar] = useState<string | null>(null);
  // Si la reunión se tuvo antes de la hora reservada, quien puede (de inicio, la agencia) pide el resumen sin esperar.
  const buscar = useMutation({
    mutationFn: (id: string) => exigir(estrategiaApi.buscarTranscripcion(storeId, id)),
    onSuccess: ({ status }) => {
      if (status === "lista") toast.success("Resumen listo: está en «Reuniones realizadas»");
      else toast.info("Google todavía no entrega la transcripción. Si acaban de colgar, vuelve a intentarlo en unos minutos.");
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => ["estrategia-reuniones", "estrategia-realizadas", "estrategia-tablero", "estrategia-plan"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k, storeId] })),
  });
  const cancelar = useMutation({
    mutationFn: (id: string) => exigir(estrategiaApi.cancelarReunion(storeId, id)),
    onSuccess: () => toast.success("Reunión cancelada"),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => { setPorCancelar(null); queryClient.invalidateQueries({ queryKey: clave }); },
  });

  const datos = query.data;
  // Si falla la carga se dice: antes la sección desaparecía sin explicación.
  if (query.isError) {
    return (
      <section className="glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2" aria-label="Reuniones">
        <p className="text-sm text-destructive">No se pudieron cargar las reuniones: {(query.error as Error).message}</p>
        <Button size="sm" variant="outline" onClick={() => query.refetch()}>Reintentar</Button>
      </section>
    );
  }
  if (datos && !datos.disponible && datos.reuniones.length === 0 && esAgencia) {
    return (
      <section className="glass rounded-2xl p-4" aria-label="Reuniones">
        <p className="text-sm text-muted-foreground">No se puede reservar: Google no está conectado. Conéctalo en Superadmin › Gestión.</p>
      </section>
    );
  }
  if (!datos || (!datos.disponible && datos.reuniones.length === 0)) return null;

  return (
    <section className="glass rounded-2xl p-4 space-y-3" aria-label="Reuniones">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Reuniones con el equipo</h3>
        {datos.disponible && puedeReservar && (
          <Button size="sm" className="gap-1.5" onClick={() => setReservando(true)}><CalendarClock className="w-4 h-4" /> Reservar reunión</Button>
        )}
      </div>
      {datos.reuniones.length === 0 && <p className="text-sm text-muted-foreground">No hay reuniones por venir.</p>}
      {datos.reuniones.length > 0 && <p className="text-xs text-muted-foreground">El resumen y la transcripción aparecen solos cuando pasa la hora de la reunión.</p>}
      {datos.reuniones.map((r) => (
        <article key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-card p-3">
          <div className="flex-1 min-w-[180px]">
            <p className="text-sm font-medium">{r.reasonLabel} · {fechaYHora(r.startAt)}</p>
            <p className="text-xs text-muted-foreground">{[`${r.minutes} min`, r.withName ? `con ${r.withName}` : "", r.taskTitle ? `sobre «${r.taskTitle}»` : "", r.createdBy ? `la reservó ${r.createdBy}` : ""].filter(Boolean).join(" · ")}</p>
            {r.topic && <p className="text-xs text-muted-foreground">Quiere tratar: {r.topic}</p>}
          </div>
          {!r.transcriptionOn && <Badge variant="outline" className="font-normal border-yellow-500/40 text-yellow-600 dark:text-yellow-400">Sin transcripción automática</Badge>}
          {(datos.puedeBuscar ?? esAgencia) && (
            <Button size="sm" variant="ghost" className="gap-1.5" disabled={buscar.isPending} onClick={() => buscar.mutate(r.id)}>
              {buscar.isPending && buscar.variables === r.id && <Loader2 className="w-4 h-4 animate-spin" />}
              Ya la tuvimos: buscar resumen
            </Button>
          )}
          {r.meetUrl && (
            <Button size="sm" variant="outline" className="gap-1.5" asChild>
              <a href={r.meetUrl} target="_blank" rel="noreferrer"><Video className="w-4 h-4" /> Entrar</a>
            </Button>
          )}
          {puedeReservar && (
            <Button size="sm" variant={porCancelar === r.id ? "destructive" : "ghost"} disabled={cancelar.isPending} onClick={() => (porCancelar === r.id ? cancelar.mutate(r.id) : setPorCancelar(r.id))}>
              {porCancelar === r.id ? "Sí, cancelar" : "Cancelar"}
            </Button>
          )}
        </article>
      ))}
      {reservando && <ReservarDialog storeId={storeId} motivos={datos.motivos} motivoInicial={null} duracion={datos.duracion} onClose={() => setReservando(false)} />}
    </section>
  );
}
