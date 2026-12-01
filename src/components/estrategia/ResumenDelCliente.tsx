import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarClock, Video } from "lucide-react";
import { estrategiaApi, Tarea } from "@/lib/estrategia-api";
import { etiquetaDeProyecto, fechaCorta, fechaYHora } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ReservarDialog } from "./Reuniones";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const numero = (n: number) => n.toLocaleString("es-PE", { maximumFractionDigits: 2 });
const cantidad = (n: number, unidad?: string) => (unidad === "S/" || unidad === "$" ? `${unidad} ${numero(n)}` : numero(n));
const sufijo = (unidad?: string) => (!unidad || unidad === "S/" || unidad === "$" ? "" : ` ${unidad}`);
const TONO = { riesgo: "border-red-500/40 text-red-500", bien: "border-green-500/40 text-green-600 dark:text-green-400", neutro: "text-muted-foreground" };

export type Destino = { pestana: "proyectos" | "reuniones" | "solicitudes"; proyecto?: string; reunion?: string };

/**
 * La portada de la tienda para el cliente: cómo va su objetivo, qué espera su aprobación, sus proyectos, la próxima reunión y el
 * primer horario libre. La agencia la ve igual en «Vista del cliente», sin poder aprobar ni reservar.
 */
export function ResumenDelCliente({ storeId, comoCliente = false, puedeAprobar, puedeReservar, onIr }: {
  storeId: string;
  comoCliente?: boolean;
  puedeAprobar: boolean;
  puedeReservar: boolean;
  onIr: (d: Destino) => void;
}) {
  const queryClient = useQueryClient();
  const plan = useQuery({ queryKey: ["estrategia-plan", storeId, comoCliente], queryFn: () => exigir(estrategiaApi.plan(storeId, comoCliente)) });
  const tablero = useQuery({ queryKey: ["estrategia-tablero", storeId, comoCliente], queryFn: () => exigir(estrategiaApi.tablero(storeId, comoCliente)) });
  const reuniones = useQuery({ queryKey: ["estrategia-reuniones", storeId], queryFn: () => exigir(estrategiaApi.reuniones(storeId)) });
  const realizadas = useQuery({ queryKey: ["estrategia-realizadas", storeId], queryFn: () => exigir(estrategiaApi.realizadas(storeId)) });
  const sePuedeReservar = puedeReservar && !comoCliente && !!reuniones.data?.disponible;
  const horarios = useQuery({ queryKey: ["estrategia-horarios", storeId], queryFn: () => exigir(estrategiaApi.horarios(storeId)), enabled: sePuedeReservar });
  const [reservando, setReservando] = useState<string | null | false>(false);
  const [cambios, setCambios] = useState<Tarea | null>(null);
  const [comentario, setComentario] = useState("");

  const revisar = useMutation({
    mutationFn: (v: { id: string; aprobar: boolean; comentario?: string }) => exigir(estrategiaApi.revisar(storeId, v.id, v.aprobar, v.comentario)),
    onSuccess: (_, v) => { toast.success(v.aprobar ? "Aprobado" : "Cambios pedidos"); setCambios(null); setComentario(""); },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => ["estrategia-tablero", "estrategia-plan", "estrategia-portafolio"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] })),
  });

  if (plan.isLoading || tablero.isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (plan.isError || !plan.data) return <p className="text-sm text-destructive">No se pudo cargar tu resumen: {(plan.error as Error)?.message}</p>;

  const { objetivo, proyectos } = plan.data;
  const esperan = (tablero.data?.tareas ?? []).filter((t) => t.status === "revision_cliente");
  const aprueba = !comoCliente && !!tablero.data?.revisa && puedeAprobar;
  const conRetraso = proyectos.some((p) => p.enRiesgo);
  const proxima = reuniones.data?.reuniones[0];
  const ultima = realizadas.data?.find((r) => r.status === "lista");
  const libre = horarios.data?.[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start min-w-0">
      <div className="space-y-4 min-w-0">
        <section className="glass rounded-2xl p-4 space-y-3" aria-label="Tu objetivo">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Nuestro objetivo{objetivo?.dueDate ? ` · hasta el ${fechaCorta(objetivo.dueDate)}` : ""}</p>
          {objetivo ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="text-lg font-semibold break-words min-w-0 flex-1">{objetivo.title}</h3>
                {objetivo.avance !== null && <span className="text-4xl font-bold">{objetivo.avance}%</span>}
              </div>
              {objetivo.avance !== null && <Progress value={objetivo.avance} aria-label="Avance del objetivo" />}
              <Badge variant="outline" className={cn("font-normal", conRetraso ? TONO.riesgo : TONO.bien)}>{conRetraso ? "Algo va con retraso" : "Vamos en camino"}</Badge>
              <div className="space-y-2 pt-1">
                {objetivo.results.map((r) => (
                  <div key={r.title} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-sm font-medium break-words">{r.title}</p>
                      <p className="text-xs text-muted-foreground">{cantidad(r.current, r.unit)} de {cantidad(r.target, r.unit)}{sufijo(r.unit)}</p>
                    </div>
                    <Progress className="w-40 max-w-full" value={r.avance} aria-label={`Avance de ${r.title}`} />
                    <span className="w-12 text-right text-sm font-semibold">{r.avance}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Tu equipo de Synkro todavía no definió el objetivo. Cuando lo haga, lo verás aquí.</p>
          )}
        </section>

        {esperan.length > 0 && (
          <section className="rounded-2xl border border-[#FCCB34]/60 bg-[#FCCB34]/5 p-4 space-y-3" aria-label="Necesitamos tu aprobación">
            <h3 className="font-semibold">{comoCliente ? "Esperan la aprobación del cliente" : "Necesitamos tu aprobación"}</h3>
            {esperan.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-card p-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-medium break-words">{t.title}</p>
                  {t.description && <p className="text-xs text-muted-foreground line-clamp-2 break-words">{t.description}</p>}
                  <p className="text-xs text-muted-foreground">A cargo en Synkro: {t.assigneeName ?? "el equipo"}</p>
                </div>
                {aprueba ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={revisar.isPending} onClick={() => setCambios(t)}>Pedir cambios</Button>
                    <Button size="sm" disabled={revisar.isPending} onClick={() => revisar.mutate({ id: t.id, aprobar: true })}>Aprobar</Button>
                  </div>
                ) : !comoCliente ? (
                  <Badge variant="outline" className="font-normal">Lo aprueba otra persona de tu equipo</Badge>
                ) : null}
              </div>
            ))}
          </section>
        )}

        <section className="space-y-2" aria-label="Tus proyectos">
          <h3 className="font-semibold">Todos tus proyectos</h3>
          {proyectos.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay proyectos.</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {proyectos.map((p) => {
              const e = etiquetaDeProyecto(p);
              return (
                <button key={p.id} type="button" onClick={() => onIr({ pestana: "proyectos", proyecto: p.id })} className="glass rounded-2xl p-3 text-left space-y-2 min-w-0 hover:ring-1 hover:ring-[#FCCB34]/60">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold break-words">{p.name}</span>
                    <Badge variant="outline" className={cn("font-normal shrink-0", TONO[e.tono])}>{e.texto}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Progress value={p.avance ?? 0} aria-label={`Avance de ${p.name}`} />
                    <span className="text-sm font-semibold shrink-0">{p.avance === null ? "—" : `${p.avance}%`}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {p.total === 0 ? "Sin pendientes" : `${p.listas} de ${p.total} listos`} · A cargo de {p.ownerName ?? "Synkro"}{p.endDate ? ` · termina ${fechaCorta(p.endDate)}` : ""}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="space-y-4 min-w-0">
        {sePuedeReservar && libre && (
          <section className="glass rounded-2xl p-4 space-y-2" aria-label="Próximo horario libre">
            <h3 className="font-semibold">Próximo horario libre con tu equipo</h3>
            <p className="text-sm">{fechaYHora(libre)}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="gap-1.5" onClick={() => setReservando(libre)}><CalendarClock className="w-4 h-4" /> Reservar este horario</Button>
              <Button size="sm" variant="outline" onClick={() => setReservando(null)}>Ver más horarios</Button>
            </div>
          </section>
        )}

        <section className="glass rounded-2xl p-4 space-y-2" aria-label="Próxima reunión">
          <h3 className="font-semibold">Próxima reunión</h3>
          {proxima ? (
            <>
              <p className="text-sm font-medium">{proxima.reasonLabel}</p>
              <p className="text-xs text-muted-foreground">{fechaYHora(proxima.startAt)}</p>
              {proxima.meetUrl && <Button size="sm" className="gap-1.5" asChild><a href={proxima.meetUrl} target="_blank" rel="noreferrer"><Video className="w-4 h-4" /> Unirme con Google Meet</a></Button>}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No hay reuniones por venir.</p>
          )}
          {sePuedeReservar && <Button size="sm" variant="outline" onClick={() => setReservando(null)}>Reservar otra reunión</Button>}
        </section>

        {ultima && (
          <section className="glass rounded-2xl p-4 space-y-2" aria-label="Última reunión">
            <h3 className="font-semibold">Última reunión</h3>
            <p className="text-sm font-medium">{ultima.reasonLabel} · {fechaYHora(ultima.startAt)}</p>
            {ultima.summary && <p className="text-xs text-muted-foreground line-clamp-4 break-words">{ultima.summary}</p>}
            <Button size="sm" variant="outline" onClick={() => onIr({ pestana: "reuniones", reunion: ultima.id })}>Ver resumen y acuerdos</Button>
          </section>
        )}

        {!comoCliente && (
          <section className="glass rounded-2xl p-4 space-y-2" aria-label="Solicitar algo">
            <h3 className="font-semibold">Solicitar algo al equipo</h3>
            <p className="text-xs text-muted-foreground">Llega directo a tu equipo de Synkro y queda registrado.</p>
            <Button size="sm" variant="outline" onClick={() => onIr({ pestana: "solicitudes" })}>Ir a solicitudes</Button>
          </section>
        )}
      </aside>

      {reservando !== false && reuniones.data && (
        <ReservarDialog storeId={storeId} motivos={reuniones.data.motivos} motivoInicial={null} horaInicial={reservando} duracion={reuniones.data.duracion} onClose={() => setReservando(false)} />
      )}

      <Dialog open={cambios !== null} onOpenChange={(o) => !o && setCambios(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pedir cambios</DialogTitle>
            <DialogDescription>{cambios?.title}</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Qué cambios necesitas" rows={4} maxLength={2000} placeholder="¿Qué cambios necesitas?" value={comentario} onChange={(e) => setComentario(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCambios(null)}>Cancelar</Button>
            <Button disabled={!comentario.trim() || revisar.isPending} onClick={() => cambios && revisar.mutate({ id: cambios.id, aprobar: false, comentario: comentario.trim() })}>Enviar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
