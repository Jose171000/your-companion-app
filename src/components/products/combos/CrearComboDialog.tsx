import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Gift, ImageOff, Layers, Loader2, Package, PackagePlus, Sparkles } from "lucide-react";
import type { Product } from "@/lib/products-api";
import { combosApi } from "@/lib/combos-api";
import { ahorroDe, conDescuento, leerPrecio, loQueFalta, paraEnviar, TIPOS, TODAS, type ItemDePantalla, type TipoDeCombo } from "@/lib/combos-logic";
import { dinero } from "@/lib/dinero-logic";
import { ComoFunciona } from "@/components/guia/ComoFunciona";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { aItem, ProductosDelCombo, useCalmado } from "./ProductosDelCombo";

const ICONO = { combo: Layers, pack: Package, regalo: Gift };
const datos = <T,>(r: { data?: T; error?: string }): T => {
  if (r.error || r.data === undefined) throw new Error(r.error ?? "No se pudo completar");
  return r.data as T;
};

function Dato({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div className="rounded-lg border border-border bg-secondary/30 p-3 dark:border-white/10">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="text-lg font-semibold tabular-nums">{valor}</p>
      {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
    </div>
  );
}

/**
 * Crear un combo, pack o set de regalo con productos del catálogo. Se crea como un producto más, sin publicar; su stock sale
 * siempre del de sus productos. Nada se guarda hasta «Crear».
 */
export function CrearComboDialog({ open, iniciales, onClose, onCreado }: { open: boolean; iniciales: Product[]; onClose: () => void; onCreado: (productId: string, esGrupo: boolean) => void }) {
  const queryClient = useQueryClient();
  const [tipo, setTipo] = useState<TipoDeCombo>("combo");
  const [items, setItems] = useState<ItemDePantalla[]>([]);
  // Nulo mientras la persona no lo escriba: se muestra el sugerido, que cambia con los productos.
  const [nombre, setNombre] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState<string | null>(null);
  const [precio, setPrecio] = useState("");
  const [sku, setSku] = useState("");
  const [conPortada, setConPortada] = useState(true);

  useEffect(() => {
    if (!open) return;
    const t: TipoDeCombo = iniciales.length === 1 ? "pack" : "combo";
    setTipo(t);
    setItems(iniciales.reduce<ItemDePantalla[]>((lista, p) => [...lista, aItem(p, t, lista.some((i) => i.variante === TODAS))], []));
    setNombre(null); setDescripcion(null); setPrecio(""); setSku(""); setConPortada(true);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const falta = loQueFalta(tipo, items);
  const clave = JSON.stringify({ tipo, items: falta ? [] : paraEnviar(tipo, items) });
  const calmada = useCalmado(clave);
  const pedido = JSON.parse(calmada) as { tipo: TipoDeCombo; items: ReturnType<typeof paraEnviar> };
  const listo = open && !falta && pedido.items.length > 0;
  const vista = useQuery({
    queryKey: ["products", "combo-vista", calmada],
    queryFn: async () => datos(await combosApi.previsualizar(pedido)),
    enabled: listo, placeholderData: keepPreviousData, retry: false, staleTime: 10_000,
  });
  const portada = useQuery({
    queryKey: ["combo-portada", calmada],
    queryFn: async () => datos(await combosApi.portada(pedido)),
    enabled: listo && conPortada, placeholderData: keepPreviousData, retry: false, staleTime: 5 * 60_000,
  });
  const v = falta ? undefined : vista.data;
  const alDia = !!v && !vista.isPlaceholderData && calmada === clave;

  const elNombre = nombre ?? v?.nombre ?? "";
  const laDescripcion = descripcion ?? v?.descripcion ?? "";
  const elPrecio = leerPrecio(precio);
  const ahorro = ahorroDe(elPrecio, v?.sumaMinima ?? null);
  const puede = !falta && alDia && elNombre.trim().length >= 3 && laDescripcion.trim().length >= 3 && !!elPrecio;

  const escribir = useMutation({
    mutationFn: async () => datos(await combosApi.escribir(pedido)),
    onSuccess: (r) => { setNombre(r.nombre); setDescripcion(r.descripcion); toast.success("Texto propuesto por la IA. Revísalo antes de crear."); },
    onError: (e: Error) => toast.error(e.message),
  });
  const crear = useMutation({
    mutationFn: async () => datos(await combosApi.crear({ ...pedido, nombre: elNombre.trim(), descripcion: laDescripcion.trim(), precio: elPrecio!, sku: sku.trim() || undefined, portada: conPortada })),
    onSuccess: (r) => {
      toast.success(r.variantes ? `Creado con ${r.variantes} variantes. Aún no está publicado.` : "Creado. Aún no está publicado: hazlo desde su ficha.");
      if (conPortada && !r.portada) toast.warning("No se pudo guardar la portada; quedaron las fotos de los productos.");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      onCreado(r.productId, !!r.groupId);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const ocupado = crear.isPending || escribir.isPending;

  const cambiarTipo = (t: TipoDeCombo) => {
    setTipo(t);
    if (t === "pack") setItems((a) => a.map((i, n) => (n === 0 && i.cantidad < 2 ? { ...i, cantidad: 2 } : i)));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !ocupado && onClose()}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-4 overflow-hidden sm:max-w-4xl">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle className="flex items-center gap-2"><PackagePlus className="h-5 w-5" /> Crear combo o pack</DialogTitle>
          <DialogDescription>Se crea como un producto más, sin publicar. Su stock se calcula solo con el de los productos que lleva.</DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto pr-1 md:grid-cols-2">
          <ComoFunciona id="combos" className="md:col-span-2" />
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo">
              {TIPOS.map((t) => {
                const Icono = ICONO[t.id];
                return (
                  <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} title={t.detalle} onClick={() => cambiarTipo(t.id)} className={cn("rounded-lg border p-2 text-center text-xs transition-colors sm:p-3 sm:text-sm", tipo === t.id ? "border-primary bg-primary/10 font-semibold" : "border-border hover:bg-secondary/50 dark:border-white/10")}>
                    <Icono className="mx-auto mb-1 h-4 w-4" />{t.nombre}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">{TIPOS.find((t) => t.id === tipo)!.detalle}.</p>
            <ProductosDelCombo tipo={tipo} items={items} onChange={setItems} />
            {falta && <p className="text-sm text-muted-foreground">{falta}</p>}
            {vista.isError && !falta && <p className="text-sm text-red-600 dark:text-red-400">{(vista.error as Error).message}</p>}
          </div>

          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Dato titulo="Precio por separado" valor={v?.sumaMinima != null ? (v.sumaMaxima !== v.sumaMinima ? `Desde ${dinero(v.sumaMinima)}` : dinero(v.sumaMinima)) : "—"} />
              <Dato titulo="Stock posible" valor={v ? String(v.stock) : "—"} detalle={v?.variantes ? "sumando sus variantes" : undefined} />
            </div>
            {v?.variantes && (
              <div className="flex flex-wrap gap-1.5" aria-label="Stock por variante">
                {v.variantes.map((x) => <span key={x.etiqueta} className={cn("rounded-md border border-border px-2 py-0.5 text-xs dark:border-white/10", !x.stock && "text-muted-foreground")}>{x.etiqueta}: {x.stock || "sin stock"}</span>)}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="combo-precio">Precio del {tipo === "pack" ? "pack" : tipo === "regalo" ? "set" : "combo"}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input id="combo-precio" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="S/ 0.00" className="h-9 w-32" />
                {v?.sumaMinima != null && [5, 10, 15].map((d) => <Button key={d} type="button" size="sm" variant="outline" onClick={() => setPrecio(conDescuento(v.sumaMinima!, d).toFixed(2))}>−{d} %</Button>)}
              </div>
              {ahorro && <p className={cn("text-xs", ahorro.bien ? "text-green-700 dark:text-green-400" : "text-yellow-700 dark:text-yellow-400")}>{ahorro.texto}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="combo-nombre">Nombre</Label>
                <Button type="button" size="sm" variant="ghost" className="h-7" disabled={!alDia || ocupado} onClick={() => escribir.mutate()}>
                  {escribir.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />} Escribir con IA
                </Button>
              </div>
              <Input id="combo-nombre" value={elNombre} maxLength={200} onChange={(e) => setNombre(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="combo-descripcion">Descripción</Label>
              <Textarea id="combo-descripcion" rows={5} value={laDescripcion} onChange={(e) => setDescripcion(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="combo-sku">SKU <span className="font-normal text-muted-foreground">(opcional)</span></Label>
              <Input id="combo-sku" value={sku} maxLength={100} onChange={(e) => setSku(e.target.value)} placeholder="Se genera solo" className="h-9" />
            </div>

            <div className="flex gap-3">
              <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white dark:border-white/10">
                {conPortada && !falta && portada.data?.imagen ? <img src={portada.data.imagen} alt="Portada del combo" className={cn("h-full w-full object-contain", portada.isPlaceholderData && "opacity-50")} /> : conPortada && portada.isFetching ? <Loader2 className="h-5 w-5 animate-spin text-neutral-400" /> : <ImageOff className="h-5 w-5 text-neutral-400" />}
              </div>
              <div className="min-w-0 space-y-1.5">
                <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={conPortada} onCheckedChange={(x) => setConPortada(x === true)} /> Armar la portada con las fotos</label>
                <p className="text-xs text-muted-foreground">Junta la primera foto de cada producto sobre fondo blanco. Después van sus otras fotos.</p>
                {conPortada && !falta && !portada.isFetching && (portada.isError || portada.data?.imagen === null) && <p className="text-xs text-yellow-700 dark:text-yellow-400">No se pudo armar con estas fotos.</p>}
              </div>
            </div>

            {v?.avisos.map((a) => <p key={a} className="flex gap-2 text-xs text-yellow-700 dark:text-yellow-400"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{a}</p>)}
          </div>
        </div>

        <DialogFooter className="shrink-0 gap-2">
          <Button variant="outline" disabled={ocupado} onClick={onClose}>Cancelar</Button>
          <Button className="gradient-primary" disabled={!puede || ocupado} onClick={() => crear.mutate()}>
            {crear.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{v?.variantes ? `Crear ${v.variantes.length} variantes` : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
