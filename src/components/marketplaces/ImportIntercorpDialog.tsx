import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  syncApi,
  type IntercorpAccion,
  type IntercorpFilaRelacion,
  type IntercorpRelacion,
  type ManualSaleProduct,
  type MarketplaceConnection,
} from "@/lib/sync-api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Ban, Check, ChevronDown, Download, Link2, Loader2, PackagePlus, Upload } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: MarketplaceConnection[];
}

/** Lo que se decidió para un producto de Intercorp. Sin entrada = por decidir. */
interface Decision {
  accion: IntercorpAccion;
  sku?: string | null;
  /** Nombre del producto de Synkro, para mostrarlo. */
  nombre?: string | null;
  /** De dónde salió: la sugerencia automática, el enlace que ya tenía, la plantilla o la persona. */
  origen: "sugerencia" | "enlace" | "plantilla" | "manual";
}

const soles = (n: number | null) => (n == null ? "—" : `S/ ${n.toFixed(2)}`);
const accountName = (c: MarketplaceConnection) => c.label || c.externalNickname || c.externalUserId;

/**
 * Importar desde Intercorp. Intercorp no tiene SKU ni variantes, solo el UPC: para que el stock se sincronice con los demás canales,
 * cada producto de Intercorp se relaciona aquí con el de Synkro (por su SKU). Synkro sugiere el más probable y deja elegidas las
 * coincidencias seguras; el resto se elige en la lista o en masa con la plantilla Excel, en esta misma ventana.
 */
export function ImportIntercorpDialog({ open, onOpenChange, accounts }: Props) {
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState<string>("");
  const [decisiones, setDecisiones] = useState<Record<string, Decision>>({});
  const [filtro, setFiltro] = useState<"todos" | "pendientes">("todos");
  const [confirmar, setConfirmar] = useState(false);
  const [erroresPlantilla, setErroresPlantilla] = useState<string[]>([]);
  const archivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setAccountId(accounts[0]?.id ?? "");
      setDecisiones({});
      setFiltro("todos");
      setErroresPlantilla([]);
    }
  }, [open, accounts]);

  const consulta = useQuery({
    queryKey: ["intercorp-relaciones", accountId],
    queryFn: async () => {
      const res = await syncApi.getIntercorpRelaciones(accountId || undefined);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo leer Intercorp");
      return res.data;
    },
    enabled: open && !!accountId,
    staleTime: 60_000,
    retry: false,
  });
  const filas = useMemo(() => consulta.data?.filas ?? [], [consulta.data]);

  // Lo que viene elegido de antemano (enlace actual o sugerencia segura).
  useEffect(() => {
    if (!filas.length) return;
    setDecisiones(() => {
      const inicial: Record<string, Decision> = {};
      for (const f of filas) {
        if (!f.elegido) continue;
        const nombre = f.enlazadoA?.sku === f.elegido ? f.enlazadoA.nombre : f.sugerencias.find((s) => s.sku === f.elegido)?.nombre;
        inicial[f.externalId] = { accion: "enlazar", sku: f.elegido, nombre: nombre ?? null, origen: f.enlazadoA ? "enlace" : "sugerencia" };
      }
      return inicial;
    });
  }, [filas]);

  const decidir = (externalId: string, d: Decision | null) =>
    setDecisiones((prev) => {
      const next = { ...prev };
      if (d) next[externalId] = d;
      else delete next[externalId];
      return next;
    });

  // Un producto de Synkro no puede ir con dos de Intercorp.
  const repetidos = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const d of Object.values(decisiones)) if (d.accion === "enlazar" && d.sku) cuenta.set(d.sku, (cuenta.get(d.sku) ?? 0) + 1);
    return new Set([...cuenta].filter(([, n]) => n > 1).map(([sku]) => sku));
  }, [decisiones]);

  const conteo = useMemo(() => {
    const c = { enlazar: 0, crear: 0, omitir: 0, pendientes: 0 };
    for (const f of filas) {
      const d = decisiones[f.externalId];
      if (!d) c.pendientes++;
      else c[d.accion]++;
    }
    return c;
  }, [filas, decisiones]);

  const visibles = filtro === "pendientes" ? filas.filter((f) => !decisiones[f.externalId]) : filas;
  const aImportar = filas.length - conteo.omitir;

  const subir = useMutation({
    mutationFn: (file: File) => syncApi.uploadIntercorpTemplate(file, accountId || undefined),
    onSuccess: (res) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? "No se pudo leer la plantilla");
        return;
      }
      const { relaciones, errores } = res.data;
      setErroresPlantilla(errores);
      setDecisiones((prev) => {
        const next = { ...prev };
        for (const r of relaciones) {
          const fila = filas.find((f) => f.externalId === r.externalId);
          const nombre = r.sku ? fila?.sugerencias.find((s) => s.sku === r.sku)?.nombre ?? (fila?.enlazadoA?.sku === r.sku ? fila.enlazadoA.nombre : null) : null;
          next[r.externalId] = { accion: r.accion, sku: r.sku ?? null, nombre, origen: "plantilla" };
        }
        return next;
      });
      toast.success(`Plantilla aplicada: ${relaciones.length} producto(s)${errores.length ? `, ${errores.length} con problemas` : ""}.`);
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const importar = useMutation({
    mutationFn: () => {
      const relaciones: IntercorpRelacion[] = Object.entries(decisiones).map(([externalId, d]) => ({ externalId, accion: d.accion, sku: d.sku ?? null }));
      return syncApi.importIntercorp(accountId || undefined, relaciones);
    },
    onSuccess: (res) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? "No se pudo importar desde Intercorp");
        return;
      }
      const r = res.data;
      toast.success(`Intercorp: ${r.enlazadas} producto(s) enlazados (${r.yaEnCatalogo} ya estaban en el catálogo, ${r.nuevas} nuevos).`);
      queryClient.invalidateQueries({ queryKey: ["sync-listings"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["intercorp-relaciones"] });
      onOpenChange(false);
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const pulsarImportar = () => {
    if (repetidos.size) {
      toast.error(`El SKU ${[...repetidos][0]} está elegido para más de un producto de Intercorp. Cada producto de Synkro va con uno solo.`);
      return;
    }
    if (conteo.pendientes > 0) setConfirmar(true);
    else importar.mutate();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[920px] max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="w-4 h-4" /> Importar desde Intercorp
            </DialogTitle>
            <DialogDescription>
              Intercorp no tiene SKU, solo UPC. Relaciona cada producto con el mismo producto de Synkro para que su stock se sincronice con tus
              demás canales. Las coincidencias seguras ya vienen elegidas.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2">
            {accounts.length > 1 && (
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger className="w-[220px] h-9">
                  <SelectValue placeholder="Cuenta" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{accountName(a)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={!filas.length}
              onClick={async () => {
                try {
                  await syncApi.downloadIntercorpTemplate(accountId || undefined);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "No se pudo descargar la plantilla");
                }
              }}
            >
              <Download className="w-3.5 h-3.5" /> Descargar plantilla
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" disabled={!filas.length || subir.isPending} onClick={() => archivo.current?.click()}>
              {subir.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Subir plantilla
            </Button>
            <input
              ref={archivo}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) subir.mutate(f);
                e.target.value = "";
              }}
            />
            <div className="ml-auto flex gap-1">
              <Button variant={filtro === "todos" ? "secondary" : "ghost"} size="sm" onClick={() => setFiltro("todos")}>
                Todos · {filas.length}
              </Button>
              <Button variant={filtro === "pendientes" ? "secondary" : "ghost"} size="sm" onClick={() => setFiltro("pendientes")}>
                Sin decidir · {conteo.pendientes}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-emerald-50 text-emerald-800 px-2.5 py-1">Enlazados: {conteo.enlazar}</span>
            <span className="rounded-full bg-sky-50 text-sky-800 px-2.5 py-1">Nuevos: {conteo.crear}</span>
            <span className="rounded-full bg-muted px-2.5 py-1">No importar: {conteo.omitir}</span>
            <span className={`rounded-full px-2.5 py-1 ${conteo.pendientes ? "bg-amber-100 text-amber-900" : "bg-muted"}`}>Sin decidir: {conteo.pendientes}</span>
          </div>

          {erroresPlantilla.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 space-y-0.5 max-h-24 overflow-y-auto">
              {erroresPlantilla.map((e, i) => (
                <p key={i}>{e}</p>
              ))}
            </div>
          )}

          <div className="flex-1 min-h-[200px] overflow-y-auto rounded-lg border divide-y">
            {consulta.isLoading && (
              <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> Leyendo tus productos de Intercorp y buscando sus pares en Synkro…
              </div>
            )}
            {consulta.isError && <p className="p-6 text-sm text-destructive">{(consulta.error as Error)?.message}</p>}
            {!consulta.isLoading && !consulta.isError && !visibles.length && (
              <p className="p-6 text-sm text-muted-foreground">{filtro === "pendientes" ? "No queda ningún producto por decidir." : "Esta cuenta no tiene productos en Intercorp."}</p>
            )}
            {visibles.map((f) => (
              <FilaIntercorp
                key={f.externalId}
                fila={f}
                decision={decisiones[f.externalId]}
                repetido={!!decisiones[f.externalId]?.sku && repetidos.has(decisiones[f.externalId]!.sku!)}
                onDecidir={(d) => decidir(f.externalId, d)}
              />
            ))}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={importar.isPending}>
              Cancelar
            </Button>
            <Button onClick={pulsarImportar} disabled={!filas.length || aImportar === 0 || importar.isPending}>
              {importar.isPending && <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />}
              Importar {aImportar}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> {conteo.pendientes} producto(s) sin relacionar
            </AlertDialogTitle>
            <AlertDialogDescription>
              No elegiste a qué producto de Synkro corresponden. Se crearán como productos nuevos con su UPC como SKU y{" "}
              <span className="font-medium text-foreground">no se sincronizarán con ningún producto existente</span>: su stock no se compartirá
              con tus demás canales. Si de verdad no existen en Synkro, elige «Crear producto nuevo» en cada uno y este aviso no saldrá.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setFiltro("pendientes");
              }}
            >
              Revisar los pendientes
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => importar.mutate()}>Importar igual</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Un producto de Intercorp con su elección: sugerencias, buscador, crear nuevo o no importar. */
function FilaIntercorp({
  fila,
  decision,
  repetido,
  onDecidir,
}: {
  fila: IntercorpFilaRelacion;
  decision?: Decision;
  repetido: boolean;
  onDecidir: (d: Decision | null) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [resultados, setResultados] = useState<ManualSaleProduct[]>([]);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    const q = buscar.trim();
    if (q.length < 2) {
      setResultados([]);
      return;
    }
    setBuscando(true);
    const t = setTimeout(async () => {
      const res = await syncApi.searchIntercorpProducts(q);
      setResultados(res.data ?? []);
      setBuscando(false);
    }, 250);
    return () => clearTimeout(t);
  }, [buscar]);

  const mejor = fila.sugerencias[0];
  const elegir = (sku: string, nombre: string) => {
    onDecidir({ accion: "enlazar", sku, nombre, origen: "manual" });
    setAbierto(false);
    setBuscar("");
  };

  let etiqueta: JSX.Element;
  if (!decision) {
    etiqueta = (
      <span className="flex items-center gap-1.5 text-amber-800">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Sin decidir{mejor ? ` · ¿${mejor.sku}?` : ""}
      </span>
    );
  } else if (decision.accion === "enlazar") {
    etiqueta = (
      <span className={`flex items-center gap-1.5 min-w-0 ${repetido ? "text-destructive" : "text-emerald-800"}`}>
        <Link2 className="w-3.5 h-3.5 shrink-0" />
        <span className="font-medium shrink-0">{decision.sku}</span>
        {decision.nombre && <span className="truncate text-muted-foreground">· {decision.nombre}</span>}
      </span>
    );
  } else if (decision.accion === "crear") {
    etiqueta = (
      <span className="flex items-center gap-1.5 text-sky-800">
        <PackagePlus className="w-3.5 h-3.5" /> Crear nuevo ({decision.sku || fila.upc})
      </span>
    );
  } else {
    etiqueta = (
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <Ban className="w-3.5 h-3.5" /> No importar
      </span>
    );
  }

  const origen =
    decision?.origen === "enlace" ? "Ya enlazado" : decision?.origen === "sugerencia" ? "Sugerido por Synkro" : decision?.origen === "plantilla" ? "De la plantilla" : null;

  return (
    <div className={`flex items-center gap-3 p-2.5 ${!decision ? "bg-amber-50/40" : ""}`}>
      {fila.imagen ? (
        <img src={fila.imagen} alt="" className="w-11 h-11 rounded object-cover border shrink-0" loading="lazy" />
      ) : (
        <div className="w-11 h-11 rounded bg-muted shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate" title={fila.titulo}>{fila.titulo}</p>
        <p className="text-xs text-muted-foreground">
          UPC {fila.upc} · {soles(fila.precio)} · stock {fila.stock}
        </p>
      </div>
      <div className="w-[340px] shrink-0">
        <Popover open={abierto} onOpenChange={setAbierto}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs text-left hover:bg-muted/50 ${
                repetido ? "border-destructive" : !decision ? "border-amber-300" : ""
              }`}
            >
              <span className="min-w-0 flex-1">{etiqueta}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[380px] p-0" align="end">
            <Command shouldFilter={false}>
              <CommandInput placeholder="Buscar en Synkro por SKU o nombre…" value={buscar} onValueChange={setBuscar} />
              <CommandList className="max-h-[320px]">
                {buscar.trim().length >= 2 ? (
                  <>
                    {buscando && <div className="p-3 text-xs text-muted-foreground">Buscando…</div>}
                    {!buscando && <CommandEmpty>No hay productos con «{buscar}».</CommandEmpty>}
                    {resultados.length > 0 && (
                      <CommandGroup heading="Resultados">
                        {resultados.map((p) => (
                          <CommandItem key={p.sku} value={`r-${p.sku}`} onSelect={() => elegir(p.sku, p.variant ? `${p.name} · ${p.variant}` : p.name)}>
                            <OpcionProducto sku={p.sku} nombre={p.variant ? `${p.name} · ${p.variant}` : p.name} imagen={p.imageUrl} detalle={`${soles(p.price)} · stock ${p.stock}`} activo={decision?.sku === p.sku} />
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                  </>
                ) : (
                  <CommandGroup heading={fila.sugerencias.length ? "Sugeridos por Synkro" : "Sin sugerencias: busca arriba por SKU o nombre"}>
                    {fila.enlazadoA && !fila.sugerencias.some((s) => s.sku === fila.enlazadoA!.sku) && (
                      <CommandItem value={`e-${fila.enlazadoA.sku}`} onSelect={() => elegir(fila.enlazadoA!.sku, fila.enlazadoA!.nombre)}>
                        <OpcionProducto sku={fila.enlazadoA.sku} nombre={fila.enlazadoA.nombre} imagen={null} detalle="Ya enlazado" activo={decision?.sku === fila.enlazadoA.sku} />
                      </CommandItem>
                    )}
                    {fila.sugerencias.map((s) => (
                      <CommandItem key={s.sku} value={`s-${s.sku}`} onSelect={() => elegir(s.sku, s.nombre)}>
                        <OpcionProducto
                          sku={s.sku}
                          nombre={s.nombre}
                          imagen={s.imagen}
                          detalle={`${Math.round(s.puntaje * 100)}% · ${s.motivo || "Parecido"} · ${soles(s.precio)}`}
                          activo={decision?.sku === s.sku}
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem value="crear" onSelect={() => { onDecidir({ accion: "crear", sku: null, origen: "manual" }); setAbierto(false); }}>
                    <PackagePlus className="w-3.5 h-3.5 mr-2" /> No existe en Synkro: crear producto nuevo (SKU {fila.upc})
                  </CommandItem>
                  <CommandItem value="omitir" onSelect={() => { onDecidir({ accion: "omitir", origen: "manual" }); setAbierto(false); }}>
                    <Ban className="w-3.5 h-3.5 mr-2" /> No importar este producto
                  </CommandItem>
                  {decision && (
                    <CommandItem value="limpiar" onSelect={() => { onDecidir(null); setAbierto(false); }}>
                      Quitar la elección
                    </CommandItem>
                  )}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {origen && <p className="mt-0.5 text-[10px] text-muted-foreground text-right">{origen}</p>}
      </div>
    </div>
  );
}

function OpcionProducto({ sku, nombre, imagen, detalle, activo }: { sku: string; nombre: string; imagen: string | null; detalle: string; activo: boolean }) {
  return (
    <div className="flex items-center gap-2 min-w-0 w-full">
      {imagen ? <img src={imagen} alt="" className="w-8 h-8 rounded object-cover border shrink-0" /> : <div className="w-8 h-8 rounded bg-muted shrink-0" />}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium truncate">
          {sku} <span className="font-normal text-muted-foreground">· {nombre}</span>
        </p>
        <p className="text-[10px] text-muted-foreground">{detalle}</p>
      </div>
      {activo && <Check className="w-3.5 h-3.5 shrink-0" />}
    </div>
  );
}
