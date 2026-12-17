import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Loader2, Sparkles } from "lucide-react";
import { FalabellaImportSummary, GrupoManual, MarketplaceConnection, syncApi } from "@/lib/sync-api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ManualVariantsDialog } from "./ManualVariantsDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Canal desde el que se importa */
  marketplace: "falabella" | "mercadolibre" | "woocommerce" | "shopify" | "ripley" | "intercorp";
  /** Las cuentas de ese canal en la tienda activa */
  accounts: MarketplaceConnection[];
}

const CANAL = {
  falabella: "Falabella",
  mercadolibre: "Mercado Libre",
  woocommerce: "WooCommerce",
  shopify: "Shopify",
  ripley: "Ripley",
  intercorp: "Intercorp",
};

const ESTADOS: Record<string, string> = {
  published: "Publicadas",
  pending: "En revisión",
  paused: "Pausadas",
  error: "Rechazadas",
};

const accountName = (c: MarketplaceConnection) => c.label || c.externalNickname || c.externalUserId;

/**
 * Importa lo que el vendedor ya tiene en una cuenta de Falabella. Primero se
 * muestra una vista previa que no escribe nada; solo al confirmar se traen los
 * productos. Si la tienda tiene varias cuentas, se elige de cuál.
 */
/** El motivo completo puede ser largo (lo que dijo la IA): en la lista se muestra resumido. */
const motivoCorto = (motivo: string) => {
  const ia = motivo.split(". IA: ")[1];
  const texto = ia ? `la IA no pudo asignar valores con certeza. ${ia}` : motivo;
  return texto.length > 200 ? `${texto.slice(0, 200)}…` : texto;
};

export function ImportListingsDialog({ open, onOpenChange, marketplace, accounts }: Props) {
  const canal = CANAL[marketplace];
  // Familias de variantes que la persona estructuró a mano: se agrupan en el mismo paso que la importación.
  const [manuales, setManuales] = useState<Record<string, GrupoManual>>({});
  const llamar = (dryRun: boolean, id: string, generar = false) =>
    marketplace === "falabella"
      ? syncApi.importFalabellaListings(dryRun, id, dryRun ? [] : Object.values(manuales))
      : marketplace === "mercadolibre"
        ? syncApi.importMeliListings(dryRun, id, generar)
        : syncApi.importChannelListings(marketplace, dryRun, id, dryRun ? [] : Object.values(manuales));
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState<string>("");
  // La cuenta elegida ahora: una respuesta de otra cuenta (la de antes de cambiar de canal) se ignora.
  const cuentaActual = useRef("");
  cuentaActual.current = accountId;
  // Mercado Libre: lo que no tiene SKU no se importa; solo si la persona lo pide, Synkro le da uno propio.
  const [generarSku, setGenerarSku] = useState(false);
  // Pausar o cerrar publicaciones repetidas de Mercado Libre: lo pedido, lo ya hecho y la confirmación pendiente.
  const [confirmarDup, setConfirmarDup] = useState<{ action: "pause" | "close"; externalId: string; titulo: string } | null>(null);
  const [duplicadasHechas, setDuplicadasHechas] = useState<Record<string, "pausada" | "cerrada">>({});
  const duplicadaMutation = useMutation({
    mutationFn: ({ action, externalId }: { action: "pause" | "close"; externalId: string }) => syncApi.duplicatesAction(action, [externalId], accountId || undefined),
    onSuccess: (res, vars) => {
      const r = res.data?.results?.[0];
      if (res.error || !r?.ok) {
        toast.error(r?.message ?? res.error ?? "No se pudo completar la acción en Mercado Libre");
        return;
      }
      setDuplicadasHechas((h) => ({ ...h, [vars.externalId]: vars.action === "pause" ? "pausada" : "cerrada" }));
      toast.success(vars.action === "pause" ? "Publicación pausada en Mercado Libre" : "Publicación cerrada en Mercado Libre");
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  const [preview, setPreview] = useState<FalabellaImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Colores que la IA sugirió mirando las fotos: no se aplican solos, la persona los revisa en «Estructurar» antes de agrupar.
  const [sugeridos, setSugeridos] = useState<Record<string, { ejes: string[]; valores: Record<string, Record<string, string>>; motivo: string }>>({});
  const [pidiendoColores, setPidiendoColores] = useState(false);
  const [manual, setManual] = useState<NonNullable<NonNullable<FalabellaImportSummary["variantes"]>["sinResolver"]>[number] | null>(null);

  const sugerirColores = async () => {
    const pendientes = (preview?.variantes?.sinResolver ?? []).filter((g) => (g.fichas?.length ?? 0) > 1 && !manuales[g.parentSku] && !sugeridos[g.parentSku]);
    if (!pendientes.length) return;
    setPidiendoColores(true);
    let sugeridas = 0;
    try {
      // De a 8 familias por llamada (cada una es una consulta de visión).
      for (let i = 0; i < pendientes.length; i += 8) {
        const lote = pendientes.slice(i, i + 8).map((g) => ({ parentSku: g.parentSku, fichas: (g.fichas ?? []).map((f) => ({ sku: f.sku, nombre: f.nombre, imagen: f.imagen ?? null })) }));
        const res = await syncApi.suggestRipleyColors(lote);
        if (res.error || !res.data) { toast.error(res.error ?? "No se pudieron sugerir los colores"); break; }
        const nuevos: typeof sugeridos = {};
        for (const r of res.data) {
          if (Object.keys(r.colores ?? {}).length > 1) {
            nuevos[r.parentSku] = { ejes: ["Color"], valores: Object.fromEntries(Object.entries(r.colores).map(([sku, c]) => [sku, { Color: c }])), motivo: "sugeridos a partir de las fotos" };
            sugeridas++;
          }
        }
        setSugeridos((prev) => ({ ...prev, ...nuevos }));
      }
      if (sugeridas) toast.success(`La IA sugirió los colores de ${sugeridas} grupo(s). Pulsa «Revisar» en cada uno para confirmarlos o corregirlos.`);
      else toast.info("La IA no pudo distinguir los colores con seguridad en estos grupos. Estructúralos a mano.");
    } catch {
      toast.error("Error al conectar con el servidor");
    } finally {
      setPidiendoColores(false);
    }
  };

  const previewMutation = useMutation({
    mutationFn: ({ id, generar }: { id: string; generar: boolean }) => llamar(true, id, generar),
    onSuccess: (res, vars) => {
      if (vars.id !== cuentaActual.current) return;
      if (res.error || !res.data) setError(res.error ?? "No se pudo leer " + canal);
      else setPreview(res.data);
    },
    onError: (_e, vars) => { if (vars.id === cuentaActual.current) setError("Error al conectar con el servidor"); },
  });

  // Rellena lo vacío de los productos que ya están (descripción, marca, atributos, peso…): no crea productos ni cambia enlaces.
  const puedeCompletar = marketplace === "woocommerce" || marketplace === "shopify" || marketplace === "ripley" || marketplace === "intercorp";
  const completarMutation = useMutation({
    mutationFn: () => syncApi.importChannelListings(marketplace as "woocommerce" | "shopify" | "ripley" | "intercorp", false, accountId, [], true),
    onSuccess: (res) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? "No se pudieron completar los datos");
        return;
      }
      const n = (res.data as any).contenido?.productosCompletados ?? 0;
      toast.success(n ? `Se completaron datos en ${n} ${n === 1 ? "producto" : "productos"}` : "No había nada vacío que completar");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product-sheet"] });
      onOpenChange(false);
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const importMutation = useMutation({
    mutationFn: () => llamar(false, accountId, generarSku),
    onSuccess: (res) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? "No se pudo importar");
        return;
      }
      // Las familias que Synkro armó solo (Ripley) y las que la persona estructuró a mano.
      const hechas = [res.data.variantes?.aplicado, res.data.variantes?.manuales];
      const familias = hechas.reduce((n, h) => n + (h?.gruposCreados ?? 0) + (h?.gruposActualizados ?? 0), 0);
      const omitidos = hechas.flatMap((h) => h?.omitidos ?? []);
      toast.success(`${canal}: ${res.data.enlazadas} publicaciones importadas${familias ? ` y ${familias} ${familias === 1 ? "familia agrupada" : "familias agrupadas"}` : ""}`);
      if (omitidos.length) toast.error(`No se pudo agrupar: ${omitidos.slice(0, 3).map((o) => `${o.parentSku} (${o.motivo})`).join("; ")}`);
      queryClient.invalidateQueries({ queryKey: ["sync-listings"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      onOpenChange(false);
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  // Al abrir se parte de la primera cuenta; con una sola no hay nada que elegir.
  // Si la lista de cuentas se recarga mientras el diálogo está abierto, la cuenta elegida se conserva (solo cambia si ya no existe).
  useEffect(() => {
    if (open) setAccountId((actual) => (accounts.some((c) => c.id === actual) ? actual : accounts[0]?.id ?? ""));
  }, [open, accounts]);

  // Cada vez que cambia la cuenta (o se abre), se pide una vista previa nueva.
  useEffect(() => {
    // Al abrir otro canal, la cuenta recordada es la del canal anterior: no se pide nada hasta que sea una cuenta de este canal.
    if (!open || !accountId || !accounts.some((c) => c.id === accountId)) return;
    setPreview(null);
    setError(null);
    setManuales({});
    setGenerarSku(false);
    setDuplicadasHechas({});
    previewMutation.mutate({ id: accountId, generar: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, accountId]);

  return (
    <>
    <Dialog open={open && !manual} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="w-4 h-4" /> Importar desde {canal}
          </DialogTitle>
          <DialogDescription>
            Trae a esta tienda lo que ya tienes publicado en {canal} y lo enlaza a su catálogo.
          </DialogDescription>
        </DialogHeader>

        {accounts.length > 1 && (
          <div className="space-y-2">
            <Label>Cuenta de {canal}</Label>
            <Select value={accountId} onValueChange={setAccountId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{accountName(a)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {!preview && !error && (
          <div className="flex items-center gap-3 py-8 justify-center text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> Leyendo tu catálogo de {canal}…
          </div>
        )}

        {error && <p className="text-sm text-destructive py-4">{error}</p>}

        {preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-secondary/30 p-3">
                <p className="text-xl font-semibold tabular-nums">{preview.total}</p>
                <p className="text-[11px] text-muted-foreground">En {canal}</p>
              </div>
              <div className="rounded-xl bg-secondary/30 p-3">
                <p className="text-xl font-semibold tabular-nums">{preview.nuevas}</p>
                <p className="text-[11px] text-muted-foreground">Nuevos en la tienda</p>
              </div>
              <div className="rounded-xl bg-secondary/30 p-3">
                <p className="text-xl font-semibold tabular-nums">{preview.yaEnCatalogo}</p>
                <p className="text-[11px] text-muted-foreground">Ya en el catálogo</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {Object.entries(preview.porEstado).map(([estado, n]) => (
                <Badge key={estado} variant="secondary" className="text-[10px]">
                  {ESTADOS[estado] ?? estado}: {n}
                </Badge>
              ))}
              {preview.notaMedia != null && (
                <Badge variant="secondary" className="text-[10px]">
                  Nota media de calidad: {preview.notaMedia}/100
                </Badge>
              )}
            </div>

            {preview.variantes && (preview.variantes.grupos > 0 || preview.variantes.sinResolver.length > 0 || (preview.variantes.paginaPublica?.familias ?? 0) > 0 || (preview.variantes.yaAgrupadas ?? 0) > 0) && (
              <div className="rounded-lg border border-border bg-secondary/20 p-3 space-y-2 text-xs max-h-[40vh] overflow-y-auto">
                {preview.variantes.grupos > 0 && (
                  <>
                    <p className="font-semibold">
                      {preview.variantes.grupos} producto(s) con variantes ({preview.variantes.variantes} fichas): se guardarán agrupados, cada variante con sus propias fotos.
                    </p>
                    <ul className="space-y-1">
                      {preview.variantes.ejemplos.map((g) => (
                        <li key={g.parentSku}>
                          <span className="font-medium">{g.nombre}</span> <span className="text-muted-foreground">· {g.variantes} variantes · </span>
                          {g.ejes.map((e) => `${e.name}: ${e.values.join(", ")}`).join(" — ")}
                        </li>
                      ))}
                      {preview.variantes.grupos > preview.variantes.ejemplos.length && (
                        <li className="text-muted-foreground">… y {preview.variantes.grupos - preview.variantes.ejemplos.length} más</li>
                      )}
                    </ul>
                  </>
                )}
                {(preview.variantes.yaAgrupadas ?? 0) > 0 && (
                  <p className="text-muted-foreground">
                    {preview.variantes.yaAgrupadas} {preview.variantes.yaAgrupadas === 1 ? "familia ya estaba agrupada" : "familias ya estaban agrupadas"} en Synkro: no se vuelven a proponer.
                  </p>
                )}
                {preview.variantes.ia && preview.variantes.ia.intentadas > 0 && (
                  <p className="text-muted-foreground">
                    La IA propuso los ejes de {preview.variantes.ia.intentadas} familias y se comprobaron contra los datos de cada ficha ({preview.variantes.ia.resueltas} aceptadas).
                  </p>
                )}
                {preview.variantes.paginaPublica && preview.variantes.paginaPublica.familias > 0 && (
                  <p className="text-muted-foreground">
                    Se leyó la página pública de Falabella de {preview.variantes.paginaPublica.leidas} de {preview.variantes.paginaPublica.familias} familias
                    para confirmar el color y la talla de cada variante ({preview.variantes.paginaPublica.resueltas} resueltas).
                    {preview.variantes.paginaPublica.bloqueada && " Falabella no permitió seguir leyendo: las demás quedan sin agrupar, nada se adivina."}
                    {preview.variantes.paginaPublica.pendientes > 0 && !preview.variantes.paginaPublica.bloqueada && ` Quedan ${preview.variantes.paginaPublica.pendientes} por leer: vuelve a importar para continuar.`}
                  </p>
                )}
                {preview.variantes.sinResolver.length > 0 && (
                  <div className="text-yellow-400 space-y-0.5">
                    <p>
                      {preview.variantes.sinResolver.filter((g) => !manuales[g.parentSku]).length > 0
                        ? `${preview.variantes.sinResolver.filter((g) => !manuales[g.parentSku]).length} grupo(s) no se pudieron armar y se importarán como productos sueltos${Object.keys(manuales).length > 0 ? " (salvo los que ya estructuraste)" : ""}:`
                        : "Todos los grupos pendientes ya están estructurados y se agruparán al importar:"}
                    </p>
                    {[...preview.variantes.sinResolver].sort((x, y) => Number(!!manuales[x.parentSku]) - Number(!!manuales[y.parentSku])).map((g) => {
                      const hecho = manuales[g.parentSku];
                      return (
                        <div key={g.parentSku} className="flex items-start justify-between gap-2">
                          {hecho ? (
                            <p className="text-green-500">✓ {hecho.name} ({g.parentSku}): {hecho.variants.length} variantes por {hecho.axes.join(" y ")}. Se agrupa al importar.</p>
                          ) : (
                            <p>· {g.titulo ? `${g.titulo} (${g.parentSku})` : g.parentSku}{g.skus.length > 0 ? ` (${g.skus.length} fichas)` : ""}: {motivoCorto(g.motivo)}</p>
                          )}
                          {g.enlace && (g.fichas?.length ?? 0) < 2 && (
                            <a href={g.enlace} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-md border border-border px-2 py-0.5 text-[11px] text-foreground hover:border-primary/50">Abrir en {canal}</a>
                          )}
                          {(g.fichas?.length ?? 0) > 1 && (
                            <Button variant="outline" size="sm" className="h-6 px-2 text-[11px] shrink-0 text-foreground" onClick={() => setManual(g)}>{hecho ? "Editar" : sugeridos[g.parentSku] ? "Revisar" : "Estructurar"}</Button>
                          )}
                        </div>
                      );
                    })}
                    {marketplace === "ripley" && preview.variantes.sinResolver.some((g) => (g.fichas?.length ?? 0) > 1 && !manuales[g.parentSku] && !sugeridos[g.parentSku]) && (
                      <Button variant="outline" size="sm" className="h-7 px-2 text-[11px] text-foreground mt-1" onClick={sugerirColores} disabled={pidiendoColores}>
                        {pidiendoColores ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Sparkles className="w-3 h-3 mr-1" />}
                        Sugerir los colores con IA (mirando las fotos)
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            {(preview.duplicados?.length ?? 0) > 0 && (
              <div className="rounded-lg border border-border bg-secondary/20 p-3 space-y-2 text-xs max-h-[40vh] overflow-y-auto">
                <p className="font-semibold">
                  {preview.duplicadas} publicación(es) repetidas en {preview.duplicados!.length} SKU: no son variantes, son el mismo producto publicado más de una vez.
                </p>
                <p className="text-muted-foreground">Solo la principal (activa y con más ventas) se enlaza con el producto. Las demás no se importan; puedes pausarlas o cerrarlas en Mercado Libre.</p>
                <ul className="space-y-2">
                  {preview.duplicados!.slice(0, 30).map((d) => (
                    <li key={d.sku} className="space-y-1">
                      <code className="font-mono">{d.sku}</code>
                      <ul className="space-y-0.5 pl-3">
                        {d.publicaciones.map((p) => (
                          <li key={p.externalId + (p.variationId ?? "")} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <Badge variant={p.principal ? "default" : "secondary"} className="text-[10px] py-0 px-1.5">{p.principal ? "Principal" : "Repetida"}</Badge>
                            <span className="font-mono text-[11px]">#{p.externalId.replace(/^MPE/, "")}</span>
                            <span className="text-muted-foreground">{duplicadasHechas[p.externalId] ?? (p.estado === "published" ? "activa" : p.estado === "paused" ? "pausada" : p.estado)} · {p.vendidas} vendidas · stock {p.stock}{p.precio != null ? ` · S/ ${p.precio}` : ""}{p.sincronizadaCon ? " · sincronizada" : ""}</span>
                            {p.permalink && <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="underline text-muted-foreground hover:text-foreground">Ver</a>}
                            {marketplace === "mercadolibre" && !p.principal && !p.variationId && !duplicadasHechas[p.externalId] && (
                              <span className="ml-auto flex gap-1">
                                {p.estado === "published" && (
                                  <Button variant="outline" size="sm" className="h-6 px-2 text-[11px]" disabled={duplicadaMutation.isPending}
                                    onClick={() => setConfirmarDup({ action: "pause", externalId: p.externalId, titulo: p.titulo })}>Pausar</Button>
                                )}
                                <Button variant="outline" size="sm" className="h-6 px-2 text-[11px] text-destructive" disabled={duplicadaMutation.isPending}
                                  onClick={() => setConfirmarDup({ action: "close", externalId: p.externalId, titulo: p.titulo })}>Cerrar</Button>
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                  {preview.duplicados!.length > 30 && <li className="text-muted-foreground">… y {preview.duplicados!.length - 30} SKU más</li>}
                </ul>
              </div>
            )}

            {marketplace === "mercadolibre" && ((preview.sinSku ?? 0) > 0 || generarSku) ? (
              <div className="rounded-lg border border-border bg-secondary/20 p-3 space-y-2 text-xs">
                {(preview.sinSku ?? 0) > 0 && (
                  <>
                    <p className="font-semibold text-yellow-400">
                      {preview.sinSku} publicación(es) o variante(s) no tienen SKU y no se importarán.
                    </p>
                    <p className="text-muted-foreground">
                      Ponles un SKU en {canal} y se traerán en la próxima importación, o deja que Synkro les genere uno.
                    </p>
                    {(preview.sinSkuDetalle?.length ?? 0) > 0 && (
                      <ul className="space-y-0.5 max-h-32 overflow-y-auto">
                        {preview.sinSkuDetalle!.slice(0, 30).map((p) => (
                          <li key={p.externalId} className="flex items-start justify-between gap-2">
                            <span>
                              {p.titulo} <span className="text-muted-foreground">· {p.total > 1 ? `${p.sinSku} de ${p.total} variaciones` : "sin SKU"}</span>
                            </span>
                            {p.enlace && (
                              <a href={p.enlace} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-md border border-border px-2 py-0.5 text-[11px] text-foreground hover:border-primary/50">Abrir en {canal}</a>
                            )}
                          </li>
                        ))}
                        {preview.sinSkuDetalle!.length > 30 && <li className="text-muted-foreground">… y {preview.sinSkuDetalle!.length - 30} más</li>}
                      </ul>
                    )}
                  </>
                )}
                <label className="flex items-start gap-2 cursor-pointer">
                  <Checkbox
                    checked={generarSku}
                    disabled={previewMutation.isPending || importMutation.isPending}
                    onCheckedChange={(v) => {
                      const generar = v === true;
                      setGenerarSku(generar);
                      previewMutation.mutate({ id: accountId, generar });
                    }}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-medium">Que Synkro genere el SKU de lo que no lo tiene</span>
                    <span className="block text-muted-foreground">
                      El SKU se arma con el código de la publicación (y de la variación). Solo se guarda en Synkro: en {canal} no cambia nada.
                      {generarSku && (preview.skuGenerados ?? 0) > 0 && ` Se generarán ${preview.skuGenerados}.`}
                    </span>
                  </span>
                </label>
              </div>
            ) : (preview.sinSku ?? 0) > 0 ? (
              <p className="text-xs text-yellow-400">
                {preview.sinSku} publicación(es) o variante(s) no tienen SKU y no se importarán. Ponles un SKU en {canal} y
                se traerán en la próxima importación.
              </p>
            ) : null}

            {(preview.enOtraTienda ?? 0) > 0 && (
              <p className="text-xs text-yellow-400">
                {preview.enOtraTienda} publicación(es) tienen un SKU que ya existe en otra tienda tuya y no se importarán
                para no mezclar su stock.
              </p>
            )}

            {preview.incompleto && (
              <p className="text-xs text-yellow-400">
                {canal} tiene más publicaciones de las que se pueden leer de una vez. Se importará una parte;
                vuelve a ejecutar la importación para traer el resto.
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              Los productos nuevos se crean como borradores en el catálogo de la tienda. En los que ya existen solo se completa lo que esté
              vacío (descripción, marca, atributos, peso y medidas): se conserva lo que trajo el primer canal y lo que hayas editado.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {puedeCompletar && (
            <Button
              variant="outline"
              disabled={!preview || preview.yaEnCatalogo === 0 || completarMutation.isPending || importMutation.isPending}
              onClick={() => completarMutation.mutate()}
            >
              {completarMutation.isPending ? "Completando…" : "Solo completar datos"}
            </Button>
          )}
          <Button
            className="gradient-primary"
            disabled={!preview || preview.total === 0 || importMutation.isPending || completarMutation.isPending}
            onClick={() => importMutation.mutate()}
          >
            {importMutation.isPending
              ? "Importando…"
              : `Importar ${preview?.total ?? ""}${Object.keys(manuales).length > 0 ? ` y agrupar ${Object.keys(manuales).length} ${Object.keys(manuales).length === 1 ? "familia" : "familias"}` : ""}`.trim()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <AlertDialog open={!!confirmarDup} onOpenChange={(o) => { if (!o) setConfirmarDup(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmarDup?.action === "close" ? "¿Cerrar esta publicación repetida?" : "¿Pausar esta publicación repetida?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {confirmarDup?.titulo} ({confirmarDup?.externalId}). Es una publicación repetida: la principal de este SKU no se toca.
            {confirmarDup?.action === "close"
              ? " Cerrar es definitivo en Mercado Libre: no se puede volver a activar."
              : " Podrás reactivarla desde Mercado Libre cuando quieras."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => { if (confirmarDup) duplicadaMutation.mutate({ action: confirmarDup.action, externalId: confirmarDup.externalId }); setConfirmarDup(null); }}>
            {confirmarDup?.action === "close" ? "Cerrar publicación" : "Pausar publicación"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <ManualVariantsDialog
      familia={manual ? { ...manual, sugerencia: sugeridos[manual.parentSku] ?? manual.sugerencia } : null}
      guardado={manual ? manuales[manual.parentSku] ?? null : null}
      onClose={() => setManual(null)}
      // La estructura queda anotada para esta familia; los productos se crean y se agrupan al pulsar «Importar».
      onGuardar={(grupo) => setManuales((m) => ({ ...m, [grupo.parentSku]: grupo }))}
    />
    </>
  );
}
