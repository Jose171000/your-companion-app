import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { syncApi, CodigoDeVariante, OrigenUpc } from "@/lib/sync-api";

const ORIGEN: Record<OrigenUpc, string> = {
  usuario: "Escrito por ti",
  foto: "Leído de la foto",
  texto: "Encontrado en la descripción",
  importado: "Viene de Intercorp",
  generado: "Creado por Synkro",
  guardado: "Ya guardado",
  sku: "Es el SKU",
};

function Fila({ fila, onGuardado }: { fila: CodigoDeVariante; onGuardado: () => void }) {
  const [valor, setValor] = useState(fila.upc ?? "");
  useEffect(() => setValor(fila.upc ?? ""), [fila.upc]);
  const cambiado = valor.replace(/[\s-]/g, "") !== (fila.upc ?? "");
  const guardar = useMutation({
    mutationFn: async () => {
      const res = await syncApi.intercorpGuardarUpc(fila.productId, valor.trim() || null);
      if (res.error) throw new Error(res.error);
      return res.data;
    },
    onSuccess: (d) => {
      toast.success(d?.upc ? "UPC guardado." : "UPC quitado.");
      if (d?.aviso) toast.warning(d.aviso, { duration: 9000 });
      onGuardado();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const usarSku = useMutation({
    mutationFn: async () => {
      const res = await syncApi.intercorpUsarSku(fila.productId);
      if (res.error) throw new Error(res.error);
    },
    onSuccess: () => {
      toast.success(`UPC guardado: es el SKU ${fila.sku}.`);
      onGuardado();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const skuValido = /^\d{6,20}$/.test(fila.sku.trim());
  const variante = fila.variante ? Object.values(fila.variante).join(" / ") : "";
  return (
    <div className="space-y-1">
      <p className="text-[11px] text-muted-foreground break-words">
        {variante ? `${variante} · ` : ""}SKU {fila.sku}
        {fila.upc && fila.origen ? ` · ${ORIGEN[fila.origen]}` : ""}
      </p>
      <div className="flex gap-2">
        <Input
          value={valor}
          aria-label={`UPC del SKU ${fila.sku}`}
          inputMode="numeric"
          maxLength={20}
          disabled={fila.enIntercorp}
          placeholder="UPC, EAN o GTIN"
          className={`h-8 text-xs ${fila.upc ? "" : "border-amber-500/60"}`}
          onChange={(e) => setValor(e.target.value.replace(/[^\d\s-]/g, ""))}
        />
        {!fila.enIntercorp && fila.upc !== fila.sku.trim() && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 text-xs shrink-0"
            disabled={!skuValido || usarSku.isPending}
            title={skuValido ? `Usar el SKU ${fila.sku} como código` : "El SKU necesita ser solo números, de 6 a 20"}
            onClick={() => usarSku.mutate()}
          >
            {usarSku.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Usar el SKU"}
          </Button>
        )}
        {cambiado && (
          <Button type="button" size="sm" className="h-8 text-xs" disabled={guardar.isPending} onClick={() => guardar.mutate()}>
            {guardar.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Guardar"}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * El código de barras de cada SKU del producto (uno, o uno por variante). Intercorp lo exige y no admite repetidos.
 * Lo ya publicado en Intercorp no se cambia desde Synkro.
 */
export function CodigosUpc({ productId, onGuardado }: { productId: string; onGuardado?: () => void }) {
  const queryClient = useQueryClient();
  const clave = ["upcs", productId];
  const consulta = useQuery({
    queryKey: clave,
    queryFn: async () => {
      const res = await syncApi.intercorpCodigos(productId);
      if (res.error) throw new Error(res.error);
      return res.data ?? [];
    },
  });
  const refrescar = () => {
    queryClient.invalidateQueries({ queryKey: clave });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    onGuardado?.();
  };
  const generar = useMutation({
    mutationFn: async () => {
      const res = await syncApi.intercorpGenerarCodigos(productId);
      if (res.error) throw new Error(res.error);
    },
    onSuccess: () => {
      toast.success("UPC creados para los SKU que no tenían.");
      refrescar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const leer = useMutation({
    mutationFn: async () => {
      const res = await syncApi.intercorpLeerCodigosDeFotos(productId);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo leer");
      return res.data;
    },
    onSuccess: (d) => {
      if (d.leidos) toast.success(`Se leyó el código de ${d.leidos} variante(s) desde sus fotos.`);
      else toast.info("No se pudo leer ningún código en las fotos.");
      if (d.repetidos) toast.warning(`${d.repetidos} variante(s) mostraron el mismo número en sus fotos: no se asignó, escríbelo tú.`);
      refrescar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const usarSkuEnFaltantes = useMutation({
    mutationFn: async () => {
      const res = await syncApi.intercorpUsarSkuEnFaltantes(productId);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo");
      return res.data;
    },
    onSuccess: (d) => {
      if (d.aplicadas.length) toast.success(`Se usó el SKU como código en ${d.aplicadas.length} variante(s).`);
      else toast.info("Ninguna variante pudo usar su SKU.");
      if (d.omitidas.length) toast.warning(`No se pudo en ${d.omitidas.length}: ${d.omitidas.slice(0, 3).map((o) => `SKU ${o.sku}`).join(", ")}${d.omitidas.length > 3 ? "…" : ""}. ${d.omitidas[0].motivo}`, { duration: 9000 });
      refrescar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (consulta.isLoading) return <p className="text-xs text-muted-foreground">Cargando los UPC…</p>;
  if (consulta.isError) return <p className="text-xs text-amber-500 break-words">{(consulta.error as Error).message}</p>;
  const filas = consulta.data ?? [];
  const faltan = filas.filter((f) => !f.upc).length;
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium">Código de barras (UPC/EAN/GTIN) para Intercorp</p>
      <p className="text-[11px] text-muted-foreground">
        Intercorp no tiene campo SKU: el código que pongas aquí es el identificador de la publicación, y cada SKU necesita uno distinto.
        Puedes escribir el del empaque, leerlo de las fotos, usar el SKU (solo si son números, de 6 a 20) o dejar que Synkro cree uno.
      </p>
      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {filas.map((f) => <Fila key={f.productId} fila={f} onGuardado={refrescar} />)}
      </div>
      {faltan > 0 && (
        <Button type="button" size="sm" variant="outline" className="h-auto min-h-8 whitespace-normal text-xs mr-2" disabled={usarSkuEnFaltantes.isPending} onClick={() => usarSkuEnFaltantes.mutate()}>
          {usarSkuEnFaltantes.isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
          {filas.length === 1 ? "Usar el SKU" : `Usar el SKU en los que faltan (${faltan})`}
        </Button>
      )}
      {faltan > 0 && (
        <Button type="button" size="sm" variant="outline" className="h-auto min-h-8 whitespace-normal text-xs mr-2" disabled={leer.isPending} onClick={() => leer.mutate()}>
          {leer.isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
          Leer de las fotos
        </Button>
      )}
      {faltan > 0 && (
        <Button type="button" size="sm" variant="outline" className="h-auto min-h-8 whitespace-normal text-xs" disabled={generar.isPending} onClick={() => generar.mutate()}>
          {generar.isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
          {filas.length === 1 ? "Generar uno" : `Generar los que faltan (${faltan})`}
        </Button>
      )}
    </div>
  );
}
