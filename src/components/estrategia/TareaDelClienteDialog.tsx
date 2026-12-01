import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Tarea, TareaDto } from "@/lib/estrategia-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const SYNKRO = "synkro";
const SIN_PERSONA = "nadie";

/**
 * Una tarea que crea el cliente: para alguien de su equipo o para el equipo de Synkro. Al asignarla a Synkro le llega un aviso por
 * correo; el responsable la toma desde su tablero.
 */
export function TareaDelClienteDialog({ tarea, equipo, guardando, onClose, onGuardar, onEliminar }: {
  tarea: Tarea | null;
  equipo: { id: string; name: string }[];
  guardando: boolean;
  onClose: () => void;
  onGuardar: (dto: TareaDto) => void;
  onEliminar?: () => void;
}) {
  const [title, setTitle] = useState(tarea?.title ?? "");
  const [description, setDescription] = useState(tarea?.description ?? "");
  const [dueDate, setDueDate] = useState(tarea?.dueDate ?? "");
  const [para, setPara] = useState(tarea ? (tarea.side === "synkro" ? SYNKRO : tarea.assigneeId ?? SIN_PERSONA) : SYNKRO);
  const [confirmar, setConfirmar] = useState(false);
  // Una vez creada, a quién le toca no se cambia de lado: el equipo de Synkro la toma desde su tablero.
  const bloqueadoElLado = !!tarea;

  const guardar = () => {
    const base: TareaDto = { title: title.trim(), description: description.trim(), dueDate: dueDate || null };
    if (tarea) {
      onGuardar(tarea.side === "cliente" ? { ...base, assigneeId: para === SIN_PERSONA ? null : para } : base);
      return;
    }
    onGuardar(para === SYNKRO ? { ...base, side: "synkro" } : { ...base, side: "cliente", assigneeId: para === SIN_PERSONA ? null : para });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !guardando && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tarea ? "Tu tarea" : "Nueva tarea"}</DialogTitle>
          <DialogDescription>Asígnala a alguien de tu equipo o al equipo de Synkro. Cada una queda con su responsable y fecha.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="tc-titulo">Tarea</Label>
            <Input id="tc-titulo" maxLength={160} placeholder="Ej. Enviar las fotos de la nueva colección" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tc-desc">Detalles (opcional)</Label>
            <Textarea id="tc-desc" rows={3} maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Le toca a</Label>
              <Select value={para} onValueChange={setPara} disabled={bloqueadoElLado && tarea?.side === "synkro"}>
                <SelectTrigger aria-label="Le toca a"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {!bloqueadoElLado && <SelectItem value={SYNKRO}>Equipo de Synkro</SelectItem>}
                  {bloqueadoElLado && tarea?.side === "synkro" && <SelectItem value={SYNKRO}>Equipo de Synkro</SelectItem>}
                  {(!bloqueadoElLado || tarea?.side === "cliente") && <SelectItem value={SIN_PERSONA}>Mi equipo (sin persona)</SelectItem>}
                  {(!bloqueadoElLado || tarea?.side === "cliente") && equipo.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="tc-fecha">Fecha límite</Label>
              <Input id="tc-fecha" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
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
            <Button disabled={title.trim().length < 3 || guardando} onClick={guardar}>
              {guardando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {tarea ? "Guardar" : "Asignar"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
