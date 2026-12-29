import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { diaCorto } from "@/lib/dinero-logic";
import { EstadoDePlazo, estadoDePlazo, PanelDeSuspension, QUE_PASO, suspensionApi, TARJETA, TiendaConPlazo } from "@/lib/suspension-api";
import { cn } from "@/lib/utils";

const TONOS: Record<EstadoDePlazo["tono"], string> = {
  neutro: "bg-secondary text-muted-foreground",
  bien: "bg-[#DDF3E4] text-[#14603A]",
  aviso: "bg-[#FDEBC8] text-[#8A4B06]",
  mal: "bg-[#FBE3DF] text-[#A3261A]",
};

function useCambiar(alTerminar?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hacer: () => Promise<unknown>) => hacer(),
    onSuccess: () => { toast.success("Guardado"); alTerminar?.(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "No se pudo guardar."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["suspension"] }),
  });
}

function MasDias({ t, hoy, onClose }: { t: TiendaConPlazo; hoy: string; onClose: () => void }) {
  const [hasta, setHasta] = useState(t.prorroga ?? "");
  const cambiar = useCambiar(onClose);
  return (
    <Dialog open onOpenChange={(v) => !v && !cambiar.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Más días para {t.nombre}</DialogTitle>
          <DialogDescription>No se suspende hasta después de ese día. Si está suspendida, vuelve a entrar en el momento.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (hasta) cambiar.mutate(() => suspensionApi.tienda(t.id, { graceUntil: hasta })); }}>
          <label className="block space-y-1.5 text-sm font-medium">Puede pagar hasta el
            <Input type="date" className="h-11" min={hoy} value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </label>
          <DialogFooter className="gap-2 sm:gap-0">
            {t.prorroga && <Button type="button" variant="outline" disabled={cambiar.isPending} onClick={() => cambiar.mutate(() => suspensionApi.tienda(t.id, { graceUntil: null }))}>Quitar prórroga</Button>}
            <Button type="submit" disabled={!hasta || cambiar.isPending}>{cambiar.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ComoPagar({ guardadas }: { guardadas: string | null }) {
  const [texto, setTexto] = useState(guardadas ?? "");
  const cambiar = useCambiar();
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); cambiar.mutate(() => suspensionApi.ajustes({ instructions: texto })); }}>
      <label className="block space-y-1.5 text-sm font-semibold">Cómo pagar
        <Textarea rows={3} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cuenta, Yape o enlace, y a dónde mandar el comprobante" className="font-normal" />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Sale en los correos y en la pantalla de pago pendiente.</p>
        <Button size="sm" variant="outline" type="submit" disabled={cambiar.isPending || texto.trim() === (guardadas ?? "")}>Guardar</Button>
      </div>
    </form>
  );
}

function Panel({ data }: { data: PanelDeSuspension }) {
  const [activar, setActivar] = useState(false);
  const [masDias, setMasDias] = useState<TiendaConPlazo | null>(null);
  const cambiar = useCambiar();
  const incluidas = data.tiendas.filter((t) => t.autoSuspend);
  const fuera = incluidas.filter((t) => t.fueraDePlazo);
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border dark:border-white/10 bg-card p-5 space-y-3">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span>
              <span className="block font-semibold">{data.active ? "Activa" : "Simulacro"}</span>
              <span className="block text-sm text-muted-foreground">{data.active ? "Avisa por correo y suspende sola." : "Solo anota a quién avisaría y suspendería. No manda correos ni corta el acceso."}</span>
            </span>
            <Switch checked={data.active} disabled={cambiar.isPending} aria-label="Suspensión activa"
              onCheckedChange={(v) => (v ? setActivar(true) : cambiar.mutate(() => suspensionApi.ajustes({ active: false })))} />
          </label>
          <p className="text-xs text-muted-foreground">Avisos: 5 días antes, el día del vencimiento, a los 3 y a los 6 días. Se suspende al octavo día; quien quita su tarjeta, al terminar lo que ya pagó. Antes de suspender se confirma en Mercado Pago. Desde las 8:00 a. m. (hora de Perú).</p>
        </div>
        <div className="rounded-2xl border dark:border-white/10 bg-card p-5"><ComoPagar key={data.instructions ?? ""} guardadas={data.instructions} /></div>
      </div>

      {data.tiendas.length === 0 ? (
        <p className="rounded-2xl border border-dashed dark:border-white/10 p-8 text-center text-sm text-muted-foreground">Ninguna tienda tiene un plan de pago todavía.</p>
      ) : (
        <ul className="rounded-2xl border dark:border-white/10 bg-card divide-y dark:divide-white/10">
          {data.tiendas.map((t) => {
            const e = estadoDePlazo(t, data.hoy, data.active);
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium break-words">{t.nombre}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.vence ? `Vence el ${diaCorto(t.vence)}` : "Sin fecha de cobro"}
                    {t.limite && ` · puede pagar hasta el ${diaCorto(t.limite)}`}
                    {t.prorroga && " (con prórroga)"}
                    {t.tarjeta && ` · ${TARJETA[t.tarjeta]}`}
                  </p>
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap", TONOS[e.tono])}>{e.texto}</span>
                {t.autoSuspend && t.vence && <Button size="sm" variant="outline" onClick={() => setMasDias(t)}>Dar más días</Button>}
                <Switch checked={t.autoSuspend} disabled={cambiar.isPending} aria-label={`Suspender a ${t.nombre} si no paga`} onCheckedChange={(v) => cambiar.mutate(() => suspensionApi.tienda(t.id, { autoSuspend: v }))} />
              </li>
            );
          })}
        </ul>
      )}

      {data.registro.length > 0 && (
        <details className="rounded-2xl border dark:border-white/10 bg-card p-5">
          <summary className="cursor-pointer font-semibold">Historial</summary>
          <ul className="mt-3 max-h-96 overflow-y-auto divide-y dark:divide-white/10 text-sm">
            {data.registro.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
                <span className="min-w-0 break-words"><b>{r.tienda}</b> · {QUE_PASO[r.kind]?.[r.simulated ? 1 : 0] ?? r.kind}{r.detail && ` · ${r.detail}`}{!r.sent && " · correo pendiente"}</span>
                <span className="text-xs text-muted-foreground">{diaCorto(r.day)}{r.quien ? ` · ${r.quien}` : ""}{r.simulated ? " · simulacro" : ""}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {masDias && <MasDias t={masDias} hoy={data.hoy} onClose={() => setMasDias(null)} />}
      <AlertDialog open={activar} onOpenChange={setActivar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Activar la suspensión?</AlertDialogTitle>
            <AlertDialogDescription>
              Desde ahora se mandan correos reales a {incluidas.length === 1 ? "la tienda incluida" : `las ${incluidas.length} tiendas incluidas`}.
              {fuera.length > 0 && ` Ya pasaron su plazo: ${fuera.map((t) => t.nombre).join(", ")}. Hoy reciben el último aviso y mañana se suspenden si no pagan.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => cambiar.mutate(() => suspensionApi.ajustes({ active: true }))}>Activar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Superadmin › Facturación: a quién se suspende si no paga, con su plazo y lo que ya pasó. */
export function SuspensionPorPago() {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["suspension"], queryFn: suspensionApi.panel });
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Suspensión por falta de pago</h2>
        <p className="text-sm text-muted-foreground">Solo afecta a las tiendas que enciendas. Las que se crean pagando por la web nacen encendidas.</p>
      </div>
      {isLoading ? <Skeleton className="h-64 rounded-2xl" /> : isError || !data
        ? <div className="space-y-3 rounded-2xl border dark:border-white/10 p-6 text-sm"><p>No se pudo cargar.</p><Button size="sm" variant="outline" onClick={() => refetch()}>Reintentar</Button></div>
        : <Panel data={data} />}
    </section>
  );
}
