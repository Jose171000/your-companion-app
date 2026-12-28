import { MarketplaceConnection, UserListing } from "@/lib/sync-api";
import { estadoDeCuenta } from "@/lib/canales-logic";
import { tiempoRelativo } from "@/lib/notifications-api";
import type { MarketplaceDef } from "./MarketplacesModule";
import { Chip } from "@/components/common/Chip";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Download, Loader2, MoreHorizontal, Plus, Unlink } from "lucide-react";

const CAJA = "rounded-2xl border border-border bg-card dark:border-white/10";

function Logo({ marketplace, className }: { marketplace: MarketplaceDef; className?: string }) {
  return (
    <div className={cn("flex h-11 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl px-1.5 py-1 dark:bg-[#EAEAEA]", className)}>
      {marketplace.logo
        ? <img src={marketplace.logo} alt="" className={cn("h-full w-full object-contain", marketplace.imgClass)} />
        // Canales sin logo PNG: se dibuja el nombre corto en su lugar.
        : <span className="text-[13px] font-bold tracking-tight text-foreground dark:text-[#111111]">{marketplace.logoText ?? marketplace.name}</span>}
    </div>
  );
}

const nombreDeCuenta = (c: MarketplaceConnection) => c.label || c.externalNickname || c.externalUserId;

interface ConectadoProps {
  marketplace: MarketplaceDef;
  /** Las cuentas de este canal que la tienda tiene conectadas (hasta `maxAccounts`) */
  connections: MarketplaceConnection[];
  listings: UserListing[];
  maxAccounts: number;
  /** Solo quien puede conectar canales agrega, importa y desconecta */
  canManage: boolean;
  isConnecting: boolean;
  onConnect: () => void;
  onImport: () => void;
  onDisconnect: (connection: MarketplaceConnection) => void;
}

/** Un canal conectado: una fila por cuenta, con lo que tiene publicado en ella. */
export function CanalConectado({ marketplace, connections, listings, maxAccounts, canManage, isConnecting, onConnect, onImport, onDisconnect }: ConectadoProps) {
  const lleno = connections.length >= maxAccounts;
  const hayActiva = connections.some((c) => c.status === "active");
  return (
    <article className={cn(CAJA, "min-w-0 p-4 md:p-5")} aria-label={marketplace.name}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Logo marketplace={marketplace} />
        <div className="min-w-0 flex-1">
          <h4 className="font-bold leading-tight">{marketplace.name}</h4>
          <p className="text-xs text-muted-foreground">{connections.length} {connections.length === 1 ? "cuenta" : "cuentas"} de {maxAccounts}</p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2 max-sm:w-full">
            {hayActiva && <Button variant="outline" size="sm" className="max-sm:flex-1" onClick={onImport}><Download className="h-3.5 w-3.5" /> Importar</Button>}
            {!lleno && (
              <Button variant="outline" size="sm" className="max-sm:flex-1" disabled={isConnecting} onClick={onConnect}>
                {isConnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Otra cuenta ({connections.length}/{maxAccounts})
              </Button>
            )}
          </div>
        )}
      </div>

      <ul className="mt-3">
        {connections.map((c) => {
          const activa = c.status === "active";
          const e = estadoDeCuenta(c, listings, connections.length);
          const nombre = nombreDeCuenta(c);
          const otro = c.label ? c.externalNickname || c.externalUserId : null;
          return (
            <li key={c.id} className="flex items-center gap-3 border-t border-[#F0EEE8] py-3 last:pb-0 dark:border-white/10">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="min-w-0 break-words text-sm font-semibold">{nombre}</span>
                  <Chip tono={activa ? "verde" : "rojo"}>{activa ? "Conectado" : "Caída"}</Chip>
                </p>
                {otro && otro !== nombre && <p className="truncate text-xs text-muted-foreground">{otro}</p>}
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {e.activas} {e.activas === 1 ? "publicación activa" : "publicaciones activas"}
                  {e.enProceso > 0 && ` · ${e.enProceso} en proceso`}
                  {e.pausadas > 0 && ` · ${e.pausadas} ${e.pausadas === 1 ? "pausada" : "pausadas"}`}
                  {e.conError > 0 && <> · <span className="font-semibold text-[#A3261A] dark:text-red-300">{e.conError} con error</span></>}
                  {e.ultima && ` · sincronizado ${tiempoRelativo(e.ultima)}`}
                </p>
              </div>
              {canManage && !activa && <Button size="sm" disabled={isConnecting} onClick={onConnect}>Reconectar</Button>}
              {canManage && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label={`Más opciones de ${nombre}`}><MoreHorizontal className="h-4 w-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem className="text-destructive focus:text-destructive dark:text-red-300" onSelect={() => onDisconnect(c)}><Unlink className="mr-2 h-3.5 w-3.5" /> Desconectar</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}

export function CanalDisponible({ marketplace, canManage, isConnecting, onConnect }: { marketplace: MarketplaceDef; canManage: boolean; isConnecting: boolean; onConnect: () => void }) {
  return (
    <article className={cn(CAJA, "flex min-w-0 items-center gap-3 p-4", !marketplace.available && "opacity-60")} aria-label={marketplace.name}>
      <Logo marketplace={marketplace} className="w-14" />
      <div className="min-w-0 flex-1">
        <h4 className="text-sm font-bold leading-tight">{marketplace.name}</h4>
        <p className="text-xs text-muted-foreground">{marketplace.available ? marketplace.tipo : "Próximamente"}</p>
      </div>
      {marketplace.available && canManage && (
        <Button size="sm" className="shrink-0" disabled={isConnecting} onClick={onConnect} aria-label={`Conectar ${marketplace.name}`}>
          {isConnecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Conectar
        </Button>
      )}
    </article>
  );
}
