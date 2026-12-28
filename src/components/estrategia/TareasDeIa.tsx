import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Sparkles, Undo2 } from "lucide-react";
import { estrategiaApi, ItemDeTareaIa, TareaIa } from "@/lib/estrategia-api";
import { ESTADO_DE_TAREA_IA, fechaYHora, resumenDeResultados, separarTareasIa } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const EJEMPLOS = [
  "Baja 10% a las sandalias de verano hasta el 15 de noviembre",
  "Apaga los productos sin stock",
  "Sube 5% el precio de los productos de calzado",
  "Suma 10 unidades al stock de las sandalias",
  "Agrega «Verano 2026» al final del nombre de las sandalias",
  "Completa con IA los productos que aún no se publican",
];

const DESTINO: Record<ItemDeTareaIa["destino"], { texto: string; clase: string }> = {
  inmediato: { texto: "Al momento", clase: "border-green-500/40 text-green-600 dark:text-green-400" },
  revision: { texto: "Queda en Revisión", clase: "border-[#FCCB34]/60 text-[#b58900] dark:text-[#FCCB34]" },
  no: { texto: "No se toca", clase: "text-muted-foreground" },
};

/** La vista previa: producto por producto, lo que hay hoy y lo que quedaría. */
function Vista({ items }: { items: ItemDeTareaIa[] }) {
  const [todos, setTodos] = useState(false);
  const visibles = todos ? items : items.slice(0, 8);
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr><th className="p-2 text-left font-medium">Producto</th><th className="p-2 text-left font-medium">Ahora</th><th className="p-2 text-left font-medium">Quedará</th><th className="p-2 text-left font-medium">Dónde</th></tr>
          </thead>
          <tbody>
            {visibles.map((i) => (
              <tr key={i.productId} className="border-t border-border/60 align-top">
                <td className="p-2"><p className="font-medium break-words">{i.name}</p><p className="text-xs text-muted-foreground">{i.sku}</p></td>
                <td className="p-2 whitespace-nowrap">{i.antes}</td>
                <td className="p-2">{i.despues}{i.aviso && <p className="text-xs text-yellow-600 dark:text-yellow-400 break-words max-w-[22rem]">{i.aviso}</p>}</td>
                <td className="p-2"><Badge variant="outline" className={cn("font-normal whitespace-nowrap", DESTINO[i.destino].clase)}>{DESTINO[i.destino].texto}</Badge>{i.motivo && <p className="mt-1 text-xs text-muted-foreground break-words max-w-[16rem]">{i.motivo}</p>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {items.length > 8 && <Button size="sm" variant="ghost" onClick={() => setTodos(!todos)}>{todos ? "Ver menos" : `Ver los ${items.length}`}</Button>}
    </div>
  );
}

/**
 * Pedirle a la IA cambios en los productos (precios, descuentos, stock, nombres, completar con IA, apagar o prender). Antes de cambiar nada se ve qué pasaría;
 * lo aplica quien puede aprobar cambios, y lo publicado queda en Canales → Revisión.
 */
export function TareasDeIa({ storeId, puedeAplicar }: { storeId: string; puedeAplicar: (accion: TareaIa["action"]) => boolean }) {
  const queryClient = useQueryClient();
  const clave = ["estrategia-tareas-ia", storeId];
  // Completar con IA tarda: mientras una tarea corre, se vuelve a mirar cada pocos segundos.
  const query = useQuery({
    queryKey: clave,
    queryFn: () => exigir(estrategiaApi.tareasIa(storeId)),
    refetchInterval: (q) => ((q.state.data as TareaIa[] | undefined)?.some((t) => t.status === "aplicando") ? 5000 : false),
  });
  const [texto, setTexto] = useState("");
  const refrescar = () => queryClient.invalidateQueries({ queryKey: clave });
  const opciones = { onError: (e: Error) => toast.error(e.message), onSettled: refrescar };

  const preparar = useMutation({ mutationFn: () => exigir(estrategiaApi.prepararTareaIa(storeId, texto.trim())), onSuccess: () => { setTexto(""); toast.success("Listo: revisa qué va a pasar antes de aplicar"); }, ...opciones });
  const aplicar = useMutation({
    mutationFn: (id: string) => exigir(estrategiaApi.aplicarTareaIa(storeId, id)),
    onSuccess: (t) => toast.success(resumenDeResultados(t.result) || "Aplicada"),
    ...opciones,
    onSettled: () => { refrescar(); queryClient.invalidateQueries({ queryKey: ["sync-change-requests"] }); },
  });
  const pedir = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.pedirAprobacionTareaIa(storeId, id)), onSuccess: () => toast.success("Le avisamos a quien puede aprobarla"), ...opciones });
  const descartar = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.descartarTareaIa(storeId, id)), ...opciones });
  const deshacer = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.deshacerTareaIa(storeId, id)), onSuccess: (t) => toast.success(resumenDeResultados(t.undoResult) || "Deshecha"), ...opciones });
  const ocupado = aplicar.isPending || pedir.isPending || descartar.isPending || deshacer.isPending;

  if (query.isLoading) return <Skeleton className="h-40 w-full rounded-2xl" />;
  const { abiertas, registro } = separarTareasIa(query.data ?? []);

  return (
    <section className="glass rounded-2xl p-4 space-y-4 min-w-0" aria-label="Tareas de la IA">
      <div>
        <h3 className="font-semibold flex items-center gap-1.5"><Sparkles className="h-4 w-4" /> Tareas de la IA</h3>
        <p className="text-xs text-muted-foreground">Pídele cambios en tus productos. Antes de cambiar nada verás qué va a pasar con cada uno.</p>
      </div>

      <div className="space-y-2">
        <Textarea aria-label="Qué quieres que haga la IA" rows={2} maxLength={1000} placeholder="Ej. Baja 10% a las sandalias de verano hasta el 15 de noviembre" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          {EJEMPLOS.map((e) => <Button key={e} type="button" size="sm" variant="outline" className="h-auto min-h-7 max-w-full whitespace-normal rounded-2xl py-1 text-left text-xs font-normal" onClick={() => setTexto(e)}>{e}</Button>)}
          <Button className="ml-auto gap-1.5" disabled={texto.trim().length < 5 || preparar.isPending} onClick={() => preparar.mutate()}>
            {preparar.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Preparar con IA
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
          <Badge variant="outline" className="font-normal">Descuento máximo 30 %</Badge>
          <Badge variant="outline" className="font-normal">Hasta 200 productos por vez</Badge>
          <Badge variant="outline" className="font-normal">Lo publicado queda en Revisión</Badge>
          <Badge variant="outline" className="font-normal">Se puede deshacer (menos «completar con IA»)</Badge>
        </div>
      </div>

      {abiertas.map((t) => {
        const aplicable = t.items.some((i) => i.destino !== "no");
        return (
          <article key={t.id} className="rounded-xl border border-[#FCCB34]/50 p-3 space-y-3" aria-label={`Tarea: ${t.actionLabel}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{t.actionLabel}</p>
                <p className="text-xs text-muted-foreground break-words">«{t.instruction}» · {t.createdByName ?? "Alguien"}</p>
              </div>
              <Badge variant="outline" className="font-normal">{ESTADO_DE_TAREA_IA[t.status]}</Badge>
            </div>
            <p className="text-sm">{t.summary}</p>
            <Vista items={t.items} />
            <div className="flex flex-wrap items-center gap-2">
              {puedeAplicar(t.action) ? (
                <Button disabled={!aplicable || ocupado} onClick={() => aplicar.mutate(t.id)}>{aplicar.isPending && aplicar.variables === t.id ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}Aprobar y aplicar</Button>
              ) : t.status === "propuesta" ? (
                <Button disabled={!aplicable || ocupado} onClick={() => pedir.mutate(t.id)}>Pedir aprobación</Button>
              ) : <span className="text-xs text-muted-foreground">Espera a que la apruebe alguien con permiso.</span>}
              <Button variant="ghost" disabled={ocupado} onClick={() => descartar.mutate(t.id)}>Descartar</Button>
              {!puedeAplicar(t.action) && <p className="text-xs text-muted-foreground">Solo quien puede aprobar cambios la aplica; a esa persona le llega un aviso.</p>}
            </div>
          </article>
        );
      })}

      {registro.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Registro de la IA</h4>
          {registro.map((t) => (
            <article key={t.id} className="rounded-xl border border-border/60 p-3 space-y-1.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium break-words min-w-0">{t.actionLabel}: «{t.instruction}»</p>
                <Badge variant="outline" className={cn("font-normal shrink-0", t.status === "aplicada" && "border-green-500/40 text-green-600 dark:text-green-400")}>{ESTADO_DE_TAREA_IA[t.status]}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {t.status === "descartada" ? `Descartada por ${t.decidedByName ?? "alguien"}` : `Pidió ${t.createdByName ?? "alguien"}${t.decidedByName ? ` · aprobó ${t.decidedByName}` : ""}`}
                {t.appliedAt ? ` · ${fechaYHora(t.appliedAt)}` : ""}
              </p>
              {t.result && <p className="text-xs">{resumenDeResultados(t.result)}</p>}
              {t.undoResult && <p className="text-xs text-muted-foreground">Al deshacer: {resumenDeResultados(t.undoResult)}</p>}
              {t.result?.filter((r) => r.resultado === "no se hizo" || r.resultado === "revisar").slice(0, 3).map((r) => <p key={r.productId} className="text-xs text-muted-foreground break-words">{r.sku}: {r.detalle}</p>)}
              {t.status === "aplicando" && <p className="text-xs text-muted-foreground">La IA está trabajando: cada producto tarda cerca de un minuto. Puedes salir de esta pantalla, sigue sola.</p>}
              {t.status === "aplicada" && t.action !== "contenido" && puedeAplicar(t.action) && (
                <Button size="sm" variant="outline" className="gap-1.5" disabled={ocupado} onClick={() => deshacer.mutate(t.id)}><Undo2 className="h-3.5 w-3.5" /> Deshacer</Button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
