import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { syncApi } from "@/lib/sync-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Las categorías de Falabella que la tienda no puede usar: verlas, bloquear una a mano y volver a habilitarlas. Solo superadmin. */
export function CategoriasBloqueadasDialog({ storeId, storeName, open, onOpenChange }: { storeId: string; storeName: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState("");
  const [buscado, setBuscado] = useState("");
  const [afectados, setAfectados] = useState<{ sku: string; nombre: string; categoriaActual: string | null }[]>([]);

  useEffect(() => { setTexto(""); setBuscado(""); setAfectados([]); }, [open, storeId]);
  useEffect(() => { const t = setTimeout(() => setBuscado(texto.trim()), 400); return () => clearTimeout(t); }, [texto]);

  const clave = ["categorias-bloqueadas", storeId];
  const { data: res, isLoading } = useQuery({ queryKey: clave, queryFn: () => syncApi.categoriasBloqueadas(), enabled: open });
  const { data: busqueda, isFetching } = useQuery({
    queryKey: ["categorias-para-bloquear", storeId, buscado, res?.data?.length ?? 0],
    queryFn: () => syncApi.searchFalabellaCategories(buscado),
    enabled: open && buscado.length >= 3,
  });
  const lista = (res?.data ?? []).filter((c) => !c.pendiente);
  const porDecidir = (res?.data ?? []).filter((c) => c.pendiente);

  const bloquear = useMutation({
    mutationFn: (c: { id: string; path: string }) => syncApi.bloquearCategoria(c.id, c.path),
    onSuccess: (r) => {
      if (r.error) return toast.error(r.error);
      toast.success("Categoría bloqueada para esta tienda");
      setTexto("");
      queryClient.invalidateQueries({ queryKey: clave });
    },
    onError: () => toast.error("Error al bloquear la categoría"),
  });

  const habilitar = useMutation({
    mutationFn: (categoryId: string) => syncApi.habilitarCategoria(categoryId),
    onSuccess: (r) => {
      if (r.error || !r.data) return toast.error(r.error ?? "No se pudo habilitar");
      toast.success("Categoría habilitada: vuelve a poder elegirse en esta tienda");
      setAfectados(r.data.afectados);
      queryClient.invalidateQueries({ queryKey: clave });
    },
    onError: () => toast.error("Error al habilitar la categoría"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px] max-h-[88vh] overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Categorías de Falabella bloqueadas — {storeName}</DialogTitle>
          <DialogDescription>
            Las que esta tienda no puede usar. La IA y las publicaciones las saltan solo aquí; las demás tiendas las siguen usando. Se anotan solas cuando Falabella las rechaza.
          </DialogDescription>
        </DialogHeader>

        {porDecidir.length > 0 && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2 min-w-0">
            <p className="text-sm font-medium">Por decidir</p>
            <p className="text-xs text-muted-foreground">Falabella las rechazó, pero esta tienda ya tiene productos publicados en ellas. Mientras no decidas, se siguen usando.</p>
            {porDecidir.map((c) => (
              <div key={c.categoryId} className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-2">
                <p className="text-xs min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="font-medium">{c.path ?? `Categoría ${c.categoryId}`}</span>
                  <span className="text-muted-foreground"> ({c.categoryId}){c.sku ? ` · rechazada con ${c.sku}` : ""}</span>
                </p>
                <Button size="sm" variant="outline" className="h-7 text-xs" disabled={bloquear.isPending} onClick={() => bloquear.mutate({ id: c.categoryId, path: c.path ?? "" })}>Bloquear</Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={habilitar.isPending} onClick={() => habilitar.mutate(c.categoryId)}>Dejar habilitada</Button>
              </div>
            ))}
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Cargando…</p>
        ) : res?.error ? (
          <p className="text-sm text-destructive">{res.error}</p>
        ) : lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">Esta tienda no tiene categorías bloqueadas.</p>
        ) : (
          <div className="rounded-lg border border-border divide-y divide-border/50 min-w-0">
            {lista.map((c) => (
              <div key={c.categoryId} className="flex items-start gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium [overflow-wrap:anywhere]">{c.path ?? `Categoría ${c.categoryId}`}</p>
                  <p className="text-xs text-muted-foreground break-words">
                    Código {c.categoryId} · {new Date(c.createdAt).toLocaleDateString("es-PE", { dateStyle: "medium" })}
                    {c.sku ? ` · se descubrió con ${c.sku}` : ""}{c.reason ? ` · ${c.reason}` : ""}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="shrink-0" disabled={habilitar.isPending} onClick={() => habilitar.mutate(c.categoryId)}>Habilitar</Button>
              </div>
            ))}
          </div>
        )}

        {afectados.length > 0 && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-1">
            <p className="font-medium text-sm">Estos productos habían perdido esa categoría. Revisa si quieres cambiarlos:</p>
            {afectados.slice(0, 30).map((p) => (
              <p key={p.sku} className="break-words">• {p.sku} · {p.nombre} · {p.categoriaActual ? `hoy en la ${p.categoriaActual}` : "sin categoría"}</p>
            ))}
            {afectados.length > 30 && <p>…y {afectados.length - 30} más.</p>}
          </div>
        )}

        <div className="space-y-2 min-w-0">
          <p className="text-sm font-medium">Bloquear una a mano</p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Busca por nombre: toallas, cosméticos…" value={texto} onChange={(e) => setTexto(e.target.value)} />
          </div>
          {buscado.length >= 3 && (
            <div className="max-h-52 overflow-y-auto rounded-lg border border-border divide-y divide-border/50">
              {isFetching ? (
                <p className="text-xs text-muted-foreground p-3">Buscando…</p>
              ) : busqueda?.error ? (
                <p className="text-xs text-destructive p-3">{busqueda.error}</p>
              ) : (busqueda?.data ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground p-3">Ninguna categoría coincide.</p>
              ) : (
                (busqueda?.data ?? []).map((c) => (
                  <div key={c.id} className="flex items-center gap-3 px-3 py-2">
                    <p className="text-xs min-w-0 flex-1 [overflow-wrap:anywhere]">{c.path} <span className="text-muted-foreground">({c.id})</span></p>
                    <Button size="sm" variant="ghost" className="h-7 text-xs shrink-0" disabled={bloquear.isPending} onClick={() => bloquear.mutate(c)}>Bloquear</Button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
