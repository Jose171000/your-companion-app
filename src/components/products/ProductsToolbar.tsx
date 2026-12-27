import { useCuentasPorCanal } from "@/components/marketplaces/AccountChooser";
import { useEffect, useState } from "react";
import { useStores } from "@/contexts/StoreContext";
import { Search, CalendarHeart, PackagePlus, Plus, Download, FileSpreadsheet, Tag } from "lucide-react";
import { BulkEditDialog } from "./BulkEditDialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const MARKETPLACES = [
  { id: "mercadolibre", name: "MercadoLibre" },
  { id: "amazon", name: "Amazon" },
  { id: "shopify", name: "Shopify" },
  { id: "woocommerce", name: "WooCommerce" },
  { id: "falabella", name: "Falabella" },
  { id: "ripley", name: "Ripley" },
  { id: "juntoz", name: "Juntoz" },
  { id: "yape", name: "Yape" },
];

interface ProductsToolbarProps {
  search: string;
  onSearchChange: (v: string) => void;
  marketplace: string;
  onMarketplaceChange: (v: string) => void;
  inStock: boolean;
  onInStockChange: (v: boolean) => void;
  onNewProduct: () => void;
  onCrearCombo: () => void;
  onExport: (format: "csv" | "xlsx" | "json") => void;
  /** Excel con los atributos de cada categoría; sin canal salen todos */
  onExportFichas: (canal?: string) => void;
  /** Abre el descuento general para los productos que se ven en la lista */
  onDescuento?: () => void;
  /** Fotos para Navidad, San Valentín, Black Friday… */
  onFechas: () => void;
}

/** Canales que tienen ficha que exportar. */
const CANALES_CON_FICHA = [
  { id: "falabella", name: "Falabella" },
  { id: "mercadolibre", name: "Mercado Libre" },
  { id: "ripley", name: "Ripley" },
  { id: "woocommerce", name: "WooCommerce" },
];

/** Canales que tiene la tienda conectados o con publicaciones, más el que está elegido (para poder quitarlo). */
function useCanalesDeLaTienda(elegido: string) {
  const porCanal = useCuentasPorCanal();
  const ids = new Set<string>(Object.keys(porCanal));
  if (elegido) ids.add(elegido);
  const conocidos = MARKETPLACES.filter((m) => ids.has(m.id));
  const otros = [...ids].filter((id) => !MARKETPLACES.some((m) => m.id === id)).map((id) => ({ id, name: id }));
  return [...conocidos, ...otros];
}

export function ProductsToolbar({
  search,
  onSearchChange,
  marketplace,
  onMarketplaceChange,
  inStock,
  onInStockChange,
  onNewProduct,
  onCrearCombo,
  onFechas,
  onExport,
  onExportFichas,
  onDescuento,
}: ProductsToolbarProps) {
  const [localSearch, setLocalSearch] = useState(search);
  const [edicionMasiva, setEdicionMasiva] = useState(false);
  const canales = useCanalesDeLaTienda(marketplace);
  const { can } = useStores();

  // Debounce search → notify parent after 400 ms
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== search) onSearchChange(localSearch);
    }, 400);
    return () => clearTimeout(timer);
  }, [localSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  // If parent resets search (e.g. clear filters), sync local state
  useEffect(() => {
    if (search === "" && localSearch !== "") setLocalSearch("");
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col 2xl:flex-row gap-3 items-start 2xl:items-center justify-between">
      {/* ── Filters ─────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3 w-full 2xl:w-auto flex-1 min-w-0">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            id="products-search-input"
            placeholder="Buscar por nombre, SKU o UPC..."
            className="pl-10 bg-secondary/50 border-border focus:border-primary h-10"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
          />
        </div>

        {/* Marketplace filter */}
        <Select
          value={marketplace || "__all__"}
          onValueChange={(v) => onMarketplaceChange(v === "__all__" ? "" : v)}
        >
          <SelectTrigger
            id="products-marketplace-filter"
            className="w-full sm:w-48 bg-secondary/50 border-border h-10 shrink-0"
          >
            <SelectValue placeholder="Marketplace" />
          </SelectTrigger>
          <SelectContent className="glass">
            <SelectItem value="__all__">Todos los canales</SelectItem>
            {canales.map((mp) => (
              <SelectItem key={mp.id} value={mp.id}>
                {mp.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* In-stock toggle */}
        <div className="flex items-center gap-2 h-10 px-1 shrink-0">
          <Switch
            id="products-in-stock-toggle"
            checked={inStock}
            onCheckedChange={onInStockChange}
          />
          <Label htmlFor="products-in-stock-toggle" className="text-sm cursor-pointer whitespace-nowrap">
            Solo en stock
          </Label>
        </div>
      </div>

      {/* ── Export & New product buttons ───────────────────── */}
      <div className="flex flex-wrap w-full 2xl:w-auto gap-2 2xl:shrink-0 min-w-0">
        {can("productos.descargar") && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex-1 2xl:flex-none font-semibold">
                <Download className="w-4 h-4 mr-2" />
                Exportar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onExport("csv")}>Exportar como CSV</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport("xlsx")}>Exportar como Excel</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport("json")}>Exportar como JSON</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="max-w-64 text-xs font-normal text-muted-foreground">
                Fichas por canal (Excel): una hoja por categoría, con sus atributos
              </DropdownMenuLabel>
              <DropdownMenuItem onClick={() => onExportFichas()}>Todos los canales</DropdownMenuItem>
              {CANALES_CON_FICHA.filter((c) => canales.some((x) => x.id === c.id)).map((c) => (
                <DropdownMenuItem key={c.id} onClick={() => onExportFichas(c.id)}>Solo {c.name}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {can("productos.editar") && (
          <Button variant="outline" className="flex-1 2xl:flex-none font-semibold" onClick={() => setEdicionMasiva(true)}>
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Edición masiva
          </Button>
        )}

        {onDescuento && can("inventario.editar") && (
          <Button variant="outline" className="flex-1 2xl:flex-none font-semibold" onClick={onDescuento}>
            <Tag className="w-4 h-4 mr-2" />
            Descuento
          </Button>
        )}

        {can("productos.editar") && (
          <Button variant="outline" className="flex-1 2xl:flex-none font-semibold" onClick={onCrearCombo}>
            <PackagePlus className="w-4 h-4 mr-2" />
            Crear combo
          </Button>
        )}

        {can("productos.editar") && (
          <Button variant="outline" className="flex-1 2xl:flex-none font-semibold" onClick={onFechas}>
            <CalendarHeart className="w-4 h-4 mr-2" />
            Fechas comerciales
          </Button>
        )}

        {can("productos.editar") && (
          <Button
            id="products-new-btn"
            onClick={onNewProduct}
            className="flex-1 2xl:flex-none gradient-primary glow-primary font-semibold"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nuevo Producto
          </Button>
        )}
      </div>
      <BulkEditDialog open={edicionMasiva} onOpenChange={setEdicionMasiva} />
    </div>
  );
}
