import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Camera, ExternalLink, Loader2, RotateCcw, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ComoFunciona } from "@/components/guia/ComoFunciona";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { fotosIaApi } from "@/lib/fotos-ia-api";
import { cuantas, eleccionVigente, enCurso, porQueNoPedir, porQueNoUsar, type FotoIa, type Toma } from "@/lib/fotos-ia-logic";
import { datosDe } from "@/lib/linea-api";
import { cn } from "@/lib/utils";

const borde = "border border-border dark:border-white/10";

function TarjetaDeFoto({ foto, toma, elegida, principal, ocupado, onElegir, onPrincipal, onRepetir, onDescartar }: {
  foto: FotoIa; toma?: Toma; elegida: boolean; principal: boolean; ocupado: boolean; onElegir: () => void; onPrincipal: () => void; onRepetir: () => void; onDescartar: () => void;
}) {
  const nombre = toma?.nombre ?? "Foto";
  const lista = foto.estado === "lista";
  return (
    <li className={cn("min-w-0 space-y-2 rounded-xl p-2", borde, elegida && "border-primary bg-primary/10 dark:border-primary")}>
      <button type="button" disabled={!lista} aria-pressed={elegida} aria-label={`${elegida ? "Quitar de" : "Agregar a"} la selección: ${nombre}`} onClick={onElegir}
        className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-white text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {lista && foto.url ? <img src={foto.url} alt={`${nombre} creada con IA`} className="h-full w-full object-contain" />
          : foto.estado === "error" ? <AlertTriangle className="h-5 w-5" />
          : <span className="flex flex-col items-center gap-2 text-xs"><Loader2 className="h-5 w-5 animate-spin" />Creando…</span>}
        {principal && <span className="absolute left-1.5 top-1.5 rounded bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground">Principal</span>}
      </button>
      <div className="space-y-0.5 px-1">
        <p className="text-sm font-medium">{nombre}</p>
        {foto.aviso && <p className={cn("text-xs", foto.estado === "error" ? "text-red-600 dark:text-red-400" : "text-yellow-700 dark:text-yellow-400")}>{foto.aviso}</p>}
        {lista && toma?.imagina && <p className="text-xs text-yellow-700 dark:text-yellow-400">Compárala con el producto real.</p>}
      </div>
      {(lista || foto.estado === "error") && (
        <div className="flex flex-wrap items-center justify-between gap-1">
          {lista && <Button type="button" size="sm" variant={elegida ? "default" : "outline"} className="h-8 w-full px-2 sm:w-auto sm:flex-1" onClick={onElegir}>{elegida ? "Elegida" : "Elegir"}</Button>}
          {lista && toma?.blanco && <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-pressed={principal} aria-label="Usar como foto principal" title="Usar como foto principal" onClick={onPrincipal}><Star className={cn("h-4 w-4", principal && "fill-current")} /></Button>}
          {lista && foto.url && <Button asChild size="icon" variant="ghost" className="h-8 w-8 shrink-0"><a href={foto.url} target="_blank" rel="noopener noreferrer" aria-label="Ver en grande" title="Ver en grande"><ExternalLink className="h-4 w-4" /></a></Button>}
          {!lista && <Button type="button" size="sm" variant="outline" className="h-8 flex-1 px-2" disabled={ocupado} onClick={onRepetir}><RotateCcw className="mr-1.5 h-3.5 w-3.5" />Reintentar</Button>}
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" disabled={ocupado} aria-label="Descartar" title="Descartar" onClick={onDescartar}><Trash2 className="h-4 w-4" /></Button>
        </div>
      )}
    </li>
  );
}

/**
 * Fotos hechas con IA a partir de las reales. Se crean por detrás (se puede cerrar la ventana) y quedan aquí hasta que alguien las
 * revisa: solo las elegidas entran al producto.
 */
export function FotosConIaDialog({ producto, open, onClose, onAgregadas }: { producto: { id: string; name: string }; open: boolean; onClose: () => void; onAgregadas?: () => void }) {
  const queryClient = useQueryClient();
  const clave = ["fotos-ia", producto.id];
  const vista = useQuery({
    queryKey: clave, queryFn: async () => datosDe(await fotosIaApi.ver(producto.id)), enabled: open, retry: false,
    refetchInterval: (q) => (enCurso(q.state.data?.fotos ?? []).length ? 4000 : false),
  });
  const v = vista.data;
  const [marcadas, setMarcadas] = useState<string[] | null>(null);
  const [nota, setNota] = useState("");
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [comoPrincipal, setComoPrincipal] = useState<string | null>(null);
  const [conVariantes, setConVariantes] = useState(true);
  useEffect(() => { if (open) { setMarcadas(null); setNota(""); setSeleccion([]); setComoPrincipal(null); setConVariantes(true); } }, [open, producto.id]);

  const refrescar = () => queryClient.invalidateQueries({ queryKey: clave });
  const alFallar = (e: Error) => { toast.error(e.message); void refrescar(); };
  const fotos = v?.fotos ?? [];
  const creando = enCurso(fotos);
  const tomas = (marcadas ?? (v?.sugeridas ?? []).filter((t) => !fotos.some((f) => f.toma === t))).filter((t) => !creando.some((f) => f.toma === t));
  const { ids, principal } = eleccionVigente(fotos, seleccion, comoPrincipal);

  const pedir = useMutation({
    mutationFn: async (cuales: string[]) => datosDe(await fotosIaApi.pedir({ productId: producto.id, tomas: cuales, ...(nota.trim() ? { nota: nota.trim() } : {}) })),
    onSuccess: () => { setMarcadas([]); void refrescar(); }, onError: alFallar,
  });
  const descartar = useMutation({ mutationFn: async (id: string) => datosDe(await fotosIaApi.descartar(id)), onSuccess: refrescar, onError: alFallar });
  const usar = useMutation({
    mutationFn: async (enviar: boolean) => datosDe(await fotosIaApi.usar({ productId: producto.id, ids, principal, conVariantes: conVariantes && !!v?.variantesIguales, enviar })),
    onSuccess: (r) => {
      toast.success(`${cuantas(r.agregadas)} ${r.agregadas === 1 ? "agregada" : "agregadas"}${r.productos > 1 ? ` en ${r.productos} variantes` : ""}.${r.enviadoA.length ? ` Se están enviando a ${r.enviadoA.join(", ")}.` : ""}`);
      r.avisos.forEach((a) => toast.warning(a));
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void refrescar();
      onAgregadas?.();
      onClose();
    },
    onError: alFallar,
  });

  const quedan = v ? Math.max(0, v.tope.max - v.tope.usadas) : 0;
  const noPedir = v ? porQueNoPedir({ base: v.base.length, tomas: tomas.length, quedan }) : null;
  const noUsar = v ? porQueNoUsar(ids.length, v.libres) : null;
  const alternar = (id: string) => setSeleccion((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const ocupado = pedir.isPending || usar.isPending || descartar.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !usar.isPending && onClose()}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-4 overflow-hidden sm:max-w-3xl">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle className="flex items-center gap-2"><Camera className="h-5 w-5" /> Fotos con IA</DialogTitle>
          <DialogDescription className="line-clamp-2 text-left">{producto.name}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
          <ComoFunciona id="fotos-ia" />
          {vista.isLoading && <Skeleton className="h-64 w-full" />}
          {vista.isError && (
            <div className={cn("space-y-2 rounded-lg p-4", borde)}>
              <p className="text-sm text-red-600 dark:text-red-400">{(vista.error as Error).message}</p>
              <Button size="sm" variant="outline" onClick={() => vista.refetch()}>Reintentar</Button>
            </div>
          )}
          {v && (
            <>
              {fotos.length > 0 && (
                <section aria-label="Para revisar" className="space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold">Para revisar</h3>
                    <p className="text-sm text-muted-foreground">{creando.length ? "Tardan uno o dos minutos. Puedes cerrar esta ventana: seguirán aquí." : "La IA puede cambiar detalles. Elige solo las que muestren tu producto tal como es."}</p>
                  </div>
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {v.base[0] && (
                      <li className={cn("min-w-0 space-y-2 rounded-xl border-dashed p-2", borde)}>
                        <img src={v.base[0]} alt="Foto real del producto" className="aspect-square w-full rounded-lg bg-white object-contain" />
                        <p className="px-1 text-sm font-medium">Tu foto real</p>
                      </li>
                    )}
                    {fotos.map((f) => (
                      <TarjetaDeFoto key={f.id} foto={f} toma={v.tomas.find((t) => t.id === f.toma)} elegida={ids.includes(f.id)} principal={principal === f.id} ocupado={ocupado}
                        onElegir={() => alternar(f.id)}
                        onPrincipal={() => { setComoPrincipal(principal === f.id ? null : f.id); if (!ids.includes(f.id)) alternar(f.id); }}
                        onRepetir={() => pedir.mutate([f.toma])} onDescartar={() => descartar.mutate(f.id)} />
                    ))}
                  </ul>
                  {ids.length > 0 && v.variantesIguales > 0 && (
                    <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={conVariantes} onCheckedChange={(x) => setConVariantes(x === true)} /> Agregarlas también a {v.variantesIguales === 1 ? "la otra variante" : `las otras ${v.variantesIguales} variantes`} con la misma foto principal</label>
                  )}
                </section>
              )}

              <section aria-label="Crear fotos" className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="text-sm font-semibold">{fotos.length ? "Crear más" : "Qué fotos quieres"}</h3>
                  <p className="text-xs text-muted-foreground">Este mes: {v.tope.usadas} de {v.tope.max} de la tienda</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {v.tomas.map((t) => {
                    const yaVa = creando.some((f) => f.toma === t.id);
                    return (
                      <label key={t.id} className={cn("flex cursor-pointer items-start gap-3 rounded-lg p-3", borde, tomas.includes(t.id) && "border-primary bg-primary/10 dark:border-primary", yaVa && "cursor-default opacity-60")}>
                        <Checkbox className="mt-0.5" disabled={yaVa} checked={tomas.includes(t.id)} onCheckedChange={(x) => setMarcadas(x === true ? [...tomas, t.id] : tomas.filter((y) => y !== t.id))} />
                        <span className="min-w-0"><span className="block text-sm font-medium">{t.nombre}</span><span className="block text-xs text-muted-foreground">{yaVa ? "Creándose" : t.detalle}</span></span>
                      </label>
                    );
                  })}
                </div>
                {v.tomas.some((t) => t.imagina && tomas.includes(t.id)) && <p className="flex items-start gap-2 text-sm text-yellow-700 dark:text-yellow-400"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Si tus fotos no muestran ese lado del producto, la IA lo imagina y puede equivocarse.</p>}
                <div className="space-y-1.5">
                  <Label htmlFor="foto-ia-nota">Algo que la IA deba saber (opcional)</Label>
                  <Input id="foto-ia-nota" maxLength={200} value={nota} placeholder="La suela es negra y antideslizante" onChange={(e) => setNota(e.target.value)} />
                </div>
                {v.base.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">Parte de {v.base.length === 1 ? "esta foto" : "estas fotos"}:</span>
                    {v.base.map((u) => <img key={u} src={u} alt="" className={cn("h-12 w-12 rounded-md bg-white object-contain", borde)} />)}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {noPedir && (tomas.length > 0 || !creando.length) && <p className="text-sm text-muted-foreground">{noPedir}</p>}
                  <Button className={ids.length ? undefined : "gradient-primary"} variant={ids.length ? "outline" : "default"} disabled={!!noPedir || ocupado} onClick={() => pedir.mutate(tomas)}>
                    {pedir.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Crear {tomas.length ? cuantas(tomas.length) : "fotos"}
                  </Button>
                </div>
              </section>
            </>
          )}
        </div>

        <DialogFooter className="shrink-0 gap-2 sm:items-center">
          {noUsar && ids.length > 0 && <p className="text-center text-sm text-red-600 dark:text-red-400 sm:mr-auto sm:text-left">{noUsar}</p>}
          <Button variant="ghost" disabled={usar.isPending} onClick={onClose}>Cerrar</Button>
          {ids.length > 0 && v?.publicado && <Button variant="outline" disabled={!!noUsar || ocupado} onClick={() => usar.mutate(true)}>Agregar y enviar a los canales</Button>}
          {ids.length > 0 && <Button className="gradient-primary" disabled={!!noUsar || ocupado} onClick={() => usar.mutate(false)}>{usar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Agregar {cuantas(ids.length)}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
