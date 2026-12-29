import { SlidersHorizontal } from "lucide-react";
import type { MarketplaceConnection } from "@/lib/sync-api";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateRangeFilter, type RangoDeFechas } from "@/components/common/DateRangeFilter";
import { channelName } from "./format";

export const ENVIOS: Record<string, string> = {
  all: "Todos los envíos",
  comprador: "Pagado por el cliente",
  gratis: "Envío gratis para el cliente",
  retiro: "Retiro en tienda",
  sin_dato: "Sin dato de envío",
};
export const nombreDeCuenta = (a: MarketplaceConnection) => a.label || a.externalNickname || a.externalUserId;

interface Props {
  rango: RangoDeFechas;
  onRango: (r: RangoDeFechas) => void;
  canal: string;
  canales: string[];
  onCanal: (v: string) => void;
  cuenta: string;
  /** Cuentas del canal elegido; con una sola no hay qué elegir. */
  cuentas: MarketplaceConnection[];
  onCuenta: (v: string) => void;
  envio: string;
  /** Sin esto no se ofrece el filtro de envío. */
  onEnvio?: (v: string) => void;
  /** Cuántos filtros se cambiaron. */
  activos: number;
  onLimpiar: () => void;
}

const Campo = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-semibold text-muted-foreground">{titulo}</p>
    {children}
  </div>
);

/** El botón «Filtros» de Ventas: periodo, canal, cuenta y envío en un solo lugar. */
export function FiltrosDeVentas({ rango, onRango, canal, canales, onCanal, cuenta, cuentas, onCuenta, envio, onEnvio, activos, onLimpiar }: Props) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-10 shrink-0 gap-2" aria-label={activos ? `Filtros: ${activos} en uso` : "Filtros"}>
          <SlidersHorizontal className="h-4 w-4" /> Filtros
          {activos > 0 && <span aria-hidden className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#111111] px-1.5 text-[11px] font-bold text-white dark:bg-white dark:text-[#111111]">{activos}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={16} className="max-h-[var(--radix-popover-content-available-height)] w-[min(23rem,calc(100vw-2rem))] space-y-4 overflow-y-auto">
        <Campo titulo="Periodo"><DateRangeFilter value={rango} onChange={onRango} /></Campo>
        <Campo titulo="Canal">
          <Select value={canal} onValueChange={onCanal}>
            <SelectTrigger aria-label="Canal"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los canales</SelectItem>
              {canales.map((c) => <SelectItem key={c} value={c}>{channelName(c)}</SelectItem>)}
            </SelectContent>
          </Select>
        </Campo>
        {cuentas.length > 1 && (
          <Campo titulo="Cuenta">
            <Select value={cuenta} onValueChange={onCuenta}>
              <SelectTrigger aria-label="Cuenta"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las cuentas</SelectItem>
                {cuentas.map((a) => <SelectItem key={a.id} value={a.id}>{nombreDeCuenta(a)}</SelectItem>)}
              </SelectContent>
            </Select>
          </Campo>
        )}
        {onEnvio && (
          <Campo titulo="Envío">
            <Select value={envio} onValueChange={onEnvio}>
              <SelectTrigger aria-label="Envío"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(ENVIOS).map(([v, n]) => <SelectItem key={v} value={v}>{n}</SelectItem>)}</SelectContent>
            </Select>
          </Campo>
        )}
        <Button variant="ghost" size="sm" className="w-full" disabled={!activos} onClick={onLimpiar}>Quitar filtros</Button>
      </PopoverContent>
    </Popover>
  );
}
