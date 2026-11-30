import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarClock, Loader2, Video } from "lucide-react";
import { estrategiaApi } from "@/lib/estrategia-api";
import { diasDeHorarios, fechaYHora, horaDeLima } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

function ReservarDialog({ storeId, motivos, motivoInicial, duracion, onClose }: {
  storeId: string;
  motivos: Record<string, string>;
  motivoInicial: string | null;
  duracion: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [motivo, setMotivo] = useState(motivoInicial && motivos[motivoInicial] ? motivoInicial : Object.keys(motivos)[0]);
  const [dia, setDia] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const query = useQuery({ queryKey: ["estrategia-horarios", storeId], queryFn: () => exigir(estrategiaApi.horarios(storeId)), staleTime: 0, gcTime: 0 });
  const dias = diasDeHorarios(query.data ?? []);
  const elegido = dias.find((d) => d.clave === dia) ?? dias[0];

  const reservar = useMutation({
    mutationFn: () => exigir(estrategiaApi.reservar(storeId, hora!, motivo)),
    onSuccess: () => { toast.success("Reunión reservada: te llegará la invitación por correo"); onClose(); },
    onError: (e: Error) => { toast.error(e.message); setHora(null); query.refetch(); },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["estrategia-reuniones", storeId] }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !reservar.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reservar una reunión</DialogTitle>
          <DialogDescription>Dura {duracion} minutos por Google Meet. La reunión se transcribe y el resumen queda en la plataforma.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Motivo</Label>
            <Select value={motivo} onValueChange={setMotivo}>
              <SelectTrigger aria-label="Motivo"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(motivos).map(([v, t]) => <SelectItem key={v} value={v}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {query.isLoading && <Skeleton className="h-32 w-full" />}
          {query.isError && <p className="text-sm text-destructive">{(query.error as Error).message}</p>}
          {query.data && dias.length === 0 && <p className="text-sm text-muted-foreground">No quedan horarios libres en las próximas dos semanas.</p>}
          {elegido && (
            <>
              <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Día">
                {dias.map((d) => (
                  <Button key={d.clave} size="sm" className="shrink-0" variant={d.clave === elegido.clave ? "default" : "outline"} aria-pressed={d.clave === elegido.clave} onClick={() => { setDia(d.clave); setHora(null); }}>
                    {d.titulo}
                  </Button>
                ))}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5" role="group" aria-label="Hora (Lima)">
                {elegido.horas.map((h) => (
                  <Button key={h} size="sm" variant={hora === h ? "default" : "outline"} aria-pressed={hora === h} onClick={() => setHora(h)}>{horaDeLima(h)}</Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Horas de Lima.</p>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={reservar.isPending} onClick={onClose}>Cancelar</Button>
          <Button className="gap-1.5" disabled={!hora || reservar.isPending} onClick={() => reservar.mutate()}>
            {reservar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-4 h-4" />}
            {hora ? `Reservar ${fechaYHora(hora)}` : "Elige un horario"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Reuniones por venir de la tienda y la reserva de una nueva. Si la agencia no ha conectado su calendario, no ofrece reservar. */
export function ReunionesDeTienda({ storeId, puedeReservar }: { storeId: string; puedeReservar: boolean }) {
  const queryClient = useQueryClient();
  const clave = ["estrategia-reuniones", storeId];
  const query = useQuery({ queryKey: clave, queryFn: () => exigir(estrategiaApi.reuniones(storeId)) });
  const [reservando, setReservando] = useState(false);
  const [porCancelar, setPorCancelar] = useState<string | null>(null);
  const cancelar = useMutation({
    mutationFn: (id: string) => exigir(estrategiaApi.cancelarReunion(storeId, id)),
    onSuccess: () => toast.success("Reunión cancelada"),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => { setPorCancelar(null); queryClient.invalidateQueries({ queryKey: clave }); },
  });

  const datos = query.data;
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
      {datos.reuniones.map((r) => (
        <article key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-card p-3">
          <div className="flex-1 min-w-[180px]">
            <p className="text-sm font-medium">{r.reasonLabel} · {fechaYHora(r.startAt)}</p>
            <p className="text-xs text-muted-foreground">{r.createdBy ? `La reservó ${r.createdBy}` : ""}</p>
          </div>
          {!r.transcriptionOn && <Badge variant="outline" className="font-normal border-yellow-500/40 text-yellow-600 dark:text-yellow-400">Sin transcripción automática</Badge>}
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
