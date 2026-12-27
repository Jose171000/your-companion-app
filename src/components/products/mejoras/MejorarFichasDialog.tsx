import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ChevronDown, CircleDashed, FileText, Loader2, MinusCircle, Sparkles } from "lucide-react";
import { productsApi } from "@/lib/products-api";
import { aprobadas, estaMarcado, plural, sinEtiquetas, type Casillas, type Correcciones, type EstadoDeMejora, type ItemDeMejora, type LoteDeMejoras } from "@/lib/mejoras-logic";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { BarraDePuntaje, ListaDeRevision } from "./OptimizacionCell";

const ESTADO: Record<EstadoDeMejora, { texto: string; clase: string; Icono: typeof Loader2 }> = {
  en_cola: { texto: "En espera", clase: "text-muted-foreground", Icono: CircleDashed },
  preparando: { texto: "La IA está preparando la propuesta…", clase: "text-muted-foreground", Icono: Loader2 },
  propuesta: { texto: "Por revisar", clase: "text-yellow-700 dark:text-yellow-400", Icono: FileText },
  sin_ia: { texto: "Sin propuesta", clase: "text-muted-foreground", Icono: MinusCircle },
  sin_cambios: { texto: "Sin propuesta", clase: "text-muted-foreground", Icono: MinusCircle },
  aplicada: { texto: "Aplicada", clase: "text-green-700 dark:text-green-400", Icono: CheckCircle2 },
  error: { texto: "No se pudo preparar", clase: "text-red-600 dark:text-red-400", Icono: AlertTriangle },
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Las fichas a mejorar; vacío cuando se abre para revisar las propuestas que ya hay. */
  productIds: string[];
  lote?: LoteDeMejoras;
  onLote: (lote: LoteDeMejoras) => void;
  maximo: number;
}

/**
 * «Mejorar fichas»: primero qué le falta a cada ficha; luego la IA propone y la persona aprueba campo por campo.
 * Preparar no cambia nada: solo se guarda (y se envía a los canales donde está publicado) lo que quede marcado al aplicar.
 */
export function MejorarFichasDialog({ open, onOpenChange, productIds, lote, onLote, maximo }: Props) {
  const queryClient = useQueryClient();
  const [verLote, setVerLote] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [casillas, setCasillas] = useState<Casillas>({});
  const [correcciones, setCorrecciones] = useState<Correcciones>({});
  const [abierta, setAbierta] = useState<string | null>(null);

  // Mientras se está preparando una tanda, siempre se muestra esa: no se puede pedir otra a la vez.
  useEffect(() => { if (open) setVerLote(!productIds.length || (!!lote && !lote.terminado)); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setCasillas({}); setCorrecciones({}); setAbierta(null); }, [lote?.id]);

  const revision = useQuery({
    queryKey: ["products", "optimization", "dialogo", productIds],
    queryFn: async () => {
      const res = await productsApi.optimization(productIds);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudieron revisar las fichas");
      return [...new Map(Object.values(res.data).map((f) => [f.clave, f])).values()].sort((a, b) => a.puntaje - b.puntaje);
    },
    enabled: open && !verLote && productIds.length > 0,
  });
  const fichas = revision.data ?? [];
  const conIA = fichas.filter((f) => f.revision.some((r) => !r.ok && r.ia));
  const pendientesDeAntes = lote?.items.filter((i) => i.estado === "propuesta").length ?? 0;

  const preparar = async (ids: string[]) => {
    setOcupado(true);
    const res = await productsApi.prepareImprovements(ids);
    setOcupado(false);
    if (res.error || !res.data) { toast.error(res.error ?? "No se pudieron preparar las mejoras"); return; }
    onLote(res.data);
    setVerLote(true);
  };

  const porAplicar = lote ? aprobadas(lote.items, casillas, correcciones) : [];
  const cambios = porAplicar.reduce((n, a) => n + a.campos.length, 0);
  const aplicar = async (lista: typeof porAplicar) => {
    if (!lote || !lista.length) return;
    setOcupado(true);
    const res = await productsApi.applyImprovements(lote.id, lista);
    setOcupado(false);
    if (res.error || !res.data) { toast.error(res.error ?? "No se pudieron aplicar los cambios"); return; }
    onLote(res.data);
    const { fichas: n, datos, canales } = res.data.aplicado;
    if (n) toast.success(`${plural(datos, "cambio aplicado", "cambios aplicados")} en ${plural(n, "ficha", "fichas")}.${canales.length ? ` Se actualizará en ${canales.join(", ")}.` : ""}`);
    const pedidas = new Set(lista.map((l) => l.clave));
    const falladas = res.data.items.filter((i) => pedidas.has(i.clave) && i.estado === "propuesta" && i.mensaje).length;
    if (falladas) toast.warning(`${plural(falladas, "ficha quedó", "fichas quedaron")} sin cambios: abajo dice por qué.`);
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["product-sheet"] });
  };

  const fallidas = lote?.items.filter((i) => i.estado === "error") ?? [];
  const enRevision = lote?.items.some((i) => i.estado === "propuesta") ?? false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-4 overflow-hidden sm:max-w-3xl">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> Mejorar fichas</DialogTitle>
          <DialogDescription>
            {verLote ? "Revisa lo que propone la IA. Solo se guarda lo que dejes marcado." : "La IA prepara los cambios y tú los apruebas. Nada cambia hasta que los apliques."}
          </DialogDescription>
        </DialogHeader>

        {!verLote ? (
          <>
            <div className="min-h-24 flex-1 space-y-2 overflow-y-auto">
              {revision.isLoading && [1, 2, 3].map((n) => <Skeleton key={n} className="h-20 w-full" />)}
              {revision.isError && <p className="text-sm text-red-600 dark:text-red-400">{(revision.error as Error).message}</p>}
              {fichas.map((f) => (
                <div key={f.clave} className="rounded-lg border border-border p-3 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p className="min-w-0 break-words text-sm font-medium">{f.nombre} <span className="text-xs font-normal text-muted-foreground">{f.sku}{f.ids.length > 1 ? ` · ${f.ids.length} variantes` : ""}</span></p>
                    <BarraDePuntaje puntaje={f.puntaje} />
                  </div>
                  {fichas.length === 1
                    ? <ListaDeRevision revision={f.revision} className="mt-3" />
                    : f.revision.some((r) => !r.ok) && <p className="mt-1 text-xs text-muted-foreground">Falta: {f.revision.filter((r) => !r.ok).map((r) => r.etiqueta.toLowerCase()).join(", ")}</p>}
                </div>
              ))}
            </div>
            <div className="shrink-0 space-y-2 text-xs text-muted-foreground">
              {revision.isSuccess && (conIA.length === 0
                ? <p>La IA no tiene nada que proponer aquí: lo que falta (como las fotos) lo completas tú.</p>
                : <p>{conIA.length < fichas.length ? `La IA puede ayudar en ${conIA.length} de ${fichas.length} fichas. ` : ""}Tarda unos minutos; puedes cerrar esta ventana mientras tanto.</p>)}
              {fichas.length > maximo && <p className="text-red-600 dark:text-red-400">El máximo por tanda es {maximo} fichas: quita {fichas.length - maximo} de la selección.</p>}
              {pendientesDeAntes > 0 && conIA.length > 0 && <p className="text-yellow-700 dark:text-yellow-400">Tienes {plural(pendientesDeAntes, "propuesta", "propuestas")} sin revisar de antes. Si preparas otras, las anteriores se descartan.</p>}
            </div>
            <DialogFooter className="shrink-0 gap-2">
              {pendientesDeAntes > 0 && <Button variant="outline" onClick={() => setVerLote(true)}>Ver las anteriores</Button>}
              <Button className="gradient-primary" disabled={ocupado || conIA.length === 0 || fichas.length > maximo} onClick={() => preparar(fichas.map((f) => f.productId))}>
                {ocupado ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />} Preparar mejoras
              </Button>
            </DialogFooter>
          </>
        ) : !lote ? <Skeleton className="h-40 w-full" /> : (
          <>
            {!lote.terminado && (
              <div className="shrink-0 space-y-1">
                <p className="text-xs text-muted-foreground">{lote.terminados} de {lote.total} listas. Puedes ir revisando o cerrar esta ventana.</p>
                <Progress value={Math.round((lote.terminados / Math.max(lote.total, 1)) * 100)} />
              </div>
            )}
            <div className="min-h-24 flex-1 space-y-2 overflow-y-auto">
              {lote.items.map((i) => (
                <FichaPropuesta
                  key={i.clave}
                  item={i}
                  abierta={abierta === i.clave || (lote.items.length === 1 && i.estado === "propuesta")}
                  onAbrir={() => setAbierta((a) => (a === i.clave ? null : i.clave))}
                  casillas={casillas}
                  onCasilla={(id, v) => setCasillas((c) => ({ ...c, [`${i.clave}|${id}`]: v }))}
                  correccion={correcciones[i.clave]}
                  onCorregir={(cambio) => setCorrecciones((c) => ({ ...c, [i.clave]: { ...c[i.clave], ...cambio } }))}
                  ocupado={ocupado}
                  onAplicar={lote.items.length > 1 ? () => aplicar(porAplicar.filter((a) => a.clave === i.clave)) : undefined}
                />
              ))}
            </div>
            {enRevision && <p className="shrink-0 text-xs text-muted-foreground">Si el producto ya está publicado, el cambio también se envía a sus canales, igual que al guardar en «Gestionar».</p>}
            <DialogFooter className="shrink-0 gap-2">
              {lote.terminado && fallidas.length > 0 && !enRevision && (
                <Button variant="outline" disabled={ocupado} onClick={() => preparar(fallidas.map((f) => f.productId))}>Reintentar {plural(fallidas.length, "ficha", "fichas")}</Button>
              )}
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cerrar</Button>
              {enRevision && (
                <Button className="gradient-primary" disabled={ocupado || cambios === 0} onClick={() => aplicar(porAplicar)}>
                  {ocupado && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  Aplicar {plural(cambios, "cambio", "cambios")}{porAplicar.length > 1 ? ` en ${porAplicar.length} fichas` : ""}
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function FichaPropuesta({ item, abierta, onAbrir, casillas, onCasilla, correccion, onCorregir, ocupado, onAplicar }: {
  item: ItemDeMejora;
  abierta: boolean;
  onAbrir: () => void;
  casillas: Casillas;
  onCasilla: (campo: string, marcado: boolean) => void;
  correccion?: { titulo?: string; descripcion?: string };
  onCorregir: (cambio: { titulo?: string; descripcion?: string }) => void;
  ocupado: boolean;
  onAplicar?: () => void;
}) {
  const { texto, clase, Icono } = ESTADO[item.estado];
  const hayPropuesta = item.estado === "propuesta";
  const marcados = item.campos.filter((c) => estaMarcado(item, c, casillas)).length;
  const leToca = item.revision.filter((r) => !r.ok && !r.ia);
  const cabecera = (
    <>
      <Icono className={cn("mt-0.5 h-4 w-4 shrink-0", clase, item.estado === "preparando" && "animate-spin")} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-medium">{item.nombre} <span className="text-xs font-normal text-muted-foreground">{item.sku}{item.variantes > 1 ? ` · ${item.variantes} variantes` : ""}</span></span>
        <span className={cn("block text-xs", clase)}>{hayPropuesta ? `${marcados} de ${plural(item.campos.length, "cambio marcado", "cambios marcados")}` : item.mensaje ?? texto}</span>
        {hayPropuesta && item.mensaje && <span className="block text-xs text-red-600 dark:text-red-400">{item.mensaje}</span>}
      </span>
      <BarraDePuntaje puntaje={item.puntaje} className="shrink-0" />
    </>
  );
  return (
    <section className="rounded-lg border border-border dark:border-white/10">
      {hayPropuesta ? (
        <button type="button" className="flex w-full items-start gap-3 p-3 text-left" onClick={onAbrir} aria-expanded={abierta}>
          {cabecera}
          <ChevronDown className={cn("mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform", abierta && "rotate-180")} />
        </button>
      ) : <div className="flex items-start gap-3 p-3">{cabecera}</div>}

      {hayPropuesta && abierta && (
        <div className="space-y-4 border-t border-border p-3 dark:border-white/10">
          {item.campos.map((c) => {
            const marcado = estaMarcado(item, c, casillas);
            const idCasilla = `${item.clave}-${c.id}`;
            return (
              <div key={c.id} className="flex gap-3">
                <Checkbox id={idCasilla} className="mt-0.5" checked={marcado} onCheckedChange={(v) => onCasilla(c.id, v === true)} />
                <div className={cn("min-w-0 flex-1 space-y-1 text-sm", !marcado && "opacity-60")}>
                  <label htmlFor={idCasilla} className="block cursor-pointer break-words font-medium">{c.etiqueta}</label>
                  {c.antes && <p className="line-clamp-3 whitespace-pre-line break-words text-xs text-muted-foreground">Hoy: {c.tipo === "html" ? sinEtiquetas(c.antes) : c.antes}</p>}
                  {c.tipo === "titulo" ? (
                    <Input value={correccion?.titulo ?? c.despues} maxLength={300} disabled={!marcado} onChange={(e) => onCorregir({ titulo: e.target.value })} aria-label="Título propuesto" />
                  ) : c.tipo === "descripcion" ? (
                    <Textarea rows={6} value={correccion?.descripcion ?? c.despues} maxLength={25000} disabled={!marcado} onChange={(e) => onCorregir({ descripcion: e.target.value })} aria-label="Descripción propuesta" />
                  ) : c.tipo === "html" ? (
                    <div className="max-h-40 overflow-y-auto whitespace-pre-line break-words rounded-md bg-muted/50 p-2 text-xs">{sinEtiquetas(c.despues)}</div>
                  ) : c.tipo !== "categoria" || !c.etiqueta.includes(":") ? (
                    <p className="break-words">{c.tipo === "categoria" ? `Código ${c.despues}` : c.despues}</p>
                  ) : null}
                  {c.dudoso && <p className="text-xs text-yellow-700 dark:text-yellow-400">{c.dudoso}.</p>}
                </div>
              </div>
            );
          })}
          {leToca.length > 0 && (
            <div className="rounded-md bg-muted/50 p-2 text-xs">
              <p className="font-medium">Te toca a ti</p>
              <ul className="mt-1 list-disc pl-4 text-muted-foreground">{leToca.map((r) => <li key={r.clave}>{r.etiqueta}: {r.detalle}</li>)}</ul>
            </div>
          )}
          {onAplicar && (
            <div className="flex justify-end">
              <Button size="sm" variant="outline" disabled={ocupado || marcados === 0} onClick={onAplicar}>Aplicar solo esta ficha</Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
