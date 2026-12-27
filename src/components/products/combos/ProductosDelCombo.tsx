import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ImageOff, Minus, Plus, Search, X } from "lucide-react";
import { productsApi, type Product } from "@/lib/products-api";
import { MAX_PRODUCTOS, MAX_UNIDADES, TODAS, type ItemDePantalla, type TipoDeCombo } from "@/lib/combos-logic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

/** El valor cuando deja de cambiar: para no preguntar al servidor en cada tecla. */
export function useCalmado<T>(valor: T, ms = 350): T {
  const [calmado, setCalmado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setCalmado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return calmado;
}

export function Miniatura({ url, nombre }: { url: string | null; nombre: string }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary/50 dark:border-white/10">
      {url ? <img src={url} alt={nombre} className="h-full w-full object-cover" /> : <ImageOff className="h-4 w-4 text-muted-foreground" />}
    </div>
  );
}

/** Una fila de la lista de productos, lista para ponerla en el combo. */
export function aItem(p: Product, tipo: TipoDeCombo, yaHayTodas: boolean): ItemDePantalla {
  const variantes = p.group && (p.groupSummary?.variantCount ?? 0) > 0;
  return {
    productId: p.id, nombre: p.group?.name ?? p.name, imagen: p.images?.[0]?.url ?? null, cantidad: tipo === "pack" ? 2 : 1,
    // Con variantes, lo usual es un combo por cada talla; si otro producto ya va así, aquí se elige cuál.
    ...(variantes ? { groupId: p.group!.id, variante: yaHayTodas ? undefined : TODAS } : {}),
  };
}

function ElegirVariante({ item, permitirTodas, onChange }: { item: ItemDePantalla; permitirTodas: boolean; onChange: (v: string) => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ["products", "grupo", { groupId: item.groupId }],
    queryFn: () => productsApi.findAll({ groupId: item.groupId, limit: 100, sortBy: "createdAt", order: "asc" }),
    staleTime: 30_000,
  });
  if (isLoading) return <Skeleton className="h-8 w-40" />;
  const variantes = data?.data?.data ?? [];
  return (
    <Select value={item.variante ?? ""} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-full text-xs" aria-label={`Variante de ${item.nombre}`}><SelectValue placeholder="Elige la variante" /></SelectTrigger>
      <SelectContent>
        {permitirTodas && <SelectItem value={TODAS}>Todas (uno por cada una)</SelectItem>}
        {variantes.map((v) => <SelectItem key={v.id} value={v.id}>{Object.values(v.variantValues ?? {}).join(" / ") || v.name} · {v.stock ?? 0} uds.</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** Los productos que lleva el combo: buscarlos, elegir la variante y cuántas unidades va de cada uno. */
export function ProductosDelCombo({ tipo, items, onChange, permitirTodas = true }: { tipo: TipoDeCombo; items: ItemDePantalla[]; onChange: (items: ItemDePantalla[]) => void; permitirTodas?: boolean }) {
  const [texto, setTexto] = useState("");
  const buscado = useCalmado(texto.trim());
  const usados = tipo === "pack" ? items.slice(0, 1) : items;
  const lleno = usados.length >= (tipo === "pack" ? 1 : MAX_PRODUCTOS);
  const resultados = useQuery({
    queryKey: ["products", "para-combo", buscado],
    queryFn: () => productsApi.findAll({ search: buscado || undefined, limit: 20, sortBy: "createdAt", order: "desc" }),
    enabled: !lleno,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  const elegidos = new Set(usados.map((i) => i.groupId ?? i.productId));
  const lista = (resultados.data?.data?.data ?? []).filter((p) => !p.comboType);
  const cambiar = (n: number, cambio: Partial<ItemDePantalla>) => onChange(usados.map((i, k) => (k === n ? { ...i, ...cambio } : i)));

  return (
    <div className="space-y-2">
      {usados.map((i, n) => (
        <div key={i.groupId ?? i.productId} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border p-2 dark:border-white/10">
          <Miniatura url={i.imagen} nombre={i.nombre} />
          <div className="min-w-0 flex-1 basis-40 space-y-1">
            <p className="line-clamp-2 text-sm font-medium">{i.nombre}</p>
            {i.groupId && <ElegirVariante item={i} permitirTodas={permitirTodas} onChange={(variante) => cambiar(n, { variante })} />}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label={`Quitar una unidad de ${i.nombre}`} disabled={i.cantidad <= 1} onClick={() => cambiar(n, { cantidad: i.cantidad - 1 })}><Minus className="h-3.5 w-3.5" /></Button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-label={`${i.cantidad} unidades`}>{i.cantidad}</span>
            <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label={`Agregar una unidad de ${i.nombre}`} disabled={i.cantidad >= MAX_UNIDADES} onClick={() => cambiar(n, { cantidad: i.cantidad + 1 })}><Plus className="h-3.5 w-3.5" /></Button>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Quitar ${i.nombre}`} onClick={() => onChange(usados.filter((_, k) => k !== n))}><X className="h-4 w-4" /></Button>
          </div>
        </div>
      ))}

      {!lleno && (
        <div className="rounded-lg border border-dashed border-border dark:border-white/20">
          <div className="relative p-2">
            <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre o SKU" aria-label="Buscar productos para el combo" className="h-9 pl-9" />
          </div>
          <div className="max-h-48 overflow-y-auto px-2 pb-2">
            {resultados.isLoading && <Skeleton className="h-12 w-full" />}
            {resultados.data?.error && <p className="p-2 text-sm text-red-600 dark:text-red-400">{resultados.data.error}</p>}
            {!resultados.isLoading && !resultados.data?.error && !lista.length && <p className="p-2 text-sm text-muted-foreground">{buscado ? `Nada con «${buscado}».` : "Aún no hay productos."}</p>}
            {lista.map((p) => {
              const puesto = elegidos.has(p.group?.id ?? p.id);
              return (
                <button key={p.id} type="button" disabled={puesto} onClick={() => onChange([...usados, aItem(p, tipo, !permitirTodas || usados.some((i) => i.variante === TODAS))])} className="flex w-full items-center gap-3 rounded-md p-1.5 text-left hover:bg-secondary/50 disabled:opacity-50">
                  <Miniatura url={p.images?.[0]?.url ?? null} nombre={p.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{p.group?.name ?? p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{p.group?.parentSku ?? p.sku} · {p.groupSummary?.stockTotal ?? p.stock ?? 0} uds.{p.groupSummary ? ` · ${p.groupSummary.variantCount} variantes` : ""}</span>
                  </span>
                  {puesto ? <span className="text-xs text-muted-foreground">Agregado</span> : <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
