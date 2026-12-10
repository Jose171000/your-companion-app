import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { syncApi, OrigenUpc } from "@/lib/sync-api";

const ETIQUETA: Record<OrigenUpc, { texto: string; clase: string }> = {
  usuario: { texto: "Escrito por ti", clase: "bg-secondary text-foreground" },
  foto: { texto: "Leído de la foto", clase: "bg-blue-500/10 text-blue-400" },
  texto: { texto: "Encontrado en la descripción", clase: "bg-blue-500/10 text-blue-400" },
  importado: { texto: "Viene de Intercorp", clase: "bg-secondary text-muted-foreground" },
  generado: { texto: "Creado por Synkro", clase: "bg-secondary text-muted-foreground" },
  guardado: { texto: "Ya guardado en el producto", clase: "bg-secondary text-muted-foreground" },
};

/**
 * Código de barras (UPC/EAN) que se envía a Intercorp. Synkro lo busca solo (fotos, descripción) y, si no hay, lo crea al publicar.
 * La persona puede cambiarlo libremente o borrarlo; tiene que ser único en la tienda.
 */
export function CodigoDeBarrasIntercorp({ productId, upc, origen, usadoPor, onGuardado }: {
  productId: string;
  upc: string | null;
  origen: OrigenUpc | null;
  usadoPor: { nombre: string; sku: string } | null;
  onGuardado: () => void;
}) {
  const [valor, setValor] = useState(upc ?? "");
  useEffect(() => setValor(upc ?? ""), [upc]);
  const cambiado = valor.replace(/[\s-]/g, "") !== (upc ?? "");
  const guardar = useMutation({
    mutationFn: async () => {
      const res = await syncApi.intercorpGuardarUpc(productId, valor.trim() || null);
      if (res.error) throw new Error(res.error);
      return res.data;
    },
    onSuccess: (d) => {
      toast.success(d?.upc ? "Código de barras guardado." : "Código quitado: Synkro lo buscará o lo creará al publicar.");
      onGuardado();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const etiqueta = upc && origen ? ETIQUETA[origen] : null;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground">Código de barras (UPC/EAN)</span>
        {etiqueta ? <Badge className={`text-[10px] ${etiqueta.clase}`}>{etiqueta.texto}</Badge>
          : !upc && <Badge className="text-[10px] bg-secondary text-muted-foreground">Lo creará Synkro</Badge>}
      </div>
      <div className="flex gap-2">
        <Input
          value={valor}
          inputMode="numeric"
          maxLength={20}
          placeholder="Déjalo vacío y Synkro crea uno"
          className={`h-8 text-xs ${usadoPor ? "border-red-400" : ""}`}
          onChange={(e) => setValor(e.target.value.replace(/[^\d\s-]/g, ""))}
        />
        {cambiado && (
          <Button size="sm" className="h-8 text-xs" disabled={guardar.isPending} onClick={() => guardar.mutate()}>
            {guardar.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Guardar"}
          </Button>
        )}
      </div>
      {usadoPor
        ? <p className="text-[11px] text-red-400 break-words">Este código ya lo tiene «{usadoPor.nombre}» (SKU {usadoPor.sku}). Cada producto necesita un código distinto.</p>
        : <p className="text-[11px] text-muted-foreground">Son los números debajo de las barras del empaque. Debe ser único: no puede repetirse en otro producto. Si no lo tienes, déjalo vacío.</p>}
    </div>
  );
}
