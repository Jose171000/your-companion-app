import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { adminApi, ObjetivoDeBorrado } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";

export interface EstadoDelBorrado {
  /** Ya no queda nada que lo impida (o se aceptó dejar las publicaciones en los canales). */
  listo: boolean;
  dejarPublicaciones: boolean;
}

const TIPOS = {
  retirable: "se retira desde aquí",
  importada: "importada: ya era del cliente",
  manual: "hay que quitarla en el canal",
} as const;

/**
 * Lo que se va a eliminar y lo que hay que hacer antes: retirar las publicaciones mientras Synkro todavía tiene las claves de los
 * canales. Se usa para eliminar una cuenta y para eliminar una tienda.
 */
export function RevisionAntesDeEliminar({ objetivo, onEstado }: { objetivo: ObjetivoDeBorrado; onEstado: (e: EstadoDelBorrado) => void }) {
  const queryClient = useQueryClient();
  const [importadas, setImportadas] = useState(false);
  const [dejar, setDejar] = useState(false);
  const clave = ["admin-borrado", objetivo.tipo, objetivo.id];

  const { data, isLoading } = useQuery({
    queryKey: clave,
    queryFn: () => adminApi.deletionPreview(objetivo),
    refetchInterval: (q) => {
      const v = q.state.data?.data;
      return v && (v.retirosPorConfirmar || v.cargasEnCurso || v.tiendas.some((t) => t.retiro?.estado === "en_curso")) ? 5000 : false;
    },
    gcTime: 0,
  });
  const vista = data?.data;

  const retirar = useMutation({
    mutationFn: () => adminApi.retireListings(objetivo, importadas),
    onSuccess: (res) => {
      if (res.error) toast.error(res.error);
      else toast.success(res.data?.message ?? "Retirando publicaciones");
      queryClient.invalidateQueries({ queryKey: clave });
    },
  });

  const porRetirar = vista?.publicaciones.filter((p) => p.tipo === "retirable").reduce((s, p) => s + p.cantidad, 0) ?? 0;
  const enCurso = vista?.tiendas.some((t) => t.retiro?.estado === "en_curso") ?? false;
  const fallos = vista?.tiendas.flatMap((t) => t.retiro?.fallos ?? []) ?? [];
  const hayImportadas = vista?.publicaciones.some((p) => p.tipo === "importada") ?? false;
  const listo = !!vista && !vista.cargasEnCurso && !vista.skusEnConflicto.length && !enCurso && (dejar || (!porRetirar && !vista.retirosPorConfirmar));

  useEffect(() => { onEstado({ listo, dejarPublicaciones: dejar }); }, [listo, dejar, onEstado]);

  if (isLoading) return <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Revisando qué hay…</p>;
  if (!vista) return <p className="text-sm text-destructive">{data?.error ?? "No se pudo revisar qué se eliminaría."}</p>;

  return (
    <div className="space-y-3 text-sm max-h-[45vh] overflow-y-auto pr-1">
      <div>
        <p className="font-medium">Tiendas que se eliminan</p>
        <p className="text-muted-foreground">
          {vista.tiendas.length ? vista.tiendas.map((t) => `${t.nombre} (${t.productos} productos)`).join(", ") : "Ninguna"}
        </p>
      </div>

      {vista.quedanSinTienda.length > 0 && (
        <div>
          <p className="font-medium">Se quedan sin tienda (no se eliminan)</p>
          <p className="text-muted-foreground">{vista.quedanSinTienda.map((p) => p.email).join(", ")}. Al entrar se les pedirá crear una.</p>
        </div>
      )}

      <div>
        <p className="font-medium">Publicaciones en los canales</p>
        {vista.publicaciones.length === 0 && <p className="text-muted-foreground">No queda ninguna publicada.</p>}
        <ul className="text-muted-foreground list-disc list-inside">
          {vista.publicaciones.map((p, i) => (
            <li key={i}>{p.canal}{p.cuenta ? ` · ${p.cuenta}` : ""}{vista.tiendas.length > 1 ? ` (${p.tienda})` : ""}: {p.cantidad} — {TIPOS[p.tipo]}</li>
          ))}
        </ul>
        {vista.retirosPorConfirmar > 0 && <p className="text-muted-foreground">Falabella aún no confirma algunos retiros. Puede tardar unos minutos.</p>}
        {fallos.length > 0 && (
          <p className="text-destructive text-xs">No se pudieron retirar: {fallos.slice(0, 5).map((f) => `${f.sku} (${f.canal}: ${f.motivo})`).join(" · ")}{fallos.length > 5 ? ` y ${fallos.length - 5} más` : ""}</p>
        )}
      </div>

      {(porRetirar > 0 || hayImportadas || enCurso) && (
        <div className="space-y-2">
          {hayImportadas && (
            <label className="flex items-start gap-2">
              <Checkbox checked={importadas} onCheckedChange={(v) => setImportadas(v === true)} />
              <span>Retirar también las importadas (publicaciones que el cliente ya tenía antes de Synkro)</span>
            </label>
          )}
          <Button variant="outline" size="sm" disabled={retirar.isPending || enCurso || (!porRetirar && !importadas)} onClick={() => retirar.mutate()}>
            {(retirar.isPending || enCurso) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {enCurso ? "Retirando…" : "Retirar publicaciones"}
          </Button>
        </div>
      )}

      {vista.cargasEnCurso > 0 && <p className="text-destructive">Hay una carga masiva en curso: espera a que termine.</p>}
      {vista.skusEnConflicto.length > 0 && (
        <p className="text-destructive">
          Esta persona creó en tiendas de otros productos con un SKU que el dueño ya usa: {vista.skusEnConflicto.slice(0, 5).map((c) => `${c.sku} (${c.tienda})`).join(", ")}. Cámbialos antes de eliminar.
        </p>
      )}

      {(porRetirar > 0 || vista.retirosPorConfirmar > 0) && (
        <label className="flex items-start gap-2 text-destructive">
          <Checkbox checked={dejar} onCheckedChange={(v) => setDejar(v === true)} />
          <span>Eliminar sin retirarlas: seguirán a la venta y Synkro ya no podrá quitarlas ni actualizarlas.</span>
        </label>
      )}
    </div>
  );
}
