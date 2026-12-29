import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Loader2, RotateCw } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useStores } from "@/contexts/StoreContext";
import { boletasApi, enMarcha, TEXTO_DE_ESTADO } from "@/lib/boletas-api";
import { datosDe } from "@/lib/linea-api";
import { cn } from "@/lib/utils";
import { channelName, money } from "./format";

/** La boleta de una venta: su estado, el PDF y lo que se puede hacer con ella. No ocupa sitio si no hay nada que mostrar. */
export function BoletaDeVenta({ orderId }: { orderId: string }) {
  const { activeStore, can } = useStores();
  const queryClient = useQueryClient();
  const [anulando, setAnulando] = useState(false);
  const { data } = useQuery({
    queryKey: ["boleta-de-venta", activeStore?.id, orderId],
    enabled: !!activeStore,
    queryFn: async () => datosDe(await boletasApi.deVenta(orderId)),
    refetchInterval: (q) => (enMarcha(q.state.data?.boleta) ? 5_000 : false),
    retry: false,
  });
  const accion = useMutation({
    mutationFn: async (x: { tipo: "emitir" } | { tipo: "reintentar" | "anular"; id: string }) => {
      if (x.tipo === "emitir") datosDe(await boletasApi.emitir(orderId));
      else datosDe(await boletasApi[x.tipo](x.id));
    },
    onError: (e: Error) => { toast.error(e.message); },
    onSettled: () => {
      setAnulando(false);
      queryClient.invalidateQueries({ queryKey: ["boleta-de-venta"] });
      queryClient.invalidateQueries({ queryKey: ["boletas"] });
    },
  });

  if (!data || (!data.boleta && !data.sePuedeEmitir)) return null;
  const b = data.boleta;
  const puedeEmitir = can("ventas.registrar");
  const conProblema = !!b && (b.estado === "revisar" || b.estado === "rechazada" || (b.estado === "aceptada" && b.subida === "error"));

  return (
    <section className="space-y-3 rounded-2xl border border-border p-4 dark:border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4" /> Boleta {b?.numero}</h3>
        {b && <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", TEXTO_DE_ESTADO[b.estado].tono)}>{TEXTO_DE_ESTADO[b.estado].texto}</span>}
      </div>
      {data.modo === "sandbox" && <p className="text-xs text-muted-foreground">Modo prueba: no tiene valor ante SUNAT, sale con un cliente ficticio y no se carga en {channelName(data.canal)}.</p>}
      {b?.total != null && <p className="text-sm">Total <span className="font-semibold tabular-nums">{money(b.total)}</span></p>}
      {b?.motivo && <p className="break-words text-sm text-muted-foreground">{b.motivo}</p>}
      {b?.subida === "subida" && <p className="text-sm text-emerald-700 dark:text-emerald-300">Cargada en {channelName(data.canal)}.</p>}
      {b?.subida === "pendiente" && <p className="text-sm text-muted-foreground">Cargándose en {channelName(data.canal)}…</p>}
      {b?.motivoSubida && <p className="break-words text-sm text-amber-700 dark:text-amber-300">{b.motivoSubida}</p>}
      <div className="flex flex-wrap gap-2">
        {!b && puedeEmitir && (
          <Button size="sm" className="gap-1.5" disabled={accion.isPending} onClick={() => accion.mutate({ tipo: "emitir" })}>
            {accion.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{data.modo === "sandbox" ? "Emitir boleta de prueba" : "Emitir boleta"}
          </Button>
        )}
        {b?.pdfUrl && <Button size="sm" variant="outline" asChild><a href={b.pdfUrl} target="_blank" rel="noopener noreferrer">Ver PDF</a></Button>}
        {conProblema && puedeEmitir && (
          <Button size="sm" variant="outline" className="gap-1.5" disabled={accion.isPending} onClick={() => accion.mutate({ tipo: "reintentar", id: b!.id })}><RotateCw className="h-3.5 w-3.5" /> Reintentar</Button>
        )}
        {b?.sePuedeAnular && can("canales.conectar") && (
          <Button size="sm" variant="outline" className="text-red-600 hover:text-red-600 dark:text-red-400" disabled={accion.isPending} onClick={() => setAnulando(true)}>Anular</Button>
        )}
      </div>
      <AlertDialog open={anulando} onOpenChange={setAnulando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Anular la boleta {b?.numero}?</AlertDialogTitle>
            <AlertDialogDescription>Se comunica a SUNAT y no se puede deshacer. La venta no cambia.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={accion.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={accion.isPending} onClick={(e) => { e.preventDefault(); if (b) accion.mutate({ tipo: "anular", id: b.id }); }}>{accion.isPending ? "Anulando…" : "Anular boleta"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
