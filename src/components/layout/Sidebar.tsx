import { useEffect, useState } from "react";
import {
  ArrowRight, BarChart3, ChevronDown, FileText, Gift, Home, LayoutGrid, type LucideIcon, Package, Palette, PanelLeftClose, PanelLeftOpen, Plug, Search,
  Settings, ShieldCheck, Sparkles, Store, Target, Users, Wallet, X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { FotoDePersona } from "@/components/common/FotoDePersona";
import { ThemeToggle } from "@/components/ThemeToggle";
import { StoreSwitcher } from "@/components/stores/StoreSwitcher";
import { CaraDeSynkrito } from "@/components/synkrito/Synkrito";
import type { Contador, GrupoDeMenu, Hijo, ItemDeMenu, Lugar } from "@/lib/menu";
import { cn } from "@/lib/utils";

/** Estas nunca se restringen: sin las dos primeras la app sería inusable, y la IA solo puede lo que el rol permite. */
const ALWAYS_ALLOWED = ["dashboard", "settings", "conecta-ia"];

/**
 * ¿El usuario puede ver esta sección? El administrador siempre puede,
 * y una lista vacía significa acceso completo.
 */
export function isSectionAllowed(
  sectionId: string,
  allowedSections?: string[] | null,
  isAdmin?: boolean,
): boolean {
  if (isAdmin) return true;
  if (ALWAYS_ALLOWED.includes(sectionId)) return true;
  if (!allowedSections || allowedSections.length === 0) return true;
  // La línea gráfica es parte de Productos: se ve con ese mismo permiso.
  return allowedSections.includes(sectionId === "linea" ? "products" : sectionId);
}

export const ICONOS: Record<string, LucideIcon> = {
  dashboard: Home, cartera: Users, estrategia: Target, finanzas: Wallet, facturacion: FileText, superadmin: ShieldCheck, resumen: LayoutGrid,
  products: Package, "ai-products": Sparkles, linea: Palette, marketplaces: Store, analytics: BarChart3, crm: Users, referidos: Gift, "conecta-ia": Plug, settings: Settings,
};

const TONO: Record<Contador["tono"], string> = {
  error: "bg-[#FBE3DF] text-[#A3261A]",
  aviso: "bg-[#FDEBC8] text-[#8A4B06]",
  nuevo: "bg-[#FFD21E] text-[#111111]",
};
const Marca = ({ c }: { c: Contador }) => (
  <span className={cn("shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums", TONO[c.tono])} title={c.detalle}>
    {c.texto}{c.detalle && <span className="sr-only"> ({c.detalle})</span>}
  </span>
);

const base = "flex w-full items-center rounded-[10px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const activo = "bg-[#FFF3C4] font-semibold text-[#111111] dark:bg-[#FCCB34]/20 dark:text-[#FCCB34]";
const inactivo = "font-medium text-[#3D3C38] hover:bg-[#F7F6F2] dark:text-[#C9C9CE] dark:hover:bg-[#1F1F1F]";

interface SidebarProps {
  menu: GrupoDeMenu[];
  /** Lo que se está viendo (ver `lugarActual`). */
  actual: { item: string | null; hijo: string | null };
  onIr: (lugar: Lugar) => void;
  onBuscar: () => void;
  persona: { nombre: string; iniciales: string; foto?: string | null; cargo: string };
  rol: string;
  /** En el celular es una hoja que se abre desde «Más». */
  isMobile: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  /** Abre el chat de Synkrito; sin él (nadie eligió tienda) no se muestra su tarjeta */
  onSynkrito?: () => void;
}

/** La tarjeta de Synkrito al pie del menú. Plegado, solo su cara. */
function TarjetaDeSynkrito({ onAbrir, plegado }: { onAbrir: () => void; plegado?: boolean }) {
  if (plegado) {
    return (
      <button type="button" onClick={onAbrir} aria-label="Hablar con Synkrito" title="Hablar con Synkrito" className="mx-auto mb-3 block rounded-full transition-transform hover:scale-105">
        <CaraDeSynkrito className="h-11 w-11" />
      </button>
    );
  }
  return (
    <button type="button" onClick={onAbrir} aria-label="Hablar con Synkrito" className="group mx-3 my-3 flex shrink-0 items-center gap-3 rounded-[14px] bg-[#111111] p-2.5 text-left text-white transition-colors hover:bg-black dark:bg-[#1F1F1F] dark:hover:bg-[#262626]">
      <CaraDeSynkrito className="h-[42px] w-[42px]" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-tight">Synkrito</span>
        <span className="mt-0.5 block text-[11px] leading-snug text-white/75">Hago la chamba por ti. Pídeme algo.</span>
      </span>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#FFD21E] text-[#111111] transition-transform group-hover:translate-x-0.5">
        <ArrowRight className="h-4 w-4" />
      </span>
    </button>
  );
}

function Fila({ item, es, hijo, abierto, onAbrir, onIr, isMobile }: {
  item: ItemDeMenu; es: boolean; hijo: string | null; abierto: boolean; onAbrir: (abierto: boolean) => void; onIr: (l: Lugar) => void; isMobile: boolean;
}) {
  const Icono = ICONOS[item.id] ?? LayoutGrid;
  const conHijos = item.hijos.length > 0;
  const tocar = () => {
    // Al ir a una sección el menú del celular se cierra: ahí el primer toque solo muestra lo que tiene dentro.
    if (conHijos && (es || isMobile)) return onAbrir(!abierto);
    onAbrir(true);
    onIr(item.lugar);
  };
  return (
    <div>
      <button type="button" onClick={tocar} aria-current={es ? "page" : undefined} aria-expanded={conHijos ? abierto : undefined} className={cn(base, "min-h-10 gap-2.5 px-2.5 text-sm", es ? activo : inactivo)}>
        <Icono className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
        <span className="flex-1 truncate">{item.etiqueta}</span>
        {item.contador && <Marca c={item.contador} />}
        {conHijos && <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 opacity-60 transition-transform", abierto && "rotate-180")} />}
      </button>
      {conHijos && abierto && (
        <div className="mb-1.5 ml-[19px] mt-0.5 space-y-px border-l border-border pl-3 dark:border-white/15">
          {item.hijos.map((h: Hijo) => (
            <button key={h.id} type="button" onClick={() => onIr(h.lugar)} aria-current={es && h.id === hijo ? "true" : undefined}
              className={cn(base, "min-h-[34px] gap-2 rounded-lg px-2.5 text-[13px]", es && h.id === hijo ? "bg-[#F7F6F2] font-semibold text-[#111111] dark:bg-white/10 dark:text-white" : "font-medium text-[#5F5E58] hover:bg-[#F7F6F2] dark:text-[#A1A1AA] dark:hover:bg-[#1F1F1F]")}>
              <span className="flex-1 truncate">{h.etiqueta}</span>
              {h.contador && <Marca c={h.contador} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Sidebar({ menu, actual, onIr, onBuscar, persona, rol, isMobile, mobileOpen, onMobileClose, collapsed: plegadoPedido, onCollapsedChange, onSynkrito }: SidebarProps) {
  const collapsed = plegadoPedido && !isMobile;
  // Solo un submenú abierto a la vez: el de lo que se está viendo, hasta que se abra otro.
  const [abierto, setAbierto] = useState<string | null>(actual.item);
  useEffect(() => setAbierto(actual.item), [actual.item]);
  useEffect(() => {
    if (!isMobile || !mobileOpen) return;
    const cerrar = (e: KeyboardEvent) => { if (e.key === "Escape") onMobileClose(); };
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [isMobile, mobileOpen, onMobileClose]);

  const configuracion: Lugar = { seccion: "settings" };
  const enConfiguracion = actual.item === "settings";

  return (
    <>
      {isMobile && mobileOpen && <div className="fixed inset-0 z-50 bg-black/40" onClick={onMobileClose} aria-hidden />}
      <aside
        aria-label="Menú"
        // Cerrado no debe recibir el foco del teclado.
        {...(isMobile && !mobileOpen ? { inert: "" } : {})}
        className={cn(
          "fixed left-0 top-0 z-50 flex h-dvh flex-col border-r border-border bg-white dark:border-white/20 dark:bg-[#111111]",
          isMobile ? cn("w-[min(18rem,86vw)] transition-transform duration-300", mobileOpen ? "translate-x-0" : "-translate-x-full") : cn("transition-all duration-300", collapsed ? "w-20" : "w-64"),
        )}
      >
        <div className={cn("flex shrink-0 items-center gap-2 px-5 pb-3 pt-5", collapsed && "justify-center px-0")}>
          {collapsed ? <img src="/synkro-icono.png" alt="Synkro AI" className="h-9 w-9" /> : (
            <>
              <Logo className="h-[30px]" />
              <span className="ml-auto rounded-full bg-[#F0EEE8] px-2 py-0.5 text-[11px] font-semibold text-[#3D3C38] dark:bg-white/10 dark:text-white">{rol}</span>
              {isMobile && <Button variant="ghost" size="icon" className="-mr-2 h-9 w-9" aria-label="Cerrar el menú" onClick={onMobileClose}><X className="h-5 w-5" /></Button>}
            </>
          )}
        </div>

        <div className={cn("shrink-0 px-3 pb-3", collapsed && "flex justify-center")}>
          {collapsed ? (
            <Button variant="outline" size="icon" aria-label="Buscar o ir a…" title="Buscar o ir a… (Ctrl K)" onClick={onBuscar}><Search className="h-4 w-4" /></Button>
          ) : (
            <button type="button" onClick={onBuscar} className="flex h-10 w-full items-center gap-2 rounded-[10px] border border-border bg-[#F7F6F2] px-2.5 text-left text-[13px] text-[#5F5E58] transition-colors hover:border-[#111111]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/15 dark:bg-[#1A1A1A] dark:text-[#A1A1AA]">
              <Search className="h-4 w-4" />
              <span className="flex-1">Buscar o ir a…</span>
              {!isMobile && <kbd className="rounded-[5px] border border-border bg-white px-1.5 py-px font-sans text-[11px] dark:border-white/15 dark:bg-[#111111]">Ctrl K</kbd>}
            </button>
          )}
        </div>

        <nav aria-label="Secciones" className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-3 pb-2 scrollbar-thin">
          {menu.map((g, i) => (
            <div key={g.titulo} className={cn("space-y-0.5", collapsed && i > 0 && "border-t border-border pt-3 dark:border-white/15")}>
              {!collapsed && <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[.06em] text-[#6B6A63] dark:text-[#A1A1AA]">{g.titulo}</p>}
              {!collapsed && g.conTienda && <StoreSwitcher enElMenu />}
              {g.items.map((item) => {
                const es = actual.item === item.id;
                if (!collapsed) {
                  return <Fila key={item.id} item={item} es={es} hijo={actual.hijo} abierto={abierto === item.id} onAbrir={(v) => setAbierto(v ? item.id : null)} onIr={onIr} isMobile={isMobile} />;
                }
                const Icono = ICONOS[item.id] ?? LayoutGrid;
                return (
                  <button key={item.id} type="button" onClick={() => onIr(item.lugar)} title={item.etiqueta} aria-label={item.contador?.detalle ? `${item.etiqueta}: ${item.contador.detalle}` : item.etiqueta} aria-current={es ? "page" : undefined}
                    className={cn(base, "relative mx-auto h-11 w-11 justify-center", es ? activo : inactivo)}>
                    <Icono className="h-5 w-5" strokeWidth={1.8} />
                    {item.contador && item.contador.tono !== "nuevo" && <span aria-hidden className={cn("absolute right-1.5 top-1.5 h-2 w-2 rounded-full", item.contador.tono === "error" ? "bg-[#C8331F]" : "bg-[#D97706]")} />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {onSynkrito && <TarjetaDeSynkrito onAbrir={onSynkrito} plegado={collapsed} />}

        <div className={cn("shrink-0 space-y-1 border-t border-border px-3 py-2.5 dark:border-white/20", collapsed && "flex flex-col items-center")}>
          <button type="button" onClick={() => onIr(configuracion)} aria-current={enConfiguracion ? "page" : undefined} title={collapsed ? "Configuración" : undefined} aria-label="Configuración"
            className={cn(base, enConfiguracion ? activo : inactivo, collapsed ? "h-11 w-11 justify-center" : "min-h-10 gap-2.5 px-2.5 text-sm")}>
            <Settings className={collapsed ? "h-5 w-5" : "h-[18px] w-[18px]"} strokeWidth={1.8} />
            {!collapsed && "Configuración"}
          </button>
          <div className={cn("flex items-center gap-2.5", collapsed ? "flex-col" : "px-2.5 py-1")}>
            <FotoDePersona foto={persona.foto} iniciales={persona.iniciales} className="h-[30px] w-[30px] shrink-0 text-xs" />
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{persona.nombre}</span>
                <span className="block truncate text-[11px] text-[#5F5E58] dark:text-[#A1A1AA]">{persona.cargo}</span>
              </span>
            )}
            {isMobile && <ThemeToggle />}
            {!isMobile && (
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground" aria-label={collapsed ? "Abrir el menú" : "Plegar el menú"} title={collapsed ? "Abrir el menú" : "Plegar el menú"} onClick={() => onCollapsedChange(!collapsed)}>
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </Button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
