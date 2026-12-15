import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Product, productsApi } from "@/lib/products-api";
import { syncApi, FalabellaPrepReport } from "@/lib/sync-api";
import { FalabellaBrandField } from "./FalabellaBrandField";
import { PrepareFalabellaDialog } from "./PrepareFalabellaDialog";
import { AccountChooser, CuentasPorCanal, useCuentasPorCanal } from "@/components/marketplaces/AccountChooser";
import { VariantCompatNotice } from "./VariantCompatNotice";
import { CorregirValorDeVariante } from "./CorregirValorDeVariante";
import { CategoriaDelGrupo } from "./CategoriaDelGrupo";
import { WooCategoryField } from "./WooCategoryField";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { AlertCircle, Check, ExternalLink, Loader2, Rocket, Sparkles } from "lucide-react";
import { VolverALaFicha } from "./VolverALaFicha";
import { CodigoDeBarrasIntercorp } from "./CodigoDeBarrasIntercorp";
import { toast } from "sonner";

// Canales donde Synkro publica por sí mismo. WooCommerce lo crea oculto y lo publica al terminar de cargar variaciones y fotos.
const PUBLISHABLE = [
  { id: "mercadolibre", name: "MercadoLibre", logo: "/mercadolibre.png" },
  { id: "falabella",    name: "Falabella",    logo: "/Falabella.png" },
  { id: "woocommerce",  name: "WooCommerce",  logo: "/woocomerce.png" },
  { id: "ripley",       name: "Ripley",       logo: "/Logo_Ripley_com.png" },
  { id: "intercorp",    name: "Intercorp",    logo: "/intercorp.png" },
];

interface PublishProductDialogProps {
  product: Product | null;
  onClose: () => void;
  /** Se abrió desde la ficha del producto: muestra la flecha para volver a ella. */
  desdeFicha?: boolean;
}

export function PublishProductDialog({ product, onClose, desdeFicha }: PublishProductDialogProps) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>(["mercadolibre"]);

  useEffect(() => {
    if (product) setSelected(["mercadolibre"]);
  }, [product]);

  const open = product !== null;

  // Mercado Libre: cuando no puede elegir la categoría solo, ofrece las recomendadas para que la persona elija.
  const [meliOpciones, setMeliOpciones] = useState<{ id: string; path: string }[] | null>(null);
  const [meliElegida, setMeliElegida] = useState<string | null>(null);
  useEffect(() => {
    setMeliOpciones(null);
    setMeliElegida(null);
  }, [product?.id]);

  // Cuando la tienda tiene varias cuentas del canal, la persona elige en cuáles publicar.
  const [cuentas, setCuentas] = useState<CuentasPorCanal>({});
  const cuentasDelCanal = useCuentasPorCanal(open);

  // ── Falabella: la IA deja el producto listo (categoría, marca, medidas, datos obligatorios) ──
  const [prep, setPrep] = useState<FalabellaPrepReport | null>(null);
  const [prepError, setPrepError] = useState<string | null>(null);
  const [editarFalabella, setEditarFalabella] = useState(false);
  const [version, setVersion] = useState(0);
  const preparar = useMutation({
    mutationFn: (connectionId: string | undefined) => syncApi.autoPrepareFalabella(product!.id, connectionId),
    onSuccess: (res) => {
      if (res.error || !res.data) {
        setPrepError(res.error ?? "No se pudo preparar el producto");
        return;
      }
      setPrepError(null);
      setPrep(res.data);
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: () => setPrepError("Error al conectar con el servidor"),
  });
  useEffect(() => {
    setPrep(null);
    setPrepError(null);
  }, [product?.id]);

  // ── Estado actual de sincronización del producto ───────────────────────────
  const { data: statusResult } = useQuery({
    queryKey: ["sync-status", product?.id],
    queryFn:  () => syncApi.getProductStatus(product!.id),
    enabled:  open,
    refetchInterval: open ? 5_000 : false, // la publicación es asíncrona
  });

  // ── Conexiones (para avisar si falta conectar la cuenta) ───────────────────
  const { data: connectionsResult } = useQuery({
    queryKey: ["sync-connections"],
    queryFn:  () => syncApi.getConnections(),
    enabled:  open,
    staleTime: 30_000,
  });

  const listings    = statusResult?.data?.listings ?? [];
  const connections = connectionsResult?.data ?? [];
  const missingPrice = product?.price == null;

  // Solo se ofrecen los canales conectados a esta tienda (o donde el producto ya está publicado).
  const visibles = PUBLISHABLE.filter((mp) => connections.some((c) => c.marketplace === mp.id && c.status === "active") || listings.some((l) => l.marketplace === mp.id));

  const listingFor = (marketplace: string) =>
    listings.find((l) => l.marketplace === marketplace);

  const isConnected = (marketplace: string) =>
    connections.some((c) => c.marketplace === marketplace && c.status === "active");

  // ── Publicar ───────────────────────────────────────────────────────────────
  // Lo que ya está publicado no se vuelve a enviar: Falabella rechazaría el SKU repetido.
  const estaEn = (mp: string, cuentaId: string, estado: string) =>
    listings.some((l) => l.marketplace === mp && l.connectionId === cuentaId && l.syncStatus === estado);
  // Un canal está publicado cuando lo está en todas sus cuentas activas.
  const publicados = new Set(
    PUBLISHABLE.map((p) => p.id).filter((mp) => (cuentasDelCanal[mp] ?? []).length > 0 && cuentasDelCanal[mp].every((c) => estaEn(mp, c.id, "published"))),
  );
  // Ripley pide su propia categoría y sus datos: el producto tiene que estar preparado (ficha → Ripley → Preparar) antes de publicar.
  const ripleyPreparado = !!String((product?.marketplaceIds as Record<string, unknown> | null | undefined)?.ripley_category_id ?? "").trim();
  // Intercorp: lo que se enviaría (categoría, UPC, marca, tiendas, atributos) y qué falta. Solo lee: no envía nada.
  const intercorpElegido = selected.includes("intercorp") && !publicados.has("intercorp");
  const intercorpActivas = cuentasDelCanal.intercorp ?? [];
  const cuentaIntercorp = intercorpActivas.length > 1 ? cuentas.intercorp?.[0] : intercorpActivas[0]?.id;
  const intercorpVista = useQuery({
    queryKey: ["intercorp-publish-preview", product?.id, cuentaIntercorp],
    queryFn: async () => {
      const res = await syncApi.intercorpPublishPreview(product!.id, cuentaIntercorp);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo revisar el envío a Intercorp");
      return res.data;
    },
    enabled: open && !!product && intercorpElegido && isConnected("intercorp"),
    retry: false,
  });
  const prepararIntercorp = useMutation({
    mutationFn: () => productsApi.prepareIntercorp(product!.id),
    onSuccess: (res) => {
      if (res.error || !res.data) { toast.error(res.error ?? "No se pudo preparar para Intercorp"); return; }
      toast.success(res.data.categoriaId ? "Listo: la IA eligió la categoría y los datos para Intercorp." : "La IA no encontró una categoría de Intercorp para este producto.");
      queryClient.invalidateQueries({ queryKey: ["intercorp-publish-preview", product?.id] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  // Ripley recibe un envío de catálogo y lo aprueba después: ya enviado, queda «pendiente de aprobación» y no se vuelve a enviar (crearía un duplicado).
  // Cada cuenta de Ripley (hasta 3) lleva su propio envío: haber enviado a una no impide enviar a otra.
  const enviosRipley = (product?.aiAttributes ?? {}) as { ripley_envio?: { connectionId?: string }; ripley_envios?: Record<string, unknown> };
  const enviadoARipley = (cuentaId?: string) => !!(cuentaId
    ? enviosRipley.ripley_envios?.[cuentaId] || (enviosRipley.ripley_envio && (!enviosRipley.ripley_envio.connectionId || enviosRipley.ripley_envio.connectionId === cuentaId))
    : enviosRipley.ripley_envio);
  const ripleyActivas = cuentasDelCanal.ripley ?? [];
  // La cuenta de Ripley que se está mirando: la única que hay o la primera marcada.
  const cuentaRipley = ripleyActivas.length > 1 ? cuentas.ripley?.[0] : ripleyActivas[0]?.id;
  const ripleyEnviadoLocal = enviadoARipley(cuentaRipley);
  // Lo que se enviaría (categoría, avisos y errores) o, si ya se envió, en qué quedó. Solo lee: no envía nada a Ripley.
  const ripleyVista = useQuery({
    queryKey: ["ripley-publish-preview-dialogo", product?.id, !!product?.alGrupo, cuentaRipley],
    queryFn: async () => {
      const res = await syncApi.ripleyPublishPreview(product!.id, !!product?.alGrupo, cuentaRipley);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo revisar el envío a Ripley");
      return res.data;
    },
    enabled: open && !!product && ripleyPreparado && isConnected("ripley") && !publicados.has("ripley") && (selected.includes("ripley") || ripleyEnviadoLocal),
    staleTime: 30_000,
    retry: false,
  });
  const ripleyYaEnviado = ripleyEnviadoLocal || !!ripleyVista.data?.bloqueo;
  // Con varias cuentas el bloqueo es por cuenta (más abajo); el canal entero solo se da por enviado cuando hay una sola.
  const ripleyBloqueado = ripleyYaEnviado && ripleyActivas.length <= 1;
  const ripleyElegido = selected.includes("ripley") && !publicados.has("ripley") && !ripleyBloqueado;

  // Qué se va a enviar: cada canal marcado, en las cuentas elegidas (o en la única que hay) que todavía no lo tienen.
  const objetivos = selected
    .filter((mp) => !publicados.has(mp))
    .flatMap((mp) => {
      const activas = cuentasDelCanal[mp] ?? [];
      const ids = activas.length > 1 ? (cuentas[mp] ?? []) : activas.map((c) => c.id);
      // Ripley: una cuenta a la que ya se envió (pendiente de aprobación) no recibe otro envío; las demás sí.
      return ids.filter((id) => !estaEn(mp, id, "published") && !(mp === "ripley" && (enviadoARipley(id) || (id === cuentaRipley && !!ripleyVista.data?.bloqueo)))).map((id) => ({ mp, id }));
    });
  const porPublicar = [...new Set(objetivos.map((o) => o.mp))];
  // Una cuenta que todavía procesa el envío anterior no recibe otro: se espera a que termine.
  const enviando = objetivos.length > 0 && objetivos.every((o) => estaEn(o.mp, o.id, "pending"));

  // Al publicarse un canal sale de la selección.
  useEffect(() => {
    const fuera = (id: string) => publicados.has(id) || (id === "ripley" && ripleyBloqueado);
    setSelected((prev) => (prev.some(fuera) ? prev.filter((id) => !fuera(id)) : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, ripleyBloqueado]);

  // Al abrir (o cargar las conexiones) se marca el primer canal conectado que aún no está publicado.
  useEffect(() => {
    setSelected((prev) => {
      const validos = prev.filter((id) => visibles.some((v) => v.id === id));
      return validos.length ? validos : visibles.filter((v) => !publicados.has(v.id) && !(v.id === "ripley" && ripleyBloqueado)).slice(0, 1).map((v) => v.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, connections.length]);

  const publishMutation = useMutation({
    // Una orden por cuenta elegida: así cada publicación va a la cuenta que la persona marcó.
    mutationFn: async () => {
      const errores: string[] = [];
      for (const o of objetivos.filter((x) => !estaEn(x.mp, x.id, "pending"))) {
        if (o.mp === "mercadolibre") {
          // Mercado Libre pasa por el lanzamiento: elige la categoría y completa sus atributos antes de publicar.
          const res = await syncApi.launchProduct(product!.id, [o.mp], { [o.mp]: [o.id] }, meliElegida ?? undefined);
          if (res.error || !res.data) {
            errores.push(res.error ?? "No se pudo publicar en Mercado Libre");
            continue;
          }
          const categoria = res.data.meliCategory;
          if (categoria && !categoria.id && categoria.options?.length) {
            // No pudo elegir la categoría sola: se muestran las recomendadas para que la persona elija.
            setMeliOpciones(categoria.options);
            setMeliElegida(null);
          } else {
            setMeliOpciones(null);
          }
          const canal = res.data.channels.find((c) => c.marketplace === o.mp);
          if (canal?.status === "error") errores.push(canal.message);
          continue;
        }
        if (o.mp === "intercorp") {
          // Intercorp no pasa por la cola: se crea directo (sube las fotos y crea el producto, que queda en revisión de Intercorp).
          const res = await syncApi.intercorpPublish(product!.id, o.id);
          if (res.error || !res.data) errores.push(res.error ?? "No se pudo enviar a Intercorp");
          else toast.success(res.data.mensaje);
          continue;
        }
        const res = await syncApi.publish(product!.id, [o.mp], { [o.mp]: o.id });
        if (res.error) errores.push(res.error);
      }
      return errores;
    },
    onSuccess: (errores) => {
      if (errores.length) {
        toast.error([...new Set(errores)].join(" · "));
        queryClient.invalidateQueries({ queryKey: ["sync-status", product?.id] });
        return;
      }
      toast.success("Publicación encolada — el estado se actualiza en unos segundos");
      queryClient.invalidateQueries({ queryKey: ["sync-status", product?.id] });
      queryClient.invalidateQueries({ queryKey: ["sync-listings"] });
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  // Cambiar datos de una ficha que ya está en Falabella (nombre, descripción, atributos…): primero la IA prepara y se
  // revisa en la ficha; solo después se envía. Lo que el canal ya tenía puede ser información precisa y no se pisa sin ver.
  const [regenerar, setRegenerar] = useState(false);
  const actualizarFalabella = useMutation({
    mutationFn: (enviar: boolean) => syncApi.updateFalabellaContent(product!.id, { regenerar: enviar ? false : regenerar, enviar }),
    onSuccess: (res, enviar) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? (enviar ? "No se pudo enviar la ficha a Falabella" : "No se pudo preparar la ficha"));
        return;
      }
      const a = res.data.report?.attributes;
      toast.success(`${res.data.message}${a ? ` Atributos con valor: ${a.filled} de ${a.total}.` : ""}`);
      setRegenerar(false);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product-sheet"] });
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );

  // Con varias tiendas WooCommerce, la categoría se elige para la primera marcada; con una sola, no hace falta indicarla.
  const wooActivas = cuentasDelCanal.woocommerce ?? [];
  const wooCuenta = wooActivas.length > 1 ? cuentas.woocommerce?.[0] : wooActivas[0]?.id;


  const falabellaElegido = selected.includes("falabella");
  // Publicado en alguna cuenta: se puede actualizar su ficha. Y aparte, ¿queda alguna cuenta elegida donde todavía no está?
  const falabellaPublicado = listings.some((l) => l.marketplace === "falabella" && l.syncStatus === "published");
  const cuentaFalabellaPorPublicar = statusResult ? objetivos.find((o) => o.mp === "falabella")?.id : undefined;

  // Al elegir Falabella se prepara el producto (y se vuelve a revisar si se editó algo).
  useEffect(() => {
    if (open && falabellaElegido && cuentaFalabellaPorPublicar && product) preparar.mutate(cuentaFalabellaPorPublicar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, falabellaElegido, cuentaFalabellaPorPublicar, product?.id, version]);

  const canPublish =
    objetivos.length > 0 &&
    !enviando &&
    !missingPrice &&
    porPublicar.every((mp) => isConnected(mp)) &&
    (!porPublicar.includes("falabella") || !!prep?.listo) &&
    (!porPublicar.includes("ripley") || ripleyPreparado) &&
    (!porPublicar.includes("intercorp") || !!intercorpVista.data?.puedeEnviar) &&
    !(porPublicar.includes("mercadolibre") && meliOpciones && !meliElegida) &&
    !publishMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          {desdeFicha && <VolverALaFicha onClick={onClose} />}
          <DialogTitle className="flex items-center gap-2">
            <Rocket className="w-5 h-5 text-primary" />
            Publicar en marketplaces
          </DialogTitle>
          <DialogDescription className="line-clamp-2 break-words">{product?.name}{product?.alGrupo ? ` · se publican las ${product.groupSummary?.variantCount} variantes` : ""}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {visibles.length === 0 && <p className="text-sm text-muted-foreground">Esta tienda todavía no tiene Mercado Libre, Falabella ni WooCommerce conectados. Conéctalos en Marketplaces para publicar.</p>}
          {visibles.map((mp) => {
            const listing   = listings.find((l) => l.marketplace === mp.id && l.syncStatus === "published") ?? listingFor(mp.id);
            const connected = isConnected(mp.id);
            const isSelected = selected.includes(mp.id);
            const isPublished = publicados.has(mp.id);
            const isEnviado = mp.id === "ripley" && ripleyBloqueado && !isPublished;

            return (
              <div
                key={mp.id}
                className={cn(
                  "flex items-center justify-between gap-3 p-3 rounded-xl border-2 transition-all min-w-0",
                  isPublished
                    ? "border-green-500/40 bg-green-500/5"
                    : isEnviado
                      ? "border-amber-500/40 bg-amber-500/5"
                      : isSelected
                      ? "border-primary bg-primary/10 cursor-pointer"
                      : "border-border bg-card hover:border-primary/50 cursor-pointer"
                )}
                onClick={() => !isPublished && !isEnviado && toggle(mp.id)}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-16 h-10 rounded-[8px] flex items-center justify-center bg-transparent dark:bg-[#EAEAEA] px-2 py-1 shrink-0 overflow-hidden">
                    <img src={mp.logo} alt={mp.name} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm">{mp.name}</p>
                    {isPublished && listing?.permalink ? (
                      <a
                        href={listing.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Ver publicación <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : !connected ? (
                      <p className="text-xs text-yellow-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Conecta tu cuenta en Marketplaces
                      </p>
                    ) : isEnviado ? (
                      <p className="text-xs text-amber-500 flex items-start gap-1 break-words">
                        <Loader2 className="w-3 h-3 animate-spin mt-0.5 shrink-0" />
                        <span>{ripleyVista.data?.bloqueo?.situacion === "procesado" ? "Enviado a Ripley. Ripley ya procesó el envío." : "Enviado a Ripley: pendiente de aprobación en el canal."}</span>
                      </p>
                    ) : listing?.syncStatus === "error" ? (
                      <p className="text-xs text-red-400 break-words line-clamp-3" title={listing.lastError}>
                        {listing.lastError || "Error al publicar"}
                      </p>
                    ) : mp.id === "woocommerce" && listing?.syncStatus === "paused" && !listing.pausedByUser ? (
                      <p className="text-xs text-green-500 break-words">
                        Creado como borrador: revísalo y publícalo en WordPress.{" "}
                        {listing.permalink && (
                          <a href={listing.permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline" onClick={(e) => e.stopPropagation()}>
                            Abrir en WordPress <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </p>
                    ) : listing?.syncStatus === "pending" ? (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin" /> Publicando…
                      </p>
                    ) : mp.id === "ripley" && !ripleyPreparado ? (
                      <p className="text-xs text-amber-500 break-words">Primero prepáralo para Ripley: abre la ficha → Ripley → Preparar (elige su categoría y datos).</p>
                    ) : mp.id === "ripley" ? (
                      <p className="text-xs text-muted-foreground break-words">Listo para enviar. Ripley lo revisa y lo aprueba antes de mostrarlo.</p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {(() => {
                          const cuentasDelMp = cuentasDelCanal[mp.id] ?? [];
                          const hechas = cuentasDelMp.filter((c) => estaEn(mp.id, c.id, "published")).length;
                          return hechas > 0 && cuentasDelMp.length > 1 ? `Publicado en ${hechas} de ${cuentasDelMp.length} cuentas: marca las que faltan.` : "Listo para publicar";
                        })()}
                      </p>
                    )}
                  </div>
                </div>

                {isPublished ? (
                  <Badge className="bg-green-500/10 text-green-400 border-green-500/30 text-[10px]">
                    Publicado
                  </Badge>
                ) : isEnviado ? (
                  <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-[10px] shrink-0">{ripleyVista.data?.bloqueo?.situacion === "procesado" ? "Enviado" : "Pendiente"}</Badge>
                ) : (
                  isSelected && (
                    <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 text-primary-foreground" />
                    </div>
                  )
                )}
              </div>
            );
          })}

          {meliOpciones && (
            <div className="rounded-xl border border-border p-3 space-y-2 min-w-0">
              <p className="text-sm font-medium">Categoría de Mercado Libre</p>
              <p className="text-xs text-muted-foreground">
                No se pudo elegir sola. Estas son las más cercanas a tu producto: marca la correcta y vuelve a pulsar Publicar.
              </p>
              <div className="space-y-1.5">
                {meliOpciones.map((op) => (
                  <label
                    key={op.id}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-2 text-xs cursor-pointer min-w-0",
                      meliElegida === op.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50",
                    )}
                  >
                    <input type="radio" name="meli-categoria" className="mt-0.5" checked={meliElegida === op.id} onChange={() => setMeliElegida(op.id)} />
                    <span className="break-words">{op.path}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <AccountChooser canales={selected.filter((mp) => !publicados.has(mp))} value={cuentas} onChange={setCuentas} />

          {/* Variantes del grupo sin categoría de Falabella o con categorías distintas */}
          {product?.group?.id && selected.includes("falabella") && <CategoriaDelGrupo groupId={product.group.id} />}

          {/* Una variante rechazada por un color o talla que el canal no tiene: corrección solo para ese valor, con la opción recomendada por la IA. */}
          {product && !product.alGrupo && ["mercadolibre", "falabella"]
            .filter((mp) => listings.some((l) => l.marketplace === mp && l.syncStatus === "error"))
            .map((mp) => (
              <CorregirValorDeVariante
                key={`${product.id}-${mp}`}
                productId={product.id}
                canal={mp}
                nombreDelCanal={PUBLISHABLE.find((p) => p.id === mp)?.name ?? mp}
                onApplied={() => {
                  if (porPublicar.includes(mp)) publishMutation.mutate();
                  else toast.success("Ajuste guardado. Marca el canal y pulsa Publicar para reenviar.");
                }}
              />
            ))}

          {/* WooCommerce: la categoría se elige sola entre las de la tienda; aquí se ve y se puede cambiar. */}
          {product && selected.includes("woocommerce") && !publicados.has("woocommerce") && isConnected("woocommerce") && (
            <WooCategoryField key={`${product.id}-${wooCuenta ?? "unica"}`} productId={product.id} connectionId={wooCuenta} />
          )}

          {/* Un producto con variantes: avisa, por canal, si caben en UNA publicación o se publicarán como productos separados. */}
          {product?.alGrupo && product.group?.id && (
            <VariantCompatNotice groupId={product.group.id} marketplaces={selected.filter((mp) => !publicados.has(mp))} />
          )}

          {/* Al cerrar, `product` pasa a null un render antes de que se limpie `prep`: sin esta guarda la pantalla quedaba en negro. */}
          {product && ripleyElegido && isConnected("ripley") && ripleyPreparado && (
            <div className="rounded-xl border border-border p-3 space-y-2 min-w-0">
              <p className="text-sm font-medium flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" /> Datos para Ripley</p>
              {ripleyVista.isLoading && <p className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Revisando lo que se enviaría…</p>}
              {ripleyVista.isError && <p className="text-xs text-amber-500 break-words">No se pudo revisar el envío a Ripley ahora. Puedes intentarlo igual o abrir la ficha → Ripley → Preparar.</p>}
              {ripleyVista.data && (
                <>
                  <p className="text-xs text-muted-foreground break-words">Categoría: <span className="text-foreground">{ripleyVista.data.categoria?.ruta ?? "sin categoría"}</span></p>
                  {ripleyVista.data.errores.map((e) => <p key={e} className="text-xs text-red-400 break-words">• {e}</p>)}
                  {ripleyVista.data.productos.flatMap((p) => p.errores.map((e) => `${p.sku}: ${e}`)).slice(0, 5).map((e) => <p key={e} className="text-xs text-red-400 break-words">• {e}</p>)}
                  {ripleyVista.data.yaEnRipley && ripleyVista.data.yaEnRipley.length > 0 && <p className="text-xs text-amber-500 break-words">Estos SKU ya existen en Ripley: {ripleyVista.data.yaEnRipley.map((x) => x.sku).join(", ")}.</p>}
                  {ripleyVista.data.bloqueo && <p className="text-xs text-amber-500 break-words">{ripleyVista.data.bloqueo.motivo}</p>}
                  {ripleyVista.data.puedeEnviar && !ripleyVista.data.bloqueo ? <p className="text-xs text-green-500">Listo para enviar. Ripley lo revisa y lo aprueba antes de mostrarlo.</p> : !ripleyVista.data.bloqueo && ripleyVista.data.errores.length === 0 && <p className="text-xs text-amber-500">Hay datos por corregir antes de enviar: ábrelo en la ficha → Ripley → Preparar.</p>}
                  {!ripleyVista.data.envioEncendido && <p className="text-xs text-amber-500">El envío a Ripley está apagado en el servidor.</p>}
                </>
              )}
            </div>
          )}

          {product && intercorpElegido && isConnected("intercorp") && (
            <div className="rounded-xl border border-border p-3 space-y-2 min-w-0">
              <p className="text-sm font-medium flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" /> Datos para Intercorp</p>
              {intercorpVista.isLoading && <p className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Revisando lo que se enviaría…</p>}
              {intercorpVista.isError && <p className="text-xs text-amber-500 break-words">{(intercorpVista.error as Error)?.message}</p>}
              {intercorpVista.data && (() => {
                const v = intercorpVista.data;
                const r = v.resumen;
                const sinCategoria = !r.categoria;
                return (
                  <>
                    <p className="text-xs break-words"><span className="text-muted-foreground">Título:</span> {r.nombre || "—"}</p>
                    <p className="text-xs break-words"><span className="text-muted-foreground">Categoría:</span> {r.categoria ?? "sin categoría"}</p>
                    <p className="text-xs break-words">
                      <span className="text-muted-foreground">Marca:</span> {r.marca ?? "—"} · <span className="text-muted-foreground">Fotos:</span> {r.fotos}
                    </p>
                    <CodigoDeBarrasIntercorp
                      productId={product.id}
                      upc={r.upc}
                      origen={r.upcOrigen ?? null}
                      usadoPor={r.upcUsadoPor ?? null}
                      onGuardado={() => intercorpVista.refetch()}
                    />
                    {r.tiendas.length > 0 && <p className="text-xs break-words"><span className="text-muted-foreground">Se vende en:</span> {r.tiendas.join(", ")}</p>}
                    {r.atributos.length > 0 && (
                      <details className="text-xs">
                        <summary className="cursor-pointer text-muted-foreground">Atributos ({r.atributos.length})</summary>
                        <ul className="mt-1 space-y-0.5">
                          {r.atributos.map((a) => <li key={a.nombre} className="break-words">{a.nombre}{a.obligatorio ? "*" : ""}: <span className="text-foreground">{a.valor}</span></li>)}
                        </ul>
                      </details>
                    )}
                    {/* El código repetido ya se avisa junto al campo. */}
                    {v.errores.filter((e) => !(r.upcUsadoPor && e.startsWith("El código de barras"))).map((e) => <p key={e} className="text-xs text-red-400 break-words">• {e}</p>)}
                    {v.avisos.map((e) => <p key={e} className="text-xs text-amber-500 break-words">• {e}</p>)}
                    {(sinCategoria || v.errores.some((e) => /atributo|categor/i.test(e))) && (
                      <Button size="sm" variant="outline" className="gap-1.5" disabled={prepararIntercorp.isPending} onClick={() => prepararIntercorp.mutate()}>
                        {prepararIntercorp.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        {sinCategoria ? "Preparar con IA (categoría y atributos)" : "Completar con IA"}
                      </Button>
                    )}
                    {v.puedeEnviar && <p className="text-xs text-green-500">Listo para enviar. Intercorp lo revisa y lo aprueba antes de mostrarlo en sus tiendas.</p>}
                    {!v.envioEncendido && <p className="text-xs text-amber-500">El envío a Intercorp está apagado en el servidor: por ahora solo se puede revisar.</p>}
                  </>
                );
              })()}
            </div>
          )}

          {product && falabellaElegido && cuentaFalabellaPorPublicar && (
            <div className="rounded-xl border border-border p-3 space-y-3 min-w-0">
              <p className="text-sm font-medium flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary" /> Datos para Falabella
              </p>

              {preparar.isPending && !prep ? (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> La IA está preparando categoría, marca y medidas…
                </p>
              ) : prepError ? (
                <p className="text-xs text-red-400 break-words">{prepError}</p>
              ) : prep ? (
                <>
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-muted-foreground">Categoría</p>
                    {prep.category ? (
                      <p className="text-sm break-words">
                        {prep.category.path}{" "}
                        {prep.category.auto && <Badge className="ml-1 bg-primary/10 text-primary text-[10px]">Elegida por la IA</Badge>}
                      </p>
                    ) : (
                      <p className="text-sm text-red-400">No se pudo elegir una categoría; elígela a mano.</p>
                    )}
                  </div>

                  <FalabellaBrandField
                    productId={product.id}
                    value={prep.brand.value}
                    onSaved={(brand) => setPrep((p) => (p ? { ...p, brand: { value: brand, replaced: false } } : p))}
                  />
                  {prep.brand.replaced && (
                    <p className="text-[11px] text-amber-500 break-words">
                      «{prep.brand.original}» no existe en Falabella: se usó GENERICO. Busca la marca correcta si quieres cambiarla.
                    </p>
                  )}

                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Medidas del paquete</p>
                    <p className="text-sm">
                      {prep.measures.width ?? "?"} × {prep.measures.length ?? "?"} × {prep.measures.height ?? "?"} cm · {prep.measures.weight ?? "?"} kg{" "}
                      {prep.measures.estimated && (
                        <Badge className="ml-1 bg-amber-500/15 text-amber-500 text-[10px]">Estimadas por la IA: revísalas</Badge>
                      )}
                    </p>
                  </div>

                  {prep.attributes && prep.attributes.total > 0 && (
                    <p className="text-[11px] text-muted-foreground">
                      Atributos de la categoría con valor: <b>{prep.attributes.filled}</b> de {prep.attributes.total} (más atributos = mejor calidad de la ficha).
                    </p>
                  )}

                  {prep.descriptionGenerated && (
                    <p className="text-[11px] text-muted-foreground break-words">
                      La IA redactó la descripción con el formato HTML estándar (con tus GIFs o las fotos del producto).
                    </p>
                  )}

                  {prep.descriptionFailed && (
                    <p className="text-[11px] text-amber-500 break-words">
                      La IA no pudo redactar la descripción HTML (se intentó dos veces). Se enviará el texto del producto; vuelve a pulsar «Preparar con IA» en unos minutos para generarla.
                    </p>
                  )}

                  {prep.estimatedAttributes.length > 0 && (
                    <p className="text-[11px] text-amber-500 break-words">
                      Datos estimados por la IA: {prep.estimatedAttributes.join(", ")}. Revísalos antes de publicar.
                    </p>
                  )}

                  {!prep.listo && prep.motivo && <p className="text-xs text-red-400 break-words">Todavía {prep.motivo}.</p>}

                  <Button variant="outline" size="sm" onClick={() => setEditarFalabella(true)}>
                    Revisar y editar los datos
                  </Button>
                </>
              ) : null}
            </div>
          )}

          {falabellaPublicado && (
            <div className="rounded-xl border border-border p-3 space-y-2 min-w-0">
              <p className="text-sm font-medium">Actualizar la ficha en Falabella</p>
              <p className="text-xs text-muted-foreground">
                1) La IA completa lo que falte y lo guarda en Synkro: <span className="font-medium">no se envía nada a Falabella</span>.
                2) Revisa el resultado en la Ficha del producto. 3) Cuando esté bien, envíalo a Falabella.
              </p>
              <label className="flex items-start gap-2 text-xs cursor-pointer">
                <input type="checkbox" className="mt-0.5" checked={regenerar} onChange={(e) => setRegenerar(e.target.checked)} />
                <span>Volver a redactar el nombre y la descripción con la IA (úsalo si cambiaste el texto del producto)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => actualizarFalabella.mutate(false)} disabled={actualizarFalabella.isPending}>
                  {actualizarFalabella.isPending && !actualizarFalabella.variables ? <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 mr-2" />}
                  Preparar con IA
                </Button>
                <Button size="sm" variant="outline" onClick={() => actualizarFalabella.mutate(true)} disabled={actualizarFalabella.isPending}>
                  {actualizarFalabella.isPending && actualizarFalabella.variables ? <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" /> : <Rocket className="w-3.5 h-3.5 mr-2" />}
                  Enviar a Falabella
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">«Enviar a Falabella» manda lo que el producto tiene ahora, sin usar la IA.</p>
            </div>
          )}

          {missingPrice && (
            <p className="text-xs text-yellow-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              El producto necesita un precio antes de publicarse. Edítalo primero.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          <Button onClick={() => publishMutation.mutate()} disabled={!canPublish}>
            {publishMutation.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Rocket className="w-4 h-4 mr-2" />
            )}
            {enviando ? "Publicando…" : porPublicar.length === 0 && publicados.size > 0 ? "Ya publicado" : "Publicar"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <PrepareFalabellaDialog
        product={
          product && prep
            ? ({
                ...product,
                packageWidth: prep.measures.width,
                packageLength: prep.measures.length,
                packageHeight: prep.measures.height,
                packageWeight: prep.measures.weight,
                marketplaceIds: { ...(product.marketplaceIds as any), ...(prep.category ? { falabella_category_id: prep.category.id } : {}) },
                aiAttributes: { ...((product.aiAttributes as any) || {}), brand: prep.brand.value },
              } as Product)
            : product
        }
        open={editarFalabella}
        onClose={() => {
          setEditarFalabella(false);
          setVersion((v) => v + 1); // se vuelve a validar con lo editado
        }}
      />
    </Dialog>
  );
}
