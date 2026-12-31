import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { syncApi, type AccionDeRetiro, type VistaDeRetiro } from "@/lib/sync-api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const CANALES: Record<string, string> = { mercadolibre: "Mercado Libre", falabella: "Falabella", ripley: "Ripley", intercorp: "Intercorp", woocommerce: "WooCommerce", shopify: "Shopify", yavendio: "Yavendió" };
const ADMITE: Record<AccionDeRetiro, string[]> = { pause: ["published"], remove: ["published", "paused", "error", "pending"], resume: ["paused"] };
/** Reanudar solo devuelve lo que Synkro pausó; lo que pausó el propio canal no se toca. */
const alcanza = (accion: AccionDeRetiro, x: { estado: string; porSynkro?: boolean }) => ADMITE[accion].includes(x.estado) && (accion !== "resume" || x.porSynkro === true);

const QUE_HACE: Record<AccionDeRetiro, Record<string, string>> = {
  pause: { mercadolibre: "publicación pausada", falabella: "stock en 0", ripley: "stock en 0", woocommerce: "pasa a borrador" },
  remove: { mercadolibre: "se cierra, sin vuelta atrás", falabella: "se da de baja la ficha", ripley: "se borra la oferta (la ficha sigue en su catálogo)", woocommerce: "va a la papelera" },
  resume: { mercadolibre: "vuelve a publicarse", falabella: "recupera su stock real (sin stock, sigue pausada)", ripley: "recupera su stock real", woocommerce: "se publica de nuevo", intercorp: "recupera su stock real" },
};

function descargarFallos(tienda: string, fallos: { sku: string; canal: string; cuenta: string | null; motivo: string }[]) {
  const celda = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [["SKU", "Canal", "Cuenta", "Motivo"], ...fallos.map((f) => [f.sku, f.canal, f.cuenta ?? "", f.motivo])].map((fila) => fila.map(celda).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `no-retirados-${tienda.replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Pausar o quitar en masa las publicaciones de la tienda activa. Solo superadmin (el servidor también lo exige). */
export function RetiroMasivoDialog({ storeId, open, onOpenChange }: { storeId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [accion, setAccion] = useState<AccionDeRetiro>("pause");
  const [cuentas, setCuentas] = useState<Set<string>>(new Set());
  const [incluirImportados, setIncluirImportados] = useState(false);
  const [excluidos, setExcluidos] = useState<Set<string>>(new Set());
  const [wooDefinitivo, setWooDefinitivo] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");
  const [verLista, setVerLista] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  // Al abrir o cambiar de tienda no se arrastra nada de lo marcado antes.
  useEffect(() => {
    setAccion("pause"); setCuentas(new Set()); setIncluirImportados(false); setExcluidos(new Set());
    setWooDefinitivo(false); setConfirmacion(""); setVerLista(false); setBusqueda("");
  }, [open, storeId]);

  const { data: vistaRes, isLoading } = useQuery({ queryKey: ["retiro-vista", storeId], queryFn: () => syncApi.retiroVista(), enabled: open, staleTime: 0, gcTime: 0 });
  const { data: estadoRes } = useQuery({
    queryKey: ["retiro-estado", storeId],
    queryFn: () => syncApi.retiroEstado(),
    enabled: open,
    refetchInterval: (q) => (q.state.data?.data?.ultimo?.estado === "en_curso" ? 4_000 : false),
  });
  const vista: VistaDeRetiro | undefined = vistaRes?.data;
  const ultimo = estadoRes?.data?.ultimo ?? null;
  const enCurso = ultimo?.estado === "en_curso";

  // Al terminar un retiro, las cifras y las tablas se vuelven a leer.
  useEffect(() => {
    if (ultimo?.estado !== "terminado") return;
    queryClient.invalidateQueries({ queryKey: ["retiro-vista", storeId] });
    queryClient.invalidateQueries({ queryKey: ["sync-listings"] });
  }, [ultimo?.id, ultimo?.estado, storeId, queryClient]);

  /** Productos que entran en la selección, antes de desmarcar ninguno a mano. */
  const alcanzados = useMemo(() => (vista?.productos ?? []).filter((p) =>
    (incluirImportados || !p.importado) && p.publicaciones.some((x) => cuentas.has(x.connectionId) && alcanza(accion, x))), [vista, incluirImportados, cuentas, accion]);
  const elegidos = alcanzados.filter((p) => !excluidos.has(p.productId));
  const totalPublicaciones = elegidos.reduce((n, p) => n + p.publicaciones.filter((x) => cuentas.has(x.connectionId) && alcanza(accion, x)).length, 0);
  const porCuenta = (id: string) => (vista?.productos ?? []).filter((p) => (incluirImportados || !p.importado) && !excluidos.has(p.productId) && p.publicaciones.some((x) => x.connectionId === id && alcanza(accion, x))).length;
  const importados = (vista?.productos ?? []).filter((p) => p.importado).length;
  const hayWoo = (vista?.cuentas ?? []).some((c) => c.marketplace === "woocommerce" && cuentas.has(c.connectionId));
  const nombreCoincide = !!vista?.tienda && confirmacion.trim().toLowerCase() === vista.tienda.trim().toLowerCase();

  const iniciar = useMutation({
    mutationFn: () => syncApi.retiroIniciar({ accion, connectionIds: [...cuentas], incluirImportados, excluirProductIds: [...excluidos], wooDefinitivo: accion === "remove" && wooDefinitivo, confirmacion }),
    onSuccess: (res) => {
      if (res.error || !res.data) return toast.error(res.error ?? "No se pudo empezar el retiro");
      toast.success(`En marcha: ${res.data.total} publicaciones. Puedes cerrar esta ventana; te avisamos al terminar.`);
      setConfirmacion("");
      queryClient.invalidateQueries({ queryKey: ["retiro-estado", storeId] });
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const alternar = (conjunto: Set<string>, id: string) => { const s = new Set(conjunto); if (s.has(id)) s.delete(id); else s.add(id); return s; };
  const filtrados = alcanzados.filter((p) => !busqueda.trim() || `${p.sku} ${p.nombre}`.toLowerCase().includes(busqueda.trim().toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[620px] max-h-[88vh] overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Retirar o reanudar en masa{vista?.tienda ? ` — ${vista.tienda}` : ""}</DialogTitle>
          <DialogDescription>Pausa, quita o reanuda las publicaciones de esta tienda en sus canales. Los productos se quedan en Synkro.</DialogDescription>
        </DialogHeader>

        {ultimo && (
          <div className="rounded-lg border border-border p-3 text-sm space-y-1.5 min-w-0">
            <p className="font-medium flex items-center gap-1.5">
              {enCurso && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {enCurso ? "Retiro en marcha" : ultimo.estado === "terminado" ? "Último retiro terminado" : "El último retiro se interrumpió"}
              <span className="text-muted-foreground font-normal">· {ultimo.accion === "pause" ? "pausar" : ultimo.accion === "resume" ? "reanudar" : "quitar"} · {new Date(ultimo.pedidoEl).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })}</span>
            </p>
            {ultimo.total > 0 && <p className="text-muted-foreground">{ultimo.hechos} de {ultimo.total} procesadas · {ultimo.bien} bien · {ultimo.fallos.length} con error</p>}
            {ultimo.fallos.slice(0, 3).map((f, i) => <p key={i} className="text-xs text-destructive break-words">{f.sku} · {f.canal}: {f.motivo}</p>)}
            {ultimo.fallos.length > 0 && !enCurso && (
              <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={() => descargarFallos(vista?.tienda ?? "tienda", ultimo.fallos)}>
                <Download className="w-3 h-3" /> Descargar los {ultimo.fallos.length} que no se pudieron
              </Button>
            )}
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Leyendo las publicaciones…</p>
        ) : !vista ? (
          <p className="text-sm text-destructive">{vistaRes?.error ?? "No se pudieron leer las publicaciones."}</p>
        ) : vista.cuentas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Esta tienda no tiene publicaciones en ningún canal.</p>
        ) : (
          <div className="space-y-4 min-w-0">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Qué hacer">
              {(["pause", "resume", "remove"] as const).map((a) => (
                <button key={a} type="button" role="radio" aria-checked={accion === a} onClick={() => { setAccion(a); setConfirmacion(""); }}
                  className={cn("rounded-lg border p-3 text-left", accion === a ? (a === "remove" ? "border-destructive bg-destructive/10" : "border-primary bg-primary/10") : "border-border")}>
                  <p className="text-sm font-medium">{a === "pause" ? "Pausar" : a === "resume" ? "Reanudar" : "Quitar"}</p>
                  <p className="text-xs text-muted-foreground">{a === "pause" ? "Deja de venderse y se puede reanudar" : a === "resume" ? "Devuelve lo que Synkro pausó" : "Se retira del canal"}</p>
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-medium">Canales</p>
              {vista.cuentas.map((c) => (
                <label key={c.connectionId} className={cn("flex items-start gap-2 rounded-lg border border-border p-2.5", c.controlable ? "cursor-pointer" : "opacity-60")}>
                  <Checkbox className="mt-0.5" disabled={!c.controlable} checked={cuentas.has(c.connectionId)} onCheckedChange={() => { setCuentas(alternar(cuentas, c.connectionId)); setConfirmacion(""); }} />
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{CANALES[c.marketplace] ?? c.marketplace}</span>
                    {c.cuenta && <span className="text-muted-foreground break-all"> · {c.cuenta}</span>}
                    <span className="block text-xs text-muted-foreground">
                      {c.controlable ? `${porCuenta(c.connectionId)} productos · ${QUE_HACE[accion][c.marketplace]}` : "Synkro todavía no puede controlar este canal"}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            {importados > 0 && (
              <label className="flex items-start gap-2 text-sm cursor-pointer">
                <Checkbox className="mt-0.5" checked={incluirImportados} onCheckedChange={(v) => { setIncluirImportados(v === true); setConfirmacion(""); }} />
                <span>Incluir también los {importados} productos importados de los canales
                  <span className="block text-xs text-muted-foreground">Sin marcar, solo se toca lo creado en Synkro. Lo importado normalmente ya era del cliente.</span>
                </span>
              </label>
            )}

            {hayWoo && accion === "remove" && (
              <label className="flex items-start gap-2 text-sm cursor-pointer">
                <Checkbox className="mt-0.5" checked={wooDefinitivo} onCheckedChange={(v) => { setWooDefinitivo(v === true); setConfirmacion(""); }} />
                <span>WooCommerce: borrar definitivamente (sin papelera)
                  <span className="block text-xs text-muted-foreground">No se puede restaurar. Las fotos quedan en la biblioteca de WordPress.</span>
                </span>
              </label>
            )}

            {alcanzados.length > 0 && (
              <div className="space-y-2 min-w-0">
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs px-0" onClick={() => setVerLista((v) => !v)}>
                  {verLista ? "Ocultar la lista" : `Revisar los ${alcanzados.length} productos y desmarcar`}
                </Button>
                {verLista && (
                  <>
                    <Input placeholder="Buscar por SKU o nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
                    {/* Sirven sobre lo que muestra el buscador: así se puede probar primero con un solo producto. */}
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => { setExcluidos(new Set([...excluidos, ...filtrados.map((p) => p.productId)])); setConfirmacion(""); }}>Desmarcar todos</Button>
                      <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => { const quitar = new Set(filtrados.map((p) => p.productId)); setExcluidos(new Set([...excluidos].filter((id) => !quitar.has(id)))); setConfirmacion(""); }}>Marcar todos</Button>
                    </div>
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-border divide-y divide-border/50">
                      {filtrados.slice(0, 300).map((p) => (
                        <label key={p.productId} className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer">
                          <Checkbox checked={!excluidos.has(p.productId)} onCheckedChange={() => { setExcluidos(alternar(excluidos, p.productId)); setConfirmacion(""); }} />
                          <span className="font-mono shrink-0">{p.sku}</span>
                          <span className="truncate min-w-0 text-muted-foreground">{p.nombre}</span>
                          {p.importado && <span className="ml-auto shrink-0 text-[10px] text-amber-500">importado</span>}
                        </label>
                      ))}
                    </div>
                    {filtrados.length > 300 && <p className="text-xs text-muted-foreground">Se muestran 300 de {filtrados.length}: usa el buscador.</p>}
                  </>
                )}
              </div>
            )}

            {cuentas.size > 0 && (
              <div className={cn("rounded-lg border p-3 space-y-2", accion === "remove" ? "border-destructive/50 bg-destructive/5" : "border-border")}>
                <p className="text-sm flex items-start gap-2">
                  {accion === "remove" && <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-destructive" />}
                  <span>Se van a <strong>{accion === "pause" ? "pausar" : accion === "resume" ? "reanudar" : "quitar"} {totalPublicaciones} publicaciones</strong> de {elegidos.length} productos, en los canales reales.</span>
                </p>
                <label className="block text-xs text-muted-foreground" htmlFor="retiro-confirmacion">Escribe <strong className="text-foreground">{vista.tienda}</strong> para confirmar</label>
                <Input id="retiro-confirmacion" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} autoComplete="off" />
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cerrar</Button>
          <Button variant={accion === "remove" ? "destructive" : "default"} disabled={!nombreCoincide || !totalPublicaciones || enCurso || iniciar.isPending} onClick={() => iniciar.mutate()}>
            {iniciar.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {accion === "pause" ? "Pausar" : accion === "resume" ? "Reanudar" : "Quitar"} {totalPublicaciones || ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
