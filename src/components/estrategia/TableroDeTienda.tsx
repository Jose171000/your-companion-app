import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bot, EyeOff, Plus } from "lucide-react";
import { estrategiaApi, Tablero, Tarea, TareaDto } from "@/lib/estrategia-api";
import { COLUMNAS, contarPorEstado, deQuien, fechaCorta, ordenar } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { TareaDialog } from "./TareaDialog";
import { TareaDelClienteDialog } from "./TareaDelClienteDialog";
import { PlanDeTienda } from "./PlanDeTienda";
import { EspacioDeProyecto } from "./EspacioDeProyecto";

/** Cada persona elige cómo ver un proyecto y la elección se recuerda en este navegador. */
const CLAVE_DE_MODO = "synkro-estrategia-modo-de-proyecto";
const modoGuardado = (): "tablero" | "espacio" => {
  try { return localStorage.getItem(CLAVE_DE_MODO) === "espacio" ? "espacio" : "tablero"; } catch { return "tablero"; }
};

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

/**
 * Los pendientes de una tienda gestionada. La agencia los crea y los mueve; el cliente ve su avance y aprueba o pide cambios en lo
 * que espera su revisión. El servidor decide qué ve y qué puede hacer cada uno: esto solo muestra u oculta botones.
 */
export function TableroDeTienda({ storeId, vista, puedeAprobar, puedeCrearTareas = false, proyecto, onProyecto, comoCliente = false, onVerProyectos }: {
  storeId: string;
  /** «objetivos»: el objetivo y el avance general. «proyectos»: los proyectos y el tablero. */
  vista: "objetivos" | "proyectos";
  puedeAprobar: boolean;
  /** El cliente puede crear tareas (para su equipo o para Synkro). */
  puedeCrearTareas?: boolean;
  /** El proyecto abierto (su página) y cómo abrir o cerrar uno. */
  proyecto: string | null;
  onProyecto: (id: string | null) => void;
  /** La agencia viendo lo que ve el cliente: sin acciones. */
  comoCliente?: boolean;
  onVerProyectos?: () => void;
}) {
  const queryClient = useQueryClient();
  const clave = ["estrategia-tablero", storeId, comoCliente];
  const query = useQuery({ queryKey: clave, queryFn: () => exigir(estrategiaApi.tablero(storeId, comoCliente)) });
  const [editando, setEditando] = useState<Tarea | "nueva" | null>(null);
  const [cambios, setCambios] = useState<Tarea | null>(null);
  const [editandoCliente, setEditandoCliente] = useState<Tarea | "nueva" | null>(null);
  const [comentario, setComentario] = useState("");
  const [modo, setModoDeVista] = useState<"tablero" | "espacio">(modoGuardado);
  const elegirModo = (m: "tablero" | "espacio") => {
    setModoDeVista(m);
    try { localStorage.setItem(CLAVE_DE_MODO, m); } catch { /* sin almacenamiento: vale solo por ahora */ }
  };
  const plan = useQuery({ queryKey: ["estrategia-plan", storeId, comoCliente], queryFn: () => exigir(estrategiaApi.plan(storeId, comoCliente)) });

  const refrescar = () => {
    queryClient.invalidateQueries({ queryKey: ["estrategia-tablero", storeId] });
    queryClient.invalidateQueries({ queryKey: ["estrategia-plan", storeId] });
    queryClient.invalidateQueries({ queryKey: ["estrategia-portafolio"] });
  };
  const opciones = { onError: (e: Error) => toast.error(e.message), onSettled: refrescar };
  const guardar = useMutation({
    mutationFn: (dto: TareaDto) => exigir(editando && editando !== "nueva" ? estrategiaApi.actualizar(storeId, editando.id, dto) : estrategiaApi.crear(storeId, dto)),
    onSuccess: () => setEditando(null),
    ...opciones,
  });
  const eliminar = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.eliminar(storeId, id)), onSuccess: () => setEditando(null), ...opciones });
  const guardarCliente = useMutation({
    mutationFn: (dto: TareaDto) => exigir(editandoCliente && editandoCliente !== "nueva" ? estrategiaApi.actualizar(storeId, editandoCliente.id, dto) : estrategiaApi.crear(storeId, dto)),
    onSuccess: () => { toast.success(editandoCliente === "nueva" ? "Tarea asignada" : "Tarea guardada"); setEditandoCliente(null); },
    ...opciones,
  });
  const eliminarCliente = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.eliminar(storeId, id)), onSuccess: () => setEditandoCliente(null), ...opciones });
  // Mover sin abrir el pendiente. El servidor decide si se puede (sacar de revisión como «Listo» es aprobar).
  const moverBloqueado = comoCliente;
  const mover = useMutation({
    mutationFn: (v: { id: string; status: Tarea["status"] }) => exigir(estrategiaApi.actualizar(storeId, v.id, { status: v.status })),
    onMutate: async (v) => {
      await queryClient.cancelQueries({ queryKey: clave });
      queryClient.setQueryData<Tablero>(clave, (antes) => (antes ? { ...antes, tareas: antes.tareas.map((t) => (t.id === v.id ? { ...t, status: v.status } : t)) } : antes));
    },
    ...opciones,
  });
  const confirmar = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.actualizar(storeId, id, { needsConfirmation: false })), onSuccess: () => toast.success("Pendiente confirmado"), ...opciones });
  // Arrastrar una tarjeta a otra columna (con el ratón; en el celular se usa el selector de estado de cada tarjeta).
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<Tarea["status"] | null>(null);
  // Qué tarjetas tienen abierto el detalle.
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const revisar = useMutation({
    mutationFn: (v: { id: string; aprobar: boolean; comentario?: string }) => exigir(estrategiaApi.revisar(storeId, v.id, v.aprobar, v.comentario)),
    onSuccess: (_, v) => { toast.success(v.aprobar ? "Aprobado" : "Cambios pedidos"); setCambios(null); setComentario(""); },
    ...opciones,
  });

  if (query.isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (query.isError || !query.data) return <p className="text-sm text-destructive">No se pudieron cargar los pendientes: {(query.error as Error)?.message}</p>;
  const { agencia, revisa, resumen, tareas, personas, equipo } = query.data;
  // Lo que permite su rol. Un servidor anterior no lo manda: rige la regla de siempre.
  const puede = query.data.puede ?? { objetivo: agencia, proyectos: agencia, confirmar: agencia, pendientes: agencia || puedeCrearTareas, mover: agencia || puedeCrearTareas };
  const editaComoAgencia = agencia && !comoCliente && puede.pendientes;
  const clienteActivo = !agencia && puede.pendientes && !comoCliente;
  // El responsable aprueba por ser quien está a cargo; el cliente, además, necesita el permiso en su rol.
  const aprueba = !comoCliente && !!revisa && (agencia || puedeAprobar);
  const delProyecto = proyecto ? tareas.filter((t) => t.projectId === proyecto) : tareas;
  const cifras = contarPorEstado(delProyecto);
  const avanceDelProyecto = cifras.total ? Math.round((cifras.porEstado.listo / cifras.total) * 100) : null;
  const aprobadores = (personas?.cliente ?? []).filter((p) => p.aprueba).map((p) => p.name);
  const esperan = resumen.porEstado.revision_cliente;
  const verEspacio = vista === "proyectos" && !!proyecto && modo === "espacio";
  const puedeSoltarEn = (estado: Tarea["status"]) => agencia || estado !== "revision_cliente";
  const puedeMoverDesdeLista = (t: Tarea) => !moverBloqueado && puede.mover && (agencia || (t.mia || t.side === "cliente") && t.status !== "revision_cliente");

  return (
    <div className="space-y-4 min-w-0">
      {editaComoAgencia && vista === "proyectos" && (
        <div className="flex justify-end">
          <Button className="gap-1.5" onClick={() => setEditando("nueva")}><Plus className="w-4 h-4" /> Nuevo pendiente</Button>
        </div>
      )}
      {clienteActivo && vista === "proyectos" && (
        <div className="flex justify-end">
          <Button className="gap-1.5" onClick={() => setEditandoCliente("nueva")}><Plus className="w-4 h-4" /> Nueva tarea</Button>
        </div>
      )}

      {agencia && personas && vista === "objetivos" && (
        personas.cliente.length === 0 ? (
          <p className="rounded-xl border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm">
            Esta tienda todavía no tiene a nadie del cliente: no verá sus pendientes ni podrá aprobar. Invítalo desde la tienda.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Cliente:</span>
            {personas.cliente.map((p) => (
              <Badge key={p.id} variant="outline" className="max-w-full gap-1 font-normal">
                <span className="truncate">{[p.name, p.rol, p.email].filter(Boolean).join(" · ")}</span>
                {p.aprueba && <span className="text-[#b58900] dark:text-[#FCCB34]">· aprueba</span>}
              </Badge>
            ))}
            {!personas.cliente.some((p) => p.aprueba) && <span className="text-yellow-600 dark:text-yellow-400">Nadie del cliente puede aprobar.</span>}
          </div>
        )
      )}

      {plan.data && <PlanDeTienda storeId={storeId} vista={vista} plan={plan.data} personas={personas?.synkro ?? []} elegido={proyecto} onElegir={onProyecto} puedeEscribir={!comoCliente && (agencia || puedeAprobar)} puedeObjetivo={!comoCliente && puede.objetivo} puedeProyectos={!comoCliente && puede.proyectos} />}
      {plan.isError && <p className="text-sm text-destructive">No se pudieron cargar el objetivo y los proyectos: {(plan.error as Error).message}</p>}

      {vista === "proyectos" && proyecto && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Cambiar vista del proyecto" className="flex gap-1 rounded-full border border-border/60 bg-muted/30 p-1">
            <Button size="sm" className="rounded-full" variant={modo === "tablero" ? "default" : "ghost"} aria-pressed={modo === "tablero"} onClick={() => elegirModo("tablero")}>Tablero</Button>
            <Button size="sm" className="rounded-full" variant={modo === "espacio" ? "default" : "ghost"} aria-pressed={modo === "espacio"} onClick={() => elegirModo("espacio")}>Espacio del proyecto</Button>
          </div>
          <span className="text-xs text-muted-foreground">Mismos datos, dos formas de verlos. Cada persona elige la suya.</span>
        </div>
      )}

      {vista === "proyectos" && proyecto && (
        <section className="glass rounded-2xl p-4 flex flex-wrap items-center gap-4" aria-label="Avance del proyecto">
          <div className="flex-1 min-w-[220px] space-y-1">
            <div className="flex items-baseline justify-between"><h3 className="text-sm font-semibold">Avance según sus pendientes</h3><strong className="text-2xl">{avanceDelProyecto === null ? "—" : `${avanceDelProyecto}%`}</strong></div>
            <Progress value={avanceDelProyecto ?? 0} aria-label="Avance del proyecto" />
            <p className="text-xs text-muted-foreground">{cifras.total === 0 ? "Todavía no hay pendientes en este proyecto." : `${cifras.porEstado.listo} de ${cifras.total} pendientes listos`}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 flex-[2_1_360px]">
            {COLUMNAS.map((c) => (
              <div key={c.estado} className="rounded-xl bg-muted/40 p-2"><p className="text-[11px] text-muted-foreground">{agencia ? c.agencia : c.cliente}</p><p className="text-xl font-bold">{cifras.porEstado[c.estado]}</p></div>
            ))}
            <div className="rounded-xl bg-muted/40 p-2"><p className="text-[11px] text-muted-foreground">Vencidos</p><p className={cn("text-xl font-bold", cifras.vencidas > 0 && "text-red-500")}>{cifras.vencidas}</p></div>
          </div>
        </section>
      )}

      {!(vista === "proyectos" && proyecto) && (
      <div className="glass rounded-2xl p-4 flex flex-wrap items-center gap-4">
        <div className="text-3xl font-bold">{resumen.avance === null ? "—" : `${resumen.avance}%`}</div>
        <div className="flex-1 min-w-[180px] space-y-1">
          <Progress value={resumen.avance ?? 0} aria-label="Avance" />
          <p className="text-sm text-muted-foreground">
            {resumen.total === 0 ? "Todavía no hay pendientes." : `${resumen.porEstado.listo} de ${resumen.total} pendientes listos`}
          </p>
        </div>
        {resumen.vencidas > 0 && <Badge variant="outline" className="border-red-500/40 text-red-500">{resumen.vencidas} {resumen.vencidas === 1 ? "vencido" : "vencidos"}</Badge>}
        {agencia && resumen.porConfirmar > 0 && <Badge variant="outline" className="border-yellow-500/40 text-yellow-600 dark:text-yellow-400">{resumen.porConfirmar} por confirmar</Badge>}
        {!agencia && esperan > 0 && <Badge className="bg-[#FCCB34] text-[#111] hover:bg-[#FCCB34]">{esperan} {esperan === 1 ? "espera" : "esperan"} tu revisión</Badge>}
        {vista === "objetivos" && onVerProyectos && <Button size="sm" variant="outline" onClick={onVerProyectos}>Ver pendientes</Button>}
      </div>
      )}

      {verEspacio && proyecto && (
        <EspacioDeProyecto
          storeId={storeId}
          proyectoId={proyecto}
          proyecto={plan.data?.proyectos.find((p) => p.id === proyecto)}
          tareas={delProyecto}
          agencia={agencia}
          puedeEscribir={!comoCliente && (agencia || puedeCrearTareas)}
          puedeMover={puedeMoverDesdeLista}
          onMover={(id, status) => mover.mutate({ id, status })}
          moviendo={mover.isPending}
          equipo={(personas?.synkro ?? []).map((p) => p.name)}
          cliente={personas ? personas.cliente.map((p) => p.name) : (equipo ?? []).map((p) => p.name)}
        />
      )}

      {vista === "proyectos" && !verEspacio && (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
        {COLUMNAS.map((c) => {
          const suyas = ordenar(delProyecto, c.estado);
          return (
            <section
              key={c.estado}
              className={cn("glass rounded-2xl p-3 space-y-2 min-w-0 transition-shadow", sobre === c.estado && "ring-2 ring-[#FCCB34]")}
              aria-label={agencia ? c.agencia : c.cliente}
              onDragOver={(e) => { if (arrastrando && puedeSoltarEn(c.estado)) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setSobre(c.estado); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSobre((s) => (s === c.estado ? null : s)); }}
              onDrop={(e) => {
                e.preventDefault();
                const id = arrastrando;
                setArrastrando(null);
                setSobre(null);
                const t = id ? delProyecto.find((x) => x.id === id) : undefined;
                if (t && t.status !== c.estado && puedeSoltarEn(c.estado) && puedeMoverDesdeLista(t)) mover.mutate({ id: t.id, status: c.estado });
              }}
            >
              <h3 className="flex justify-between text-sm font-semibold">
                <span>{agencia ? c.agencia : c.cliente}</span><span className="text-muted-foreground">{suyas.length}</span>
              </h3>
              {suyas.map((t) => (
                <article
                  key={t.id}
                  draggable={puedeMoverDesdeLista(t)}
                  onDragStart={(e) => { setArrastrando(t.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.id); }}
                  onDragEnd={() => { setArrastrando(null); setSobre(null); }}
                  className={cn("rounded-xl border border-border/60 bg-card p-3 space-y-2", t.status === "revision_cliente" && "border-[#FCCB34]/60", puedeMoverDesdeLista(t) && "cursor-grab active:cursor-grabbing", arrastrando === t.id && "opacity-50")}
                >
                  {editaComoAgencia ? (
                    <button type="button" className="text-left text-sm font-medium hover:underline break-words" onClick={() => setEditando(t)}>{t.title}</button>
                  ) : clienteActivo && t.mia && t.status !== "revision_cliente" ? (
                    <button type="button" className="text-left text-sm font-medium hover:underline break-words" onClick={() => setEditandoCliente(t)}>{t.title}</button>
                  ) : (
                    <p className="text-sm font-medium break-words">{t.title}</p>
                  )}
                  {t.description && <p className={cn("text-xs text-muted-foreground whitespace-pre-line break-words", !abiertas.includes(t.id) && "line-clamp-2")}>{t.description}</p>}
                  {abiertas.includes(t.id) && t.quote && <p className="text-xs italic text-muted-foreground break-words">En la reunión: «{t.quote}»</p>}
                  {(t.quote || (t.description?.length ?? 0) > 90) && (
                    <button type="button" className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground" aria-expanded={abiertas.includes(t.id)} onClick={() => setAbiertas((a) => (a.includes(t.id) ? a.filter((x) => x !== t.id) : [...a, t.id]))}>
                      {abiertas.includes(t.id) ? "Ver menos" : t.quote ? "Ver detalle y frase" : "Ver más"}
                    </button>
                  )}
                  {t.reviewComment && <p className="text-xs rounded-lg bg-muted/50 p-2 break-words">Revisión: {t.reviewComment}</p>}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="font-normal">{deQuien(t, agencia)}</Badge>
                    {t.dueDate && <Badge variant="outline" className={cn("font-normal", t.vencida && "border-red-500/40 text-red-500")}>{t.vencida ? "Venció" : "Vence"} {fechaCorta(t.dueDate)}</Badge>}
                    {t.origin === "solicitud" && <Badge variant="outline" className="font-normal">Solicitud</Badge>}
                    {t.origin === "reunion" && <Badge variant="outline" className="font-normal">Reunión</Badge>}
                    {t.executor === "ia" && <Badge variant="outline" className="gap-1 font-normal"><Bot className="w-3 h-3" /> IA</Badge>}
                    {t.needsConfirmation && t.status !== "listo" && <Badge variant="outline" className="font-normal border-yellow-500/40 text-yellow-600 dark:text-yellow-400">Por confirmar</Badge>}
                    {agencia && t.visibleToClient === false && <Badge variant="outline" className="gap-1 font-normal"><EyeOff className="w-3 h-3" /> Interno</Badge>}
                  </div>
                  {!editaComoAgencia && !comoCliente && puede.confirmar && t.needsConfirmation && t.status !== "listo" && (
                    <Button size="sm" variant="outline" className="h-8" disabled={confirmar.isPending} onClick={() => confirmar.mutate(t.id)}>Confirmar</Button>
                  )}
                  {puedeMoverDesdeLista(t) && (
                    <Select value={t.status} onValueChange={(v) => mover.mutate({ id: t.id, status: v as Tarea["status"] })} disabled={mover.isPending}>
                      <SelectTrigger className="h-8 text-xs" aria-label={`Estado de ${t.title}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{COLUMNAS.filter((x) => agencia || x.estado !== "revision_cliente").map((x) => <SelectItem key={x.estado} value={x.estado}>{agencia ? x.agencia : x.cliente}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                  {t.status === "revision_cliente" && agencia && (
                    <p className="text-xs text-muted-foreground">Aprueba: {aprobadores.length ? aprobadores.join(", ") : "nadie del cliente puede aprobar"}</p>
                  )}
                  {aprueba && t.status === "revision_cliente" && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={revisar.isPending} onClick={() => revisar.mutate({ id: t.id, aprobar: true })}>Aprobar</Button>
                      <Button size="sm" variant="outline" disabled={revisar.isPending} onClick={() => setCambios(t)}>Pedir cambios</Button>
                    </div>
                  )}
                </article>
              ))}
              {suyas.length === 0 && <p className="text-xs text-muted-foreground py-2">Nada aquí.</p>}
            </section>
          );
        })}
      </div>
      )}

      {editando && personas && (
        <TareaDialog
          key={editando === "nueva" ? "nueva" : editando.id}
          tarea={editando === "nueva" ? null : editando}
          personas={personas}
          proyectos={plan.data?.proyectos ?? []}
          proyectoInicial={proyecto}
          guardando={guardar.isPending || eliminar.isPending}
          onClose={() => setEditando(null)}
          onGuardar={(dto) => guardar.mutate(dto)}
          onEliminar={editando === "nueva" ? undefined : () => eliminar.mutate(editando.id)}
        />
      )}

      {editandoCliente && (
        <TareaDelClienteDialog
          key={editandoCliente === "nueva" ? "nueva" : editandoCliente.id}
          tarea={editandoCliente === "nueva" ? null : editandoCliente}
          equipo={equipo ?? []}
          guardando={guardarCliente.isPending || eliminarCliente.isPending}
          onClose={() => setEditandoCliente(null)}
          onGuardar={(dto) => guardarCliente.mutate(dto)}
          onEliminar={editandoCliente === "nueva" ? undefined : () => eliminarCliente.mutate(editandoCliente.id)}
        />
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
