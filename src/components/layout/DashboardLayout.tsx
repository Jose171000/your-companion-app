import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sidebar, isSectionAllowed } from "./Sidebar";
import { BarraInferior } from "./BarraInferior";
import { Buscador } from "./Buscador";
import { CarteraModule, DashboardModule } from "@/components/dashboard/DashboardModule";
import { InicioDeAgencia, useHoyDeLaAgencia } from "@/components/dashboard/InicioDeAgencia";
import { CrmModule } from "@/components/crm/CrmModule";
import { Header } from "./Header";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { AIProductsModule } from "@/components/ai-products/AIProductsModule";
import { ProductsModule } from "@/components/products/ProductsModule";
import { MarketplacesModule } from "@/components/marketplaces/MarketplacesModule";
import { AnalyticsModule } from "@/components/analytics/AnalyticsModule";
import { AdminModule } from "@/components/admin/AdminModule";
import { FormDraftProvider, useFormDraft } from "@/contexts/FormDraftContext";
import { useAuth } from "@/contexts/AuthContext";
import { NavigationGuardDialog } from "./NavigationGuardDialog";
import { ActivityTracker } from "@/components/activity/ActivityTracker";
import { useStores } from "@/contexts/StoreContext";
import { inicialesDe } from "@/lib/cuenta-logic";
import { SinCuenta } from "@/components/stores/SinCuenta";
import { PagoPendiente } from "@/components/stores/PagoPendiente";
import { Construction, Lock } from "lucide-react";
import { toast } from "sonner";
import { alPedirDestino, descartarDestino, pedirDestino } from "@/lib/aviso-destino";
import { armarMenu, lugarActual, pestanasDeLaBarra, type Lugar } from "@/lib/menu";
import { abrirPestana, irAAncla, usePestanas } from "@/lib/pestanas";
import { adminApi } from "@/lib/admin-api";
import { productsApi } from "@/lib/products-api";
import { Synkrito } from "@/components/synkrito/Synkrito";
import type { BotonDeSynkrito } from "@/lib/synkrito-logic";
import { LineaGraficaModule } from "@/components/linea-grafica/LineaGraficaModule";
import { ReferidosModule } from "@/components/referidos/ReferidosModule";
import { GuiaDeUso } from "@/components/guia/GuiaDeUso";
import type { Guia } from "@/lib/guias";
import { ConectaTuIaModule } from "@/components/conecta-ia/ConectaTuIaModule";
import { ConfiguracionModule } from "@/components/configuracion/ConfiguracionModule";
import { EstrategiaModule } from "@/components/estrategia/EstrategiaModule";

// ─── Page metadata ────────────────────────────────────────────────────────────

const pageTitles: Record<string, { title: string; subtitle: string }> = {
  dashboard:     { title: "Resumen",           subtitle: "Cómo va tu negocio" },
  resumen:       { title: "Resumen",           subtitle: "Cómo va la tienda" },
  cartera:       { title: "Cartera y cobros",  subtitle: "Cuánto venden tus clientes, qué cobrarles y cuándo" },
  estrategia:    { title: "Estrategia",        subtitle: "En qué va la gestión y qué falta" },
  products:      { title: "Productos",         subtitle: "Gestiona tu catálogo de productos" },
  "ai-products": { title: "IA para Productos", subtitle: "Optimiza tus productos con inteligencia artificial" },
  linea:         { title: "Línea gráfica",     subtitle: "Lo que Synkrito usa en las imágenes y textos de tu tienda" },
  marketplaces:  { title: "Canales",           subtitle: "Conecta y sincroniza tus canales de venta" },
  crm:           { title: "CRM",                subtitle: "Tus prospectos y en qué etapa está cada uno" },
  analytics:     { title: "Analíticas",        subtitle: "Tus ventas y el rendimiento de tus canales" },
  referidos:     { title: "Referidos",         subtitle: "Recomienda Synkro y gana cada vez que tu referido paga" },
  "conecta-ia":  { title: "Conecta tu IA",    subtitle: "Maneja tu tienda desde Claude, ChatGPT y otros asistentes" },
  admin:         { title: "Superadmin",        subtitle: "Clientes, pagos y control financiero" },
  settings:      { title: "Configuración",     subtitle: "Tu cuenta, tu equipo y tus notificaciones" },
};

/** En el celular el título comparte la fila con la tienda y la campana. */
const TITULO_CORTO: Record<string, string> = { cartera: "Cartera", "ai-products": "IA Productos", linea: "Línea" };

const IMPLEMENTED = ["dashboard", "resumen", "cartera", "estrategia", "ai-products", "products", "linea", "marketplaces", "analytics", "crm", "referidos", "conecta-ia", "admin", "settings"];

// ─── Coming soon placeholder ──────────────────────────────────────────────────

function ComingSoonSection({ section }: { section: string }) {
  const info = pageTitles[section] ?? { title: section, subtitle: "" };
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="w-20 h-20 rounded-2xl glass flex items-center justify-center mb-6 border border-border">
        <Construction className="w-10 h-10 text-muted-foreground opacity-60" />
      </div>
      <h2 className="text-2xl font-bold mb-2">{info.title}</h2>
      <p className="text-muted-foreground max-w-xs">
        Esta sección está en construcción. ¡Pronto estará disponible!
      </p>
    </div>
  );
}

// ─── Inner layout (needs access to FormDraftContext) ──────────────────────────

// If the OAuth callback redirected here (?meli=...), land on Canales
// so the module can show the connection result.
const INITIAL_SECTION = new URLSearchParams(window.location.search).has("meli")
  ? "marketplaces"
  : "dashboard";

function DashboardContent() {
  const [activeItem, setActiveItem]         = useState(INITIAL_SECTION);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [buscando, setBuscando]             = useState(false);
  const [synkritoAbierto, setSynkritoAbierto] = useState(false);
  const [guardOpen, setGuardOpen]           = useState(false);
  const [pendingSection, setPendingSection] = useState<string | null>(null);
  // Sections are lazy-mounted: added to this Set the first time they're visited
  const [mounted, setMounted]               = useState<Set<string>>(new Set([INITIAL_SECTION]));

  const isMobile       = useIsMobile();
  const { checkDirty } = useFormDraft();
  const { user }       = useAuth();
  const isAdmin        = user?.role === "admin";
  const isAccountant   = user?.role === "contador";
  // El contador entra a la misma sección, que ya se recorta por su rol
  const canSeeAdmin    = isAdmin || isAccountant;
  const allowed        = user?.allowedSections;
  const { stores, sinTiendas, activeStore, can, setActiveStore } = useStores();
  /**
   * Lo que permite el rol de la persona en la tienda activa: «ver» también es un permiso, así que un rol sin «ver analíticas» no
   * ve esa sección, y quien no puede crear productos no ve «IA Productos». Mientras no hay tienda cargada no se oculta nada.
   */
  const storeAllows = (id: string) => {
    // «Estrategia» es de la agencia (superadmin o responsable) y de quien puede verla en su tienda (gestionada o de solo sincronización).
    if (id === "estrategia") return isAdmin || stores.some((s) => s.responsable) || (!!activeStore && can("estrategia.ver"));
    // La agencia los lleva en Superadmin › Referidos; el resto recomienda desde aquí, tenga la tienda que tenga.
    if (id === "referidos") return !canSeeAdmin;
    // Es de la persona, no de una tienda. El contador no maneja tiendas.
    if (id === "conecta-ia") return !isAccountant;
    if (id === "cartera") return isAdmin;
    // El inicio del superadmin es el de la agencia: el de la tienda activa va aparte.
    if (id === "resumen") return isAdmin && !!activeStore;
    if (id === "admin") return canSeeAdmin;
    // Es de una tienda concreta: sin tienda no hay nada que mostrar.
    if (id === "linea") return !!activeStore && can("productos.ver");
    if (!activeStore) return true;
    switch (id) {
      case "products":    return can("productos.ver");
      case "ai-products": return can("productos.editar");
      case "analytics":   return can("analiticas.ver");
      case "marketplaces": return can("canales.ver") || can("ventas.ver");
      default:            return true;
    }
  };
  // Su propia cuenta la ve cualquiera, aunque tenga las secciones limitadas.
  const canSee         = (id: string) => id === "settings" || isSectionAllowed(id, allowed, isAdmin || isAccountant) && storeAllows(id);

  // De vuelta de Google (conectar el calendario de la agencia): avisa y limpia la dirección.
  useEffect(() => {
    const url = new URL(window.location.href);
    const google = url.searchParams.get("google");
    if (!google) return;
    if (google === "conectado") toast.success("Cuenta de Google conectada");
    else toast.error("No se pudo conectar Google. Vuelve a intentarlo desde Superadmin → Gestión y marca todos los permisos.");
    url.searchParams.delete("google");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, []);

  // Si la sección inicial no está permitida, aterriza en el dashboard
  useEffect(() => {
    if (user && !canSee(activeItem)) setActiveItem("dashboard");
  }, [user, activeItem, activeStore]);

  // ── Menú ───────────────────────────────────────────────────────────────────
  const { data: hoy } = useHoyDeLaAgencia(isAdmin);
  const queryClient = useQueryClient();
  // Al volver al inicio, lo que ya se resolvió en otra sección no debe seguir en la lista.
  useEffect(() => {
    if (isAdmin && activeItem === "dashboard") void queryClient.invalidateQueries({ queryKey: ["agencia-hoy"] });
  }, [isAdmin, activeItem, queryClient]);
  const { data: altas } = useQuery({ queryKey: ["admin-signups", "pending"], queryFn: () => adminApi.getSignups("pending"), staleTime: 60_000, enabled: isAdmin });
  const { data: productos } = useQuery({ queryKey: ["products", "summary", activeStore?.id], queryFn: () => productsApi.summary(), staleTime: 60_000, enabled: !!activeStore && !activeStore.suspendida && canSee("products") });
  const rol = isAdmin ? "superadmin" : isAccountant ? "contador" : "cliente";
  const menu = armarMenu({
    rol,
    ve: canSee,
    verCanales: !activeStore || can("canales.ver"),
    verVentas: !activeStore || can("ventas.ver"),
    tienda: activeStore && { managed: !!activeStore.managed, responsable: !!activeStore.responsable },
    agencia: isAdmin || stores.some((s) => s.responsable),
    contadores: { ...hoy?.contadores, altas: altas?.data?.conteo?.pendientes, errores: productos?.data?.conError },
  });
  const pestanas = usePestanas();
  const actual = activeItem === "settings" ? { item: "settings", hijo: null } : lugarActual(menu, activeItem, pestanas);

  useEffect(() => {
    const atajo = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      // Con otra ventana abierta no: quedaría una sobre otra y se perdería de vista lo que se estaba haciendo.
      if (!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) { setMobileMenuOpen(false); setBuscando(true); }
      else setBuscando(false);
    };
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, []);

  const pageInfo =
    activeItem === "dashboard" && isAdmin ? { title: "Inicio", subtitle: "Lo que necesita tu atención hoy" }
      : activeItem === "dashboard" && isAccountant ? { title: "Inicio", subtitle: "" }
        : activeItem === "admin" && (actual.item === "finanzas" || isAccountant) ? { title: "Finanzas", subtitle: "Lo que entra y sale de la agencia" }
          : pageTitles[activeItem] ?? { title: "Synkro", subtitle: "" };

  // ── Navigate to a section (always lazy-mounts it) ─────────────────────────
  const navigateTo = useCallback((id: string) => {
    setMounted((prev) => new Set([...prev, id]));
    setActiveItem(id);
    // Cada sección empieza arriba, no a la altura en la que quedó la anterior.
    window.scrollTo(0, 0);
    setMobileMenuOpen(false);
  }, []);

  // ── Sidebar click: check for unsaved changes first ────────────────────────
  const handleSectionChange = useCallback(
    (id: string) => {
      if (id === activeItem) {
        setMobileMenuOpen(false);
        return;
      }
      if (checkDirty(activeItem)) {
        setPendingSection(id);
        setGuardOpen(true);
        return;
      }
      navigateTo(id);
    },
    [activeItem, checkDirty, navigateTo]
  );

  // Del menú, el buscador o la barra del celular.
  const irA = (l: Lugar) => {
    if (l.pestana) abrirPestana(...l.pestana);
    handleSectionChange(l.seccion);
    // Con cambios sin guardar primero pregunta: la pantalla todavía no cambia.
    if (l.ancla && (l.seccion === activeItem || !checkDirty(activeItem))) irAAncla(l.ancla);
  };

  // Un botón de Synkrito: abre la pantalla (y su pestaña). En el celular el chat se achica solo para dejarla ver.
  const irDesdeSynkrito = (b: BotonDeSynkrito) => {
    if (b.pestana) pedirDestino({ storeId: activeStore?.id, seccion: "marketplaces", partes: { marketplaces: { pestana: b.pestana } } });
    // «Resumen» es el de la tienda de la que se está hablando.
    else handleSectionChange(b.seccion === "dashboard" && isAdmin ? "resumen" : b.seccion);
  };

  // Las guías de lo que esta persona puede usar. Finanzas es de la agencia.
  const veGuia = (g: Guia) => (g.donde.seccion === "admin" ? isAdmin : canSee(g.donde.seccion) && (g.donde.seccion !== "products" || (!!activeStore && can("productos.editar"))));
  const irDesdeGuia = (g: Guia) => {
    if (g.donde.seccion === "admin") irA({ seccion: "admin", pestana: ["admin", "finanzas"] });
    else pedirDestino({ seccion: g.donde.seccion, partes: g.donde.abrir ? { herramienta: { cual: g.donde.abrir } } : {} });
  };

  const handleGuardLeave = () => {
    setGuardOpen(false);
    if (pendingSection) navigateTo(pendingSection);
    setPendingSection(null);
  };

  const handleGuardStay = () => {
    setGuardOpen(false);
    setPendingSection(null);
    descartarDestino();
  };

  // Clic en un aviso de la campana: cambia a la tienda del aviso y abre su sección (cada pantalla recoge su producto o su venta).
  useEffect(() => {
    return alPedirDestino(({ storeId, seccion }) => {
      if (storeId && storeId !== activeStore?.id) {
        if (!stores.some((s) => s.id === storeId)) {
          toast.error("Ese aviso es de una tienda a la que ya no tienes acceso.");
          descartarDestino();
          return;
        }
        setActiveStore(storeId);
      }
      if (seccion) handleSectionChange(seccion);
    });
  }, [stores, activeStore?.id, setActiveStore, handleSectionChange]);

  // ── Render ─────────────────────────────────────────────────────────────────
  // Sin ninguna cuenta no hay nada que mostrar: se avisa y se pide crear una. El equipo de Synkro trabaja sin tienda propia.
  if (sinTiendas && user && !canSeeAdmin) return <SinCuenta />;
  if (activeStore?.suspendida) return <PagoPendiente key={activeStore.id} tienda={activeStore} />;

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        menu={menu}
        actual={actual}
        onIr={irA}
        onBuscar={() => { setMobileMenuOpen(false); setBuscando(true); }}
        persona={{
          nombre: `${user?.name ?? ""} ${user?.lastName ?? ""}`.trim() || "Usuario",
          iniciales: inicialesDe(user?.name, user?.lastName),
          foto: user?.avatarUrl,
          cargo: isAdmin ? "Superadmin" : isAccountant ? "Contador" : activeStore?.roleName ?? "Sin tienda",
        }}
        rol={isAdmin ? "Superadmin" : isAccountant ? "Contador" : "Cliente"}
        isMobile={isMobile}
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onCollapsedChange={setSidebarCollapsed}
        onSynkrito={activeStore ? () => { setMobileMenuOpen(false); setSynkritoAbierto(true); } : undefined}
      />

      <main
        className={cn(
          "transition-all duration-300",
          isMobile ? "ml-0" : sidebarCollapsed ? "ml-20" : "ml-64"
        )}
      >
        <Header
          title={isMobile ? TITULO_CORTO[activeItem] ?? pageInfo.title : pageInfo.title}
          subtitle={pageInfo.subtitle}
          conTienda={isMobile || sidebarCollapsed}
          onPerfil={() => handleSectionChange("settings")}
        >
          <GuiaDeUso seccion={activeItem} ve={veGuia} onIr={irDesdeGuia} />
        </Header>

        {/* data-track-root: zona sobre la que se miden las posiciones del mapa de clics */}
        <div className={cn("p-4 pb-[calc(1.5rem+var(--barra))] md:p-8", activeStore && "pb-[calc(6rem+var(--barra))] md:pb-24")} data-track-root>
          {/*
           * LAZY MOUNT STRATEGY
           * Sections are mounted on first visit, then toggled with
           * display:none — React state is preserved across navigation.
           */}
          {/* La portada la ve cualquier rol; la del superadmin es la de la agencia. */}
          <div style={{ display: activeItem === "dashboard" ? "block" : "none" }}>
            {mounted.has("dashboard") && (isAdmin ? <InicioDeAgencia /> : <DashboardModule />)}
          </div>

          {canSee("cartera") && (
            <div style={{ display: activeItem === "cartera" ? "block" : "none" }}>
              {mounted.has("cartera") && <CarteraModule />}
            </div>
          )}

          {canSee("resumen") && (
            <div style={{ display: activeItem === "resumen" ? "block" : "none" }}>
              {mounted.has("resumen") && <DashboardModule />}
            </div>
          )}

          {canSee("estrategia") && (
            <div style={{ display: activeItem === "estrategia" ? "block" : "none" }}>
              {mounted.has("estrategia") && <EstrategiaModule />}
            </div>
          )}

          {canSee("ai-products") && (
            <div style={{ display: activeItem === "ai-products" ? "block" : "none" }}>
              {mounted.has("ai-products") && <AIProductsModule />}
            </div>
          )}

          {canSee("products") && (
            <div style={{ display: activeItem === "products" ? "block" : "none" }}>
              {mounted.has("products") && <ProductsModule />}
            </div>
          )}

          {canSee("linea") && activeStore && (
            <div style={{ display: activeItem === "linea" ? "block" : "none" }}>
              {mounted.has("linea") && <LineaGraficaModule key={activeStore.id} storeId={activeStore.id} puedeEditar={can("productos.editar")} />}
            </div>
          )}

          {canSee("marketplaces") && (
            <div style={{ display: activeItem === "marketplaces" ? "block" : "none" }}>
              {mounted.has("marketplaces") && <MarketplacesModule />}
            </div>
          )}

          {canSee("crm") && (
            <div style={{ display: activeItem === "crm" ? "block" : "none" }}>
              {mounted.has("crm") && <CrmModule />}
            </div>
          )}

          {canSee("analytics") && (
            <div style={{ display: activeItem === "analytics" ? "block" : "none" }}>
              {mounted.has("analytics") && <AnalyticsModule />}
            </div>
          )}

          {canSee("referidos") && (
            <div style={{ display: activeItem === "referidos" ? "block" : "none" }}>
              {mounted.has("referidos") && <ReferidosModule />}
            </div>
          )}

          {canSee("conecta-ia") && (
            <div style={{ display: activeItem === "conecta-ia" ? "block" : "none" }}>
              {mounted.has("conecta-ia") && <ConectaTuIaModule visible={activeItem === "conecta-ia"} />}
            </div>
          )}

          <div style={{ display: activeItem === "settings" ? "block" : "none" }}>
            {mounted.has("settings") && <ConfiguracionModule />}
          </div>

          {canSeeAdmin && (
            <div style={{ display: activeItem === "admin" ? "block" : "none" }}>
              {mounted.has("admin") && <AdminModule />}
            </div>
          )}

          {/* Sección restringida para esta cuenta */}
          {!canSee(activeItem) && (
            <div className="flex flex-col items-center justify-center py-32 text-center">
              <div className="w-20 h-20 rounded-2xl glass flex items-center justify-center mb-6 border border-border">
                <Lock className="w-10 h-10 text-muted-foreground opacity-60" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Sección no disponible</h2>
              <p className="text-muted-foreground max-w-sm">
                Tu cuenta no tiene acceso a esta sección. Si necesitas entrar, escríbele a tu
                administrador.
              </p>
            </div>
          )}

          {/* Placeholder for sections not yet implemented */}
          {canSee(activeItem) &&
            (!IMPLEMENTED.includes(activeItem) || (activeItem === "admin" && !canSeeAdmin)) && (
              <ComingSoonSection section={activeItem} />
            )}
        </div>
      </main>

      {isMobile && <BarraInferior pestanas={pestanasDeLaBarra(menu, rol)} actual={actual.item} onIr={irA} onMas={() => setMobileMenuOpen(true)} />}
      <Buscador abierto={buscando} onAbierto={setBuscando} menu={menu} onIr={irA} verProductos={canSee("products")} />

      {/* Registro de actividad (solo con el aviso de privacidad aceptado) */}
      <ActivityTracker section={activeItem} />

      <Synkrito abierto={synkritoAbierto} onAbierto={setSynkritoAbierto} pantalla={activeItem === "resumen" ? "dashboard" : activeItem} onIr={irDesdeSynkrito} />

      <NavigationGuardDialog
        open={guardOpen}
        sectionName={pageTitles[activeItem]?.title ?? activeItem}
        onLeave={handleGuardLeave}
        onStay={handleGuardStay}
      />
    </div>
  );
}

// ─── Public export ────────────────────────────────────────────────────────────

export function DashboardLayout() {
  return (
    <FormDraftProvider>
      <DashboardContent />
    </FormDraftProvider>
  );
}
