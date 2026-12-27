import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Layers, Loader2 } from "lucide-react";
import { combosApi } from "@/lib/combos-api";
import { elQueLimita, loQueFalta, nombreDeTipo, paraEnviar, type ItemDePantalla } from "@/lib/combos-logic";
import { useStores } from "@/contexts/StoreContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Miniatura, ProductosDelCombo } from "./ProductosDelCombo";

export function InsigniaDeCombo({ tipo }: { tipo?: string | null }) {
  if (!tipo) return null;
  return <Badge variant="secondary" className="gap-1 px-1.5 py-0 text-[10px]"><Layers className="h-3 w-3" />{nombreDeTipo(tipo)}</Badge>;
}

/** En la ficha de un combo, en lugar del stock: qué lleva, para cuántos alcanza y cómo cambiarlo. */
export function ContenidoDelCombo({ productId, bloqueado, onDone }: { productId: string; bloqueado: boolean; onDone: () => void }) {
  const { can } = useStores();
  const queryClient = useQueryClient();
  const [items, setItems] = useState<ItemDePantalla[] | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["products", "combo", productId], queryFn: () => combosApi.ver(productId) });
  const combo = data?.data;

  const guardar = useMutation({
    mutationFn: () => combosApi.cambiar(productId, paraEnviar(combo!.tipo!, items!)),
    onSuccess: (r) => {
      if (r.error || !r.data) { toast.error(r.error ?? "No se pudo guardar"); return; }
      toast.success(`Guardado. Ahora alcanza para ${r.data.stock}. Revisa que el nombre, la descripción y las fotos sigan diciendo lo que lleva.`, { duration: 9000 });
      setItems(null);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      onDone();
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  if (isLoading) return <Skeleton className="h-24 w-full" />;
  if (!combo?.tipo) return <p className="text-sm text-red-600 dark:text-red-400">{data?.error ?? "No se pudo leer lo que lleva."}</p>;
  const limita = elQueLimita(combo.componentes);
  const falta = items && loQueFalta(combo.tipo, items);

  return (
    <div className="space-y-3 rounded-lg border border-border p-3 dark:border-white/10">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Lo que lleva · alcanza para {combo.stock}</p>
        {!items && can("productos.editar") && (
          <Button size="sm" variant="outline" disabled={bloqueado} onClick={() => setItems(combo.componentes.filter((c) => c.productId).map((c) => ({ productId: c.productId!, nombre: c.nombre, imagen: c.imagen, cantidad: c.cantidad })))}>Cambiar</Button>
        )}
      </div>
      {items ? (
        <>
          <ProductosDelCombo tipo={combo.tipo} items={items} onChange={setItems} permitirTodas={false} />
          {falta && <p className="text-xs text-muted-foreground">{falta}</p>}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" disabled={guardar.isPending} onClick={() => setItems(null)}>Cancelar</Button>
            <Button size="sm" disabled={!!falta || guardar.isPending} onClick={() => guardar.mutate()}>{guardar.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Guardar lo que lleva</Button>
          </div>
        </>
      ) : (
        <ul className="space-y-2">
          {combo.componentes.map((c, n) => (
            <li key={c.productId ?? n} className="flex items-center gap-3">
              <Miniatura url={c.imagen} nombre={c.nombre} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm">{c.cantidad} × {c.nombre}</span>
                <span className={c.productId ? "text-xs text-muted-foreground" : "text-xs text-red-600 dark:text-red-400"}>{c.productId ? `${c.stock} uds. en stock` : "Cambia lo que lleva para volver a venderlo"}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">
        El stock se calcula solo con el de estos productos y se envía a los canales.{limita && !items ? ` Hoy lo limita «${limita.nombre}».` : ""}
      </p>
    </div>
  );
}

/** En la ficha de un producto normal: en qué combos está. */
export function CombosDelProducto({ productId }: { productId: string }) {
  const { data } = useQuery({ queryKey: ["products", "combo", productId], queryFn: () => combosApi.ver(productId), staleTime: 30_000 });
  const usos = data?.data?.usadoEn ?? [];
  if (!usos.length) return null;
  return (
    <p className="text-xs text-muted-foreground">
      Va en {usos.length === 1 ? "el combo" : `${usos.length} combos:`} {usos.slice(0, 3).map((u) => `«${u.nombre}»`).join(", ")}{usos.length > 3 ? "…" : ""}. Su stock también cambia el de {usos.length === 1 ? "ese combo" : "esos combos"}.
    </p>
  );
}
