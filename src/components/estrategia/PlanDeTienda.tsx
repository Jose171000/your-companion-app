import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { estrategiaApi, ObjetivoDto, Plan, ProyectoDelPlan, ProyectoDto } from "@/lib/estrategia-api";
import { describirFuente, etiquetaDeProyecto, fechaCorta } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ObjetivoConIaDialog } from "./ObjetivoConIaDialog";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const NADIE = "nadie";
const numero = (n: number) => n.toLocaleString("es-PE", { maximumFractionDigits: 2 });
/** La moneda va delante del número; el resto de unidades, detrás. */
const cantidad = (n: number, unidad?: string) => (unidad === "S/" || unidad === "$" ? `${unidad} ${numero(n)}` : numero(n));
const sufijo = (unidad?: string) => (!unidad || unidad === "S/" || unidad === "$" ? "" : ` ${unidad}`);

type Fila = { title: string; current: string; target: string; unit: string; fuente?: NonNullable<Plan["objetivo"]>["results"][number]["fuente"] };

function ObjetivoDialog({ objetivo, guardando, onClose, onGuardar }: { objetivo: Plan["objetivo"]; guardando: boolean; onClose: () => void; onGuardar: (dto: ObjetivoDto) => void }) {
  const [title, setTitle] = useState(objetivo?.title ?? "");
  const [dueDate, setDueDate] = useState(objetivo?.dueDate ?? "");
  const [filas, setFilas] = useState<Fila[]>(
    objetivo?.results.map((r) => ({ title: r.title, current: String(r.current), target: String(r.target), unit: r.unit ?? "", fuente: r.fuente })) ?? [{ title: "", current: "0", target: "", unit: "" }],
  );
  const cambiar = (i: number, campo: keyof Fila, v: string) => setFilas((f) => f.map((x, j) => (j === i ? { ...x, [campo]: v } : x)));
  const completas = filas.filter((f) => f.title.trim());
  const valido = title.trim().length >= 3 && completas.every((f) => f.title.trim().length >= 2 && Number(f.target) > 0 && Number(f.current) >= 0);

  return (
    <Dialog open onOpenChange={(o) => !o && !guardando && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Objetivo de la tienda</DialogTitle>
          <DialogDescription>El cliente lo ve. Los resultados clave se actualizan a mano por ahora.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="o-titulo">Objetivo</Label>
            <Input id="o-titulo" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="o-fecha">Hasta</Label>
            <Input id="o-fecha" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <Label>Resultados clave</Label>
            <p className="text-xs text-muted-foreground">Escribe qué se mide, cuánto llevan hoy y a cuánto quieren llegar. Ej.: «Ventas en Falabella», vamos en 12000, meta 40000, en S/.</p>
          </div>
          {filas.map((f, i) => (
            <div key={i} className="rounded-lg border border-border/60 p-2 space-y-2">
              <div className="flex gap-2">
                <Input aria-label={`Resultado ${i + 1}`} placeholder="Qué se mide: Ventas en Falabella" maxLength={160} value={f.title} onChange={(e) => cambiar(i, "title", e.target.value)} />
                <Button size="icon" variant="ghost" aria-label={`Quitar resultado ${i + 1}`} onClick={() => setFilas((x) => x.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></Button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-xs text-muted-foreground">Vamos en
                  <Input type="number" min={0} value={f.fuente ? "" : f.current} disabled={!!f.fuente} placeholder={f.fuente ? "Automático" : undefined} onChange={(e) => cambiar(i, "current", e.target.value)} />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground">Meta
                  <Input type="number" min={0} placeholder="40000" value={f.target} onChange={(e) => cambiar(i, "target", e.target.value)} />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground">Unidad
                  <Input maxLength={20} list="unidades-de-resultado" placeholder="S/" value={f.unit} onChange={(e) => cambiar(i, "unit", e.target.value)} />
                </label>
              </div>
              {Number(f.target) > 0 && (
                <p className="text-xs">Se verá: <strong>{cantidad(Number(f.current) || 0, f.unit)} de {cantidad(Number(f.target), f.unit)}{sufijo(f.unit)}</strong></p>
              )}
            </div>
          ))}
          <datalist id="unidades-de-resultado">
            {["S/", "pedidos", "productos", "%"].map((u) => <option key={u} value={u} />)}
          </datalist>
          {filas.length < 8 && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setFilas((f) => [...f, { title: "", current: "0", target: "", unit: "" }])}>
              <Plus className="w-4 h-4" /> Agregar resultado
            </Button>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={guardando} onClick={onClose}>Cancelar</Button>
          <Button
            disabled={!valido || guardando}
            onClick={() => onGuardar({
              title: title.trim(),
              dueDate: dueDate || null,
              results: completas.map((f) => ({ title: f.title.trim(), current: f.fuente ? 0 : Number(f.current), target: Number(f.target), ...(f.unit.trim() ? { unit: f.unit.trim() } : {}), ...(f.fuente ? { fuente: f.fuente } : {}) })),
            })}
          >
            {guardando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProyectoDialog({ proyecto, personas, agencia, guardando, onClose, onGuardar, onEliminar }: {
  proyecto: ProyectoDelPlan | null;
  personas: { id: string; name: string }[];
  /** Quién lo lleva por Synkro lo elige solo la agencia. */
  agencia: boolean;
  guardando: boolean;
  onClose: () => void;
  onGuardar: (dto: ProyectoDto) => void;
  onEliminar?: () => void;
}) {
  const [name, setName] = useState(proyecto?.name ?? "");
  const [owner, setOwner] = useState(proyecto?.ownerId ?? NADIE);
  const [startDate, setStartDate] = useState(proyecto?.startDate ?? "");
  const [endDate, setEndDate] = useState(proyecto?.endDate ?? "");
  const [confirmar, setConfirmar] = useState(false);

  return (
    <Dialog open onOpenChange={(o) => !o && !guardando && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{proyecto ? "Editar proyecto" : "Nuevo proyecto"}</DialogTitle>
          <DialogDescription>Su avance sale de los pendientes que pongas dentro.{onEliminar ? " Al eliminarlo, los pendientes no se borran." : ""}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="p-nombre">Nombre</Label>
            <Input id="p-nombre" maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {agencia && <div className="space-y-1">
            <Label>Responsable</Label>
            <Select value={owner} onValueChange={setOwner}>
              <SelectTrigger aria-label="Responsable"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NADIE}>Synkro (sin persona)</SelectItem>
                {personas.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="p-inicio">Inicio</Label>
              <Input id="p-inicio" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-fin">Fin</Label>
              <Input id="p-fin" type="date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {onEliminar ? (
            <Button variant={confirmar ? "destructive" : "ghost"} className="gap-1.5" disabled={guardando} onClick={() => (confirmar ? onEliminar() : setConfirmar(true))}>
              <Trash2 className="w-4 h-4" /> {confirmar ? "Sí, eliminar" : "Eliminar"}
            </Button>
          ) : <span />}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" disabled={guardando} onClick={onClose}>Cancelar</Button>
            <Button disabled={name.trim().length < 3 || guardando} onClick={() => onGuardar({ name: name.trim(), ownerId: owner === NADIE ? null : owner, startDate: startDate || null, endDate: endDate || null })}>
              {guardando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Guardar
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** El objetivo de la tienda y sus proyectos. Elegir un proyecto filtra el tablero de abajo. */
export function PlanDeTienda({ storeId, vista, plan, personas, elegido, onElegir, puedeEscribir = false, puedeObjetivo, puedeProyectos }: {
  storeId: string;
  /** Puede escribir el objetivo: la agencia, o el cliente con permiso de aprobar (queda como propuesta). */
  puedeEscribir?: boolean;
  /** Su rol edita el objetivo (queda en vigor al guardar) y los proyectos. */
  puedeObjetivo: boolean;
  puedeProyectos: boolean;
  vista: "objetivos" | "proyectos";
  plan: Plan;
  personas: { id: string; name: string }[];
  elegido: string | null;
  onElegir: (id: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const [editandoObjetivo, setEditandoObjetivo] = useState(false);
  const [escribiendo, setEscribiendo] = useState<"nuevo" | "corregir" | null>(null);
  const [devolviendo, setDevolviendo] = useState(false);
  const [comentario, setComentario] = useState("");
  const [editando, setEditando] = useState<ProyectoDelPlan | "nuevo" | null>(null);
  const alTerminar = {
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["estrategia-plan", storeId] });
      queryClient.invalidateQueries({ queryKey: ["estrategia-tablero", storeId] });
    },
  };
  const objetivo = useMutation({ mutationFn: (dto: ObjetivoDto) => exigir(estrategiaApi.guardarObjetivo(storeId, dto)), onSuccess: () => setEditandoObjetivo(false), ...alTerminar });
  const guardar = useMutation({
    mutationFn: (dto: ProyectoDto) => exigir(editando && editando !== "nuevo" ? estrategiaApi.actualizarProyecto(storeId, editando.id, dto) : estrategiaApi.crearProyecto(storeId, dto)),
    onSuccess: () => setEditando(null),
    ...alTerminar,
  });
  const decidir = useMutation({
    mutationFn: (v: { aprobar: boolean; comentario?: string }) => exigir(v.aprobar ? estrategiaApi.aprobarPropuesta(storeId) : estrategiaApi.rechazarPropuesta(storeId, v.comentario ?? "")),
    onSuccess: (_, v) => { toast.success(v.aprobar ? "Objetivo aprobado" : "Devuelto al cliente"); setDevolviendo(false); setComentario(""); },
    ...alTerminar,
  });
  const eliminar = useMutation({
    mutationFn: (id: string) => exigir(estrategiaApi.eliminarProyecto(storeId, id)),
    onSuccess: (_, id) => { setEditando(null); if (elegido === id) onElegir(null); },
    ...alTerminar,
  });
  const { agencia } = plan;
  const o = plan.objetivo;
  const pr = plan.propuesta;

  return (
    <div className="space-y-4">
      {vista === "objetivos" && !o && !agencia && !puedeEscribir && !puedeObjetivo && <p className="text-sm text-muted-foreground">Todavía no hay un objetivo definido.</p>}
      {vista === "objetivos" && (o || agencia || puedeEscribir || puedeObjetivo) && (
        <section className="glass rounded-2xl p-4 space-y-3" aria-label="Objetivo">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Objetivo{o?.dueDate ? ` · hasta el ${fechaCorta(o.dueDate)}` : ""}</p>
              <h3 className="text-lg font-semibold break-words">{o?.title ?? "Todavía no hay un objetivo"}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:gap-3">
              {o && o.avance !== null && <span className="text-3xl font-bold">{o.avance}%</span>}
              {puedeEscribir && (
                <Button size="sm" className="gap-1.5" onClick={() => setEscribiendo("nuevo")}>
                  <Sparkles className="w-4 h-4" /> {o ? "Escribir otro objetivo" : "Escribir objetivo"}
                </Button>
              )}
              {puedeObjetivo && (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditandoObjetivo(true)}>
                  <Pencil className="w-4 h-4" /> {o ? "Editar a mano" : "Definir a mano"}
                </Button>
              )}
            </div>
          </div>
          {o?.results.map((r) => (
            <div key={r.title} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <div className="flex-1 min-w-[180px]">
                <p className="text-sm font-medium break-words">{r.title}</p>
                <p className="text-xs text-muted-foreground">{cantidad(r.current, r.unit)} de {cantidad(r.target, r.unit)}{sufijo(r.unit)}</p>
                {r.fuente && <p className="text-xs text-muted-foreground"><Badge variant="outline" className="mr-1 px-1.5 py-0 text-[10px] font-normal border-green-500/40 text-green-600 dark:text-green-400">Se mide solo</Badge>{describirFuente(r.fuente, r.periodo)}</p>}
              </div>
              <Progress className="w-40 max-w-full" value={r.avance} aria-label={`Avance de ${r.title}`} />
              <span className="w-12 text-right text-sm font-semibold">{r.avance}%</span>
            </div>
          ))}
        </section>
      )}

      {vista === "objetivos" && pr && (
        <section className="rounded-2xl border border-[#FCCB34]/60 bg-[#FCCB34]/5 p-4 space-y-3" aria-label="Objetivo propuesto">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {pr.status === "pendiente" ? (agencia ? "Objetivo propuesto por " + (pr.proposedByName ?? "el cliente") : "Tu objetivo espera la aprobación de la agencia") : "La agencia pidió cambios"}
                {pr.dueDate ? ` · hasta el ${fechaCorta(pr.dueDate)}` : ""}
              </p>
              <h3 className="text-lg font-semibold break-words">{pr.title}</h3>
            </div>
            {pr.status === "rechazada" && puedeEscribir && <Button size="sm" className="gap-1.5" onClick={() => setEscribiendo("corregir")}><Pencil className="w-4 h-4" /> Corregir y volver a enviar</Button>}
          </div>
          {pr.status === "rechazada" && pr.comment && <p className="rounded-lg bg-muted/50 p-2 text-sm break-words">«{pr.comment}»</p>}
          {pr.results.map((r) => (
            <div key={r.title} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <div className="flex-1 min-w-[180px]">
                <p className="text-sm font-medium break-words">{r.title}</p>
                <p className="text-xs text-muted-foreground">{cantidad(r.current, r.unit)} de {cantidad(r.target, r.unit)}{sufijo(r.unit)}{r.fuente ? ` · ${describirFuente(r.fuente, r.periodo)}` : " · a mano"}</p>
              </div>
              <Progress className="w-40 max-w-full" value={r.avance} aria-label={`Avance de ${r.title}`} />
              <span className="w-12 text-right text-sm font-semibold">{r.avance}%</span>
            </div>
          ))}
          {agencia && puedeObjetivo && pr.status === "pendiente" && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={decidir.isPending} onClick={() => decidir.mutate({ aprobar: true })}>Aprobar</Button>
              <Button size="sm" variant="outline" disabled={decidir.isPending} onClick={() => setDevolviendo(true)}>Pedir cambios</Button>
            </div>
          )}
        </section>
      )}

      {vista === "proyectos" && elegido && (() => {
        const p = plan.proyectos.find((x) => x.id === elegido);
        if (!p) return null;
        const e = etiquetaDeProyecto(p);
        return (
          <section className="space-y-2" aria-label={`Proyecto ${p.name}`}>
            <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => onElegir(null)}><ArrowLeft className="w-4 h-4" /> Proyectos</Button>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-2">
                <h3 className="text-xl font-bold break-words">{p.name}</h3>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Badge variant="outline" className={cn("font-normal", e.tono === "riesgo" ? "border-red-500/40 text-red-500" : e.tono === "bien" ? "border-green-500/40 text-green-600 dark:text-green-400" : "text-muted-foreground")}>{e.texto}</Badge>
                  <Badge variant="secondary" className="font-normal">A cargo de {p.ownerName ?? "Synkro"}</Badge>
                  {(p.startDate || p.endDate) && <Badge variant="outline" className="font-normal">{p.startDate ? fechaCorta(p.startDate) : "—"} → {p.endDate ? fechaCorta(p.endDate) : "—"}</Badge>}
                </div>
              </div>
              {puedeProyectos && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditando(p)}><Pencil className="w-4 h-4" /> Editar proyecto</Button>}
            </div>
          </section>
        );
      })()}

      {vista === "proyectos" && !elegido && (plan.proyectos.length > 0 || agencia || puedeProyectos) && (
        <section className="space-y-2" aria-label="Proyectos">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Proyectos</h3>
            {puedeProyectos && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditando("nuevo")}><Plus className="w-4 h-4" /> Nuevo proyecto</Button>}
          </div>
          {plan.proyectos.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay proyectos.</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {plan.proyectos.map((p) => (
              <article key={p.id} className={cn("glass rounded-2xl p-3 space-y-2 min-w-0", elegido === p.id && "ring-2 ring-[#FCCB34]")}>
                <div className="flex items-start justify-between gap-2">
                  <button type="button" className="text-left text-sm font-semibold hover:underline break-words" onClick={() => onElegir(p.id)}>
                    {p.name}
                  </button>
                  {puedeProyectos && <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Editar ${p.name}`} onClick={() => setEditando(p)}><Pencil className="w-3.5 h-3.5" /></Button>}
                </div>
                <div className="flex items-center gap-2">
                  <Progress value={p.avance ?? 0} aria-label={`Avance de ${p.name}`} />
                  <span className="text-sm font-semibold shrink-0">{p.avance === null ? "—" : `${p.avance}%`}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Badge variant="outline" className={cn("font-normal", etiquetaDeProyecto(p).tono === "riesgo" ? "border-red-500/40 text-red-500" : etiquetaDeProyecto(p).tono === "bien" ? "border-green-500/40 text-green-600 dark:text-green-400" : "text-muted-foreground")}>
                    {etiquetaDeProyecto(p).texto}
                  </Badge>
                  <span className="text-muted-foreground">
                    {p.total === 0 ? "Sin pendientes" : `${p.listas} de ${p.total} listos`} · {p.ownerName ?? "Synkro"}{p.endDate ? ` · termina ${fechaCorta(p.endDate)}` : ""}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {escribiendo && (
        <ObjetivoConIaDialog
          storeId={storeId}
          esAgencia={puedeObjetivo}
          inicial={escribiendo === "corregir" && pr ? { title: pr.title, dueDate: pr.dueDate, results: pr.results } : null}
          onClose={() => setEscribiendo(null)}
          onManual={puedeObjetivo ? () => { setEscribiendo(null); setEditandoObjetivo(true); } : undefined}
        />
      )}
      <Dialog open={devolviendo} onOpenChange={(o) => !o && setDevolviendo(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pedir cambios al objetivo</DialogTitle>
            <DialogDescription>{pr?.title}</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Qué hay que cambiar" rows={4} maxLength={1000} placeholder="¿Qué hay que cambiar?" value={comentario} onChange={(e) => setComentario(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDevolviendo(false)}>Cancelar</Button>
            <Button disabled={!comentario.trim() || decidir.isPending} onClick={() => decidir.mutate({ aprobar: false, comentario: comentario.trim() })}>Enviar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {editandoObjetivo && <ObjetivoDialog objetivo={o} guardando={objetivo.isPending} onClose={() => setEditandoObjetivo(false)} onGuardar={(dto) => objetivo.mutate(dto)} />}
      {editando && (
        <ProyectoDialog
          key={editando === "nuevo" ? "nuevo" : editando.id}
          proyecto={editando === "nuevo" ? null : editando}
          personas={personas}
          agencia={agencia}
          guardando={guardar.isPending || eliminar.isPending}
          onClose={() => setEditando(null)}
          onGuardar={(dto) => guardar.mutate(dto)}
          onEliminar={editando === "nuevo" || !agencia ? undefined : () => eliminar.mutate(editando.id)}
        />
      )}
    </div>
  );
}
