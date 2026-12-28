import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Coins, Info } from "lucide-react";
import { costosAdminApi, CostoDeTienda } from "@/lib/costos-admin-api";
import { DateRangeFilter, RangoDeFechas, rangoDeUltimosDias } from "@/components/common/DateRangeFilter";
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

const usd = (n: number) => `US$ ${Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: n > 0 && n < 0.01 ? 4 : 2 })}`;
const pen = (n: number) => `S/ ${Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const entero = (n: number) => Number(n || 0).toLocaleString("es-PE");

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
  if (isLoading) return <Skeleton className="h-16 w-full" />;
  if (error) return <p className="text-sm text-destructive">No se pudo cargar el detalle.</p>;
  const filas = data?.operaciones ?? [];
  if (!filas.length) return <p className="text-sm text-muted-foreground">Sin llamadas de IA en este rango.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="font-normal py-1 pr-3">Operación</th>
            <th className="font-normal py-1 pr-3">Modelo</th>
            <th className="font-normal py-1 pr-3 text-right">Llamadas</th>
            <th className="font-normal py-1 pr-3 text-right">Tokens (entrada / salida)</th>
            <th className="font-normal py-1 text-right">Costo</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((o) => (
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
  );
}

/**
 * Superadmin › Costos: lo que cuesta cada tienda en IA (texto, categorías, fichas, lectura de fotos…), con el costo REAL de cada llamada.
 * Solo superadmin (el servidor también lo exige). El almacenamiento de fotos y el servidor aún no se reparten por tienda.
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
  const conTienda = tiendas.filter((t) => t.storeId);
  const sinTienda = tiendas.find((t) => !t.storeId);
  const productos = conTienda.reduce((n, t) => n + t.productosGenerados, 0);
  const costoConTienda = conTienda.reduce((n, t) => n + t.costoUsd, 0);
  const incompletos = tiendas.some((t) => !t.preciosCompletos);

  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl border border-border dark:border-white/10 p-4 md:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold flex items-center gap-2"><Coins className="w-5 h-5 text-primary" /> Costos de IA por tienda</h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Lo que cuesta cada tienda por usar la IA, con el costo real de cada llamada. Sirve para saber quién genera cuánto gasto.
          </p>
        </div>
        <DateRangeFilter value={rango} onChange={setRango} />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : error ? (
        <p className="text-sm text-destructive">{(error as Error).message}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { titulo: "Costo total de IA", valor: usd(data!.totalUsd), nota: pen(data!.totalPen) },
              { titulo: "En tiendas", valor: usd(costoConTienda), nota: `${conTienda.length} tiendas con gasto` },
              { titulo: "Productos generados", valor: entero(productos), nota: productos ? `${usd(costoConTienda / productos)} por producto` : "—" },
              { titulo: "Sin tienda asignada", valor: usd(sinTienda?.costoUsd ?? 0), nota: sinTienda ? `${entero(sinTienda.llamadas)} llamadas` : "nada" },
            ].map((c) => (
              <div key={c.titulo} className="glass rounded-2xl border border-border dark:border-white/10 p-4">
                <p className="text-xs text-muted-foreground">{c.titulo}</p>
                <p className="text-xl font-semibold mt-1">{c.valor}</p>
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
                    <th className="font-normal p-3 text-right">Llamadas</th>
                    <th className="font-normal p-3 text-right hidden md:table-cell">Tokens (entrada / salida)</th>
                    <th className="font-normal p-3 text-right">Costo</th>
                    <th className="font-normal p-3 text-right hidden sm:table-cell">Productos</th>
                    <th className="font-normal p-3 text-right hidden sm:table-cell">Por producto</th>
                  </tr>
                </thead>
                <tbody>
                  {tiendas.length === 0 && (
                    <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No hay consumo de IA en este rango.</td></tr>
                  )}
                  {tiendas.map((t) => {
                    const clave = t.storeId ?? "none";
                    const abiertaAhora = abierta === clave;
                    return (
                      <Fragment key={clave}>
                        <tr className="border-b border-border/50 hover:bg-muted/30 cursor-pointer" onClick={() => setAbierta(abiertaAhora ? null : clave)}>
                          <td className="p-3">
                            <span className="flex items-center gap-2">
                              {abiertaAhora ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                              <span className="min-w-0">
                                <span className={cn("block font-medium truncate", !t.storeId && "text-muted-foreground italic")}>{t.tienda ?? "Sin tienda asignada"}</span>
                                {t.duenoEmail && <span className="block text-xs text-muted-foreground truncate">{t.duenoNombre || t.duenoEmail}</span>}
                              </span>
                            </span>
                          </td>
                          <td className="p-3 text-right">{entero(t.llamadas)}</td>
                          <td className="p-3 text-right hidden md:table-cell text-muted-foreground">{entero(t.tokensEntrada)} / {entero(t.tokensSalida)}</td>
                          <td className="p-3 text-right">
                            <span className="font-medium">{usd(t.costoUsd)}</span>
                            <span className="block text-xs text-muted-foreground">{pen(t.costoPen)}</span>
                          </td>
                          <td className="p-3 text-right hidden sm:table-cell">{entero(t.productosGenerados)}</td>
                          <td className="p-3 text-right hidden sm:table-cell">{t.costoPorProductoUsd === null ? "—" : usd(t.costoPorProductoUsd)}</td>
                        </tr>
                        {abiertaAhora && (
                          <tr className="border-b border-border/50 bg-muted/20">
                            <td colSpan={6} className="p-3"><Detalle fila={t} rango={rango} /></td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-muted-foreground max-w-3xl">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Cada llamada de IA se anota a la tienda desde que se activó este registro. Lo anterior se asigna a la única tienda de su dueño; si el
              dueño tiene varias y no se sabe cuál, queda en «Sin tienda asignada». Los soles usan un tipo de cambio de referencia ({data!.tipoDeCambioPen}).
              {incompletos && " Algunas llamadas son de modelos sin tarifa conocida y figuran con costo 0."} No incluye todavía el almacenamiento de fotos ni el servidor.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
