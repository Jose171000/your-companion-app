import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { syncApi, MarketplaceConnection } from "@/lib/sync-api";
import { CanalConectado, CanalDisponible } from "./ConnectionCard";
import { CambiosEnviados } from "./CambiosEnviados";
import { PESTANA_EN_LINEA, PESTANAS_EN_LINEA } from "@/components/common/Chip";
import { Skeleton } from "@/components/ui/skeleton";
import { ConnectYavendioDialog } from "./ConnectYavendioDialog";
import { ConnectFalabellaDialog } from "./ConnectFalabellaDialog";
import { ConnectWooCommerceDialog } from "./ConnectWooCommerceDialog";
import { ConnectShopifyDialog } from "./ConnectShopifyDialog";
import { ConnectRipleyDialog } from "./ConnectRipleyDialog";
import { ConnectIntercorpDialog } from "./ConnectIntercorpDialog";
import { ImportIntercorpDialog } from "./ImportIntercorpDialog";
import { useDestinoPendiente } from "@/lib/aviso-destino";
import { usePestana } from "@/lib/pestanas";
import { ListingsTable } from "./ListingsTable";
import { InventoryBoard } from "./InventoryBoard";
import { ImportListingsDialog } from "./ImportListingsDialog";
import { ImportYavendioDialog } from "./ImportYavendioDialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Ban, Loader2, MoreHorizontal, PowerOff, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { RetiroMasivoDialog } from "./RetiroMasivoDialog";
import { CategoriasBloqueadasDialog } from "./CategoriasBloqueadasDialog";
import { ReviewQueue } from "./ReviewQueue";
import { SalesList } from "./SalesList";
import { useStores } from "@/contexts/StoreContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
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

// ─── Marketplaces disponibles ─────────────────────────────────────────────────

export interface MarketplaceDef {
  id: string;
  name: string;
  /** PNG en /public. Si falta, la tarjeta dibuja `logoText`. */
  logo?: string;
  logoText?: string;
  imgClass?: string;
  available: boolean;
  /** Qué clase de canal es, en pocas palabras */
  tipo: string;
}

// Mismos logos PNG de /public que usa MarketplaceSelector
const MARKETPLACES: MarketplaceDef[] = [
  { id: "mercadolibre", tipo: "Marketplace", name: "MercadoLibre", logo: "/mercadolibre.png", available: true },
  { id: "yavendio", tipo: "Ventas por WhatsApp con IA",     name: "Yavendió",     logoText: "yavendió",      available: true },
  { id: "falabella", tipo: "Marketplace",    name: "Falabella",    logo: "/Falabella.png",    available: true },
  { id: "woocommerce", tipo: "Tienda web",  name: "WooCommerce",  logo: "/woocomerce.png",   available: true },
  { id: "shopify", tipo: "Tienda web",      name: "Shopify",      logo: "/shopify.png",      available: true },
  { id: "ripley", tipo: "Marketplace",       name: "Ripley",       logo: "/Logo_Ripley_com.png", available: true },
  { id: "intercorp", tipo: "Marketplace",    name: "Intercorp",    logo: "/intercorp.png",    available: true },
  { id: "amazon", tipo: "Marketplace",       name: "Amazon",       logo: "/amazon.png",       imgClass: "scale-[1.7]", available: false },
];

/** Cuántas cuentas del mismo canal admite una tienda (el servidor lo hace cumplir). */
const MAX_ACCOUNTS = 3;

const ROTULO = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";

// ─── Módulo principal ─────────────────────────────────────────────────────────

export function MarketplacesModule() {
  const queryClient = useQueryClient();
  const { activeStore, setActiveStore, can } = useStores();
  const storeId = activeStore?.id;
  // Retirar en masa es solo de superadmin.
  const { user } = useAuth();
  const [retiroOpen, setRetiroOpen] = useState(false);
  const [bloqueadasOpen, setBloqueadasOpen] = useState(false);
  // Roles: el lector mira; el editor propone cambios; el dueño conecta, importa y aprueba.
  // Lo que cada persona puede hacer lo dicen sus permisos en la tienda (docs/roles-de-tienda.md en el servidor).
  const puedeConectar = can("canales.conectar");
  // «Ver» también es un permiso: cada pestaña solo está para quien puede ver lo que muestra.
  const verCanales = can("canales.ver");
  const verVentas = can("ventas.ver");
  const pestanasPermitidas = [...(verCanales ? ["canales", "tablero"] : []), ...(verVentas ? ["ventas"] : []), ...(verCanales ? ["revision"] : [])];
  const [pestana, setPestana] = usePestana("marketplaces", "canales");
  // Clic en un aviso de la campana: abre la pestaña que corresponde.
  useDestinoPendiente("marketplaces", (p) => setPestana(p.pestana));
  useEffect(() => {
    if (activeStore && pestanasPermitidas.length && !pestanasPermitidas.includes(pestana)) setPestana(pestanasPermitidas[0]);
  }, [activeStore, pestana, pestanasPermitidas.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [disconnectTarget, setDisconnectTarget] = useState<MarketplaceConnection | null>(null);
  const [yavendioOpen, setYavendioOpen] = useState(false);
  const [yavendioImportOpen, setYavendioImportOpen] = useState(false);
  const [falabellaOpen, setFalabellaOpen] = useState(false);
  const [wooOpen, setWooOpen] = useState(false);
  const [shopifyOpen, setShopifyOpen] = useState(false);
  const [ripleyOpen, setRipleyOpen] = useState(false);
  const [intercorpOpen, setIntercorpOpen] = useState(false);
  const [importFrom, setImportFrom] = useState<"falabella" | "mercadolibre" | "woocommerce" | "shopify" | "ripley" | "intercorp" | null>(null);

  // ── Resultado del flujo OAuth (query params que deja el callback) ──────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const meli = params.get("meli");
    if (!meli) return;

    if (meli === "connected") {
      const nickname = params.get("nickname");
      // La cuenta se conectó a una tienda concreta: se muestra esa.
      const store = params.get("store");
      if (store) setActiveStore(store);
      toast.success(
        nickname
          ? `Cuenta de Mercado Libre conectada: ${nickname}`
          : "Cuenta de Mercado Libre conectada"
      );
      queryClient.invalidateQueries({ queryKey: ["sync-connections"] });
    } else if (meli === "error") {
      toast.error(params.get("message") || "Error al conectar con Mercado Libre");
    }
    // Limpia los query params sin recargar la página
    window.history.replaceState({}, "", window.location.pathname);
  }, [queryClient, setActiveStore]);

  // ── Queries ────────────────────────────────────────────────────────────────
  const { data: connectionsResult, isLoading: loadingConnections } = useQuery({
    queryKey: ["sync-connections", storeId],
    queryFn:  () => syncApi.getConnections(),
    enabled:  !!storeId,
    staleTime: 30_000,
  });

  const { data: listingsResult, isLoading: loadingListings, isError: listingsError } = useQuery({
    queryKey: ["sync-listings", storeId],
    queryFn:  () => syncApi.getListings(),
    enabled:  !!storeId,
    staleTime: 15_000,
    refetchInterval: 20_000, // las publicaciones encoladas cambian de estado solas
  });

  // Modo revisión: ajuste del usuario y cambios de precio/stock por aprobar
  const { data: settingsResult } = useQuery({
    queryKey: ["sync-settings", storeId],
    queryFn:  () => syncApi.getSyncSettings(),
    enabled:  !!storeId,
    staleTime: 30_000,
  });

  const { data: changesResult, isLoading: loadingChanges } = useQuery({
    queryKey: ["sync-change-requests", storeId],
    queryFn:  () => syncApi.getChangeRequests(),
    enabled:  !!storeId,
    staleTime: 10_000,
    refetchInterval: 20_000, // los envíos aprobados pasan a "enviado" solos
  });

  const connections = connectionsResult?.data ?? [];
  const listings    = listingsResult?.data ?? [];
  const changes     = changesResult?.data ?? [];
  const pendingChanges = changes.filter((c) => c.status === "pending");
  // Las cuentas conectadas de la tienda: de ahí sale el porcentaje de calidad de cada producto.
  const cuentasConectadas = connections
    .filter((c) => c.status === "active")
    .map((c) => ({ id: c.id, marketplace: c.marketplace, label: c.label ?? c.externalNickname ?? null }));
  const falabellaAccounts = connections.filter((c) => c.marketplace === "falabella" && c.status === "active");
  const meliAccounts = connections.filter((c) => c.marketplace === "mercadolibre" && c.status === "active");
  const wooAccounts = connections.filter((c) => c.marketplace === "woocommerce" && c.status === "active");
  const shopifyAccounts = connections.filter((c) => c.marketplace === "shopify" && c.status === "active");
  const ripleyAccounts = connections.filter((c) => c.marketplace === "ripley" && c.status === "active");
  const intercorpAccounts = connections.filter((c) => c.marketplace === "intercorp" && c.status === "active");
  const yavendioAccounts = connections.filter((c) => c.marketplace === "yavendio" && c.status === "active");
  const importAccounts = { falabella: falabellaAccounts, mercadolibre: meliAccounts, woocommerce: wooAccounts, shopify: shopifyAccounts, ripley: ripleyAccounts, intercorp: intercorpAccounts };
  // Hasta que el servidor responda se asume revisión: es el valor por defecto.
  const reviewMode  = settingsResult?.data?.reviewMode ?? true;

  // Vuelve a leer ahora el estado de las publicaciones (también se hace solo cada 30 minutos).
  const refreshMutation = useMutation({
    mutationFn: () => syncApi.refreshListings(),
    onSuccess: (res) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? "No se pudieron actualizar las publicaciones");
        return;
      }
      const n = res.data.cuentas.reduce((t, c) => t + c.actualizadas, 0);
      const falla = res.data.cuentas.find((c) => c.error);
      toast.success(`Publicaciones al día: ${n} actualizadas`);
      if (falla) toast.error(`${falla.nombre}: ${falla.error}`);
      queryClient.invalidateQueries({ queryKey: ["sync-listings"] });
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  // ── Mutations ──────────────────────────────────────────────────────────────
  const connectMutation = useMutation({
    mutationFn: () => syncApi.getMeliAuthUrl(),
    onSuccess: (res) => {
      if (res.error || !res.data?.authUrl) {
        toast.error(res.error || "No se pudo generar la URL de autorización");
        return;
      }
      // Redirige a Mercado Libre; su callback nos trae de vuelta al dashboard
      window.location.href = res.data.authUrl;
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const disconnectMutation = useMutation({
    mutationFn: (connectionId: string) => syncApi.disconnect(connectionId),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Cuenta desconectada");
        queryClient.invalidateQueries({ queryKey: ["sync-connections"] });
      }
      setDisconnectTarget(null);
    },
    onError: () => {
      toast.error("Error al desconectar la cuenta");
      setDisconnectTarget(null);
    },
  });

  const handleConnect = (marketplaceId: string) => {
    // Mercado Libre sale a su pantalla de autorización (OAuth);
    // Yavendió se conecta pegando una API key aquí mismo.
    if (marketplaceId === "mercadolibre") connectMutation.mutate();
    if (marketplaceId === "yavendio") setYavendioOpen(true);
    if (marketplaceId === "falabella") setFalabellaOpen(true);
    if (marketplaceId === "woocommerce") setWooOpen(true);
    if (marketplaceId === "shopify") setShopifyOpen(true);
    if (marketplaceId === "ripley") setRipleyOpen(true);
    if (marketplaceId === "intercorp") setIntercorpOpen(true);
  };

  const importar = (id: string) => (id === "yavendio" ? setYavendioImportOpen(true) : setImportFrom(id as keyof typeof importAccounts));

  const conectados = MARKETPLACES.filter((m) => connections.some((c) => c.marketplace === m.id));
  const disponibles = MARKETPLACES.filter((m) => !conectados.includes(m)).sort((a, b) => Number(b.available) - Number(a.available));

  // El texto del aviso de desconexión depende del canal.
  const disconnectName =
    MARKETPLACES.find((m) => m.id === disconnectTarget?.marketplace)?.name ??
    disconnectTarget?.marketplace ??
    "";

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8">
      <Tabs value={pestana} onValueChange={setPestana}>
        <div className="flex items-center gap-2 border-b border-border">
          <TabsList className={PESTANAS_EN_LINEA}>
            {verCanales && <TabsTrigger className={PESTANA_EN_LINEA} value="canales">Canales</TabsTrigger>}
            {verCanales && <TabsTrigger className={PESTANA_EN_LINEA} value="tablero">Tablero</TabsTrigger>}
            {verVentas && <TabsTrigger className={PESTANA_EN_LINEA} value="ventas">Ventas</TabsTrigger>}
            {verCanales && (
              <TabsTrigger className={PESTANA_EN_LINEA} value="revision">
                Revisión{pendingChanges.length > 0 ? ` (${pendingChanges.length})` : ""}
              </TabsTrigger>
            )}
          </TabsList>
          {pestana === "canales" && storeId && (user?.role === "admin" || (puedeConectar && falabellaAccounts.length > 0)) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label="Más opciones de los canales" title="Más opciones"><MoreHorizontal className="h-4 w-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {/* Las categorías bloqueadas son de esta tienda: las ve y gestiona quien puede conectar sus canales. */}
                <DropdownMenuItem className="gap-2" onSelect={() => setBloqueadasOpen(true)}><Ban className="h-4 w-4" /> Categorías bloqueadas</DropdownMenuItem>
                {user?.role === "admin" && (
                  <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onSelect={() => setRetiroOpen(true)}><PowerOff className="h-4 w-4" /> Retirar en masa</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <TabsContent value="tablero" className="pt-6">
          <div className="space-y-6">
            {/* Lo que espera aprobación (stock, precios y descuentos), arriba: se aprueba aquí mismo. */}
            <ReviewQueue
              requests={changes}
              compacto
              titulo="Por aprobar"
              reviewMode={reviewMode}
              canManage={can("cambios.aprobar")}
              isLoading={loadingChanges}
            />
            <InventoryBoard
              cuentas={cuentasConectadas}
              listings={listings}
              pending={pendingChanges}
              reviewMode={reviewMode}
              canEdit={can("inventario.editar")}
              canPublish={can("canales.publicar")}
              isLoading={loadingListings}
              isError={listingsError}
            />
          </div>
        </TabsContent>

        <TabsContent value="ventas" className="pt-6">
          <SalesList accounts={connections} canImport={can("ventas.registrar")} canDownload={can("ventas.descargar")} canImportHistory={puedeConectar} />
        </TabsContent>

        <TabsContent value="revision" className="pt-6">
          <ReviewQueue requests={changes} reviewMode={reviewMode} canManage={can("cambios.aprobar")} isLoading={loadingChanges} />
        </TabsContent>

        <TabsContent value="canales" className="pt-6 space-y-8">
      {loadingConnections ? (
        <div className="space-y-3"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-32 rounded-2xl" /></div>
      ) : (
        <>
          {conectados.length > 0 && (
            <section className="space-y-3">
              <h3 className={ROTULO}>Conectados · {conectados.length}</h3>
              {conectados.map((mp) => (
                <CanalConectado
                  key={mp.id}
                  marketplace={mp}
                  connections={connections.filter((c) => c.marketplace === mp.id)}
                  listings={listings}
                  maxAccounts={MAX_ACCOUNTS}
                  canManage={puedeConectar}
                  isConnecting={connectMutation.isPending && mp.id === "mercadolibre"}
                  onConnect={() => handleConnect(mp.id)}
                  onImport={() => importar(mp.id)}
                  onDisconnect={(conn) => setDisconnectTarget(conn)}
                />
              ))}
            </section>
          )}
          <section className="space-y-3">
            <div>
              <h3 className={ROTULO}>Disponibles para conectar</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {puedeConectar ? `Cada tienda tiene sus propias cuentas: hasta ${MAX_ACCOUNTS} por canal.` : "Solo quien administra la tienda puede conectar cuentas."}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {disponibles.map((mp) => (
                <CanalDisponible key={mp.id} marketplace={mp} canManage={puedeConectar} isConnecting={connectMutation.isPending && mp.id === "mercadolibre"} onConnect={() => handleConnect(mp.id)} />
              ))}
            </div>
          </section>
        </>
      )}

      <CambiosEnviados storeId={storeId} reviewMode={reviewMode} canManage={can("cambios.aprobar")} pendientes={pendingChanges.length} onVer={() => setPestana("revision")} />

      {/* Publicaciones */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Publicaciones sincronizadas</h3>
            <p className="text-xs text-muted-foreground">Productos publicados en tus canales y su estado de sincronización</p>
          </div>
          {puedeConectar && connections.some((c) => c.status === "active") && (
            <Button variant="outline" size="sm" disabled={refreshMutation.isPending} onClick={() => refreshMutation.mutate()}>
              {refreshMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Actualizar ahora
            </Button>
          )}
        </div>

        <ListingsTable
          listings={listings}
          isLoading={loadingListings}
          isError={listingsError}
        />
      </section>
        </TabsContent>
      </Tabs>

      {/* Confirmación de desconexión */}
      <AlertDialog
        open={disconnectTarget !== null}
        onOpenChange={(open) => !open && setDisconnectTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desconectar {disconnectName}?</AlertDialogTitle>
            <AlertDialogDescription>
              La cuenta{" "}
              <span className="font-semibold">
                {disconnectTarget?.label || disconnectTarget?.externalNickname || disconnectTarget?.externalUserId}
              </span>{" "}
              dejará de sincronizarse en esta tienda. Lo que ya exista en {disconnectName} no se elimina,
              pero Synkro ya no podrá actualizarlo ni recibir sus datos. Si vuelves a conectarla, recupera sus publicaciones.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                disconnectTarget && disconnectMutation.mutate(disconnectTarget.id)
              }
            >
              Desconectar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {user?.role === "admin" && storeId && <RetiroMasivoDialog storeId={storeId} open={retiroOpen} onOpenChange={setRetiroOpen} />}
      {storeId && (user?.role === "admin" || puedeConectar) && <CategoriasBloqueadasDialog storeId={storeId} storeName={activeStore?.name ?? ""} open={bloqueadasOpen} onOpenChange={setBloqueadasOpen} />}
      <ConnectYavendioDialog open={yavendioOpen} onOpenChange={setYavendioOpen} />
      <ConnectFalabellaDialog open={falabellaOpen} onOpenChange={setFalabellaOpen} />
      <ConnectWooCommerceDialog open={wooOpen} onOpenChange={setWooOpen} />
      <ConnectShopifyDialog open={shopifyOpen} onOpenChange={setShopifyOpen} />
      <ConnectRipleyDialog open={ripleyOpen} onOpenChange={setRipleyOpen} />
      <ConnectIntercorpDialog open={intercorpOpen} onOpenChange={setIntercorpOpen} />
      <ImportYavendioDialog open={yavendioImportOpen} onOpenChange={setYavendioImportOpen} accounts={yavendioAccounts} />
      <ImportIntercorpDialog
        open={importFrom === "intercorp"}
        onOpenChange={(o) => { if (!o) setImportFrom(null); }}
        accounts={intercorpAccounts}
      />
      <ImportListingsDialog
        open={importFrom !== null && importFrom !== "intercorp"}
        onOpenChange={(o) => { if (!o) setImportFrom(null); }}
        marketplace={importFrom ?? "falabella"}
        accounts={importAccounts[importFrom ?? "falabella"]}
      />
    </div>
  );
}
