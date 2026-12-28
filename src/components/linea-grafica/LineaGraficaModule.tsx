import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageOff, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useCalmado } from "@/components/products/combos/ProductosDelCombo";
import { useFormDraft } from "@/contexts/FormDraftContext";
import { datosDe, lineaApi, type Linea } from "@/lib/linea-api";
import { borradorDe, COLORES, ESTILOS, hayCambios, MAX_REGLA, MAX_REGLAS, MAX_SELLO, MAX_SELLOS, type Borrador, type Logo } from "@/lib/linea-logic";
import { cn } from "@/lib/utils";
import { CampoDeColor, ListaDeTextos } from "./Campos";
import { Logos } from "./Logos";

function Tarjeta({ titulo, detalle, orden, children }: { titulo: string; detalle: string; orden: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className={cn("min-w-0 space-y-5 rounded-2xl border border-border bg-card p-5 dark:border-white/10", orden)}>
      <div><h2 className="text-base font-semibold">{titulo}</h2><p className="text-sm text-muted-foreground">{detalle}</p></div>
      {children}
    </section>
  );
}

const SIN_ELEGIR = "ninguno";
function Elegir({ id, titulo, detalle, vacio, valor, opciones, puedeEditar, onChange }: { id: string; titulo: string; detalle: string; vacio: string; valor: string | null; opciones: { id: string; nombre: string }[]; puedeEditar: boolean; onChange: (v: string | null) => void }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{titulo}</Label>
      <Select value={valor ?? SIN_ELEGIR} disabled={!puedeEditar} onValueChange={(v) => onChange(v === SIN_ELEGIR ? null : v)}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value={SIN_ELEGIR}>{vacio}</SelectItem>{opciones.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}</SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">{detalle}</p>
    </div>
  );
}

function VistaPrevia({ storeId, borrador, logos }: { storeId: string; borrador: Borrador; logos: Logo[] }) {
  const pedido = useCalmado(JSON.stringify({ colores: borrador.colores, letra: borrador.letra, sello: borrador.sellos[0] ?? null }), 500);
  const deLogos = logos.filter((l) => l.uso !== "categoria").map((l) => l.url).join();
  const m = useQuery({
    queryKey: ["linea-grafica", storeId, "muestra", pedido, deLogos],
    queryFn: async () => datosDe(await lineaApi.muestra(JSON.parse(pedido))),
    placeholderData: keepPreviousData, retry: false, staleTime: 5 * 60_000,
  });
  const imagenes = m.data && "foto" in m.data ? m.data : null;
  if (m.data && !imagenes) return <p className="text-sm text-muted-foreground">Agrega un producto con foto para ver aquí cómo quedan tus imágenes.</p>;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_0.8fr] items-start gap-3">
        {([["foto", "Segunda foto", "aspect-square"], ["redes", "Para redes", "aspect-[4/5]"]] as const).map(([k, titulo, forma]) => (
          <figure key={k} className="min-w-0 space-y-1.5">
            <div className={cn("flex items-center justify-center overflow-hidden rounded-lg border border-border bg-white dark:border-white/10", forma)}>
              {imagenes ? <img src={imagenes[k]} alt={`${titulo} con tu línea gráfica`} className={cn("h-full w-full object-contain", m.isFetching && "opacity-50")} /> : m.isFetching ? <Loader2 className="h-5 w-5 animate-spin text-neutral-400" /> : <ImageOff className="h-5 w-5 text-neutral-400" />}
            </div>
            <figcaption className="text-xs font-medium">{titulo}</figcaption>
          </figure>
        ))}
      </div>
      {m.isError ? <p className="text-xs text-red-600 dark:text-red-400">{(m.error as Error).message}</p> : <p className="text-xs text-muted-foreground">Ejemplo{imagenes ? ` con «${imagenes.producto}»` : ""}. La foto principal nunca lleva logo ni texto.</p>}
    </div>
  );
}

/** Los logos, colores, letra y tono de la tienda. Se usan en las imágenes de fechas comerciales y en los textos que escribe la IA. */
export function LineaGraficaModule({ storeId, puedeEditar }: { storeId: string; puedeEditar: boolean }) {
  const queryClient = useQueryClient();
  const { setDirty } = useFormDraft();
  const clave = ["linea-grafica", storeId];
  const linea = useQuery({ queryKey: clave, queryFn: async () => datosDe(await lineaApi.ver()), refetchOnWindowFocus: false });
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [propuesta, setPropuesta] = useState<string | null>(null);
  const b = borrador ?? (linea.data ? borradorDe(linea.data) : null);
  const cambios = !!borrador && !!linea.data && hayCambios(borrador, linea.data);
  useEffect(() => { setDirty("linea", cambios); return () => setDirty("linea", false); }, [cambios, setDirty]);

  const poner = (parte: Partial<Borrador>) => setBorrador((antes) => { const base = antes ?? (linea.data ? borradorDe(linea.data) : null); return base && { ...base, ...parte }; });
  const recibir = (l: Linea) => queryClient.setQueryData(clave, l);
  const alFallar = (e: Error) => { toast.error(e.message); };

  const guardar = useMutation({
    mutationFn: async (x: Borrador) => datosDe(await lineaApi.guardar(x)),
    onSuccess: (l) => { recibir(l); setBorrador(null); setPropuesta(null); toast.success("Línea gráfica guardada"); },
    onError: alFallar,
  });
  const subir = useMutation({
    mutationFn: async (x: { archivo: File; uso: Logo["uso"]; nombre?: string }) => datosDe(await lineaApi.subirLogo(x.archivo, x.uso, x.nombre)),
    onSuccess: (l) => { recibir(l); toast.success("Logo guardado"); }, onError: alFallar,
  });
  const quitar = useMutation({ mutationFn: async (l: Logo) => datosDe(await lineaApi.quitarLogo(l.id)), onSuccess: recibir, onError: alFallar });
  const proponer = useMutation({
    mutationFn: async () => datosDe(await lineaApi.proponer()),
    onSuccess: ({ coloresDelLogo, ...p }) => {
      if (!b || !linea.data) return;
      if (!hayCambios({ ...b, ...p }, linea.data)) toast.info("La propuesta es igual a lo que ya tienes guardado.");
      setBorrador({ ...b, ...p });
      setPropuesta(coloresDelLogo ? "Colores sacados de tu logo; lo demás, de tus productos." : "Basada en tus productos. Si subes tu logo, los colores saldrán de él.");
    },
    onError: alFallar,
  });

  if (linea.isError) {
    return <div className="space-y-3 rounded-2xl border border-border bg-card p-5 dark:border-white/10"><p className="text-sm text-red-600 dark:text-red-400">{(linea.error as Error).message}</p><Button size="sm" variant="outline" onClick={() => linea.refetch()}>Reintentar</Button></div>;
  }
  if (!linea.data || !b) return <div className="grid gap-5 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}</div>;

  const { logos, opciones } = linea.data;
  const ocupado = subir.isPending ? subir.variables.uso : quitar.isPending ? "quitar" : null;
  const enCurso = guardar.isPending || proponer.isPending;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-72 text-sm text-muted-foreground">
          {puedeEditar ? "La usan las imágenes de Fechas comerciales, las fotos con IA y los textos que escribe la IA. Lo que dejes vacío sigue como hasta ahora." : "Tu rol permite verla, no cambiarla."}
        </p>
        {puedeEditar && (
          <Button variant="outline" disabled={enCurso} onClick={() => proponer.mutate()}>
            {proponer.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}{proponer.isPending ? "Pensando…" : "Que Synkrito proponga una"}
          </Button>
        )}
      </div>

      {propuesta && cambios && (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-border bg-secondary/50 p-3 dark:border-white/10">
          <img src="/synkrito.svg" alt="" className="h-10 w-10 shrink-0 object-contain" />
          <p className="text-sm"><span className="font-medium">Esta es mi propuesta.</span> {propuesta} Cambia lo que quieras; no se usa hasta que la guardes.</p>
        </div>
      )}

      {/* Dos columnas independientes en pantalla grande; en el celular, una sola con los colores en segundo lugar. */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="contents lg:block lg:min-w-0 lg:space-y-5">
        <Tarjeta orden="order-1" titulo="Logos y sellos" detalle="Los logos se guardan al subirlos.">
          <Logos logos={logos} puedeEditar={puedeEditar} ocupado={ocupado} onSubir={(archivo, uso, nombre) => subir.mutate({ archivo, uso, nombre })} onQuitar={(l) => quitar.mutate(l)} />
          <ListaDeTextos titulo="Sellos de producto" detalle="Una característica corta que puedes poner sobre la imagen." lista={b.sellos} max={MAX_SELLOS} largo={MAX_SELLO} ejemplo="Cuero premium" puedeEditar={puedeEditar} onChange={(sellos) => poner({ sellos })} />
        </Tarjeta>

        <Tarjeta orden="order-3" titulo="Qué mostrar y qué no" detalle="La IA lo sigue al crear fotos de tus productos.">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <ListaDeTextos enRenglones titulo="Sí mostrar" lista={b.mostrar} max={MAX_REGLAS} largo={MAX_REGLA} ejemplo="Textura del cuero" puedeEditar={puedeEditar} onChange={(mostrar) => poner({ mostrar })} />
            <ListaDeTextos enRenglones titulo="No mostrar" lista={b.evitar} max={MAX_REGLAS} largo={MAX_REGLA} ejemplo="Personas reconocibles" puedeEditar={puedeEditar} onChange={(evitar) => poner({ evitar })} />
          </div>
        </Tarjeta>
        </div>
        <div className="contents lg:block lg:min-w-0 lg:space-y-5">
        <Tarjeta orden="order-2" titulo="Colores y letra" detalle="El texto de las imágenes cambia solo a negro o blanco si no se leería.">
          <div className="space-y-3">{COLORES.map((c) => <CampoDeColor key={c.id} nombre={c.nombre} uso={c.uso} valor={b.colores[c.id]} puedeEditar={puedeEditar} onChange={(v) => poner({ colores: { ...b.colores, [c.id]: v } })} />)}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Elegir id="linea-letra" titulo="Tipo de letra" detalle="La de tus imágenes" vacio="La de Synkro" valor={b.letra} opciones={opciones.letras} puedeEditar={puedeEditar} onChange={(letra) => poner({ letra })} />
            <Elegir id="linea-tono" titulo="Tono de los textos" detalle="Cómo te escribe la IA fichas y combos" vacio="El de siempre" valor={b.tono} opciones={opciones.tonos} puedeEditar={puedeEditar} onChange={(tono) => poner({ tono })} />
          </div>
          <VistaPrevia storeId={storeId} borrador={b} logos={logos} />
        </Tarjeta>

        <Tarjeta orden="order-4" titulo="Estilo de fotos" detalle="Las fotos que vienen marcadas al usar «Fotos con IA» en un producto.">
          <ul className="space-y-4">
            {ESTILOS.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4">
                <Label htmlFor={`estilo-${e.id}`} className="min-w-0 space-y-0.5"><span className="block text-sm font-medium">{e.nombre}</span><span className="block text-xs font-normal text-muted-foreground">{e.detalle}</span></Label>
                <Switch id={`estilo-${e.id}`} disabled={!puedeEditar} checked={b.fotos.includes(e.id)} onCheckedChange={(si) => poner({ fotos: si ? [...b.fotos, e.id] : b.fotos.filter((x) => x !== e.id) })} />
              </li>
            ))}
          </ul>
        </Tarjeta>
        </div>
      </div>

      {cambios && (
        <div className="sticky bottom-[calc(0.75rem+var(--barra))] z-10 flex items-center justify-end gap-2 rounded-xl border border-border bg-card p-3 pr-20 shadow-lg dark:border-white/10">
          <p className="mr-auto hidden text-sm sm:block">Tienes cambios sin guardar</p>
          <Button variant="ghost" disabled={enCurso} onClick={() => { setBorrador(null); setPropuesta(null); }}>Descartar</Button>
          <Button className="gradient-primary" disabled={enCurso} onClick={() => guardar.mutate(borradorDe(b))}>{guardar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Guardar<span className="hidden sm:inline">&nbsp;línea gráfica</span></Button>
        </div>
      )}
    </div>
  );
}
