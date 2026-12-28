import { useState } from "react";
import { Check, ChevronDown, ChevronsUpDown, Plus, Settings2, Store as StoreIcon } from "lucide-react";
import { ROLE_LABELS, StoreSummary } from "@/lib/stores-api";
import { useStores } from "@/contexts/StoreContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateStoreDialog } from "./CreateStoreDialog";
import { ManageStoreDialog } from "./ManageStoreDialog";

const iniciales = (nombre?: string) => (nombre ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "–";

/**
 * Nombre de la tienda activa, en la cabecera o dentro del menú lateral. Al hacer clic se despliegan todas
 * las tiendas a las que el usuario tiene acceso.
 */
export function StoreSwitcher({ enElMenu }: { enElMenu?: boolean }) {
  const { stores, activeStore, setActiveStore, isLoading, canCreateStores } = useStores();
  const [createOpen, setCreateOpen] = useState(false);
  const [manage, setManage] = useState<StoreSummary | null>(null);

  if (isLoading && !activeStore) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {enElMenu ? (
            <button type="button" aria-label={`Tienda: ${activeStore?.name ?? "ninguna"}. Cambiar de tienda`} className="mb-1 flex w-full items-center gap-2.5 rounded-[10px] border border-border bg-white px-2.5 py-2 text-left transition-colors hover:border-[#111111]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/15 dark:bg-[#1A1A1A]">
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-[#111111] text-[11px] font-bold text-white dark:bg-white/15">{iniciales(activeStore?.name)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{activeStore?.name ?? "Sin tienda"}</span>
                <span className="block truncate text-[11px] text-[#5F5E58] dark:text-[#A1A1AA]">{stores.length > 1 ? `Cambiar entre ${stores.length} tiendas` : activeStore ? activeStore.roleName ?? ROLE_LABELS[activeStore.role] : "Elige una"}</span>
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
            </button>
          ) : <Button variant="outline" size="sm" className="gap-2 max-w-[7.5rem] max-sm:px-2.5 sm:max-w-[16rem]">
            <StoreIcon className="hidden w-4 h-4 shrink-0 sm:block" />
            <span className="truncate">{activeStore?.name ?? "Sin tienda"}</span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
          </Button>}
        </DropdownMenuTrigger>

        <DropdownMenuContent align={enElMenu ? "start" : "end"} className="w-72 max-w-[calc(100vw-2rem)]">
          <DropdownMenuLabel className="text-xs text-muted-foreground">Tus tiendas</DropdownMenuLabel>

          {/* Con muchas tiendas la lista se desplaza sola; las acciones de abajo quedan siempre a la vista */}
          <div className="max-h-[min(45vh,22rem)] overflow-y-auto overscroll-contain">
            {stores.map((s) => (
              <DropdownMenuItem key={s.id} className="gap-2 justify-between" onSelect={() => setActiveStore(s.id)}>
                <span className="flex items-center gap-2 min-w-0">
                  <Check className={`w-3.5 h-3.5 shrink-0 ${s.id === activeStore?.id ? "opacity-100" : "opacity-0"}`} />
                  <span className="truncate">{s.name}</span>
                </span>
                <span className="text-[10px] text-muted-foreground shrink-0">{s.roleName ?? ROLE_LABELS[s.role]}</span>
              </DropdownMenuItem>
            ))}
          </div>

          <DropdownMenuSeparator />
          {activeStore && (
            <DropdownMenuItem className="gap-2" onSelect={() => setManage(activeStore)}>
              <Settings2 className="w-4 h-4" /> Equipo y enlace de «{activeStore.name}»
            </DropdownMenuItem>
          )}
          {canCreateStores ? (
            <DropdownMenuItem className="gap-2" onSelect={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Crear tienda
            </DropdownMenuItem>
          ) : (
            <p className="px-2 py-1.5 text-[11px] leading-snug text-muted-foreground">
              Tu cuenta se creó por invitación: puedes entrar a las tiendas que te compartan, pero no crear tiendas propias.
            </p>
          )}

        </DropdownMenuContent>
      </DropdownMenu>

      <CreateStoreDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ManageStoreDialog store={manage} onClose={() => setManage(null)} />
    </>
  );
}
