import { useEffect, useState } from "react";
import { useStores } from "@/contexts/StoreContext";
import { useDestinoPendiente } from "@/lib/aviso-destino";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productsApi, Product, ProductsQueryParams } from "@/lib/products-api";
import { syncApi } from "@/lib/sync-api";
import { ProductsToolbar } from "./ProductsToolbar";
import { ProductsTable } from "./ProductsTable";
import { ProductsGrid } from "./ProductsGrid";
import { PanelDeIa } from "./PanelDeIa";
import { BarraDeSeleccion } from "./BarraDeSeleccion";
import { FotosConIaDialog } from "./fotos-ia/FotosConIaDialog";
import { leerVista, recordarVista, TAMANOS, tamanoAlCambiar, type Vista } from "@/lib/cuadricula-logic";
import { ProductsPagination } from "./ProductsPagination";
import { EstadoFiltro, ProductsSummaryBar } from "./ProductsSummaryBar";
import { ProductFormDialog } from "./ProductFormDialog";
import { CrearComboDialog } from "./combos/CrearComboDialog";
import { FechasComercialesDialog } from "./fechas/FechasComercialesDialog";
import { MAX_PRODUCTOS } from "@/lib/combos-logic";
import { NewProductDialog } from "./NewProductDialog";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { RegenerateAIDialog } from "./RegenerateAIDialog";
import { PublishProductDialog } from "./PublishProductDialog";
import { ProductSheetDialog } from "./ProductSheetDialog";
import { PrepareFalabellaDialog } from "./PrepareFalabellaDialog";
import { PrepareRipleyDialog } from "./PrepareRipleyDialog";
import { DescuentoGeneralDialog } from "@/components/marketplaces/DescuentoGeneralDialog";
import { MAX_REGENERACION, RegeneracionMasivaDialog } from "./RegeneracionMasivaDialog";
import { MejorarFichasDialog } from "./mejoras/MejorarFichasDialog";
import { OptimizacionBanner } from "./mejoras/OptimizacionBanner";
import { OptimizacionContext } from "./mejoras/OptimizacionCell";
import { useMejoras } from "./mejoras/useMejoras";
import { PublicacionMasivaDialog } from "./PublicacionMasivaDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ImagePlus, Loader2, Sparkles, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";

export function ProductsModule() {
  const queryClient = useQueryClient();
  const { activeStore, can } = useStores();
  const storeId = activeStore?.id ?? "";

  // ── Filter state ──────────────────────────────────────────────────────────
  const [page, setPage]             = useState(1);
  const [vista, setVista]           = useState<Vista>(leerVista);
  const [pageSize, setPageSize]     = useState(TAMANOS[vista][0]);
  const [search, setSearch]         = useState("");
  const [marketplace, setMarketplace] = useState("");
  const [inStock, setInStock]       = useState(false);
  const [estado, setEstado]         = useState<EstadoFiltro>("");

  // ── Dialog state ──────────────────────────────────────────────────────────
  const [formOpen, setFormOpen]       = useState(false);
  const [formProduct, setFormProduct] = useState<Product | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [regenTarget, setRegenTarget]   = useState<Product | null>(null);
  const [publishTarget, setPublishTarget] = useState<Product | null>(null);
  const [sheetTarget, setSheetTarget] = useState<Product | null>(null);
  // La ficha se oculta (sin cerrarse) mientras se abre Preparar o Publicar desde ella; al cerrarlos vuelve tal como estaba.
  const [sheetOculta, setSheetOculta] = useState(false);
  const volverALaFicha = () => {
    if (!sheetOculta) return;
    setSheetOculta(false);
    queryClient.invalidateQueries({ queryKey: ["product-sheet"] });
  };

  // Clic en un aviso de la campana: abre la ficha del producto.
  useDestinoPendiente("products", async ({ productId }) => {
    const res = await productsApi.findOne(productId);
    if (res.error || !res.data) toast.error("No se encontró ese producto: quizá ya no existe o no tienes acceso.");
    else setSheetTarget(res.data);
  });
  const [falabellaTarget, setFalabellaTarget] = useState<Product | null>(null);
  const [ripleyTarget, setRipleyTarget] = useState<Product | null>(null);
  const [descuentoOpen, setDescuentoOpen] = useState(false);
  // Selección para acciones en lote: por id de la fila (un grupo de variantes cuenta como una fila). Se conserva al cambiar de página.
  const [seleccionados, setSeleccionados] = useState<Map<string, Product>>(new Map());
  const [regenOpen, setRegenOpen] = useState(false);
  const [publicarOpen, setPublicarOpen] = useState(false);
  const [eliminarVariosOpen, setEliminarVariosOpen] = useState(false);
  const [loteActivo, setLoteActivo] = useState<string | null>(null);
  // Qué le falta a la selección en cada cuenta conectada: decide si «Publicar en canales» se habilita.
  const idsSeleccionados = [...seleccionados.keys()];
  const vistaPublicar = useQuery({
    queryKey: ["publicacion-masiva-vista", storeId, [...idsSeleccionados].sort().join(",")],
    queryFn: async () => {
      const res = await syncApi.bulkPublishPreview(idsSeleccionados);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo revisar la selección");
      return res.data;
    },
    enabled: !!storeId && idsSeleccionados.length > 0 && can("canales.publicar"),
    staleTime: 15_000,
    retry: false,
  });
  const faltaPublicar = (vistaPublicar.data?.cuentas ?? []).some((c) => c.soportada && c.faltan > 0);
  const alternarSeleccion = (p: Product) =>
    setSeleccionados((prev) => {
      const n = new Map(prev);
      if (n.has(p.id)) n.delete(p.id);
      else if (n.size >= MAX_REGENERACION) toast.warning(`Máximo ${MAX_REGENERACION} productos por tanda.`);
      else n.set(p.id, p);
      return n;
    });

  // ── Query ─────────────────────────────────────────────────────────────────
  const filters: ProductsQueryParams = {
    page,
    limit: pageSize,
    search:      search || undefined,
    marketplace: marketplace || undefined,
    inStock:     inStock || undefined,
    estado:      estado || undefined,
    sortBy:      "createdAt",
    order:       "desc",
  };

  const { data: queryResult, isLoading, isError } = useQuery({
    queryKey: ["products", storeId, filters],
    queryFn:  () => productsApi.findAll(filters),
    staleTime: 30_000,
  });

  const paginatedData = queryResult?.data;         // PaginatedProducts
  const products      = paginatedData?.data ?? [];
  // La paginación viene en `meta`; sin leerla, la lista parecía tener una sola página y no se mostraban los controles.
  const totalPages    = paginatedData?.meta?.totalPages ?? paginatedData?.totalPages ?? 1;
  const total         = paginatedData?.meta?.total ?? paginatedData?.total ?? products.length;

  // Lo que no viene en la lista: categoría real, estado de cada canal y qué falta (una consulta por página).
  // Un grupo de variantes es una fila, pero su estado se calcula con todas sus variantes.
  const ids = [...new Set(products.flatMap((p) => [p.id, ...(p.groupSummary?.variantIds ?? [])]))];
  // Para el descuento: un grupo cuenta con todas sus variantes (cada una es un producto con su precio).
  // El descuento va a lo seleccionado; si no hay selección, a lo que se ve en la lista (con su búsqueda o filtro).
  const filasDelDescuento = seleccionados.size > 0 ? [...seleccionados.values()] : products;
  const idsDelDescuento = [...new Set(filasDelDescuento.flatMap((p) => (p.groupSummary?.variantIds?.length ? p.groupSummary.variantIds : [p.id])))];
  const resumenDelDescuento = seleccionados.size > 0
    ? `${seleccionados.size} producto(s) seleccionado(s)${idsDelDescuento.length !== seleccionados.size ? ` (${idsDelDescuento.length} con sus variantes)` : ""}`
    : `Ningún producto seleccionado: se aplicará a los ${products.length} de esta página${idsDelDescuento.length !== products.length ? ` (${idsDelDescuento.length} con sus variantes)` : ""}${search ? ` · búsqueda «${search}»` : ""}`;
  const { data: completo, isLoading: cargandoCompleto } = useQuery({
    // Bajo «products»: todo lo que refresca la lista (eliminar, crear, editar, publicar, importar…) refresca también esto.
    queryKey: ["products", "overview", storeId, ids],
    queryFn: () => productsApi.overview(ids),
    enabled: ids.length > 0,
    staleTime: 30_000,
  });
  // La completa a veces espera a Falabella unos 10 s: mientras tanto, los canales se muestran con la rápida.
  const { data: rapido, isLoading: cargandoRapido } = useQuery({
    queryKey: ["products", "overview-rapido", storeId, ids],
    queryFn: () => productsApi.overview(ids, true),
    enabled: ids.length > 0 && cargandoCompleto,
    staleTime: 30_000,
  });
  const overviewResult = completo?.data ? completo : rapido;
  const overviewLoading = !overviewResult?.data && (cargandoCompleto || cargandoRapido);
  const { data: summaryResult } = useQuery({
    queryKey: ["products", "summary", storeId],
    queryFn: () => productsApi.summary(),
    staleTime: 30_000,
  });

  const mejoras = useMejoras(storeId, ids, can("productos.editar"));

  // Al cambiar de tienda se empieza desde la primera página, sin filtros de la anterior.
  useEffect(() => {
    setPage(1);
    setEstado("");
    setSearch("");
    setMarketplace("");
    setSeleccionados(new Map());
    setLoteActivo(null);
  }, [storeId]);
  // Después de lo anterior: si además se cambió de tienda, el filtro pedido es el que queda.
  useDestinoPendiente("productsFilter", (f) => { setPage(1); setSearch(""); setMarketplace(""); setEstado(f.estado); });

  // ── Delete mutation ───────────────────────────────────────────────────────
  const deleteMutation = useMutation({
    // apiRequest no lanza en un error del servidor: lo devuelve; sin esto se avisaba «eliminado» aunque no se hubiera borrado.
    mutationFn: async (p: Product) => {
      // Desde la fila de un grupo se eliminan todas sus variantes.
      const ids = p.alGrupo ? (p.groupSummary?.variantIds ?? [p.id]) : [p.id];
      for (const id of ids) {
        const res = await productsApi.remove(id);
        if (res.error) throw new Error(res.error);
      }
      return ids.length;
    },
    onSuccess: (n) => {
      toast.success(n > 1 ? `Producto eliminado con sus ${n} variantes` : "Producto eliminado");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setDeleteTarget(null);
    },
    onError: (error: Error) => toast.error(error.message || "Error al eliminar el producto"),
  });

  // ── Eliminar varios (los seleccionados; un grupo se elimina con todas sus variantes) ──
  const idsAEliminar = [...new Set([...seleccionados.values()].flatMap((p) => (p.alGrupo ? (p.groupSummary?.variantIds ?? [p.id]) : [p.id])))];
  const eliminarVarios = useMutation({
    mutationFn: async () => {
      // El servidor acepta hasta 200 por petición: una selección con grupos grandes se manda en tandas.
      const total = { eliminados: 0, omitidos: [] as { id: string; motivo: string }[] };
      for (let i = 0; i < idsAEliminar.length; i += 200) {
        const res = await productsApi.removeMany(idsAEliminar.slice(i, i + 200));
        if (res.error || !res.data) throw new Error(res.error ?? "No se pudieron eliminar los productos");
        total.eliminados += res.data.eliminados;
        total.omitidos.push(...res.data.omitidos);
      }
      return total;
    },
    onSuccess: (r) => {
      if (r.eliminados) toast.success(`${r.eliminados} producto(s) eliminados`);
      if (r.omitidos.length) toast.error(`${r.omitidos.length} no se pudieron eliminar: ${r.omitidos[0].motivo}`);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setSeleccionados(new Map());
      setEliminarVariosOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // ── Helpers ───────────────────────────────────────────────────────────────
  const handleSearchChange = (v: string) => { setSearch(v); setPage(1); };
  const handleMarketplaceChange = (v: string) => { setMarketplace(v); setPage(1); };
  const handlePageSizeChange = (n: number) => { setPageSize(n); setPage(1); };
  const cambiarVista = (v: Vista) => { if (v === vista) return; setVista(v); recordarVista(v); setPageSize(tamanoAlCambiar(v, pageSize)); setPage(1); };
  const handleInStockChange = (v: boolean) => { setInStock(v); setPage(1); };
  const handleEstadoChange = (v: EstadoFiltro) => { setEstado(v); setPage(1); };

  // Reenviar las fotos a Falabella: solo desde el filtro «Falta imagen en Falabella», que lista únicamente lo que Falabella rechazó por sus imágenes.
  const [reenviandoFotos, setReenviandoFotos] = useState(false);
  const reenviarFotos = async () => {
    const filas = seleccionados.size > 0 ? [...seleccionados.values()] : products;
    const idsFotos = [...new Set(filas.flatMap((p) => (p.groupSummary?.variantIds?.length ? p.groupSummary.variantIds : [p.id])))];
    if (!window.confirm(`Se volverán a mandar a Falabella las fotos de ${idsFotos.length} producto(s) a los que les falta la imagen. ¿Continuar?`)) return;
    setReenviandoFotos(true);
    try {
      const res = await syncApi.resendFalabellaImages(idsFotos);
      if (res.error || !res.data) { toast.error(res.error ?? "No se pudieron reenviar las imágenes"); return; }
      // Por qué se omitieron, agrupado: sin fotos, enviadas hace poco, tope de intentos…
      const motivos = new Map<string, number>();
      for (const o of res.data.omitidos) motivos.set(o.motivo, (motivos.get(o.motivo) ?? 0) + 1);
      const detalle = [...motivos.entries()].map(([m, n]) => `${n}: ${m}`).join(" · ");
      toast.success(`Fotos reenviadas a Falabella: ${res.data.enviados}.${res.data.omitidos.length ? ` Omitidos ${res.data.omitidos.length} — ${detalle}.` : ""} Falabella tarda unos minutos en procesarlas; no hace falta reenviar a cada momento.`, { duration: 12000 });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch {
      toast.error("Error al conectar con el servidor");
    } finally {
      setReenviandoFotos(false);
    }
  };

  // «Nuevo producto» usa el mismo flujo de IA Productos; la ventana de edición se queda para cambiar un producto existente.
  const [newOpen, setNewOpen] = useState(false);
  // Crear combo: vacío desde la barra, o con los productos seleccionados (un combo no lleva otros combos dentro).
  const [combo, setCombo] = useState<{ open: boolean; iniciales: Product[] }>({ open: false, iniciales: [] });
  const paraCombo = [...seleccionados.values()].filter((p) => !p.comboType);
  const [fechas, setFechas] = useState<{ open: boolean; iniciales: Product[] }>({ open: false, iniciales: [] });
  const comboCreado = async (productId: string, esGrupo: boolean) => {
    setCombo({ open: false, iniciales: [] });
    setSeleccionados(new Map());
    setPage(1);
    if (esGrupo) return;
    const res = await productsApi.findOne(productId);
    if (res.data) setSheetTarget(res.data);
  };
  // Fotos con IA va producto por producto.
  const [conFotos, setConFotos] = useState<Product | null>(null);
  const unico = seleccionados.size === 1 ? [...seleccionados.values()][0] : null;
  const abrirFechas = () => setFechas({ open: true, iniciales: [...seleccionados.values()] });
  useDestinoPendiente("herramienta", ({ cual }) => (cual === "combo" ? setCombo({ open: true, iniciales: [] }) : setFechas({ open: true, iniciales: [] })));
  const comboPosible = paraCombo.length > 0 && paraCombo.length <= MAX_PRODUCTOS && paraCombo.length === seleccionados.size;
  const openCreate = () => setNewOpen(true);
  const openEdit   = (p: Product) => { setFormProduct(p); setFormOpen(true); };
  const closeForm  = () => setFormOpen(false);

  const handleFormSuccess = () =>
    queryClient.invalidateQueries({ queryKey: ["products"] });

  const handleRegenSuccess = () =>
    queryClient.invalidateQueries({ queryKey: ["products"] });

  const handleExport = async (format: "csv" | "xlsx" | "json") => {
    try {
      toast.loading("Exportando productos...", { id: "export-toast" });
      await productsApi.exportProducts(format, filters);
      toast.success("Exportación completada", { id: "export-toast" });
    } catch (error: any) {
      toast.error(error.message || "Error al exportar productos", { id: "export-toast" });
    }
  };

  const handleExportFichas = async (canal?: string) => {
    try {
      toast.loading("Preparando las fichas por canal… puede tardar si hay muchas categorías.", { id: "export-toast" });
      await productsApi.exportChannelSheets(canal, filters);
      toast.success("Exportación completada", { id: "export-toast" });
    } catch (error: any) {
      toast.error(error.message || "Error al exportar las fichas", { id: "export-toast" });
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <ProductsToolbar
        search={search}
        onSearchChange={handleSearchChange}
        marketplace={marketplace}
        onMarketplaceChange={handleMarketplaceChange}
        inStock={inStock}
        onInStockChange={handleInStockChange}
        onNewProduct={openCreate}
        vista={vista}
        onVista={cambiarVista}
        onExport={handleExport}
        onExportFichas={handleExportFichas}
        onDescuento={products.length > 0 ? () => setDescuentoOpen(true) : undefined}
      />

      <ProductsSummaryBar summary={summaryResult?.data} porMejorar={mejoras.resumen?.porMejorar} value={estado} onChange={handleEstadoChange} />

      {mejoras.abrir ? (
        <PanelDeIa
          seleccionados={seleccionados.size}
          resumen={mejoras.resumen}
          lote={mejoras.lote}
          onCombo={() => setCombo({ open: true, iniciales: comboPosible ? paraCombo : [] })}
          onFechas={abrirFechas}
          onFotos={() => (unico ? setConFotos(unico) : toast.info(seleccionados.size ? "Las fotos con IA se piden de un producto a la vez: deja marcado solo uno." : "Marca primero el producto al que quieres hacerle fotos."))}
          onMejorar={() => {
            const pedidas = seleccionados.size ? idsSeleccionados : mejoras.resumen?.siguientes ?? [];
            if (pedidas.length) mejoras.abrir?.(pedidas);
            else toast.info("Todas tus fichas están completas.");
          }}
          onVerPropuestas={() => mejoras.abrir?.([])}
        />
      ) : (
        <OptimizacionBanner resumen={mejoras.resumen} lote={mejoras.lote} onVerPropuestas={() => undefined} />
      )}

      {/* Solo en el filtro «Falta imagen en Falabella»: ahí están únicamente los que Falabella rechazó por sus imágenes. */}
      {estado === "falta-imagen" && can("canales.publicar") && products.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm">
          <p className="flex-1 min-w-[16rem] text-muted-foreground">Falabella rechazó estas fichas por falta de imágenes. Si tienen fotos en Synkro, se las vuelvo a mandar{seleccionados.size > 0 ? ` (solo las ${seleccionados.size} seleccionadas)` : " (todas las de esta página)"}. Las que no tienen fotos en Synkro se omiten: cárgales imágenes primero (filtro «Sin fotos»).</p>
          <Button size="sm" className="gradient-primary" disabled={reenviandoFotos} onClick={reenviarFotos}>
            {reenviandoFotos ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5 mr-1.5" />} Reenviar imágenes a Falabella
          </Button>
        </div>
      )}

      {/* Selección para generar con IA varios productos a la vez */}
      {can("productos.editar") && products.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              checked={products.every((p) => seleccionados.has(p.id))}
              onCheckedChange={(v) =>
                setSeleccionados((prev) => {
                  const n = new Map(prev);
                  if (v) { for (const p of products) { if (n.size < MAX_REGENERACION) n.set(p.id, p); } }
                  else for (const p of products) n.delete(p.id);
                  return n;
                })
              }
              aria-label="Seleccionar los productos de esta página"
            />
            <span className="text-muted-foreground">Seleccionar esta página</span>
          </label>
          {seleccionados.size > 0 && <span className="text-muted-foreground">Máximo {MAX_REGENERACION} por tanda</span>}
          {loteActivo && (
            <Button size="sm" variant="outline" onClick={() => setRegenOpen(true)}><Sparkles className="w-3.5 h-3.5 mr-1.5" /> Ver avance de la IA</Button>
          )}
        </div>
      )}

      <OptimizacionContext.Provider value={mejoras.contexto}>
      {vista === "cuadricula" ? (
        <ProductsGrid
          products={products}
          overview={overviewResult?.data}
          overviewLoading={overviewLoading}
          isLoading={isLoading}
          isError={isError}
          seleccion={can("productos.editar") ? { ids: new Set(seleccionados.keys()), alternar: alternarSeleccion } : undefined}
          onEdit={openEdit}
          onDelete={(p) => setDeleteTarget(p)}
          onRegenerate={(p) => setRegenTarget(p)}
          onPublish={(p) => setPublishTarget(p)}
          onPrepareFalabella={(p) => setFalabellaTarget(p)}
          onPrepareRipley={(p) => setRipleyTarget(p)}
          onSheet={(p) => setSheetTarget(p)}
        />
      ) : (
        <ProductsTable
          products={products}
          overview={overviewResult?.data}
          overviewLoading={overviewLoading}
          isLoading={isLoading}
          isError={isError}
          seleccion={can("productos.editar") ? { ids: new Set(seleccionados.keys()), alternar: alternarSeleccion } : undefined}
          onEdit={openEdit}
          onDelete={(p) => setDeleteTarget(p)}
          onRegenerate={(p) => setRegenTarget(p)}
          onPublish={(p) => setPublishTarget(p)}
          onPrepareFalabella={(p) => setFalabellaTarget(p)}
          onPrepareRipley={(p) => setRipleyTarget(p)}
          onSheet={(p) => setSheetTarget(p)}
        />
      )}
      </OptimizacionContext.Provider>

      {/* Pagination */}
      {!isLoading && !isError && total > 0 && (
        <ProductsPagination
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={setPage}
          pageSize={pageSize}
          pageSizes={TAMANOS[vista]}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      {seleccionados.size > 0 && (
        <BarraDeSeleccion
          cuantos={seleccionados.size}
          onMejorar={mejoras.abrir && (() => mejoras.abrir?.(idsSeleccionados))}
          onPublicar={can("canales.publicar") ? () => setPublicarOpen(true) : undefined}
          publicar={{ cargando: vistaPublicar.isLoading, falta: faltaPublicar }}
          onCombo={comboPosible ? () => setCombo({ open: true, iniciales: paraCombo }) : undefined}
          textoDeCombo={paraCombo.length === 1 ? "Crear pack" : "Crear combo"}
          onFechas={abrirFechas}
          onFotos={unico ? () => setConFotos(unico) : undefined}
          onGenerar={() => setRegenOpen(true)}
          onDescuento={can("inventario.editar") ? () => setDescuentoOpen(true) : undefined}
          onEliminar={can("productos.eliminar") ? () => setEliminarVariosOpen(true) : undefined}
          onQuitar={() => setSeleccionados(new Map())}
        />
      )}

      {conFotos && <FotosConIaDialog open producto={conFotos} onClose={() => setConFotos(null)} />}

      <CrearComboDialog open={combo.open} iniciales={combo.iniciales} onClose={() => setCombo({ open: false, iniciales: [] })} onCreado={comboCreado} />

      <FechasComercialesDialog open={fechas.open} iniciales={fechas.iniciales} onClose={() => setFechas((f) => ({ ...f, open: false }))} />

      <NewProductDialog open={newOpen} onClose={() => setNewOpen(false)} />

      <AlertDialog open={eliminarVariosOpen} onOpenChange={(o) => !eliminarVarios.isPending && setEliminarVariosOpen(o)}>
        <AlertDialogContent className="glass">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center"><Trash2 className="w-5 h-5 text-destructive" /></div>
              <AlertDialogTitle>¿Eliminar {seleccionados.size} producto(s)?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-sm leading-relaxed">
              Se eliminarán de Synkro <span className="font-semibold text-foreground">{idsAEliminar.length} producto(s)</span>{idsAEliminar.length > seleccionados.size ? " (los grupos con todas sus variantes)" : ""} y sus fotos. Las fotos de productos que siguen publicados en algún canal se conservan.
              <br /><span className="text-destructive/80 font-medium">Esta acción no se puede deshacer.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminarVarios.isPending}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" disabled={eliminarVarios.isPending || idsAEliminar.length === 0} onClick={() => eliminarVarios.mutate()}>
              {eliminarVarios.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />} Eliminar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <MejorarFichasDialog {...mejoras.dialogo} />

      <PublicacionMasivaDialog        open={publicarOpen}
        onOpenChange={setPublicarOpen}
        productIds={idsSeleccionados}
        vista={vistaPublicar.data ?? null}
        cargando={vistaPublicar.isLoading}
        error={vistaPublicar.isError}
      />

      <RegeneracionMasivaDialog
        open={regenOpen}
        onOpenChange={setRegenOpen}
        productIds={[...seleccionados.keys()]}
        loteInicialId={loteActivo}
        onLote={setLoteActivo}
      />

      {/* Descuento general: los productos seleccionados; sin selección, los de la lista que se ve ahora */}
      <DescuentoGeneralDialog
        open={descuentoOpen}
        onOpenChange={setDescuentoOpen}
        productIds={idsDelDescuento}
        resumen={resumenDelDescuento}
        precioEjemplo={filasDelDescuento.length === 1 ? Number(filasDelDescuento[0].price) || null : null}
      />

      {/* Edit dialog */}
      <ProductFormDialog
        open={formOpen}
        product={formProduct}
        onClose={closeForm}
        onSuccess={handleFormSuccess}
      />

      {/* Delete dialog */}
      <DeleteProductDialog
        product={deleteTarget}
        isDeleting={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
      />

      {/* Regenerate AI dialog */}
      <RegenerateAIDialog
        product={regenTarget}
        onClose={() => setRegenTarget(null)}
        onSuccess={handleRegenSuccess}
      />

      {/* Publish dialog */}
      <PrepareFalabellaDialog
        product={falabellaTarget}
        open={falabellaTarget !== null}
        desdeFicha={sheetOculta}
        onClose={() => { setFalabellaTarget(null); volverALaFicha(); }}
      />

      <PrepareRipleyDialog
        product={ripleyTarget}
        open={ripleyTarget !== null}
        desdeFicha={sheetOculta}
        onClose={() => { setRipleyTarget(null); volverALaFicha(); }}
      />

      <PublishProductDialog
        product={publishTarget}
        desdeFicha={sheetOculta}
        onClose={() => { setPublishTarget(null); volverALaFicha(); }}
      />

      <ProductSheetDialog
        product={sheetTarget}
        onClose={() => { setSheetTarget(null); setSheetOculta(false); }}
        oculta={sheetOculta}
        onOcultar={() => setSheetOculta(true)}
        onPublish={(p) => setPublishTarget(p)}
        onPrepareFalabella={(p) => setFalabellaTarget(p)}
        onPrepareRipley={(p) => setRipleyTarget(p)}
      />
    </div>
  );
}
