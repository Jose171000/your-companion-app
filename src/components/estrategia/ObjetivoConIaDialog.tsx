import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Sparkles, Trash2 } from "lucide-react";
import { estrategiaApi, ObjetivoDto, ObjetivoEntendido, ResultadoEnVivo } from "@/lib/estrategia-api";
import { describirFuente } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const numero = (n: number) => n.toLocaleString("es-PE", { maximumFractionDigits: 2 });
const cantidad = (n: number, unidad?: string) => (unidad === "S/" || unidad === "$" ? `${unidad} ${numero(n)}` : numero(n));
const sufijo = (unidad?: string) => (!unidad || unidad === "S/" || unidad === "$" ? "" : ` ${unidad}`);

type Fila = {
  title: string;
  target: string;
  unit: string;
  fuente: ResultadoEnVivo["fuente"];
  /** Lo que lleva hoy: calculado si hay fuente; escrito si no. */
  vivo: number;
  current: string;
  desde: string;
  motivo: string | null;
};

const filaDe = (r: ResultadoEnVivo & { motivo?: string | null }): Fila => ({
  title: r.title,
  target: String(r.target),
  unit: r.unit ?? "",
  fuente: r.fuente,
  vivo: r.current,
  current: String(r.current),
  desde: r.fuente?.desde ?? r.periodo?.desde ?? "",
  motivo: r.motivo ?? null,
});

/**
 * Escribir el objetivo con las propias palabras. La IA propone metas medibles (ventas por canal, pedidos…) y se ve lo que entendió,
 * con lo que llevan hoy, antes de confirmar: nada se conecta sin esa autorización. Si lo escribe el cliente, queda como propuesta
 * que la agencia aprueba; si lo escribe la agencia, queda en vigor.
 */
export function ObjetivoConIaDialog({ storeId, esAgencia, inicial, onClose, onManual }: {
  storeId: string;
  esAgencia: boolean;
  /** Para corregir una propuesta que la agencia devolvió. */
  inicial?: { title: string; dueDate: string | null; results: ResultadoEnVivo[] } | null;
  onClose: () => void;
  /** Solo la agencia: pasar al formulario a mano. */
  onManual?: () => void;
}) {
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState("");
  const [title, setTitle] = useState(inicial?.title ?? "");
  const [dueDate, setDueDate] = useState(inicial?.dueDate ?? "");
  const [filas, setFilas] = useState<Fila[] | null>(inicial ? inicial.results.map(filaDe) : null);
  const [aviso, setAviso] = useState<string | null>(null);

  const entender = useMutation({
    mutationFn: () => exigir(estrategiaApi.entenderObjetivo(storeId, texto.trim())),
    onSuccess: (e: ObjetivoEntendido) => {
      setTitle(e.title);
      setDueDate(e.dueDate ?? "");
      setFilas(e.results.map(filaDe));
      setAviso(e.results.length === 0 ? "No encontré metas con cifras en lo que escribiste. Agrégalas abajo o cuéntalo con más detalle." : null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const proponer = useMutation({
    mutationFn: (dto: ObjetivoDto) => exigir(estrategiaApi.proponerObjetivo(storeId, dto)),
    onSuccess: () => {
      toast.success(esAgencia ? "Objetivo guardado" : "Enviado: la agencia lo revisará y te avisamos por correo");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => ["estrategia-plan", "estrategia-tablero", "estrategia-portafolio"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] })),
  });

  const cambiar = (i: number, campo: keyof Fila, v: string) => setFilas((f) => (f ?? []).map((x, j) => (j === i ? { ...x, [campo]: v } : x)));
  const valido = !!filas && title.trim().length >= 3 && filas.length > 0 && filas.every((f) => f.title.trim().length >= 2 && Number(f.target) > 0 && (f.fuente || Number(f.current) >= 0));

  const enviar = () => {
    if (!filas) return;
    proponer.mutate({
      title: title.trim(),
      dueDate: dueDate || null,
      results: filas.map((f) => ({
        title: f.title.trim(),
        current: f.fuente ? 0 : Number(f.current) || 0,
        target: Number(f.target),
        ...(f.unit.trim() ? { unit: f.unit.trim() } : {}),
        ...(f.fuente ? { fuente: { ...f.fuente, ...(f.fuente.tipo === "ventas" || f.fuente.tipo === "pedidos" ? { desde: f.desde || undefined } : {}) } } : {}),
      })),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !proponer.isPending && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{filas ? "Esto es lo que entendí" : "Escribe tu objetivo"}</DialogTitle>
          <DialogDescription>
            {filas
              ? "Revisa las metas y cómo se van a medir. Nada se conecta hasta que lo confirmes."
              : "Con tus palabras, como se lo contarías al equipo. Ej.: «Llegar a 50 mil soles en ventas para el 31 de diciembre, 40 mil en Falabella»."}
          </DialogDescription>
        </DialogHeader>

        {!filas && (
          <div className="space-y-3">
            <Textarea aria-label="Tu objetivo" rows={5} maxLength={1500} placeholder="Escribe tu objetivo…" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <p className="text-xs text-muted-foreground">La IA lo traduce a metas medibles y las conecta con las ventas, pedidos y canales reales de la tienda. Lo que no se pueda medir solo queda para anotarlo a mano.</p>
          </div>
        )}

        {filas && (
          <div className="space-y-3">
            {aviso && <p className="rounded-xl border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm">{aviso}</p>}
            <div className="space-y-1">
              <Label htmlFor="oi-titulo">Objetivo</Label>
              <Input id="oi-titulo" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="oi-fecha">Hasta</Label>
              <Input id="oi-fecha" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <Label>Metas</Label>
            {filas.map((f, i) => (
              <div key={i} className="rounded-lg border border-border/60 p-3 space-y-2">
                <div className="flex gap-2">
                  <Input aria-label={`Meta ${i + 1}`} maxLength={160} value={f.title} onChange={(e) => cambiar(i, "title", e.target.value)} />
                  <Button size="icon" variant="ghost" aria-label={`Quitar meta ${i + 1}`} onClick={() => setFilas((x) => (x ?? []).filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 text-xs text-muted-foreground">Meta
                    <Input type="number" min={0} value={f.target} onChange={(e) => cambiar(i, "target", e.target.value)} />
                  </label>
                  <label className="space-y-1 text-xs text-muted-foreground">Unidad
                    <Input maxLength={20} value={f.unit} onChange={(e) => cambiar(i, "unit", e.target.value)} />
                  </label>
                  {(f.fuente?.tipo === "ventas" || f.fuente?.tipo === "pedidos") && (
                    <label className="space-y-1 text-xs text-muted-foreground">Se cuenta desde
                      <Input type="date" value={f.desde} onChange={(e) => cambiar(i, "desde", e.target.value)} />
                    </label>
                  )}
                  {!f.fuente && (
                    <label className="space-y-1 text-xs text-muted-foreground">Vamos en
                      <Input type="number" min={0} value={f.current} onChange={(e) => cambiar(i, "current", e.target.value)} />
                    </label>
                  )}
                </div>
                {f.fuente ? (
                  <p className="text-xs">
                    <Badge variant="outline" className="mr-1.5 font-normal border-green-500/40 text-green-600 dark:text-green-400">Se mide solo</Badge>
                    {describirFuente(f.fuente, f.fuente.tipo === "ventas" || f.fuente.tipo === "pedidos" ? { desde: f.desde, hasta: dueDate || null } : undefined)}
                    {" · hoy llevan "}<strong>{cantidad(f.vivo, f.unit)}{sufijo(f.unit)}</strong>
                    {Number(f.target) > 0 && <> de {cantidad(Number(f.target), f.unit)}{sufijo(f.unit)}</>}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    <Badge variant="outline" className="mr-1.5 font-normal">A mano</Badge>
                    {f.motivo ?? "Se anota a mano."}
                  </p>
                )}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              {esAgencia ? "Al guardar, queda como el objetivo de la tienda." : "Al enviarlo, la agencia lo revisa. Mientras tanto sigue vigente el objetivo anterior."}
            </p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          {filas ? (
            <Button variant="ghost" disabled={proponer.isPending} onClick={() => setFilas(null)}>Volver a escribirlo</Button>
          ) : onManual ? (
            <Button variant="ghost" onClick={onManual}>Escribirlo a mano</Button>
          ) : <span />}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" disabled={proponer.isPending} onClick={onClose}>Cancelar</Button>
            {filas ? (
              <Button disabled={!valido || proponer.isPending} onClick={enviar}>
                {proponer.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {esAgencia ? "Guardar objetivo" : "Enviar a la agencia"}
              </Button>
            ) : (
              <Button className="gap-1.5" disabled={texto.trim().length < 5 || entender.isPending} onClick={() => entender.mutate()}>
                {entender.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Entender con IA
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
