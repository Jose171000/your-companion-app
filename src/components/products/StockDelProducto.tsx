import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStores } from "@/contexts/StoreContext";
import { syncApi } from "@/lib/sync-api";

/**
 * Cambia el stock de un producto desde su ficha, por el mismo camino que «Editar stock» del tablero:
 * respeta la aprobación de cambios y queda en el historial.
 */
export function StockDelProducto({ productId, stock, reviewMode, bloqueado, onDone }: {
  productId: string;
  stock: number;
  reviewMode: boolean;
  /** Hay otros cambios sin guardar en la ficha: al recargarla se perderían */
  bloqueado: boolean;
  onDone: () => void;
}) {
  const { can } = useStores();
  const queryClient = useQueryClient();
  const [valor, setValor] = useState(String(stock));
  useEffect(() => setValor(String(stock)), [productId, stock]);

  const guardar = useMutation({
    mutationFn: () => syncApi.updateInventory(productId, { stock: Number(valor) }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(res.data?.message ?? "Stock guardado");
      // En revisión el stock no cambia hasta aprobarlo: el campo vuelve al actual.
      if (res.data?.pending !== undefined) setValor(String(stock));
      queryClient.invalidateQueries({ queryKey: ["sync-change-requests"] });
      queryClient.invalidateQueries({ queryKey: ["sync-change-requests-history"] });
      onDone();
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  if (!can("inventario.editar")) return null;
  const valido = /^\d+$/.test(valor.trim());
  const cambiado = valido && Number(valor) !== stock;

  return (
    <div className="rounded-lg border border-border p-3 space-y-2">
      <Label htmlFor="stock-de-la-ficha" className="text-sm font-medium">Stock</Label>
      <div className="flex items-center gap-2">
        <Input id="stock-de-la-ficha" type="number" min={0} step={1} inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value)} className="h-9 max-w-[140px]" />
        <Button size="sm" disabled={!cambiado || bloqueado || guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? "Guardando…" : reviewMode ? "Enviar a revisión" : "Guardar stock"}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {bloqueado
          ? "Guarda primero los otros cambios de la ficha y vuelve a abrirla para cambiar el stock."
          : reviewMode
            ? "El cambio espera aprobación en Revisión antes de enviarse a los canales."
            : "Se envía a los canales donde está publicado."}
      </p>
    </div>
  );
}
