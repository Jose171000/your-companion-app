import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, ImagePlus, Loader2, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStores } from "@/contexts/StoreContext";
import { GuiaDeTallas, productsApi } from "@/lib/products-api";

const ORIGEN: Record<GuiaDeTallas["origen"], { texto: string; clase: string }> = {
  foto: { texto: "Leída de una foto", clase: "bg-primary/10 text-primary" },
  estandar: { texto: "Sugerida por la IA: revísala", clase: "bg-amber-500/15 text-amber-500" },
  usuario: { texto: "Editada por ti", clase: "bg-green-500/10 text-green-500" },
};
const GENEROS: Record<string, string> = { mujer: "Mujer", hombre: "Hombre", ninas: "Niñas", ninos: "Niños", unisex: "Unisex" };

/**
 * La guía de tallas de un grupo de calzado. Se arma sola (de una foto con la tabla o estándar) y la persona solo la toca si quiere.
 * Hoy no se envía a ningún canal: esto la deja lista.
 */
export function GuiaDeTallasDelGrupo({ groupId }: { groupId: string }) {
  const { can } = useStores();
  const puedeEditar = can("productos.editar");
  const queryClient = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const clave = ["size-chart", groupId];

  const consulta = useQuery({
    queryKey: clave,
    queryFn: async () => {
      const res = await productsApi.getSizeChart(groupId);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo cargar la guía de tallas");
      return res.data;
    },
    staleTime: 30_000,
  });
  const vista = consulta.data;

  const alRecibir = (res: { error?: string; data?: unknown }, ok: string) => {
    if (res.error || !res.data) return toast.error(res.error ?? "No se pudo completar");
    queryClient.setQueryData(clave, res.data);
    toast.success(ok);
  };
  const generar = useMutation({
    mutationFn: (releer: boolean) => productsApi.generateSizeChart(groupId, releer),
    onSuccess: (res, releer) => alRecibir(res, releer ? "Guía rehecha." : "Guía lista."),
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  const desdeImagen = useMutation({
    mutationFn: (archivo: File) => productsApi.sizeChartFromImage(groupId, archivo),
    onSuccess: (res) => alRecibir(res, "Tabla leída de tu imagen."),
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  const guardar = useMutation({
    mutationFn: (guia: GuiaDeTallas) => productsApi.saveSizeChart(groupId, guia),
    onSuccess: (res) => { alRecibir(res, "Guía guardada."); setBorrador(null); },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  // Si el grupo lleva guía y todavía no hay ninguna, se arma sola (una vez).
  const [intentado, setIntentado] = useState(false);
  useEffect(() => { setIntentado(false); }, [groupId]);
  useEffect(() => {
    if (vista?.aplica && !vista.guia && !vista.motivo && puedeEditar && !intentado && !generar.isPending) {
      setIntentado(true);
      generar.mutate(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista?.aplica, vista?.guia, puedeEditar, intentado]);

  const [borrador, setBorrador] = useState<GuiaDeTallas | null>(null);
  const guia = borrador ?? vista?.guia ?? null;
  const ocupado = generar.isPending || desdeImagen.isPending || guardar.isPending;

  if (consulta.isLoading) return <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando la guía de tallas…</p>;
  if (consulta.isError) return <p className="text-xs text-amber-500">{(consulta.error as Error).message}</p>;
  if (!vista?.aplica) return <p className="text-xs text-muted-foreground">{vista?.motivo ?? "Este producto no lleva guía de tallas."}</p>;

  const editar = (cambio: (g: GuiaDeTallas) => GuiaDeTallas) => guia && setBorrador(cambio(structuredClone(guia)));
  const problemas = vista.problemas;
  const faltan = new Set((problemas?.faltan ?? []).map((t) => t.trim()));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {guia && <Badge className={`${ORIGEN[guia.origen].clase} text-[10px]`}>{ORIGEN[guia.origen].texto}</Badge>}
        {guia?.genero && <Badge variant="outline" className="text-[10px]">{GENEROS[guia.genero] ?? guia.genero}</Badge>}
        {ocupado && <span className="text-xs text-muted-foreground flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" /> {desdeImagen.isPending ? "Leyendo tu imagen…" : generar.isPending ? "Armando la guía…" : "Guardando…"}</span>}
      </div>

      {!guia && !ocupado && (
        <p className="text-xs text-amber-500 break-words">{vista.motivo ?? "Todavía no hay una guía."}</p>
      )}

      {guia && (
        <>
          <p className="text-xs text-muted-foreground">
            Esta guía no se envía todavía a ningún canal: queda lista para Mercado Libre y los demás. Cada variante necesita su talla en la tabla.
          </p>
          {guia.supuestos.map((s) => <p key={s} className="text-[11px] text-amber-500 break-words">• {s}</p>)}
          {problemas && problemas.faltan.length > 0 && (
            <p className="text-xs text-red-400 flex gap-1.5 break-words"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> Faltan en la tabla las tallas: {problemas.faltan.join(", ")}.</p>
          )}
          {problemas && problemas.repetidas.length > 0 && <p className="text-xs text-red-400 break-words">Hay tallas repetidas en la tabla: {problemas.repetidas.join(", ")}.</p>}
          {guia.fotoUrl && (
            <a href={guia.fotoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs underline">
              <img src={guia.fotoUrl} alt="Foto de la que se leyó la tabla" className="h-12 w-12 object-cover rounded border border-border" /> Ver la foto de la que se leyó
            </a>
          )}

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/40">
                  {guia.columnas.map((c, i) => (
                    <th key={i} className="p-1.5 text-left font-medium min-w-[110px]">
                      {puedeEditar ? <Input value={c} onChange={(e) => editar((g) => { g.columnas[i] = e.target.value; return g; })} className="h-8 text-xs font-medium" /> : c}
                    </th>
                  ))}
                  {puedeEditar && <th className="w-10" />}
                </tr>
              </thead>
              <tbody>
                {guia.filas.map((fila, r) => (
                  <tr key={r} className={`border-t border-border/50 ${faltan.has(fila[0]?.trim()) ? "bg-red-500/5" : ""}`}>
                    {guia.columnas.map((_, c) => (
                      <td key={c} className="p-1.5">
                        {puedeEditar ? <Input value={fila[c] ?? ""} onChange={(e) => editar((g) => { g.filas[r][c] = e.target.value; return g; })} className="h-8 text-xs" /> : fila[c]}
                      </td>
                    ))}
                    {puedeEditar && (
                      <td className="p-1.5">
                        <button type="button" aria-label="Quitar esta talla" className="text-muted-foreground hover:text-red-400" onClick={() => editar((g) => { g.filas.splice(r, 1); return g; })}><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {puedeEditar && (
        <div className="flex flex-wrap gap-2">
          {guia && (
            <Button size="sm" variant="outline" className="gap-1.5" disabled={ocupado} onClick={() => editar((g) => { g.filas.push(g.columnas.map(() => "")); return g; })}>
              <Plus className="w-3.5 h-3.5" /> Añadir talla
            </Button>
          )}
          <Button size="sm" variant="outline" className="gap-1.5" disabled={ocupado} onClick={() => entrada.current?.click()}>
            <ImagePlus className="w-3.5 h-3.5" /> Subir la foto de mi tabla
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" disabled={ocupado} onClick={() => generar.mutate(true)}>
            {guia ? <RefreshCw className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />} {guia ? "Volver a armarla" : "Armar la guía"}
          </Button>
          {borrador && (
            <>
              <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setBorrador(null)}>Deshacer</Button>
              <Button size="sm" disabled={ocupado} onClick={() => guardar.mutate(borrador)}>Guardar cambios</Button>
            </>
          )}
          <input ref={entrada} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) desdeImagen.mutate(f); e.target.value = ""; }} />
        </div>
      )}
      {puedeEditar && guia && <p className="text-[11px] text-muted-foreground">«Volver a armarla» vuelve a mirar las fotos y reemplaza la guía actual, incluso si la editaste.</p>}
    </div>
  );
}
