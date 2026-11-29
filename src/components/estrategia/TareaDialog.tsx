import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import type { Tablero, Tarea, TareaDto } from "@/lib/estrategia-api";
import { COLUMNAS } from "@/lib/estrategia-logic";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** «Sin persona» y «por defecto» necesitan un valor propio: el selector no admite el vacío. */
const NADIE = "nadie";
const AUTO = "auto";

/** Crear o editar un pendiente (solo la agencia). */
export function TareaDialog({ tarea, personas, proyectos = [], proyectoInicial = null, guardando, onClose, onGuardar, onEliminar }: {
  tarea: Tarea | null;
  personas: NonNullable<Tablero["personas"]>;
  proyectos?: { id: string; name: string }[];
  /** El proyecto que se está viendo: un pendiente nuevo nace en él. */
  proyectoInicial?: string | null;
  guardando: boolean;
  onClose: () => void;
  onGuardar: (dto: TareaDto) => void;
  onEliminar?: () => void;
}) {
  const [title, setTitle] = useState(tarea?.title ?? "");
  const [description, setDescription] = useState(tarea?.description ?? "");
  const [internalNote, setInternalNote] = useState(tarea?.internalNote ?? "");
  const [side, setSide] = useState<"synkro" | "cliente">(tarea?.side ?? "synkro");
  const [quien, setQuien] = useState(tarea ? tarea.assigneeId ?? NADIE : AUTO);
  const [status, setStatus] = useState(tarea?.status ?? "por_hacer");
  const [dueDate, setDueDate] = useState(tarea?.dueDate ?? "");
  const [executor, setExecutor] = useState<"persona" | "ia">(tarea?.executor ?? "persona");
  const [visible, setVisible] = useState(tarea?.visibleToClient ?? true);
  const [porConfirmar, setPorConfirmar] = useState(tarea?.needsConfirmation ?? false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [proyecto, setProyecto] = useState((tarea ? tarea.projectId : proyectoInicial) ?? NADIE);

  const lista = side === "cliente"
    ? personas.cliente.map((p) => ({ id: p.id, name: p.rol ? `${p.name} · ${p.rol}` : p.name }))
    : personas.synkro;
  const principal = personas.synkro.find((p) => p.principal);

  const guardar = () => onGuardar({
    title: title.trim(),
    description,
    internalNote,
    side,
    status,
    executor: side === "cliente" ? "persona" : executor,
    dueDate: dueDate || null,
    visibleToClient: visible,
    needsConfirmation: porConfirmar,
    projectId: proyecto === NADIE ? null : proyecto,
    // «Por defecto» no se envía: el servidor lo da al responsable principal.
    ...(quien === AUTO ? {} : { assigneeId: quien === NADIE ? null : quien }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !guardando && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{tarea ? "Editar pendiente" : "Nuevo pendiente"}</DialogTitle>
          <DialogDescription>El cliente ve el título y la descripción; la nota interna no.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="t-titulo">Título</Label>
            <Input id="t-titulo" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-desc">Descripción</Label>
            <Textarea id="t-desc" rows={3} maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-nota">Nota interna (solo Synkro)</Label>
            <Textarea id="t-nota" rows={2} maxLength={4000} value={internalNote} onChange={(e) => setInternalNote(e.target.value)} />
          </div>

          {proyectos.length > 0 && (
            <div className="space-y-1">
              <Label>Proyecto</Label>
              <Select value={proyecto} onValueChange={setProyecto}>
                <SelectTrigger aria-label="Proyecto"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NADIE}>Sin proyecto</SelectItem>
                  {proyectos.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Le toca a</Label>
              <Select value={side} onValueChange={(v) => { setSide(v as "synkro" | "cliente"); setQuien(v === "cliente" ? NADIE : AUTO); }}>
                <SelectTrigger aria-label="Le toca a"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="synkro">Equipo Synkro</SelectItem>
                  <SelectItem value="cliente">Cliente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Persona</Label>
              <Select value={quien} onValueChange={setQuien}>
                <SelectTrigger aria-label="Persona"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {!tarea && side === "synkro" && <SelectItem value={AUTO}>Por defecto ({principal?.name ?? "Synkro"})</SelectItem>}
                  <SelectItem value={NADIE}>{side === "synkro" ? "Synkro (sin persona)" : "Sin persona"}</SelectItem>
                  {lista.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {side === "cliente" && personas.cliente.length === 0 && (
              <p className="text-xs text-yellow-600 dark:text-yellow-400 sm:col-span-2">
                Esta tienda no tiene a nadie del cliente: nadie verá este pendiente ni podrá aprobarlo. Invítalo desde la tienda.
              </p>
            )}
            <div className="space-y-1">
              <Label>Estado</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger aria-label="Estado"><SelectValue /></SelectTrigger>
                <SelectContent>{COLUMNAS.map((c) => <SelectItem key={c.estado} value={c.estado}>{c.agencia}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="t-fecha">Vence</Label>
              <Input id="t-fecha" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>

          {side === "synkro" && (
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={executor === "ia"} onCheckedChange={(v) => setExecutor(v === true ? "ia" : "persona")} />
              Lo puede ejecutar la IA (por ahora es solo la marca: no se ejecuta sola)
            </label>
          )}
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={visible || status === "revision_cliente"} disabled={status === "revision_cliente"} onCheckedChange={(v) => setVisible(v === true)} />
            Visible para el cliente
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={porConfirmar} onCheckedChange={(v) => setPorConfirmar(v === true)} />
            Por confirmar de quién es
          </label>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {onEliminar ? (
            <Button variant={confirmarBorrado ? "destructive" : "ghost"} className="gap-1.5" disabled={guardando} onClick={() => (confirmarBorrado ? onEliminar() : setConfirmarBorrado(true))}>
              <Trash2 className="w-4 h-4" /> {confirmarBorrado ? "Sí, eliminar" : "Eliminar"}
            </Button>
          ) : <span />}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" disabled={guardando} onClick={onClose}>Cancelar</Button>
            <Button disabled={guardando || title.trim().length < 3} onClick={guardar}>
              {guardando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Guardar
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
