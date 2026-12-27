import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle, Check, Edit, FileWarning, ImagePlus, Info, Loader2, Save, Sparkles, X } from "lucide-react";
import { Product, productsApi } from "@/lib/products-api";
import { syncApi } from "@/lib/sync-api";
import { FotosDelProducto } from "./FotosDelProducto";
import { toast } from "sonner";
import { ACEPTAR_FOTOS, TEXTO_FORMATO_FOTOS, prepararFotos, resumenDeErrores } from "@/lib/fotos";
import { cn } from "@/lib/utils";
import { useFormDraft } from "@/contexts/FormDraftContext";

// ─── Constants ───────────────────────────────────────────────────────────────

const MARKETPLACE_OPTIONS: { id: string; name: string; logo: string; imgClass?: string }[] = [
  { id: "mercadolibre", name: "MercadoLibre", logo: "/mercadolibre.png" },
  { id: "amazon",       name: "Amazon",       logo: "/amazon.png", imgClass: "scale-[1.7]" },
  { id: "shopify",      name: "Shopify",      logo: "/shopify.png" },
  { id: "woocommerce",  name: "WooCommerce",  logo: "/woocomerce.png" },
  { id: "falabella",    name: "Falabella",    logo: "/Falabella.png" },
  { id: "ripley",       name: "Ripley",       logo: "/Logo_Ripley_com.png" },
  { id: "intercorp",    name: "Intercorp",    logo: "/intercorp.png" },
  { id: "juntoz",       name: "Juntoz",       logo: "/juntoz.png", imgClass: "scale-[1.8]" },
  { id: "yape",         name: "Yape",         logo: "/yape-logo-fondo-transparente.png" },
];

// ─── Props ────────────────────────────────────────────────────────────────────

interface ProductFormDialogProps {
  open: boolean;
  product?: Product;     // provided → edit mode; undefined → create mode
  onClose: () => void;
  onSuccess: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ProductFormDialog({
  open,
  product,
  onClose,
  onSuccess,
}: ProductFormDialogProps) {
  const isEdit = !!product;
  // Desde la fila de un grupo se edita lo común de todas las variantes: descripción, categoría, subcategoría y marketplaces.
  // El nombre, el SKU, el precio, el stock y las fotos son de cada variante y se editan eligiéndola.
  const grupoId = product?.alGrupo ? product.group?.id : undefined;
  const modoGrupo = !!grupoId;
  const nVariantes = product?.groupSummary?.variantCount ?? 0;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { setDirty } = useFormDraft();

  // Form state
  const [sku, setSku]                     = useState("");
  const [name, setName]                   = useState("");
  const [description, setDescription]     = useState("");
  const [category, setCategory]           = useState("");
  const [subCategory, setSubCategory]     = useState("");
  const [price, setPrice]                 = useState("");
  const [stock, setStock]                 = useState("");
  const [selectedMps, setSelectedMps]     = useState<string[]>([]);
  const [images, setImages]               = useState<File[]>([]);
  const [previews, setPreviews]           = useState<string[]>([]);
  const [isDragOver, setIsDragOver]       = useState(false);
  const [isSubmitting, setIsSubmitting]   = useState(false);
  const [closeWarning, setCloseWarning]   = useState(false);

  // Canales: solo los que la tienda tiene conectados. La categoría real de cada uno y las fotos se leen del producto.
  const conexiones = useQuery({ queryKey: ["sync-connections"], queryFn: () => syncApi.getConnections(), enabled: open, staleTime: 60_000 });
  const resumen = useQuery({
    queryKey: ["product-overview-form", product?.id],
    queryFn: () => productsApi.overview([product!.id]),
    enabled: open && isEdit && !modoGrupo,
  });
  const fresco = useQuery({
    queryKey: ["product-form-fresh", product?.id],
    queryFn: () => productsApi.findOne(product!.id),
    enabled: open && isEdit && !modoGrupo,
  });
  const canalesConectados = useMemo(() => {
    const activas = (conexiones.data?.data ?? []).filter((c) => c.status === "active");
    const porCanal = new Map<string, number>();
    for (const c of activas) porCanal.set(c.marketplace, (porCanal.get(c.marketplace) ?? 0) + 1);
    return porCanal;
  }, [conexiones.data]);
  const infoDelProducto = resumen.data?.data?.[product?.id ?? ""];
  const fotosActuales = (fresco.data?.data ?? product)?.images ?? [];

  // ── Reset form whenever the dialog opens or the target product changes ──────
  useEffect(() => {
    if (!open) return;
    if (product) {
      setSku(product.sku);
      setName(product.name);
      setDescription(product.description);
      setCategory(product.category ?? "");
      setSubCategory(product.subCategory ?? "");
      setPrice(product.price != null ? String(product.price) : "");
      setStock(product.stock != null ? String(product.stock) : "");
      setSelectedMps(product.targetMarketplaces ?? []);
    } else {
      setSku(""); setName(""); setDescription(""); setCategory("");
      setSubCategory(""); setPrice(""); setStock(""); setSelectedMps([]);
    }
    // Always reset image state for new session
    setImages([]);
    previews.forEach((u) => URL.revokeObjectURL(u));
    setPreviews([]);
  }, [open, product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Image helpers ─────────────────────────────────────────────────────────
  const addImages = useCallback(async (files: File[]) => {
    // Solo JPG; una foto más grande de lo permitido se ajusta sola.
    const { validas: valid, errores } = await prepararFotos(files);
    if (errores.length) toast.error(resumenDeErrores(errores));
    if (!valid.length) return;
    setImages((prev) => [...prev, ...valid]);
    valid.forEach((f) => {
      const url = URL.createObjectURL(f);
      setPreviews((prev) => [...prev, url]);
    });
  }, []);

  const removeImage = (index: number) => {
    setPreviews((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    addImages(Array.from(e.dataTransfer.files));
  };

  // ── Marketplace toggle ────────────────────────────────────────────────────
  const toggleMp = (id: string) =>
    setSelectedMps((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (modoGrupo ? !description.trim() : !name.trim() || !description.trim()) {
      toast.error(modoGrupo ? "La descripción es obligatoria" : "Nombre y descripción son obligatorios");
      return;
    }
    if (!isEdit && !sku.trim()) {
      toast.error("El SKU es obligatorio");
      return;
    }
    if (!isEdit && images.length === 0) {
      toast.error("Sube al menos una imagen del producto");
      return;
    }

    setIsSubmitting(true);
    try {
      if (modoGrupo && grupoId && product) {
        // Solo lo que cambió: así no se pisa lo que una variante tenía distinto y no se tocó.
        const cambios: { description?: string; category?: string; subCategory?: string; targetMarketplaces?: string[] } = {};
        if (description.trim() !== (product.description ?? "").trim()) cambios.description = description.trim();
        if (category.trim() !== (product.category ?? "").trim() && category.trim()) cambios.category = category.trim();
        if (subCategory.trim() !== (product.subCategory ?? "").trim() && subCategory.trim()) cambios.subCategory = subCategory.trim();
        if (JSON.stringify([...selectedMps].sort()) !== JSON.stringify([...(product.targetMarketplaces ?? [])].sort()) && selectedMps.length) cambios.targetMarketplaces = selectedMps;
        if (!Object.keys(cambios).length) { toast.info("No hay cambios que guardar."); return; }
        const resp = await productsApi.updateGroup(grupoId, cambios);
        if (resp.error) { toast.error(resp.error); return; }
        toast.success(`Guardado en las ${resp.data?.variantes ?? nVariantes} variantes`);
      } else if (isEdit && product) {
        const resp = await productsApi.update(product.id, {
          name:               name.trim() || undefined,
          description:        description.trim() || undefined,
          category:           category.trim() || undefined,
          subCategory:        subCategory.trim() || undefined,
          price:              price ? parseFloat(price) : undefined,
          stock:              stock ? parseInt(stock, 10) : undefined,
          targetMarketplaces: selectedMps.length ? selectedMps : undefined,
        });
        if (resp.error) { toast.error(resp.error); return; }
        toast.success("Producto actualizado correctamente");
      } else {
        const dto = {
          sku:                sku.trim(),
          name:               name.trim(),
          description:        description.trim(),
          category:           category.trim() || undefined,
          subCategory:        subCategory.trim() || undefined,
          price:              price ? parseFloat(price) : undefined,
          stock:              stock ? parseInt(stock, 10) : undefined,
          targetMarketplaces: selectedMps.length ? selectedMps : undefined,
        };
        const resp = await productsApi.createWithAIAndFiles(dto, images);
        if (resp.error) { toast.error(resp.error); return; }
        toast.success("Producto creado con IA exitosamente ✨");
      }
      onSuccess();
      onClose();
    } catch {
      toast.error("Error al conectar con el servidor");
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Qué falta para poder enviar.
   *
   * Antes el botón simplemente se quedaba apagado y no decía por qué: la
   * zona de imágenes está al final del formulario, así que quien rellenaba
   * lo visible daba por hecho que el botón estaba roto.
   */
  const faltantes: string[] = [];
  if (name.trim() === "" && !modoGrupo) faltantes.push("el nombre");
  if (description.trim() === "") faltantes.push("la descripción");
  if (!isEdit && sku.trim() === "") faltantes.push("el SKU");
  if (!isEdit && images.length === 0) faltantes.push("al menos una imagen");

  const canSubmit = !isSubmitting && faltantes.length === 0;

  // Solo los canales conectados (más los que el producto ya tenía marcados, para poder quitarlos).
  const canalesVisibles = MARKETPLACE_OPTIONS.filter((mp) => canalesConectados.has(mp.id) || selectedMps.includes(mp.id));

  // ── Dirty detection ───────────────────────────────────────────────────────
  const formIsDirty = isEdit
    ? name !== (product?.name ?? "") ||
      description !== (product?.description ?? "") ||
      category !== (product?.category ?? "") ||
      subCategory !== (product?.subCategory ?? "") ||
      price !== (product?.price != null ? String(product.price) : "") ||
      stock !== (product?.stock != null ? String(product.stock) : "") ||
      JSON.stringify([...selectedMps].sort()) !==
        JSON.stringify([...(product?.targetMarketplaces ?? [])].sort())
    : sku.trim() !== "" ||
      name.trim() !== "" ||
      description.trim() !== "" ||
      category.trim() !== "" ||
      subCategory.trim() !== "" ||
      price !== "" ||
      stock !== "" ||
      selectedMps.length > 0 ||
      images.length > 0;

  // Register dirty state in context (so navigation guard can detect it)
  useEffect(() => {
    setDirty("products", open && formIsDirty);
    return () => setDirty("products", false); // clear on unmount
  }, [open, formIsDirty, setDirty]);

  // ── Close handling (with unsaved-changes guard) ───────────────────────────
  const handleCloseAttempt = () => {
    if (isSubmitting) return;
    if (formIsDirty) {
      setCloseWarning(true);
      return;
    }
    onClose();
  };

  const handleDiscardAndClose = () => {
    setCloseWarning(false);
    setDirty("products", false);
    onClose();
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
    <Dialog open={open} onOpenChange={(o) => !o && handleCloseAttempt()}>
      <DialogContent className="glass max-w-2xl max-h-[92vh] flex flex-col p-0 gap-0">
        {/* ── Header ───────────────────────────────────────────────────────── */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                isEdit ? "bg-primary/10" : "gradient-primary glow-primary"
              )}
            >
              {isEdit ? (
                <Edit className="w-5 h-5 text-primary" />
              ) : (
                <Sparkles className="w-5 h-5 text-primary-foreground" />
              )}

            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base">
                {modoGrupo ? "Editar información general" : isEdit ? "Editar Producto" : "Crear Producto con IA"}
              </DialogTitle>
              {modoGrupo ? (
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 break-words">
                  {product?.name} · {nVariantes} variantes. Lo que cambies aquí se aplica a todas.
                </p>
              ) : isEdit && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  SKU:{" "}
                  <code className="font-mono bg-secondary px-1.5 py-0.5 rounded">
                    {product?.sku}
                  </code>
                </p>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* ── Scrollable body ───────────────────────────────────────────────── */}
        {/*
          Zona desplazable del formulario.

          Lleva DOS límites a propósito. `flex-1 min-h-0` es lo correcto en
          teoría —un hijo flexible no puede encogerse por debajo de su
          contenido sin min-h-0—, pero por sí solo no bastó en el navegador
          real. El `max-h` explícito no depende de cómo el navegador resuelva
          la altura del contenedor: reserva sitio para la cabecera y el pie y
          obliga a que lo demás se desplace, pase lo que pase.

          Es un div normal y no un ScrollArea de la librería porque este
          muestra la barra nativa del sistema: se ve, se agarra con el ratón y
          no depende de que el componente calcule bien su altura interna.
        */}
        <div className="flex-1 min-h-0 max-h-[calc(92vh-11rem)] overflow-y-auto px-6">
          <div className="space-y-5 py-5">
            <p className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-2.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                <span className="font-medium text-foreground">Información base del producto.</span> La IA parte de estos datos y de las fotos para redactar el título,
                la descripción y la ficha de cada canal. Cuanto más claros y completos, mejor le salen.
              </span>
            </p>
            {/* Name (de cada variante: en el modo grupo no se edita aquí) */}
            {!modoGrupo && (
            <div className="space-y-2">
              <Label htmlFor="pf-name">
                Nombre <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pf-name"
                placeholder="Nombre del producto"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-secondary/50 border-border h-11"
              />
            </div>
            )}
            {modoGrupo && (
              <p className="text-xs rounded-lg border border-primary/30 bg-primary/5 p-2.5 text-muted-foreground">
                <span className="font-medium text-foreground">Editas lo común de las {nVariantes} variantes.</span> Se aplica solo lo que cambies.
                El nombre, el precio, el stock y las fotos son de cada variante: se editan eligiéndola en el botón de editar. El contenido que se envía a los canales
                (título, HTML, atributos) se edita en la Ficha, en «Todas las variantes».
              </p>
            )}

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="pf-description">
                Descripción <span className="text-destructive">*</span>
                {!isEdit && (
                  <span className="text-xs text-muted-foreground font-normal ml-2">
                    La IA la usará para generar contenido optimizado
                  </span>
                )}
              </Label>
              <Textarea
                id="pf-description"
                placeholder="Describe el producto: características, especificaciones, usos..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="bg-secondary/50 border-border resize-none min-h-[100px]"
              />
            </div>

            {/* Tipo de producto: clasificación propia de Synkro; ayuda a la IA. NO es la categoría de los canales. */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pf-category">Tipo de producto <span className="font-normal text-muted-foreground">(ayuda a la IA)</span></Label>
                <Input
                  id="pf-category"
                  placeholder="Ej: Figuras de colección"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="bg-secondary/50 border-border h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pf-subcategory">Subtipo <span className="font-normal text-muted-foreground">(opcional)</span></Label>
                <Input
                  id="pf-subcategory"
                  placeholder="Ej: Spy x Family"
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  className="bg-secondary/50 border-border h-11"
                />
              </div>
            </div>

            <p className="-mt-2 text-xs text-muted-foreground">
              Es una clasificación propia de Synkro (para filtros, reportes y como pista para la IA). No es la categoría de los canales: esa se elige al preparar cada canal.
            </p>

            {isEdit && !modoGrupo && (
              <div className="space-y-1.5 rounded-lg border border-border p-3">
                <Label className="text-sm">Categoría en cada canal</Label>
                {resumen.isLoading && <p className="text-xs text-muted-foreground">Cargando…</p>}
                {infoDelProducto && (() => {
                  const c = infoDelProducto.categories;
                  const filas = [
                    ["Falabella", c.falabella ? (c.falabella.path ?? `ID ${c.falabella.id}`) : null, canalesConectados.has("falabella")],
                    ["Mercado Libre", c.mercadolibre ? `ID ${c.mercadolibre.id}` : null, canalesConectados.has("mercadolibre")],
                    ["Ripley", c.ripley ? (c.ripley.path ?? `ID ${c.ripley.id}`) : null, canalesConectados.has("ripley")],
                    ["WooCommerce", c.woocommerce ? (c.woocommerce.path ?? `ID ${c.woocommerce.id}`) : null, canalesConectados.has("woocommerce")],
                  ].filter(([, valor, conectado]) => valor || conectado) as [string, string | null, boolean][];
                  if (!filas.length) return <p className="text-xs text-muted-foreground">Todavía no tiene categoría en ningún canal. Se asigna al preparar o publicar en cada canal.</p>;
                  return (
                    <ul className="space-y-0.5 text-xs">
                      {filas.map(([canal, valor]) => (
                        <li key={canal} className="flex gap-1.5">
                          <span className="w-24 shrink-0 text-muted-foreground">{canal}</span>
                          <span className={cn("min-w-0 break-words", !valor && "text-muted-foreground")}>{valor ?? "Aún sin categoría (se asigna al preparar o publicar)"}</span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
                <p className="text-[11px] text-muted-foreground">Solo lectura: se cambia desde Publicar › Preparar para cada canal.</p>
              </div>
            )}

            {!modoGrupo && <Separator />}

            {/* SKU + Price + Stock (propios de cada variante) */}
            {!modoGrupo && (
            <div className={cn("grid gap-4", isEdit ? "grid-cols-2" : "grid-cols-3")}>
              {!isEdit && (
                <div className="space-y-2">
                  <Label htmlFor="pf-sku">
                    SKU <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="pf-sku"
                    placeholder="Ej: PROD-001"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="bg-secondary/50 border-border h-11"
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="pf-price">Precio</Label>
                <Input
                  id="pf-price"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="bg-secondary/50 border-border h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pf-stock">Stock</Label>
                <Input
                  id="pf-stock"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="bg-secondary/50 border-border h-11"
                />
              </div>
            </div>
            )}

            <Separator />

            {/* Marketplaces */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Marketplaces destino</Label>
              {conexiones.isLoading ? (
                <p className="text-xs text-muted-foreground">Buscando los canales conectados…</p>
              ) : canalesVisibles.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  Esta tienda todavía no tiene canales conectados. Conéctalos en Marketplaces › Canales.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Solo aparecen los canales que tienes conectados. Es dónde quieres publicar este producto.</p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {canalesVisibles.map((mp) => {
                  const sel = selectedMps.includes(mp.id);
                  return (
                    <button
                      key={mp.id}
                      type="button"
                      onClick={() => toggleMp(mp.id)}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs transition-all duration-150",
                        sel
                          ? "border-primary bg-primary text-primary-foreground font-semibold shadow-sm"
                          : "border-border bg-background text-foreground hover:border-primary"
                      )}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded bg-white p-0.5"><img src={mp.logo} alt="" className={cn("h-full w-full object-contain", mp.imgClass)} /></span>
                      <span className="truncate">{mp.name}{!canalesConectados.has(mp.id) && <span className="font-normal opacity-70"> (sin cuenta)</span>}</span>{sel && <Check className="ml-auto h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Images: create mode ────────────────────────────────────── */}
            {!isEdit && (
              <>
                <Separator />
                <div className="space-y-3">
                  <Label>
                    Imágenes <span className="text-destructive">*</span>
                  </Label>

                  {/* Drop zone */}
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      "border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer select-none",
                      isDragOver
                        ? "border-primary bg-primary/10 scale-[1.01]"
                        : "border-border hover:border-primary/50 hover:bg-secondary/20"
                    )}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ACEPTAR_FOTOS}
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        addImages(Array.from(e.target.files ?? []));
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                    />
                    <ImagePlus
                      className={cn(
                        "w-7 h-7 mx-auto mb-2 transition-colors",
                        isDragOver ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <p className="text-sm font-medium">
                      {isDragOver ? "Suéltala aquí" : "Arrastra o haz clic para subir imágenes"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {TEXTO_FORMATO_FOTOS} · varias fotos
                    </p>
                  </div>

                  {/* Previews */}
                  {previews.length > 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {previews.map((src, i) => (
                        <div
                          key={i}
                          className="relative group aspect-square rounded-lg overflow-hidden border border-border bg-secondary/50"
                        >
                          <img
                            src={src}
                            alt={`Vista previa ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-background/80 border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive hover:border-destructive hover:text-destructive-foreground"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ── Images: edit mode: se pueden añadir, quitar y ordenar; la primera es la principal ───── */}
            {isEdit && !modoGrupo && product && (
              <>
                <Separator />
                <FotosDelProducto
                  productId={product.id}
                  nombre={product.name}
                  fotos={fotosActuales.map((i) => i.url)}
                  canales={[...new Set((infoDelProducto?.channels ?? []).map((c) => c.marketplace).filter((m) => ["falabella", "mercadolibre", "woocommerce", "ripley"].includes(m)))]}
                  bloqueado={formIsDirty}
                  onDone={() => { void fresco.refetch(); void resumen.refetch(); onSuccess(); }}
                />
              </>
            )}
          </div>
        </div>

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        <DialogFooter className="px-6 py-4 border-t border-border shrink-0 sm:justify-between gap-3">
          {faltantes.length > 0 ? (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 order-last sm:order-first">
              <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                Falta {faltantes.join(", ").replace(/,([^,]*)$/, " y$1")} para continuar.
              </span>
            </p>
          ) : (
            <span />
          )}

          <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={handleCloseAttempt}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            id="product-form-submit-btn"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="gradient-primary glow-primary font-semibold min-w-[160px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {isEdit ? "Guardando..." : "Creando con IA..."}
              </>
            ) : isEdit ? (
              <>
                <Save className="w-4 h-4 mr-2" />
                Guardar cambios
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Crear con IA
              </>
            )}
          </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Close confirmation (unsaved changes) ──────────────────────────── */}
    <AlertDialog open={closeWarning} onOpenChange={(o) => !o && setCloseWarning(false)}>
      <AlertDialogContent className="glass max-w-sm">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
              <FileWarning className="w-5 h-5 text-amber-500" />
            </div>
            <AlertDialogTitle>¿Cerrar sin guardar?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="leading-relaxed">
            Tienes datos ingresados en el formulario que se perderán si cierras.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel onClick={() => setCloseWarning(false)} className="border-border">
            Seguir editando
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDiscardAndClose}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Descartar datos
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
