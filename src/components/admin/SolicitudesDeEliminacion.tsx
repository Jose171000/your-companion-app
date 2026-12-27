import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { AdminClient } from "@/lib/admin-api";
import { cuentaApi, type SolicitudDeEliminacion } from "@/lib/cuenta-api";
import { datosDe } from "@/lib/linea-api";

export const useSolicitudesDeEliminacion = (activa: boolean) =>
  useQuery({ queryKey: ["solicitudes-de-eliminacion"], queryFn: async () => datosDe(await cuentaApi.solicitudes()), enabled: activa, staleTime: 30_000 });

const cuantos = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-PE")} ${n === 1 ? uno : varios}`;

/** Quienes pidieron eliminar su cuenta. Eliminar abre la ventana de siempre, con el retiro de publicaciones y su confirmación. */
export function SolicitudesDeEliminacion({ clientes, onEliminar }: { clientes: AdminClient[]; onEliminar: (c: AdminClient) => void }) {
  const queryClient = useQueryClient();
  const { data, isError } = useSolicitudesDeEliminacion(true);
  const [manteniendo, setManteniendo] = useState<SolicitudDeEliminacion | null>(null);
  const [respuesta, setRespuesta] = useState("");

  const mantener = useMutation({
    mutationFn: async () => datosDe(await cuentaApi.mantener(manteniendo!.id, respuesta)),
    onSuccess: (r) => { toast.success(r.message); setManteniendo(null); setRespuesta(""); queryClient.invalidateQueries({ queryKey: ["solicitudes-de-eliminacion"] }); },
    onError: (e: Error) => { toast.error(e.message); },
  });

  if (isError) return <p className="text-sm text-red-600 dark:text-red-400">No se pudieron cargar las solicitudes para eliminar cuentas.</p>;
  if (!data?.length) return null;

  return (
    <section className="space-y-3">
      <h3 className="text-base font-semibold">Piden eliminar su cuenta ({data.length})</h3>
      {data.map((s) => {
        const cliente = clientes.find((c) => c.id === s.userId);
        return (
          <article key={s.id} className="space-y-3 rounded-2xl border border-red-300 bg-card p-4 dark:border-red-500/40 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0"><p className="font-semibold">{s.nombre}</p><p className="break-words text-sm text-muted-foreground">{[s.correo, s.celular].filter(Boolean).join(" · ")}</p></div>
              <span className="text-xs text-muted-foreground">{new Date(s.fecha).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" })}</span>
            </div>
            {s.motivo && <p className="text-sm">«{s.motivo}»</p>}
            {s.tiendas.length === 0 ? <p className="text-sm text-muted-foreground">No tiene tiendas propias: solo colabora en las de otros.</p> : (
              <ul className="space-y-1 text-sm">
                {s.tiendas.map((t) => (
                  <li key={t.id}>
                    <b>{t.nombre}</b> · {cuantos(t.productos, "producto", "productos")} · {cuantos(t.publicaciones, "publicación en canales", "publicaciones en canales")}
                    {t.cobro && <span className="font-medium text-amber-700 dark:text-amber-400"> · por cobrar {t.cobro.moneda === "PEN" ? "S/" : t.cobro.moneda} {t.cobro.total.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{t.cobro.fecha ? ` (${t.cobro.fecha.slice(0, 10).split("-").reverse().join("/")})` : ""}</span>}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setManteniendo(s)}>Mantener la cuenta</Button>
              <Button size="sm" variant="destructive" disabled={!cliente} onClick={() => cliente && onEliminar(cliente)}>Revisar y eliminar…</Button>
            </div>
          </article>
        );
      })}

      <Dialog open={manteniendo !== null} onOpenChange={(o) => !o && setManteniendo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mantener la cuenta de {manteniendo?.nombre}</DialogTitle>
            <DialogDescription>No se borra nada. Le avisamos por correo y en su campana.</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Respuesta (opcional)" placeholder="Respuesta (opcional). Ej.: Conversamos por teléfono y seguimos juntos." rows={3} maxLength={500} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setManteniendo(null)}>Cancelar</Button>
            <Button disabled={mantener.isPending} onClick={() => mantener.mutate()}>{mantener.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Mantener y avisar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
