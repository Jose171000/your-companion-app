import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search, X } from "lucide-react";
import { productsApi, type Product } from "@/lib/products-api";
import { MAX_ELEGIDOS } from "@/lib/fechas-logic";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Miniatura, useCalmado } from "../combos/ProductosDelCombo";

const nombreDe = (p: Product) => p.group?.name ?? p.name;

/** Los productos que llevarán la foto. Tocar uno lo muestra en la vista previa. */
export function ElegirProductos({ elegidos, visto, onVer, onChange }: { elegidos: Product[]; visto?: string; onVer: (id: string) => void; onChange: (p: Product[]) => void }) {
  const [texto, setTexto] = useState("");
  const buscado = useCalmado(texto.trim());
  const resultados = useQuery({
    queryKey: ["products", "para-fecha", buscado],
    queryFn: () => productsApi.findAll({ search: buscado, limit: 20, sortBy: "createdAt", order: "desc" }),
    enabled: !!buscado || !elegidos.length,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  const puestos = new Set(elegidos.map((p) => p.group?.id ?? p.id));
  const lista = (resultados.data?.data?.data ?? []).filter((p) => !puestos.has(p.group?.id ?? p.id));
  return (
    <div className="space-y-2">
      {elegidos.length > 0 && (
        <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
          {elegidos.map((p) => (
            <li key={p.id} className={cn("flex items-center gap-1 rounded-lg border p-1", visto === p.id ? "border-primary" : "border-border dark:border-white/10")}>
              <button type="button" aria-pressed={visto === p.id} onClick={() => onVer(p.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Miniatura url={p.images?.[0]?.url ?? null} nombre={nombreDe(p)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{nombreDe(p)}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.images?.length ? (p.group?.parentSku ?? p.sku) : "Sin fotos: no se podrá"}</span>
                </span>
              </button>
              <button type="button" aria-label={`Quitar ${nombreDe(p)}`} onClick={() => onChange(elegidos.filter((x) => x.id !== p.id))} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {elegidos.length < MAX_ELEGIDOS && (
        <div className="rounded-lg border border-dashed border-border dark:border-white/20">
          <div className="relative p-2">
            <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={elegidos.length ? "Agregar más productos" : "Buscar por nombre o SKU"} aria-label="Buscar productos para la fecha" className="h-9 pl-9" />
          </div>
          {(buscado || !elegidos.length) && (
            <div className="max-h-44 overflow-y-auto px-2 pb-2">
              {resultados.isLoading && <Skeleton className="h-12 w-full" />}
              {resultados.data?.error && <p className="p-2 text-sm text-red-600 dark:text-red-400">{resultados.data.error}</p>}
              {!resultados.isLoading && !resultados.data?.error && !lista.length && <p className="p-2 text-sm text-muted-foreground">{buscado ? `Nada más con «${buscado}».` : "Aún no hay productos."}</p>}
              {lista.map((p) => (
                <button key={p.id} type="button" onClick={() => { onChange([...elegidos, p]); onVer(p.id); }} className="flex w-full items-center gap-3 rounded-md p-1.5 text-left hover:bg-secondary/50">
                  <Miniatura url={p.images?.[0]?.url ?? null} nombre={nombreDe(p)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{nombreDe(p)}</span>
                    <span className="block truncate text-xs text-muted-foreground">{p.group?.parentSku ?? p.sku}{p.groupSummary ? ` · ${p.groupSummary.variantCount} variantes` : ""}</span>
                  </span>
                  <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
