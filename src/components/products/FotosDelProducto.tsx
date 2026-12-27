import { DragEvent, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { FotosConIaDialog } from "./fotos-ia/FotosConIaDialog";
import { Camera, ChevronLeft, ChevronRight, ImagePlus, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useStores } from "@/contexts/StoreContext";
import { syncApi } from "@/lib/sync-api";
import { cn } from "@/lib/utils";
import { ACEPTAR_FOTOS, TEXTO_FORMATO_FOTOS, prepararFotos, resumenDeErrores } from "@/lib/fotos";

const MAXIMO = 10;
const NOMBRE: Record<string, string> = { falabella: "Falabella", mercadolibre: "Mercado Libre", woocommerce: "WooCommerce", ripley: "Ripley" };

type Foto = { url: string; archivo?: File };

/**
 * Las fotos del producto en su ficha: añadir, quitar y ordenar (la primera es la principal). Se guardan en Synkro y solo salen a los
 * canales con «Guardar y enviar a los canales».
 */
export function FotosDelProducto({ productId, nombre = "", grupoId, variantes = 1, distintas = false, fotos, canales, bloqueado, onDone }: {
  productId: string;
  nombre?: string;
  /** Con `grupoId` las fotos se aplican a todas las variantes del grupo */
  grupoId?: string;
  variantes?: number;
  /** Las variantes del grupo no tienen todas las mismas fotos */
  distintas?: boolean;
  fotos: string[];
  /** Canales donde está publicado y que reciben fotos */
  canales: string[];
  /** Hay otros cambios sin guardar en la ficha: al recargarla se perderían */
  bloqueado: boolean;
  onDone: () => void;
}) {
  const { can } = useStores();
  const [conIa, setConIa] = useState(false);
  const puede = can("productos.editar");
  const entrada = useRef<HTMLInputElement>(null);
  const [lista, setLista] = useState<Foto[]>(fotos.map((url) => ({ url })));
  const guardadas = fotos.join("\n");
  useEffect(() => setLista(guardadas ? guardadas.split("\n").map((url) => ({ url })) : []), [productId, guardadas]);

  const cambiado = lista.map((f) => (f.archivo ? "nueva" : f.url)).join("\n") !== guardadas;
  const nombres = canales.map((c) => NOMBRE[c] ?? c).join(", ");

  const anadir = async (archivos: File[]) => {
    const { validas, errores } = await prepararFotos(archivos);
    if (errores.length) toast.error(resumenDeErrores(errores));
    const libres = MAXIMO - lista.length;
    if (validas.length > libres) toast.error(`Un producto admite hasta ${MAXIMO} fotos: se añadieron ${Math.max(libres, 0)}.`);
    setLista((l) => [...l, ...validas.map((archivo) => ({ url: URL.createObjectURL(archivo), archivo }))].slice(0, MAXIMO));
  };

  // Arrastrar fotos desde el ordenador hasta esta sección.
  const [encima, setEncima] = useState(false);
  const traeArchivos = (e: DragEvent) => puede && Array.from(e.dataTransfer.types).includes("Files");

  const mover = (i: number, a: number) => setLista((l) => {
    const copia = [...l];
    const [foto] = copia.splice(i, 1);
    copia.splice(a, 0, foto);
    return copia;
  });

  const guardar = useMutation({
    mutationFn: (enviar: boolean) => (grupoId ? syncApi.saveGroupPhotos(grupoId, lista, enviar) : syncApi.saveProductPhotos(productId, lista, enviar)),
    onSuccess: (res, enviar) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? "No se pudieron guardar las fotos");
        return;
      }
      const { enviadoA, avisos } = res.data;
      toast.success(!enviar ? (grupoId ? `Fotos guardadas en las ${variantes} variantes.` : "Fotos guardadas en Synkro.") : enviadoA.length ? `Fotos guardadas. Se están enviando a ${enviadoA.join(", ")}; pueden tardar unos minutos en verse.` : "Fotos guardadas. No hay canales publicados que las reciban.");
      avisos.forEach((a) => toast.warning(a));
      setLista(res.data.images.map((url) => ({ url })));
      onDone();
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  return (
    <div
      className={cn("space-y-2 rounded-lg", encima && "outline-dashed outline-2 outline-offset-4 outline-primary bg-primary/5")}
      onDragOver={(e) => { if (!traeArchivos(e)) return; e.preventDefault(); setEncima(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima(false); }}
      onDrop={(e) => { if (!traeArchivos(e)) return; e.preventDefault(); setEncima(false); void anadir(Array.from(e.dataTransfer.files)); }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs">{grupoId ? `Fotos de todas las variantes (${lista.length}/${MAXIMO})` : `Fotos (${lista.length}/${MAXIMO})`}</Label>
        {puede && fotos.length > 0 && productId !== grupoId && <Button type="button" size="sm" variant="outline" className="h-8" disabled={cambiado || bloqueado} title={cambiado || bloqueado ? "Guarda primero los otros cambios" : undefined} onClick={() => setConIa(true)}><Camera className="mr-1.5 h-3.5 w-3.5" />Crear con IA</Button>}
      </div>
      {conIa && <FotosConIaDialog open producto={{ id: productId, name: nombre }} onClose={() => setConIa(false)} onAgregadas={onDone} />}
      {grupoId && distintas && <p className="text-[11px] text-amber-600">Las variantes tienen fotos distintas: aquí ves las de la primera. Si guardas, las {variantes} variantes quedarán con esta misma lista y perderán las suyas.</p>}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {lista.map((f, i) => (
          <div key={f.url} className="shrink-0 space-y-1">
            <div className="relative">
              <img src={f.url} alt={`Foto ${i + 1}`} className="h-24 w-24 object-cover rounded-lg border border-border" />
              {i === 0 && <span className="absolute left-1 top-1 rounded bg-primary px-1 text-[10px] text-primary-foreground">Principal</span>}
              {puede && lista.length > 1 && (
                <button type="button" aria-label={`Quitar la foto ${i + 1}`} onClick={() => setLista((l) => l.filter((_, k) => k !== i))} className="absolute right-1 top-1 rounded-full bg-background/90 p-0.5 border border-border">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            {puede && lista.length > 1 && (
              <div className="flex justify-center gap-1">
                <button type="button" aria-label="Mover a la izquierda" disabled={i === 0} onClick={() => mover(i, i - 1)} className="rounded p-0.5 text-muted-foreground hover:bg-secondary disabled:opacity-30"><ChevronLeft className="w-3.5 h-3.5" /></button>
                <button type="button" aria-label="Usar como principal" title="Usar como principal" disabled={i === 0} onClick={() => mover(i, 0)} className="rounded p-0.5 text-muted-foreground hover:bg-secondary disabled:opacity-30"><Star className="w-3.5 h-3.5" /></button>
                <button type="button" aria-label="Mover a la derecha" disabled={i === lista.length - 1} onClick={() => mover(i, i + 1)} className="rounded p-0.5 text-muted-foreground hover:bg-secondary disabled:opacity-30"><ChevronRight className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>
        ))}
        {puede && lista.length < MAXIMO && (
          <button type="button" onClick={() => entrada.current?.click()} className="h-24 w-24 shrink-0 rounded-lg border border-dashed border-border flex flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground hover:bg-secondary">
            <ImagePlus className="w-5 h-5" /> {encima ? "Suelta aquí" : "Añadir o arrastrar"}
          </button>
        )}
        <input ref={entrada} type="file" accept={ACEPTAR_FOTOS} multiple className="hidden" onChange={(e) => { void anadir(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      </div>
      {puede && <p className="text-[11px] text-muted-foreground">{TEXTO_FORMATO_FOTOS}. La primera es la principal. Falabella usa las primeras 8.</p>}
      {puede && cambiado && (
        <div className="rounded-lg border border-border p-3 space-y-2">
          <p className="text-xs">
            {bloqueado
              ? "Guarda primero los otros cambios de la ficha y vuelve a abrirla para cambiar las fotos."
              : canales.length
                ? `Si las envías, reemplazan a las fotos que se ven hoy en ${nombres}.`
                : "Este producto no está publicado en canales que reciban fotos."}
          </p>
          <div className="flex flex-wrap gap-2 justify-end">
            <Button size="sm" variant="ghost" disabled={guardar.isPending} onClick={() => setLista(fotos.map((url) => ({ url })))}>Deshacer</Button>
            <Button size="sm" variant="outline" disabled={bloqueado || guardar.isPending} onClick={() => guardar.mutate(false)}>Guardar fotos</Button>
            {canales.length > 0 && (
              <Button size="sm" disabled={bloqueado || guardar.isPending} onClick={() => guardar.mutate(true)}>
                {guardar.isPending ? "Guardando…" : "Guardar y enviar a los canales"}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
