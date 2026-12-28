import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CornerDownLeft, Package, Store } from "lucide-react";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useStores } from "@/contexts/StoreContext";
import { pedirDestino } from "@/lib/aviso-destino";
import { buscarEnElMenu, coincide, type GrupoDeMenu, type Lugar } from "@/lib/menu";
import { productsApi } from "@/lib/products-api";
import { ICONOS } from "./Sidebar";

/** «Buscar o ir a…» (Ctrl K): pantallas, tiendas y productos de la tienda activa. */
export function Buscador({ abierto, onAbierto, menu, onIr, verProductos }: {
  abierto: boolean; onAbierto: (v: boolean) => void; menu: GrupoDeMenu[]; onIr: (l: Lugar) => void; verProductos: boolean;
}) {
  const { stores, activeStore, setActiveStore } = useStores();
  const [texto, setTexto] = useState("");
  const [listo, setListo] = useState("");
  const limpio = texto.trim();

  useEffect(() => { if (abierto) { setTexto(""); setListo(""); } }, [abierto]);
  useEffect(() => {
    const t = setTimeout(() => setListo(limpio), 250);
    return () => clearTimeout(t);
  }, [limpio]);

  const conProductos = abierto && verProductos && !!activeStore && listo.length >= 2;
  const { data, isFetching } = useQuery({
    // «products»: al cambiar de tienda se descarta con lo demás.
    queryKey: ["products", "buscador", activeStore?.id, listo],
    queryFn: () => productsApi.findAll({ search: listo, limit: 6 }),
    enabled: conProductos,
    staleTime: 30_000,
  });
  const productos = conProductos && listo === limpio ? data?.data?.data ?? [] : [];
  const buscando = verProductos && !!activeStore && limpio.length >= 2 && (isFetching || listo !== limpio);

  const pantallas = buscarEnElMenu(menu, limpio);
  const tiendas = limpio && stores.length > 1 ? stores.filter((s) => coincide(s.name, limpio)).slice(0, 6) : [];
  const elegir = (hacer: () => void) => { onAbierto(false); hacer(); };
  const nada = !pantallas.length && !tiendas.length && !productos.length && !buscando;

  return (
    <Dialog open={abierto} onOpenChange={onAbierto}>
      <DialogContent className="top-[8dvh] w-[calc(100%-2rem)] max-w-xl translate-y-0 rounded-2xl sm:top-[12dvh] gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Buscar o ir a…</DialogTitle>
        <DialogDescription className="sr-only">Escribe el nombre de una pantalla, una tienda o un producto y elige con las flechas.</DialogDescription>
        <Command shouldFilter={false} className="[&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-input]]:h-12 [&_[cmdk-input]]:text-base">
          <CommandInput value={texto} onValueChange={setTexto} placeholder="Buscar o ir a…" className="pr-8" />
          <CommandList className="max-h-[min(60dvh,26rem)]">
            {nada && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nada coincide con «{limpio}».</p>}
            {pantallas.length > 0 && (
              <CommandGroup heading="Ir a">
                {pantallas.map((r) => {
                  const Icono = ICONOS[r.clave.split(".")[0]] ?? CornerDownLeft;
                  return (
                    <CommandItem key={r.clave} value={`ir:${r.clave}`} onSelect={() => elegir(() => onIr(r.lugar))} className="min-h-10 cursor-pointer gap-2.5">
                      <Icono className="h-4 w-4 text-muted-foreground" />
                      <span className="truncate">{r.dentroDe && <span className="text-muted-foreground">{r.dentroDe} › </span>}{r.etiqueta}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
            {tiendas.length > 0 && (
              <CommandGroup heading="Cambiar de tienda">
                {tiendas.map((s) => (
                  <CommandItem key={s.id} value={`tienda:${s.id}`} onSelect={() => elegir(() => setActiveStore(s.id))} className="min-h-10 cursor-pointer gap-2.5">
                    <Store className="h-4 w-4 text-muted-foreground" />
                    <span className="flex-1 truncate">{s.name}</span>
                    {s.id === activeStore?.id && <span className="text-xs text-muted-foreground">Actual</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {(productos.length > 0 || buscando) && (
              <CommandGroup heading={`Productos de ${activeStore?.name ?? "tu tienda"}`}>
                {buscando && !productos.length && <p className="px-2 py-2.5 text-sm text-muted-foreground">Buscando productos…</p>}
                {productos.map((p) => (
                  <CommandItem key={p.id} value={`producto:${p.id}`} className="min-h-10 cursor-pointer gap-2.5"
                    onSelect={() => elegir(() => pedirDestino({ storeId: activeStore?.id, seccion: "products", partes: { products: { productId: p.id } } }))}>
                    <Package className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="max-w-[9rem] shrink-0 truncate text-xs text-muted-foreground">{p.sku}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
