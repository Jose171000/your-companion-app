import { useContext } from "react";
import { ImageOff, Package, Sparkles } from "lucide-react";
import { useCuentasPorCanal } from "@/components/marketplaces/AccountChooser";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { pastillasDeCanal, POCO_STOCK, precioDeTarjeta, type TonoDeCanal } from "@/lib/cuadricula-logic";
import type { Product, ProductOverview } from "@/lib/products-api";
import { cn } from "@/lib/utils";
import { AccionesDeFila } from "./AccionesDeFila";
import { InsigniaDeCombo } from "./combos/ContenidoDelCombo";
import { OptimizacionCell, OptimizacionContext } from "./mejoras/OptimizacionCell";
import type { RowHandlers, Seleccion } from "./ProductsRows";
import { nombreDeCanal } from "./ProductsToolbar";

const PASTILLA: Record<TonoDeCanal, string> = {
  ok: "bg-[#E3F3EA] text-[#1A6B43] dark:bg-green-500/15 dark:text-green-300",
  error: "bg-[#FBE3DF] text-[#A3261A] dark:bg-red-500/15 dark:text-red-300",
  pendiente: "bg-[#FDEBC8] text-[#8A4B06] dark:bg-yellow-500/15 dark:text-yellow-300",
  pausado: "bg-[#E4ECFB] text-[#27509B] dark:bg-blue-500/15 dark:text-blue-300",
  falta: "border border-dashed border-[#C9C6BC] text-[#5F5E58] dark:border-white/25 dark:text-[#A1A1AA]",
};
const rejilla = "grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))] sm:gap-3.5";

interface Props extends RowHandlers {
  products: Product[];
  overview?: Record<string, ProductOverview>;
  overviewLoading?: boolean;
  isLoading: boolean;
  isError: boolean;
  seleccion?: Seleccion;
}

function Tarjeta({ producto, overview, overviewLoading, conectados, seleccion, onSheet, ...acciones }: Omit<Props, "products" | "isLoading" | "isError"> & { producto: Product; conectados: { id: string; nombre: string }[] }) {
  const { fichas, mejorar } = useContext(OptimizacionContext);
  const resumen = producto.group ? producto.groupSummary : null;
  // Un grupo es una sola tarjeta: lo que se haga desde aquí vale para todas sus variantes.
  const p: Product = resumen ? { ...producto, name: producto.group!.name, alGrupo: true } : producto;
  const ids = resumen?.variantIds ?? [producto.id];
  const estados = ids.map((id) => overview?.[id]).filter((o): o is ProductOverview => !!o);
  const pastillas = pastillasDeCanal(estados, ids.length, conectados);
  const ficha = fichas[producto.id];
  const falta = ficha?.revision.filter((r) => !r.ok) ?? [];
  const stock = resumen ? resumen.stockTotal : producto.stock;
  const marcado = !!seleccion?.ids.has(producto.id);
  const foto = producto.images?.[0]?.url;

  return (
    <article className={cn("relative flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-md", marcado ? "border-[#111111] ring-1 ring-[#111111] dark:border-[#FCCB34] dark:ring-[#FCCB34]" : "border-border dark:border-white/10")}>
      <button type="button" onClick={() => onSheet(p)} aria-label={`Gestionar ${p.name}`} tabIndex={-1} className="relative block aspect-square w-full shrink-0 bg-[#F0EEE8] dark:bg-white/5 sm:aspect-[4/3]">
        {foto
          // Entera y sobre blanco: las fotos de los canales van así, y un recorte escondería parte del producto.
          ? <img src={foto} alt="" loading="lazy" className="absolute inset-0 h-full w-full bg-white object-contain" />
          : <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs text-muted-foreground"><ImageOff className="h-5 w-5" /> Sin foto</span>}
      </button>
      {seleccion && (
        // El cuadro es más grande que la casilla para acertar con el dedo.
        <label className="absolute left-2 top-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] bg-white shadow-sm dark:bg-[#1F1F1F]">
          <Checkbox checked={marcado} onCheckedChange={() => seleccion.alternar(p)} aria-label={`Seleccionar ${p.name}`} />
        </label>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2.5 sm:p-3.5">
        <h3 className="line-clamp-2 break-words font-['Inter'] text-[13px] font-bold leading-snug tracking-normal sm:text-sm" title={p.name}>{p.name}</h3>
        {producto.comboType && <div><InsigniaDeCombo tipo={producto.comboType} /></div>}
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs sm:text-[13px]">
          <span className="text-muted-foreground">{resumen ? `${resumen.variantCount} variantes` : "Sin variantes"}</span>
          <span className="font-bold tabular-nums">{precioDeTarjeta(producto.price, resumen?.priceMin, resumen?.priceMax)}</span>
        </div>
        {ficha && <OptimizacionCell productId={producto.id} ancha />}
        <div className="flex flex-wrap gap-1">
          {!estados.length && overviewLoading ? <Skeleton className="h-5 w-24 rounded-full" /> : pastillas.map((c) => (
            <span key={c.clave} title={c.detalle} className={cn("inline-flex max-w-full items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", PASTILLA[c.tono])}>
              <span className="truncate">{c.texto}</span><span className="sr-only">. {c.detalle}</span>
            </span>
          ))}
          {estados.length > 0 && !pastillas.length && <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", PASTILLA.falta)}>Sin publicar</span>}
        </div>
        {/* En el celular no cabe: qué falta se ve al tocar el puntaje. */}
        {falta.length > 0 && (
          <div className="hidden flex-col gap-1 rounded-[10px] bg-[#FFFAE6] px-2.5 py-2 text-xs dark:bg-[#FCCB34]/10 sm:flex">
            <span className="text-[11px] font-bold text-[#5A4500] dark:text-[#FCCB34]">Synkrito sugiere</span>
            {falta.slice(0, 2).map((r) => <span key={r.clave} className="line-clamp-2 text-[#3D3C38] dark:text-[#D4D4D8]">• {r.etiqueta}{r.detalle ? `: ${r.detalle}` : ""}</span>)}
            {falta.length > 2 && <span className="text-[#5F5E58] dark:text-[#A1A1AA]">y {falta.length - 2} más</span>}
            {mejorar && falta.some((r) => r.ia) && (
              <button type="button" onClick={() => mejorar(producto.id)} className="mt-0.5 inline-flex items-center gap-1 self-start rounded font-semibold text-[#111111] underline underline-offset-4 dark:text-white"><Sparkles className="h-3 w-3" /> Mejorar con IA</button>
            )}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-0.5 text-xs">
          <code className="min-w-0 truncate text-muted-foreground" title={producto.group?.parentSku ?? producto.sku}>{producto.group?.parentSku ?? producto.sku}</code>
          <span className={cn("shrink-0 font-semibold tabular-nums", Number(stock ?? 0) < POCO_STOCK && "text-[#A3261A] dark:text-red-400")}>{stock == null ? "—" : Number(stock) > 0 ? `${stock} u.` : "Sin stock"}</span>
        </div>
        <AccionesDeFila producto={p} etiqueta={resumen ? `las ${resumen.variantCount} variantes` : undefined} ancha onSheet={onSheet} onEdit={acciones.onEdit} onRegenerate={acciones.onRegenerate} onDelete={acciones.onDelete} />
      </div>
    </article>
  );
}

export function ProductsGrid({ products, isLoading, isError, ...resto }: Props) {
  const cuentas = useCuentasPorCanal();
  const conectados = Object.keys(cuentas).map((id) => ({ id, nombre: nombreDeCanal(id) }));

  if (isLoading) return <div className={rejilla}>{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-72 rounded-2xl sm:h-96" />)}</div>;
  if (isError || !products.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-20 text-center dark:border-white/10">
        <Package className="mb-4 h-12 w-12 text-muted-foreground opacity-50" />
        <p className="font-semibold">{isError ? "No se pudieron cargar los productos" : "No hay productos"}</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">{isError ? "Revisa tu conexión o vuelve a intentarlo." : "Crea tu primer producto o cambia los filtros para encontrar lo que buscas."}</p>
      </div>
    );
  }
  return (
    <section aria-label="Catálogo" className={rejilla}>
      {products.map((p) => <Tarjeta key={p.id} producto={p} conectados={conectados} {...resto} />)}
    </section>
  );
}
