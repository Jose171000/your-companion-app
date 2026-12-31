import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarHeart, Download, ImageOff, Loader2 } from "lucide-react";
import type { Product } from "@/lib/products-api";
import { fechasApi, type Campana, type VerArte } from "@/lib/fechas-api";
import { cuandoCae, detalleDeCampana, ESTADOS, loQueFalta, MAX_ELEGIDOS, MAX_MENSAJE, type ProximaFecha } from "@/lib/fechas-logic";
import { ComoFunciona } from "@/components/guia/ComoFunciona";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useCalmado } from "../combos/ProductosDelCombo";
import { datosDe as datos, lineaApi } from "@/lib/linea-api";
import { marcaInicial, sirveParaImagenes, type Marca } from "@/lib/linea-logic";
import { useStores } from "@/contexts/StoreContext";
import { ElegirProductos } from "./ElegirProductos";
import { UsarLineaGrafica } from "./UsarLineaGrafica";

function Marco({ titulo, detalle, url, alt, cargando, vertical, children }: { titulo: string; detalle: string; url?: string | null; alt: string; cargando?: boolean; vertical?: boolean; children?: React.ReactNode }) {
  return (
    <figure className="min-w-0 space-y-1.5">
      <div className={cn("flex items-center justify-center overflow-hidden rounded-lg border border-border bg-white dark:border-white/10", vertical ? "aspect-[4/5]" : "aspect-square")}>
        {url ? <img src={url} alt={alt} className={cn("h-full w-full object-contain", cargando && "opacity-50")} /> : cargando ? <Loader2 className="h-5 w-5 animate-spin text-neutral-400" /> : <ImageOff className="h-5 w-5 text-neutral-400" />}
      </div>
      <figcaption><span className="block text-xs font-semibold">{titulo}</span><span className="block text-xs text-muted-foreground">{detalle}</span></figcaption>
      {children}
    </figure>
  );
}

function FilaDeCampana({ c, hoy, ocupado, onTerminar }: { c: Campana; hoy: string; ocupado: boolean; onTerminar: () => void }) {
  const [seguro, setSeguro] = useState(false);
  const puesta = c.estado === "activa" || c.estado === "poniendo";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border p-3 dark:border-white/10">
      <div className="min-w-0 flex-1 basis-52">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {c.nombre}
          <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium", c.estado === "activa" ? "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300" : "bg-secondary text-secondary-foreground")}>
            {(c.estado === "poniendo" || c.estado === "quitando") && <Loader2 className="h-3 w-3 animate-spin" />}{ESTADOS[c.estado]}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">{detalleDeCampana(c, hoy)}</p>
        {c.aviso && <p className="text-xs text-yellow-700 dark:text-yellow-400">{c.aviso}</p>}
      </div>
      {c.estado !== "terminada" && c.estado !== "quitando" && (seguro ? (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setSeguro(false)}>No</Button>
          <Button size="sm" variant="destructive" disabled={ocupado} onClick={onTerminar}>{puesta ? "Sí, quitarlas" : "Sí, cancelar"}</Button>
        </div>
      ) : <Button size="sm" variant="outline" onClick={() => setSeguro(true)}>{puesta ? "Quitar fotos" : "Cancelar"}</Button>)}
    </li>
  );
}

/**
 * Portadas para fechas comerciales: elegir la fecha, los productos, el mensaje y los días. El arte entra como segunda foto y se quita
 * solo al terminar; la foto principal no se toca. También se descarga una imagen para redes.
 */
export function FechasComercialesDialog({ open, iniciales, onClose }: { open: boolean; iniciales: Product[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [fecha, setFecha] = useState<ProximaFecha | null>(null);
  const [productos, setProductos] = useState<Product[]>([]);
  const [visto, setVisto] = useState<string>();
  const [mensaje, setMensaje] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [conVariantes, setConVariantes] = useState(true);
  const [enviar, setEnviar] = useState(true);
  // Sin tocar (undefined) se usa la línea gráfica si la tienda la tiene; nulo = la persona la quitó.
  const [marcaElegida, setMarca] = useState<Marca | null>();
  const { activeStore } = useStores();
  const linea = useQuery({ queryKey: ["linea-grafica", activeStore?.id], queryFn: async () => datos(await lineaApi.ver()), enabled: open && !!activeStore, retry: false });
  const conLinea = linea.data && sirveParaImagenes(linea.data) ? linea.data : null;
  const marca = conLinea ? (marcaElegida === undefined ? marcaInicial(conLinea) : marcaElegida) : null;

  const estado = useQuery({
    queryKey: ["commercial-dates"],
    queryFn: async () => datos(await fechasApi.ver()),
    enabled: open, retry: false,
    refetchInterval: (q) => (q.state.data?.campanas.some((c) => c.estado === "poniendo" || c.estado === "quitando") ? 4000 : false),
  });
  const hoy = estado.data?.hoy ?? "";

  const elegirFecha = (f: ProximaFecha) => { setFecha(f); setMensaje(f.mensaje); setDesde(f.desde ?? hoy); setHasta(f.hasta ?? ""); };
  useEffect(() => {
    if (!open) return;
    setProductos(iniciales.slice(0, MAX_ELEGIDOS)); setVisto(iniciales[0]?.id);
    setFecha(null); setConVariantes(true); setEnviar(true); setMarca(undefined);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open && !fecha && estado.data) elegirFecha(estado.data.fechas[0]);
  }, [open, fecha, estado.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al terminar de poner o quitar, las fotos de la lista de productos ya son otras.
  const enMarcha = estado.data?.campanas.filter((c) => c.estado === "poniendo" || c.estado === "quitando").length ?? 0;
  useEffect(() => { if (open && !enMarcha) void queryClient.invalidateQueries({ queryKey: ["products"] }); }, [enMarcha]); // eslint-disable-line react-hooks/exhaustive-deps

  const enVista = productos.find((p) => p.id === visto) ?? productos[0];
  const elMensaje = useCalmado(mensaje.trim(), 500);
  const sinFoto = !!enVista && !enVista.images?.length;
  const pedido: Omit<VerArte, "formato"> | null = !linea.isLoading && fecha && enVista && !sinFoto && elMensaje.length >= 3 ? { fecha: fecha.id, mensaje: elMensaje, productId: enVista.id, marca } : null;
  const useArte = (formato: VerArte["formato"]) => useQuery({
    // Con la fecha en que se leyó la línea: si cambió un logo o un color, la imagen es otra.
    queryKey: ["fecha-arte", formato, pedido, marca && linea.dataUpdatedAt],
    queryFn: async () => datos(await fechasApi.arte({ ...pedido!, formato })).imagen,
    enabled: open && !!pedido, placeholderData: keepPreviousData, retry: false, staleTime: 5 * 60_000,
  });
  const foto = useArte("foto");
  const redes = useArte("redes");
  const errorDeArte = pedido && (foto.error ?? redes.error) as Error | null;

  const descargar = useMutation({
    mutationFn: async () => datos(await fechasApi.arte({ ...pedido!, formato: "redes", completa: true })).imagen,
    onSuccess: (imagen) => {
      const a = document.createElement("a");
      a.href = imagen;
      a.download = `${fecha!.id}-${enVista!.sku}.jpg`;
      a.click();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const crear = useMutation({
    mutationFn: async () => datos(await fechasApi.crear({ fecha: fecha!.id, mensaje: mensaje.trim(), productIds: productos.map((p) => p.id), conVariantes: conVariantes && hayVariantes, desde, hasta, enviar, marca })),
    onSuccess: (r) => {
      toast.success(r.empieza ? `Poniendo las fotos en ${r.productos} ${r.productos === 1 ? "producto" : "productos"}. Te avisamos al terminar.` : "Programado. Las fotos se ponen y se quitan solas.");
      setProductos([]); setVisto(undefined);
      void queryClient.invalidateQueries({ queryKey: ["commercial-dates"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const terminar = useMutation({
    mutationFn: async (id: string) => datos(await fechasApi.terminar(id)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["commercial-dates"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const hayVariantes = productos.some((p) => p.group);
  const falta = !fecha ? null : loQueFalta({ productos: productos.length, mensaje, desde, hasta }, hoy);
  // Una fecha se queda sin productos si se eliminaron todos.
  const campanas = (estado.data?.campanas ?? []).filter((c) => c.productos > 0);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !crear.isPending && onClose()}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-4 overflow-hidden sm:max-w-4xl">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle className="flex items-center gap-2"><CalendarHeart className="h-5 w-5" /> Fechas comerciales</DialogTitle>
          <DialogDescription>Pon en tus productos una foto de la fecha. Se agrega como segunda foto y se quita sola al terminar; la principal no cambia.</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
          <ComoFunciona id="fechas" />
          {estado.isLoading && <Skeleton className="h-40 w-full" />}
          {estado.isError && (
            <div className="space-y-2 rounded-lg border border-border p-4 dark:border-white/10">
              <p className="text-sm text-red-600 dark:text-red-400">{(estado.error as Error).message}</p>
              <Button size="sm" variant="outline" onClick={() => estado.refetch()}>Reintentar</Button>
            </div>
          )}
          {estado.data && fecha && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Fecha comercial">
                {estado.data.fechas.map((f) => (
                  <button key={f.id} type="button" role="radio" aria-checked={f.id === fecha.id} onClick={() => elegirFecha(f)} className={cn("rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", f.id === fecha.id ? "border-primary bg-primary/10" : "border-border hover:bg-secondary/50 dark:border-white/10")}>
                    <span className="block text-sm font-semibold">{f.nombre}</span>
                    <span className="block text-xs text-muted-foreground">{cuandoCae(f, hoy)}</span>
                  </button>
                ))}
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div className="min-w-0 space-y-4">
                  <div className="space-y-1.5">
                    <Label>Productos{productos.length ? ` (${productos.length})` : ""}</Label>
                    <ElegirProductos elegidos={productos} visto={enVista?.id} onVer={setVisto} onChange={setProductos} />
                    {hayVariantes && <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={conVariantes} onCheckedChange={(x) => setConVariantes(x === true)} /> Incluir todas sus variantes, cada una con su foto</label>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fecha-mensaje">Mensaje en la imagen</Label>
                    <Input id="fecha-mensaje" value={mensaje} maxLength={MAX_MENSAJE} onChange={(e) => setMensaje(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0 space-y-1.5"><Label htmlFor="fecha-desde">Desde</Label><Input id="fecha-desde" type="date" min={hoy} value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
                    <div className="min-w-0 space-y-1.5"><Label htmlFor="fecha-hasta">Hasta (incluido)</Label><Input id="fecha-hasta" type="date" min={desde || hoy} value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
                  </div>
                  {conLinea && <UsarLineaGrafica linea={conLinea} marca={marca} onChange={setMarca} />}
                  <div className="space-y-1">
                    <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={enviar} onCheckedChange={(x) => setEnviar(x === true)} /> Enviar también a los canales donde están publicados</label>
                    <p className="pl-6 text-xs text-muted-foreground">{enviar ? "Se envían al ponerlas y otra vez al quitarlas. Un canal puede rechazar fotos con texto." : "Solo se guardan en Synkro."}</p>
                  </div>
                </div>

                <div className="min-w-0 space-y-3">
                  <div className="grid grid-cols-2 items-start gap-3">
                    <Marco titulo="Foto 1 · principal" detalle="No cambia" url={enVista?.images?.[0]?.url} alt="Foto principal actual" />
                    <Marco titulo={`Foto 2 · ${fecha.nombre}`} detalle="Se agrega y se quita sola" url={pedido ? foto.data : null} cargando={foto.isFetching} alt={`Foto de ${fecha.nombre}`} />
                    <Marco titulo="Para tus redes" detalle="Solo para descargar" vertical url={pedido ? redes.data : null} cargando={redes.isFetching} alt={`Imagen de ${fecha.nombre} para redes`} />
                    <div className="space-y-2 self-center">
                      <Button type="button" size="sm" variant="outline" disabled={!pedido || descargar.isPending} onClick={() => descargar.mutate()}>
                        {descargar.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1.5 h-3.5 w-3.5" />} Descargar
                      </Button>
                      <p className="text-xs text-muted-foreground">{!enVista ? "Elige un producto para ver cómo queda." : sinFoto ? "Este producto no tiene fotos." : productos.length > 1 ? "Toca otro producto de la lista para ver el suyo." : ""}</p>
                      {errorDeArte && <p className="text-xs text-red-600 dark:text-red-400">{errorDeArte.message}</p>}
                    </div>
                  </div>
                </div>
              </div>

              {campanas.length > 0 && (
                <section aria-label="Tus fechas" className="space-y-2">
                  <h3 className="text-sm font-semibold">Tus fechas</h3>
                  <ul className="space-y-2">{campanas.map((c) => <FilaDeCampana key={c.id} c={c} hoy={hoy} ocupado={terminar.isPending} onTerminar={() => terminar.mutate(c.id)} />)}</ul>
                </section>
              )}
            </>
          )}
        </div>

        <DialogFooter className="shrink-0 gap-2 sm:items-center">
          {falta && <p className="text-center text-sm text-muted-foreground sm:mr-auto sm:text-left">{falta}</p>}
          <Button variant="outline" disabled={crear.isPending} onClick={onClose}>Cerrar</Button>
          <Button className="gradient-primary" disabled={!fecha || !!falta || crear.isPending} onClick={() => crear.mutate()}>
            {crear.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{desde > hoy ? "Programar para la fecha" : "Poner las fotos ahora"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
