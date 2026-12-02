import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { estrategiaApi } from "@/lib/estrategia-api";
import { etapaDeLaColina, puntoEnLaColina, trazoDeLaColina } from "@/lib/estrategia-logic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const COLORES = ["#FFC72C", "#6CC4FF", "#FF9F43", "#8BD17C", "#C792EA", "#FF7B7B"];
const MAXIMO = 6;

interface Punto { label: string; position: number }

/**
 * El gráfico de colina: cada parte del trabajo es un punto. Cuesta arriba se está descubriendo cómo hacerlo; cuesta abajo ya se sabe y
 * se está ejecutando. Lo mueve el equipo de Synkro; el cliente lo ve.
 */
export function ColinaDelProyecto({ storeId, proyectoId, puntos, puedeEditar }: { storeId: string; proyectoId: string; puntos: (Punto & { id?: string })[]; puedeEditar: boolean }) {
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState<Punto[]>([]);

  const guardar = useMutation({
    mutationFn: () => exigir(estrategiaApi.guardarColina(storeId, proyectoId, borrador.filter((p) => p.label.trim()))),
    onSuccess: () => { toast.success("Colina guardada"); setEditando(false); },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["estrategia-espacio", storeId, proyectoId] }),
  });

  if (!editando && puntos.length === 0 && !puedeEditar) return null;

  const mostrados: Punto[] = editando ? borrador : puntos;
  const cambiar = (i: number, cambio: Partial<Punto>) => setBorrador((b) => b.map((p, j) => (j === i ? { ...p, ...cambio } : p)));

  return (
    <div className="space-y-2">
      <svg viewBox="0 0 300 120" role="img" aria-label={mostrados.length ? `Gráfico de colina: ${mostrados.map((p) => `${p.label} ${etapaDeLaColina(p.position).toLowerCase()}`).join(", ")}` : "Gráfico de colina sin puntos"} className="w-full h-auto rounded-xl bg-muted/40">
        <polyline points={trazoDeLaColina()} fill="none" stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
        <line x1="150" y1="14" x2="150" y2="100" stroke="currentColor" strokeOpacity={0.25} strokeDasharray="3 3" />
        {mostrados.map((p, i) => {
          const { x, y } = puntoEnLaColina(p.position);
          return <circle key={i} cx={x} cy={y} r={6} fill={COLORES[i % COLORES.length]} stroke="hsl(var(--background))" strokeWidth={1.5} />;
        })}
        <text x="12" y="114" fontSize="11" fill="currentColor" fillOpacity={0.7}>Descubriendo</text>
        <text x="288" y="114" fontSize="11" textAnchor="end" fill="currentColor" fillOpacity={0.7}>Ejecutando</text>
      </svg>

      {!editando && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {puntos.map((p, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: COLORES[i % COLORES.length] }} aria-hidden="true" />
              <span className="min-w-0 break-words"><span className="text-foreground">{p.label}</span> · {etapaDeLaColina(p.position)}</span>
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <div className="space-y-3">
          {borrador.map((p, i) => (
            <div key={i} className="space-y-1.5 rounded-xl border border-border/60 p-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: COLORES[i % COLORES.length] }} aria-hidden="true" />
                <Input aria-label={`Nombre del punto ${i + 1}`} maxLength={60} placeholder="Parte del trabajo" value={p.label} onChange={(e) => cambiar(i, { label: e.target.value })} />
                <Button size="icon" variant="ghost" className="h-9 w-9 flex-none" aria-label={`Quitar ${p.label || `el punto ${i + 1}`}`} onClick={() => setBorrador((b) => b.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <input type="range" min={0} max={100} step={1} value={p.position} className="w-full accent-[#FCCB34]" aria-label={`Momento de ${p.label || `el punto ${i + 1}`}`} aria-valuetext={etapaDeLaColina(p.position)} onChange={(e) => cambiar(i, { position: Number(e.target.value) })} />
              <p className="text-xs text-muted-foreground">{etapaDeLaColina(p.position)}</p>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {borrador.length < MAXIMO && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setBorrador((b) => [...b, { label: "", position: 10 }])}><Plus className="h-3.5 w-3.5" />Agregar punto</Button>}
            <Button size="sm" disabled={guardar.isPending} onClick={() => guardar.mutate()}>{guardar.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Guardar</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditando(false)}>Cancelar</Button>
          </div>
        </div>
      )}

      {puedeEditar && !editando && (
        <Button size="sm" variant="outline" onClick={() => { setBorrador(puntos.map(({ label, position }) => ({ label, position }))); setEditando(true); }}>
          {puntos.length ? "Mover puntos" : "Agregar gráfico de colina"}
        </Button>
      )}
    </div>
  );
}
