import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EtiquetaDeEstado } from "@/components/referidos/EtiquetaDeEstado";
import { Campo, claseDeLista, FormularioDeReferido } from "@/components/referidos/FormularioDeReferido";
import { hoyEnLima } from "@/lib/dinero-logic";
import { ReferidoDeAgencia, referidosApi, ReferidosDeAgencia } from "@/lib/referidos-api";
import { ESTADOS, EstadoDeReferido, hayImporte, importes, NECESIDADES } from "@/lib/referidos-logic";

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "No se pudo completar.");

function useGuardar(alTerminar: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hacer: () => Promise<{ message: string }>) => hacer(),
    onSuccess: (r) => { toast.success(r.message); alTerminar(); },
    onError: (e) => toast.error(mensajeDe(e)),
    onSettled: () => { for (const clave of ["referidos-admin", "dinero"]) queryClient.invalidateQueries({ queryKey: [clave] }); },
  });
}

function VentanaDeEdicion({ r, datos, onClose }: { r: ReferidoDeAgencia; datos: ReferidosDeAgencia; onClose: () => void }) {
  const [estado, setEstado] = useState<EstadoDeReferido>(r.estado);
  const [tienda, setTienda] = useState(r.storeId ?? "");
  const [desde, setDesde] = useState(r.cuentaDesde);
  const guardar = useGuardar(onClose);
  return (
    <Dialog open onOpenChange={(v) => !v && !guardar.isPending && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{r.empresa || r.nombre}</DialogTitle>
          <DialogDescription>Lo recomendó {r.persona}. Si cambias en qué va, le llega un aviso.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (desde) guardar.mutate(() => referidosApi.editar(r.id, { ...(estado === r.estado ? {} : { status: estado }), storeId: tienda || null, startsAt: desde })); }}>
          <Campo titulo="¿En qué va?">
            <select className={claseDeLista} value={estado} onChange={(e) => setEstado(e.target.value as EstadoDeReferido)}>
              {Object.entries(ESTADOS).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
            </select>
            {estado === "perdido" && <span className="block text-xs text-muted-foreground">Deja de ganar comisión, y otra persona podrá registrar ese contacto.</span>}
          </Campo>
          <Campo titulo="Su tienda en Synkro">
            <select className={claseDeLista} value={tienda} onChange={(e) => setTienda(e.target.value)}>
              <option value="">Todavía no tiene</option>
              {datos.tiendas.filter((t) => t.dueno !== r.referrerId || t.id === r.storeId).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
            <span className="block text-xs text-muted-foreground">Cada pago de esta tienda genera su comisión del {datos.porcentaje}%, sin IGV.</span>
          </Campo>
          <Campo titulo="Contar sus pagos desde">
            <Input type="date" className="h-11" max={hoyEnLima()} value={desde} onChange={(e) => setDesde(e.target.value)} />
          </Campo>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={guardar.isPending}>Cancelar</Button>
            <Button type="submit" disabled={!desde || guardar.isPending}>{guardar.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VentanaNueva({ datos, onClose }: { datos: ReferidosDeAgencia; onClose: () => void }) {
  const [quien, setQuien] = useState("");
  const guardar = useGuardar(onClose);
  return (
    <Dialog open onOpenChange={(v) => !v && !guardar.isPending && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Anotar un referido</DialogTitle>
          <DialogDescription>Para cuando alguien te recomienda a un cliente por fuera de la app.</DialogDescription>
        </DialogHeader>
        <FormularioDeReferido enviando={guardar.isPending} listo={!!quien} onEnviar={(r) => guardar.mutate(() => referidosApi.registrarPara({ ...r, referrerId: quien }))}
          antes={
            <Campo titulo="¿Quién lo recomendó?">
              <select className={claseDeLista} value={quien} onChange={(e) => setQuien(e.target.value)}>
                <option value="" disabled>Elige una persona</option>
                {datos.personas.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {p.email}</option>)}
              </select>
            </Campo>
          } />
      </DialogContent>
    </Dialog>
  );
}

/** Superadmin › Referidos: quién recomendó a quién. Las comisiones se pagan en Finanzas › Por pagar. */
export function ReferidosAdmin() {
  const [editando, setEditando] = useState<ReferidoDeAgencia | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ["referidos-admin"], queryFn: referidosApi.todos });

  if (isLoading) return <Skeleton className="h-72 rounded-2xl" />;
  if (isError || !data) return <div className="space-y-3 rounded-2xl border dark:border-white/10 p-6 text-sm"><p>{mensajeDe(error)}</p><Button size="sm" variant="outline" onClick={() => refetch()}>Reintentar</Button></div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Referidos</h2>
          <p className="text-sm text-muted-foreground">Quien recomienda gana el {data.porcentaje}% de la cuota y la comisión, sin IGV. Se paga desde Finanzas › Por pagar.</p>
        </div>
        <Button onClick={() => setNuevo(true)}><Plus className="w-4 h-4 mr-1.5" />Anotar referido</Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        {[["Por pagar", data.porPagar], ["Ya pagado", data.pagado]].map(([titulo, t]) => (
          <div key={titulo as string} className="rounded-2xl border dark:border-white/10 bg-card p-4">
            <p className="text-xs text-muted-foreground">{titulo as string}</p>
            <p className="text-xl font-bold tabular-nums">{importes(t as Record<string, number>)}</p>
          </div>
        ))}
      </div>
      {data.referidos.length === 0 ? (
        <p className="rounded-2xl border border-dashed dark:border-white/10 p-10 text-center text-sm text-muted-foreground">Nadie ha recomendado a un cliente todavía. Tus clientes tienen su enlace en el menú «Referidos».</p>
      ) : (
        <div className="rounded-2xl border dark:border-white/10 bg-card divide-y dark:divide-white/10">
          {data.referidos.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
              <div className="min-w-0 flex-1 basis-60">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><span className="break-words min-w-0">{r.empresa || r.nombre}</span><EtiquetaDeEstado estado={r.estado} /></p>
                <p className="text-xs text-muted-foreground break-words">{[r.empresa ? r.nombre : null, r.telefono, r.porEnlace ? "Pidió su cuenta con el enlace" : NECESIDADES[r.necesita]].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="min-w-0 basis-40 text-sm">
                <p className="text-xs text-muted-foreground">Lo recomendó</p>
                <p className="break-words">{r.persona}</p>
              </div>
              <div className="min-w-0 basis-40 text-sm">
                <p className="text-xs text-muted-foreground">{r.tienda ? `Tienda ${r.tienda}` : "Sin tienda todavía"}</p>
                <p className="tabular-nums">{hayImporte(r.porPagar) ? `${importes(r.porPagar)} por pagar` : hayImporte(r.pagado) ? `${importes(r.pagado)} pagado` : "Sin comisiones"}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setEditando(r)}>Editar</Button>
            </div>
          ))}
        </div>
      )}
      {editando && <VentanaDeEdicion r={editando} datos={data} onClose={() => setEditando(null)} />}
      {nuevo && <VentanaNueva datos={data} onClose={() => setNuevo(false)} />}
    </div>
  );
}
