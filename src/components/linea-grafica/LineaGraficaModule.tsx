import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, ImageOff, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useCalmado } from "@/components/products/combos/ProductosDelCombo";
import { pedirDestino } from "@/lib/aviso-destino";
import { useFormDraft } from "@/contexts/FormDraftContext";
import { datosDe, lineaApi, type Linea } from "@/lib/linea-api";
import { borradorDe, COLORES, ESTILOS, hayCambios, MAX_REGLA, MAX_REGLAS, MAX_SELLO, MAX_SELLOS, type Borrador, type Logo } from "@/lib/linea-logic";
import { cn } from "@/lib/utils";
import { CampoDeColor, ListaDeTextos } from "./Campos";
import { Logos, LogosDeCategorias } from "./Logos";

/** Un paso con su número, o con un visto cuando ya está hecho. */
function Paso({ n, listo, titulo, detalle, children }: { n: number; listo?: boolean; titulo: string; detalle: string; children?: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="min-w-0 space-y-5 rounded-2xl border border-border bg-card p-5 dark:border-white/10">
      <div className="flex gap-3">
        <span aria-label={listo ? `Paso ${n}, hecho` : `Paso ${n}`} className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold", listo ? "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300" : "bg-[#111111] text-[#FFD21E] dark:bg-[#FFD21E] dark:text-[#111111]")}>{listo ? <Check className="h-4 w-4" /> : n}</span>
        <div className="min-w-0"><h2 className="text-base font-semibold">{titulo}</h2><p className="text-sm text-muted-foreground">{detalle}</p></div>
      </div>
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
  const cuadros = [["antes", "Tu foto de hoy", "aspect-square"], ["foto", "Con tu línea gráfica", "aspect-square"], ["redes", "Para tus redes", "aspect-[4/5]"]] as const;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 items-start gap-3">
        {cuadros.map(([k, titulo, forma]) => (
          <figure key={k} className={cn("min-w-0 space-y-1.5", k === "redes" && "col-span-2 mx-auto w-1/2")}>
            <div className={cn("flex items-center justify-center overflow-hidden rounded-lg border border-border bg-white dark:border-white/10", forma)}>
              {imagenes?.[k] ? <img src={imagenes[k]} alt={titulo} className={cn("h-full w-full object-contain", m.isFetching && k !== "antes" && "opacity-50")} /> : m.isFetching ? <Loader2 className="h-5 w-5 animate-spin text-neutral-400" /> : <ImageOff className="h-5 w-5 text-neutral-400" />}
            </div>
            <figcaption className="text-xs font-medium">{titulo}</figcaption>
          </figure>
        ))}
      </div>
      {m.isError ? <p className="text-xs text-red-600 dark:text-red-400">{(m.error as Error).message}</p> : <p className="text-xs text-muted-foreground">Ejemplo{imagenes ? ` con «${imagenes.producto}»` : ""}. Es una muestra: no cambia ninguna foto de tus productos.</p>}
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
  const [masOpciones, setMasOpciones] = useState(false);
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
  const conLogo = logos.some((l) => l.uso === "principal");
  const conEstilo = linea.data.letra !== null || Object.values(linea.data.colores).some(Boolean);
  const irA = (seccion: "products", cual?: "fechas") => pedirDestino({ seccion, partes: cual ? { herramienta: { cual } } : {} });
  return (
    <div className="space-y-5">
      <div className="max-w-2xl space-y-1">
        <h2 className="text-xl font-bold">Que tus imágenes se vean como tu marca</h2>
        <p className="text-sm text-muted-foreground">
          {puedeEditar ? "Guarda una vez tu logo, tus colores y tu letra. Synkro los pondrá en las imágenes que crees para tus fechas comerciales y tus redes." : "Son el logo, los colores y la letra de las imágenes de la tienda. Tu rol permite verlos, no cambiarlos."}
        </p>
      </div>

      {propuesta && cambios && (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-border bg-secondary/50 p-3 dark:border-white/10">
          <img src="/synkrito.svg" alt="" className="h-10 w-10 shrink-0 object-contain" />
          <p className="text-sm"><span className="font-medium">Esta es mi propuesta.</span> {propuesta} Cambia lo que quieras; no se usa hasta que la guardes.</p>
        </div>
      )}

      {/* La muestra acompaña a los pasos en pantalla grande; en el celular va primero, para que se entienda de qué se trata. */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <aside aria-label="Así se verá" className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-5 dark:border-white/10 lg:sticky lg:top-28 lg:order-2">
          <div><h2 className="text-base font-semibold">Así se verá</h2><p className="text-sm text-muted-foreground">Cambia mientras eliges.</p></div>
          <VistaPrevia storeId={storeId} borrador={b} logos={logos} />
        </aside>

        <div className="min-w-0 space-y-5">
          <Paso n={1} listo={conLogo} titulo="Sube tu logo" detalle="Se guarda al subirlo. Con el principal basta.">
            <Logos logos={logos} puedeEditar={puedeEditar} ocupado={ocupado} onSubir={(archivo, uso, nombre) => subir.mutate({ archivo, uso, nombre })} onQuitar={(l) => quitar.mutate(l)} />
          </Paso>

          <Paso n={2} listo={conEstilo} titulo="Elige tus colores y tu letra" detalle="Toca un color para cambiarlo.">
            {puedeEditar && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary/60 p-3">
                <p className="min-w-0 flex-1 basis-48 text-sm">¿No sabes cuáles usar? Synkrito los saca de tu logo y de tus productos.</p>
                <Button variant="outline" className="h-auto min-h-10 whitespace-normal" disabled={enCurso} onClick={() => proponer.mutate()}>
                  {proponer.isPending ? <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4 shrink-0" />}{proponer.isPending ? "Pensando…" : "Que Synkrito la proponga"}
                </Button>
              </div>
            )}
            <div className="space-y-3">{COLORES.map((c) => <CampoDeColor key={c.id} nombre={c.nombre} uso={c.uso} valor={b.colores[c.id]} puedeEditar={puedeEditar} onChange={(v) => poner({ colores: { ...b.colores, [c.id]: v } })} />)}</div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Elegir id="linea-letra" titulo="Tipo de letra" detalle="La de tus imágenes" vacio="La de Synkro" valor={b.letra} opciones={opciones.letras} puedeEditar={puedeEditar} onChange={(letra) => poner({ letra })} />
              <Elegir id="linea-tono" titulo="Tono de los textos" detalle="Cómo escribe la IA tus fichas y combos" vacio="El de siempre" valor={b.tono} opciones={opciones.tonos} puedeEditar={puedeEditar} onChange={(tono) => poner({ tono })} />
            </div>
          </Paso>

          <Paso n={3} titulo="Úsala" detalle="No cambia las fotos que ya tienes: sale en las imágenes nuevas que crees.">
            <ul className="space-y-4">
              {([
                ["Fechas comerciales", "La segunda foto de tus productos en Navidad, Cyber Wow y más, y una imagen para tus redes. Lleva tu logo, tus colores y tu letra.", "Crear una", "fechas"],
                ["Fotos con IA", "Usa tus colores y tus indicaciones de «Más opciones». No lleva logo. Se piden desde un producto.", "Ir a Productos", undefined],
              ] as const).map(([titulo, detalle, boton, cual]) => (
                <li key={titulo} className="flex flex-wrap items-center justify-between gap-3">
                  <p className="min-w-0 flex-1 basis-56"><span className="block text-sm font-medium">{titulo}</span><span className="block text-sm text-muted-foreground">{detalle}</span></p>
                  {puedeEditar && <Button variant="outline" size="sm" onClick={() => irA("products", cual)}>{boton}</Button>}
                </li>
              ))}
            </ul>
          </Paso>

          <section aria-label="Más opciones" className="rounded-2xl border border-border bg-card dark:border-white/10">
            <button type="button" aria-expanded={masOpciones} onClick={() => setMasOpciones(!masOpciones)} className="flex w-full items-center justify-between gap-3 rounded-2xl p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0"><span className="block text-base font-semibold">Más opciones</span><span className="block text-sm text-muted-foreground">Sellos, logos de categorías y qué debe mostrar la IA en tus fotos.</span></span>
              <ChevronDown className={cn("h-5 w-5 shrink-0 transition-transform", masOpciones && "rotate-180")} />
            </button>
            {masOpciones && (
              <div className="space-y-7 px-5 pb-5">
                <ListaDeTextos titulo="Sellos de producto" detalle="Una característica corta que puedes poner sobre la imagen al crear una fecha comercial." lista={b.sellos} max={MAX_SELLOS} largo={MAX_SELLO} ejemplo="Cuero premium" puedeEditar={puedeEditar} onChange={(sellos) => poner({ sellos })} />
                <LogosDeCategorias logos={logos} puedeEditar={puedeEditar} ocupado={ocupado} onSubir={(archivo, uso, nombre) => subir.mutate({ archivo, uso, nombre })} onQuitar={(l) => quitar.mutate(l)} />
                <div className="space-y-3">
                  <div><h3 className="text-sm font-medium">Qué mostrar en las fotos con IA</h3><p className="text-xs text-muted-foreground">La IA lo sigue al crear fotos de tus productos.</p></div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <ListaDeTextos enRenglones titulo="Sí mostrar" lista={b.mostrar} max={MAX_REGLAS} largo={MAX_REGLA} ejemplo="Textura del cuero" puedeEditar={puedeEditar} onChange={(mostrar) => poner({ mostrar })} />
                    <ListaDeTextos enRenglones titulo="No mostrar" lista={b.evitar} max={MAX_REGLAS} largo={MAX_REGLA} ejemplo="Personas reconocibles" puedeEditar={puedeEditar} onChange={(evitar) => poner({ evitar })} />
                  </div>
                </div>
                <div className="space-y-4">
                  <div><h3 className="text-sm font-medium">Fotos que pides siempre</h3><p className="text-xs text-muted-foreground">Salen ya marcadas al abrir «Fotos con IA» en un producto.</p></div>
                  <ul className="space-y-4">
                    {ESTILOS.map((e) => (
                      <li key={e.id} className="flex items-center justify-between gap-4">
                        <Label htmlFor={`estilo-${e.id}`} className="min-w-0 space-y-0.5"><span className="block text-sm font-medium">{e.nombre}</span><span className="block text-xs font-normal text-muted-foreground">{e.detalle}</span></Label>
                        <Switch id={`estilo-${e.id}`} disabled={!puedeEditar} checked={b.fotos.includes(e.id)} onCheckedChange={(si) => poner({ fotos: si ? [...b.fotos, e.id] : b.fotos.filter((x) => x !== e.id) })} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>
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
