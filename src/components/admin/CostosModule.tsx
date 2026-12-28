import { Fragment, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Coins, Info, Server } from "lucide-react";
import { costosAdminApi, CostoDeTienda } from "@/lib/costos-admin-api";
import { DateRangeFilter, RangoDeFechas, rangoDeUltimosDias } from "@/components/common/DateRangeFilter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const NOMBRES_DE_OPERACION: Record<string, string> = {
  "generar-producto": "Generar producto (fotos, categorías, ficha)",
  "preparar-falabella": "Preparar para Falabella",
  "llenar-atributos-ripley": "Llenar atributos de Ripley",
  "detectar-variantes": "Detectar variantes",
  "leer-guia-tallas": "Leer guía de tallas",
  "objetivo-tienda": "Objetivo de la tienda (Gestión)",
  "solicitud-chat": "Chat de solicitudes (Gestión)",
  "resumen-reunion": "Resumen de reuniones (Gestión)",
  "tarea-ia": "Tareas con IA (Gestión)",
  "sin-operacion": "Otras llamadas de IA",
};

const usd = (n: number) => `US$ ${Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(n) > 0 && Math.abs(n) < 0.01 ? 4 : 2 })}`;
const entero = (n: number) => Number(n || 0).toLocaleString("es-PE");
const claseDeMargen = (n: number | null) => (n === null ? "text-muted-foreground" : n < 0 ? "text-destructive" : "text-emerald-500");

async function cargar<T>(promesa: Promise<{ data?: T; error?: string }>): Promise<T> {
  const res = await promesa;
  if (res.error || res.data === undefined) throw new Error(res.error ?? "No se pudieron cargar los costos");
  return res.data;
}

function Detalle({ fila, rango }: { fila: CostoDeTienda; rango: RangoDeFechas }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["costos-detalle", fila.storeId, rango.from, rango.to],
    queryFn: () => cargar(costosAdminApi.detalle(fila.storeId, rango.from, rango.to)),
    staleTime: 30_000,
  });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <p><span className="text-muted-foreground block">IA</span>{usd(fila.costoUsd)}</p>
        <p><span className="text-muted-foreground block">Servidor (estimado)</span>{usd(fila.servidorUsd)}</p>
        <p>
          <span className="text-muted-foreground block">Ingreso (sin IGV)</span>
          {fila.ingresoUsd === null ? "Sin plan de cobro" : `${usd(fila.ingresoUsd)} · fijo ${usd(fila.ingresoFijoUsd ?? 0)} + comisión ${usd(fila.ingresoComisionUsd ?? 0)}`}
        </p>
        <p><span className="text-muted-foreground block">Publicaciones</span>{entero(fila.publicaciones)}</p>
      </div>
      {isLoading ? <Skeleton className="h-16 w-full" /> : error ? <p className="text-sm text-destructive">No se pudo cargar el detalle.</p> : !(data?.operaciones.length) ? (
        <p className="text-sm text-muted-foreground">Sin llamadas de IA en este rango.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="font-normal py-1 pr-3">Operación de IA</th>
                <th className="font-normal py-1 pr-3">Modelo</th>
                <th className="font-normal py-1 pr-3 text-right">Llamadas</th>
                <th className="font-normal py-1 pr-3 text-right">Tokens (entrada / salida)</th>
                <th className="font-normal py-1 text-right">Costo</th>
              </tr>
            </thead>
            <tbody>
              {data.operaciones.map((o) => (
                <tr key={`${o.operation}|${o.model}`} className="border-t border-border/50">
                  <td className="py-1.5 pr-3">{NOMBRES_DE_OPERACION[o.operation] ?? o.operation}</td>
                  <td className="py-1.5 pr-3 font-mono text-muted-foreground">{o.model}</td>
                  <td className="py-1.5 pr-3 text-right">{entero(o.llamadas)}</td>
                  <td className="py-1.5 pr-3 text-right">{entero(o.tokensEntrada)} / {entero(o.tokensSalida)}</td>
                  <td className="py-1.5 text-right">{usd(o.costoUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** El costo mensual del servidor (Railway, base de datos, etc.) en dólares: se reparte entre las tiendas según sus publicaciones. */
function CostoDelServidor({ actual }: { actual: number }) {
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState(String(actual || ""));
  useEffect(() => { setTexto(String(actual || "")); }, [actual]);
  const guardar = useMutation({
    mutationFn: () => cargar(costosAdminApi.fijarServidor(Number(texto.replace(",", ".") || 0))),
    onSuccess: () => { toast.success("Costo del servidor guardado"); queryClient.invalidateQueries({ queryKey: ["costos-por-tienda"] }); },
    onError: (e: Error) => toast.error(e.message || "No se pudo guardar"),
  });
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <label htmlFor="costo-servidor" className="text-xs text-muted-foreground flex items-center gap-1"><Server className="w-3 h-3" /> Costo mensual del servidor (US$)</label>
        <Input id="costo-servidor" inputMode="decimal" className="w-36" placeholder="ej. 60" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
      <Button size="sm" variant="outline" disabled={guardar.isPending || Number(texto.replace(",", ".") || 0) === actual} onClick={() => guardar.mutate()}>Guardar</Button>
    </div>
  );
}

/**
 * Superadmin › Costos: lo que cuesta cada tienda (IA real por llamada + parte del servidor repartida, ESTIMADA) frente a lo que paga
 * (cuota fija y comisión, sin IGV), y el margen que queda. Solo superadmin (el servidor también lo exige).
 */
export function CostosModule() {
  const [rango, setRango] = useState<RangoDeFechas>(() => rangoDeUltimosDias(30));
  const [abierta, setAbierta] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["costos-por-tienda", rango.from, rango.to],
    queryFn: () => cargar(costosAdminApi.porTienda(rango.from, rango.to)),
    staleTime: 30_000,
  });

  const tiendas = data?.tiendas ?? [];
  const sinTienda = data?.sinTienda ?? null;
  const t = data?.totales;
  const margenGlobal = t ? t.margenUsd - t.iaSinTiendaUsd : 0;

  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl border border-border dark:border-white/10 p-4 md:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold flex items-center gap-2"><Coins className="w-5 h-5 text-primary" /> Costos y margen por tienda</h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Lo que cuesta cada tienda (IA y su parte del servidor) frente a lo que paga, y lo que queda.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          {data && <CostoDelServidor actual={data.servidorUsdMes} />}
          <DateRangeFilter value={rango} onChange={setRango} />
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : error || !data || !t ? (
        <p className="text-sm text-destructive">{(error as Error | null)?.message ?? "No se pudieron cargar los costos"}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { titulo: "Ingreso (sin IGV)", valor: usd(t.ingresoUsd), nota: `${t.tiendasConPlan} tiendas con plan de cobro` },
              { titulo: "IA", valor: usd(t.iaUsd), nota: t.iaSinTiendaUsd > 0 ? `${usd(t.iaSinTiendaUsd)} sin tienda asignada` : "toda asignada a tiendas" },
              { titulo: "Servidor (estimado)", valor: usd(t.servidorUsd), nota: data.servidorUsdMes ? `${usd(data.servidorUsdMes)} al mes` : "escribe el costo mensual arriba" },
              { titulo: "Margen", valor: usd(margenGlobal), nota: "ingreso − IA − servidor", clase: claseDeMargen(margenGlobal) },
            ].map((c) => (
              <div key={c.titulo} className="glass rounded-2xl border border-border dark:border-white/10 p-4">
                <p className="text-xs text-muted-foreground">{c.titulo}</p>
                <p className={cn("text-xl font-semibold mt-1", c.clase)}>{c.valor}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{c.nota}</p>
              </div>
            ))}
          </div>

          <div className="glass rounded-2xl border border-border dark:border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b border-border">
                    <th className="font-normal p-3">Tienda</th>
                    <th className="font-normal p-3 text-right">Ingreso</th>
                    <th className="font-normal p-3 text-right">IA</th>
                    <th className="font-normal p-3 text-right hidden sm:table-cell">Servidor (est.)</th>
                    <th className="font-normal p-3 text-right">Margen</th>
                    <th className="font-normal p-3 text-right hidden md:table-cell">Productos con IA</th>
                  </tr>
                </thead>
                <tbody>
                  {tiendas.length === 0 && !sinTienda && (
                    <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No hay datos en este rango.</td></tr>
                  )}
                  {tiendas.map((f) => {
                    const abiertaAhora = abierta === f.storeId;
                    return (
                      <Fragment key={f.storeId}>
                        <tr className="border-b border-border/50 hover:bg-muted/30 cursor-pointer" onClick={() => setAbierta(abiertaAhora ? null : f.storeId)}>
                          <td className="p-3">
                            <span className="flex items-center gap-2">
                              {abiertaAhora ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                              <span className="min-w-0">
                                <span className="block font-medium truncate">{f.tienda ?? "Tienda"}</span>
                                {f.duenoEmail && <span className="block text-xs text-muted-foreground truncate">{f.duenoNombre || f.duenoEmail}</span>}
                              </span>
                            </span>
                          </td>
                          <td className="p-3 text-right">{f.ingresoUsd === null ? <span className="text-muted-foreground">sin plan</span> : usd(f.ingresoUsd)}</td>
                          <td className="p-3 text-right">{usd(f.costoUsd)}</td>
                          <td className="p-3 text-right hidden sm:table-cell">{usd(f.servidorUsd)}</td>
                          <td className={cn("p-3 text-right font-medium", claseDeMargen(f.margenUsd))}>{f.margenUsd === null ? "—" : usd(f.margenUsd)}</td>
                          <td className="p-3 text-right hidden md:table-cell">{entero(f.productosGenerados)}{f.costoPorProductoUsd !== null && <span className="block text-xs text-muted-foreground">{usd(f.costoPorProductoUsd)} c/u</span>}</td>
                        </tr>
                        {abiertaAhora && (
                          <tr className="border-b border-border/50 bg-muted/20">
                            <td colSpan={6} className="p-3"><Detalle fila={f} rango={rango} /></td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {sinTienda && (
                    <tr className="border-b border-border/50">
                      <td className="p-3 italic text-muted-foreground">Sin tienda asignada</td>
                      <td className="p-3 text-right text-muted-foreground">—</td>
                      <td className="p-3 text-right">{usd(sinTienda.costoUsd)}</td>
                      <td className="p-3 text-right hidden sm:table-cell text-muted-foreground">—</td>
                      <td className="p-3 text-right text-muted-foreground">—</td>
                      <td className="p-3 text-right hidden md:table-cell text-muted-foreground">{entero(sinTienda.llamadas)} llamadas</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-muted-foreground max-w-3xl">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              <strong>Ingreso:</strong> la cuota fija llevada a los días del rango más la comisión sobre lo vendido, sin IGV; los soles se pasan a dólares con un tipo de cambio de
              referencia ({data.tipoDeCambioPen}). <strong>IA:</strong> costo real de cada llamada. <strong>Servidor:</strong> el costo mensual que escribiste arriba, repartido entre las tiendas según
              sus publicaciones activas: es una estimación, no un cobro. El margen del total descuenta también la IA sin tienda asignada. No incluye todavía el almacenamiento de fotos ni las fotos con IA.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
