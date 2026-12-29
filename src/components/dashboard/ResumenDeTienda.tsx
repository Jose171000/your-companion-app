import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useStores } from "@/contexts/StoreContext";
import { dashboardApi, DashboardInsights, DashboardSummary, Ganadora, MARKETPLACE_LABEL, money, moneyIn, PlanDelCliente } from "@/lib/dashboard-api";
import { fraseDelResumen, porReponer } from "@/lib/resumen-logic";
import { pedirDestino, type Partes } from "@/lib/aviso-destino";
import { irAAncla } from "@/lib/pestanas";
import { Chip, Opciones, type Tono } from "@/components/common/Chip";
import { CaraDeSynkrito } from "@/components/synkrito/Synkrito";
import { channelName } from "@/components/marketplaces/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CAJA, Card, DesgloseIgv, etiquetaIgv, fechaCorta, Kpi, LoadingGrid, NOMBRE_DE_FRECUENCIA, NOMBRE_DE_MODELO, Tarjeta, textoDePago, TONO_DE_PAGO } from "./DashboardParts";
import { TarjetaConectaIa } from "@/components/conecta-ia/TarjetaConectaIa";
import { Novedades } from "./Novedades";
import { ResumenDeProyecto } from "./Proyectos";

const FILA = "border-t border-[#F0EEE8] first:border-t-0 dark:border-white/10";
const SUBE = "font-semibold text-[#1A6B43] dark:text-emerald-300";
const BAJA = "font-semibold text-[#A3261A] dark:text-red-300";
const vacio = "text-sm text-muted-foreground";
const irACanales = (pestana: Partes["marketplaces"]["pestana"]) => pedirDestino({ seccion: "marketplaces", partes: { marketplaces: { pestana } } });

// ─── Plan y cobros ────────────────────────────────────────────────────────────

function TarjetaPlan({ plan, className }: { plan: PlanDelCliente; className?: string }) {
  const { cuota, comision } = plan.cobro;
  const variacion = plan.ventasMesAnterior > 0 ? Math.round(((plan.ventasMes - plan.ventasMesAnterior) / plan.ventasMesAnterior) * 100) : null;
  return (
    <Tarjeta titulo="Plan y cobros" detalle={NOMBRE_DE_MODELO[plan.modelo]} className={className}
      accion={plan.estadoPago && <Chip tono={TONO_DE_PAGO[plan.estadoPago]}>{textoDePago(plan.estadoPago, plan.diasParaPago)}</Chip>}>
      <p className="text-xs text-muted-foreground">Próximo cobro</p>
      <p className="font-['Space_Grotesk'] text-2xl font-bold tracking-tight">{plan.proximoPago ? fechaCorta(plan.proximoPago) : "Sin fecha definida"}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {plan.ciclo.conFechaPactada
          ? `Incluye lo vendido del ${fechaCorta(plan.ciclo.desde)} al ${fechaCorta(plan.ciclo.hasta)}`
          : "Mientras no haya fecha, se cuenta el mes en curso"}
      </p>
      <DesgloseIgv importe={plan.cobro} moneda={plan.moneda} porcentaje={plan.igvPorcentaje} className="mt-3 bg-[#FFFAE6] dark:bg-[#FCCB34]/10" />

      <dl className="mt-3 text-sm">
        {cuota && (
          <div className={cn(FILA, "flex items-start justify-between gap-3 py-2.5")}>
            <dt>Cuota fija <span className="text-xs text-muted-foreground">{NOMBRE_DE_FRECUENCIA[plan.frecuencia] ?? ""}</span></dt>
            <dd className="text-right tabular-nums">
              <span className="font-semibold">{moneyIn(cuota.pactado, plan.moneda)}</span> <span className="text-xs text-muted-foreground">{etiquetaIgv(plan.cuotaIncluyeIgv)}</span>
              <span className="block text-xs text-muted-foreground">
                {cuota.incluyeIgv ? `Incluye ${moneyIn(cuota.igv, plan.moneda)} de IGV` : `Con IGV, ${moneyIn(cuota.total, plan.moneda)}`}
              </span>
            </dd>
          </div>
        )}
        {comision && (
          <>
            <div className={cn(FILA, "flex items-start justify-between gap-3 py-2.5")}>
              <dt className="min-w-0">
                Comisión de este ciclo
                <span className="block text-xs text-muted-foreground">
                  {plan.tasa}% sobre {moneyIn(plan.ventasCiclo, plan.moneda)} en productos
                  {variacion !== null && <> · <span className={variacion >= 0 ? SUBE : BAJA}>{variacion >= 0 ? "+" : ""}{variacion}%</span> el mes vs. el anterior</>}
                </span>
              </dt>
              <dd className="shrink-0 text-right tabular-nums">
                <span className="font-semibold">{moneyIn(comision.pactado, plan.moneda)}</span> <span className="text-xs text-muted-foreground">{etiquetaIgv(plan.comisionIncluyeIgv)}</span>
              </dd>
            </div>
            <div className={cn(FILA, "flex justify-between gap-3 py-2.5")}>
              <dt>A la fecha de cobro, a este ritmo</dt>
              <dd className="text-right font-semibold tabular-nums">{plan.comisionProyectada != null ? moneyIn(plan.comisionProyectada, plan.moneda) : <span className="text-xs font-normal text-muted-foreground">Desde el 3.er día del ciclo</span>}</dd>
            </div>
            <div className={cn(FILA, "flex justify-between gap-3 py-2.5")}>
              <dt>Vendido el mes pasado</dt>
              <dd className="font-semibold tabular-nums">{plan.ventasMesAnterior > 0 ? moneyIn(plan.ventasMesAnterior, plan.moneda) : "—"}</dd>
            </div>
          </>
        )}
        {plan.ultimoPago && (
          <div className={cn(FILA, "flex justify-between gap-3 py-2.5")}>
            <dt>Último pago <span className="text-xs text-muted-foreground">{fechaCorta(plan.ultimoPago.fecha)}</span></dt>
            <dd className="font-semibold tabular-nums">{moneyIn(plan.ultimoPago.monto, plan.moneda)}</dd>
          </div>
        )}
      </dl>
      {comision && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          La comisión se calcula solo sobre el precio de los productos que pagan tus clientes, sin costos de envío ni otros cargos. Crece con tus ventas.
        </p>
      )}
    </Tarjeta>
  );
}

// ─── Productos ganadores ──────────────────────────────────────────────────────

function FilaGanadora({ g }: { g: Ganadora }) {
  return (
    <li className={cn(FILA, "flex items-start gap-3 py-3")}>
      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#F0EEE8] dark:bg-white/10">
        {g.imagen && <img src={g.imagen} alt="" className="h-full w-full object-cover" loading="lazy" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium leading-snug">{g.nombre}</p>
        {g.variante && <p className="text-xs break-words">{g.variante}</p>}
        <p className="truncate font-mono text-[11px] text-muted-foreground" title="SKU">{g.sku}</p>
        <p className="text-xs text-muted-foreground tabular-nums">{g.unidades} {g.unidades === 1 ? "unidad" : "unidades"} · {money(g.importe)}</p>
        {g.canal && (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
            <span title={(g.canales ?? []).map((c) => `${channelName(c.marketplace)}: ${c.unidades} u. · ${money(c.importe)} (${c.porcentaje} %)`).join("\n")}>
              Más vendido en {channelName(g.canal.marketplace)}{(g.canales?.length ?? 0) > 1 ? ` · ${g.canal.porcentaje} %` : ""}
            </span>
            {g.canal.url && (
              <a href={g.canal.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-foreground underline underline-offset-4">
                Ver publicación <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </p>
        )}
      </div>
      <div className="shrink-0 text-right">
        {g.reponer
          ? <Chip tono={g.stock === 0 ? "rojo" : "ambar"}>{g.stock === 0 ? "Sin stock" : `Repón: ${g.stock} u.`}</Chip>
          : g.stock != null && <Chip tono="verde">{g.stock} u.</Chip>}
        {g.diasDeStock != null && <p className="mt-1 text-[11px] text-muted-foreground">Para ~{g.diasDeStock} {g.diasDeStock === 1 ? "día" : "días"}</p>}
      </div>
    </li>
  );
}

const ORDENES = [{ id: "importe", label: "Ingresos" }, { id: "unidades", label: "Unidades" }] as const;

function TarjetaGanadoras({ lista, className, id }: { lista: Ganadora[]; className?: string; id?: string }) {
  const [orden, setOrden] = useState<"importe" | "unidades">("importe");
  const [verMas, setVerMas] = useState(false);
  const ordenadas = useMemo(
    () => [...lista].sort((a, b) => (orden === "importe" ? b.importe - a.importe || b.unidades - a.unidades : b.unidades - a.unidades || b.importe - a.importe)),
    [lista, orden],
  );
  return (
    <Tarjeta id={id} titulo="Productos ganadores" detalle="Lo que más se vendió en los últimos 30 días" className={className}
      accion={lista.length > 1 && <Opciones<"importe" | "unidades"> etiqueta="Ordenar productos ganadores" valor={orden} opciones={ORDENES} onChange={setOrden} />}>
      {lista.length === 0 ? <p className={vacio}>Cuando haya ventas, aquí se verá qué productos mueven el negocio y cuándo reponerlos.</p> : (
        <>
          <ul className="-mb-2">{ordenadas.slice(0, verMas ? 10 : 5).map((g) => <FilaGanadora key={g.sku} g={g} />)}</ul>
          {ordenadas.length > 5 && (
            <button type="button" onClick={() => setVerMas((v) => !v)} className="mt-3 text-xs font-semibold underline underline-offset-4">
              {verMas ? "Ver solo los 5 primeros" : `Ver hasta ${Math.min(10, ordenadas.length)}`}
            </button>
          )}
        </>
      )}
    </Tarjeta>
  );
}

// ─── Ventas recientes ─────────────────────────────────────────────────────────

function TarjetaVentas({ dias, className }: { dias: DashboardInsights["ventasDiarias"]; className?: string }) {
  const maximo = Math.max(...dias.map((d) => d.importe), 1);
  const total = dias.reduce((s, d) => s + d.importe, 0);
  const pedidos = dias.reduce((s, d) => s + d.pedidos, 0);
  return (
    <Tarjeta titulo="Ventas recientes" detalle="Día por día, últimos 14 días" className={className}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-['Space_Grotesk'] text-2xl font-bold tracking-tight tabular-nums">{money(total)}</p>
        <p className="text-xs text-muted-foreground">{pedidos} {pedidos === 1 ? "pedido" : "pedidos"}</p>
      </div>
      <div className="flex h-28 items-end gap-1.5" role="img" aria-label="Ventas de los últimos 14 días">
        {dias.map((d) => (
          <div key={d.dia} className="flex h-full flex-1 flex-col justify-end" title={`${fechaCorta(d.dia)}: ${money(d.importe)} · ${d.pedidos} ped.`}>
            <div className={cn("w-full rounded-t-md", d.importe > 0 ? "bg-primary" : "bg-[#F0EEE8] dark:bg-white/10")} style={{ height: `${d.importe > 0 ? Math.max(8, (d.importe / maximo) * 100) : 4}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground"><span>{fechaCorta(dias[0]?.dia)}</span><span>Hoy</span></div>
    </Tarjeta>
  );
}

// ─── Canales y stock ──────────────────────────────────────────────────────────

function TarjetaCanales({ s, className, alConectar }: { s: DashboardSummary; className?: string; alConectar?: () => void }) {
  return (
    <Tarjeta titulo="Canales" detalle="Ventas de este mes en cada uno" className={className}>
      {s.canales.length === 0 ? <p className={vacio}>Todavía no hay ningún canal conectado.</p> : (
        <ul className="-my-1">
          {s.canales.map((c, i) => {
            const ventas = s.ventas.porCanal.find((v) => v.marketplace === c.marketplace);
            return (
              <li key={`${c.marketplace}-${c.nickname}-${i}`} className={cn(FILA, "flex items-center justify-between gap-3 py-3")}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{MARKETPLACE_LABEL[c.marketplace] ?? c.marketplace}</p>
                  <p className="truncate text-xs text-muted-foreground">{c.nickname}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
                  {ventas && <span className="text-xs text-muted-foreground tabular-nums">{money(ventas.importe)} · {ventas.pedidos} ped.</span>}
                  <Chip tono={c.status === "active" ? "verde" : "rojo"}>{c.status === "active" ? "Conectado" : "Reconectar"}</Chip>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {alConectar && <Button variant="outline" size="sm" className="mt-3 w-full" onClick={alConectar}>{s.canales.length ? "Conectar otro canal" : "Conectar un canal"}</Button>}
    </Tarjeta>
  );
}

function TarjetaStock({ s, className, id }: { s: DashboardSummary; className?: string; id?: string }) {
  return (
    <Tarjeta id={id} titulo="Stock por agotarse" detalle="Productos publicados con pocas unidades" className={className}>
      {s.stockBajo.length === 0 ? <p className={vacio}>Ningún producto publicado está por agotarse.</p> : (
        <ul className="-my-1">
          {s.stockBajo.map((p) => (
            <li key={p.id} className={cn(FILA, "flex items-center justify-between gap-3 py-3")}>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium" title={p.name}>{p.name}</p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">{p.sku}</p>
              </div>
              <Chip tono={p.stock === 0 ? "rojo" : "ambar"} className="shrink-0">{p.stock === 0 ? "Sin stock" : `${p.stock} u.`}</Chip>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  );
}

// ─── El tablero ───────────────────────────────────────────────────────────────

function Aviso({ tono, titulo, detalle, boton, onClick }: { tono: Tono; titulo: string; detalle: string; boton: string; onClick?: () => void }) {
  return (
    <div className={cn(CAJA, "flex items-center gap-3 p-4")}>
      <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", tono === "rojo" ? "bg-[#C8331F]" : "bg-[#D97706]")} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{titulo}</p>
        <p className="text-xs text-muted-foreground">{detalle}</p>
      </div>
      {onClick && <Button size="sm" variant="outline" className="shrink-0" onClick={onClick}>{boton}</Button>}
    </div>
  );
}

/**
 * El tablero de una tienda. Lo usan el Resumen del cliente (`propia`, con botones que llevan a otras pantallas) y la ficha que ve el
 * superadmin de cada cliente, para que sea exactamente lo mismo.
 */
export function TableroDeTienda({ s, i, propia, puedeConectar }: { s: DashboardSummary; i?: DashboardInsights | null; propia?: boolean; puedeConectar?: boolean }) {
  const caidos = s.canales.filter((c) => c.status !== "active").length;
  const v = s.ventas.variacion;
  const { publicados, total, conError, pendientes } = s.catalogo;
  const despacho = i?.porDespachar;
  const enRevision = i?.pendientesDeRevision ?? 0;

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Kpi label="Ventas este mes" value={money(s.ventas.mes.importe)}
          hint={<>{s.ventas.mes.pedidos} {s.ventas.mes.pedidos === 1 ? "pedido" : "pedidos"}{v !== null && <> · <span className={v >= 0 ? SUBE : BAJA}>{v >= 0 ? "+" : "−"}{Math.abs(v)}%</span></>}</>} />
        <Kpi label="Publicaciones activas" value={String(publicados)} hint={`${total} ${total === 1 ? "producto" : "productos"} en catálogo`} />
        <Kpi label="Canales conectados" value={String(s.canales.length - caidos)}
          hint={caidos ? <span className={BAJA}>{caidos} {caidos === 1 ? "necesita" : "necesitan"} reconexión</span> : s.canales.length ? <span className={SUBE}>Todos funcionando</span> : "Ninguno todavía"} />
        <Kpi label="Publicaciones con error" value={String(conError)} tone={conError ? "danger" : "default"}
          hint={conError
            ? propia ? <button type="button" className={cn(BAJA, "text-left underline underline-offset-4")} onClick={() => pedirDestino({ seccion: "products", partes: { productsFilter: { estado: "con-error" } } })}>Revísalas en Productos</button> : <span className={BAJA}>Se revisan en Productos</span>
            : pendientes ? `${pendientes} en proceso` : <span className={SUBE}>Sin incidencias</span>} />
      </div>

      {(!!despacho?.total || enRevision > 0) && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {!!despacho?.total && (
            <Aviso tono={despacho.vencidos ? "rojo" : "ambar"} boton="Ver ventas" onClick={propia ? () => irACanales("ventas") : undefined}
              titulo={`${despacho.total} ${despacho.total === 1 ? "venta por despachar" : "ventas por despachar"}`}
              detalle={despacho.vencidos ? `${despacho.vencidos} ya pasó su fecha límite y ${despacho.hoy} vence hoy.` : "Vencen hoy."} />
          )}
          {enRevision > 0 && (
            <Aviso tono="ambar" boton="Revisar" onClick={propia ? () => irACanales("revision") : undefined}
              titulo={`${enRevision} ${enRevision === 1 ? "cambio espera" : "cambios esperan"} aprobación`} detalle="No llegan a los canales hasta que alguien los apruebe." />
          )}
        </div>
      )}

      {/* Dos columnas en la computadora; en el celular, una sola con lo importante primero. */}
      <div className="flex flex-col gap-4 md:gap-5 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="max-lg:contents lg:min-w-0 lg:space-y-5">
          {i?.plan && <TarjetaPlan plan={i.plan} className="max-lg:order-1" />}
          {!!i?.proyectos?.length && (
            <Tarjeta titulo="Tus proyectos" detalle="Trabajos de pago único: fecha de entrega y saldo" className="max-lg:order-3">
              <div className="grid gap-3">{i.proyectos.map((p) => <ResumenDeProyecto key={p.id} p={p} />)}</div>
            </Tarjeta>
          )}
          <TarjetaCanales s={s} className="max-lg:order-4" alConectar={propia && puedeConectar ? () => irACanales("canales") : undefined} />
          {i && <TarjetaGanadoras id={propia ? "res-ganadores" : undefined} lista={i.ganadoras} className="scroll-mt-28 max-lg:order-6" />}
        </div>
        <div className="max-lg:contents lg:min-w-0 lg:space-y-5">
          {propia && <Novedades className="max-lg:order-2" />}
          <TarjetaStock id={propia ? "res-stock" : undefined} s={s} className="scroll-mt-28 max-lg:order-5" />
          {i && <TarjetaVentas dias={i.ventasDiarias} className="max-lg:order-7" />}
        </div>
      </div>
    </div>
  );
}

function Bienvenida({ s, i }: { s: DashboardSummary; i?: DashboardInsights | null }) {
  const { user } = useAuth();
  const { activeStore } = useStores();
  const hoy = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-[#111111] p-5 text-white dark:bg-[#1F1F1F] sm:flex-row sm:items-center md:p-6">
      <CaraDeSynkrito className="hidden h-16 w-16 shrink-0 sm:inline-flex" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-white/70 break-words"><span className="inline-block first-letter:uppercase">{hoy}</span> · {activeStore?.name}</p>
        <h2 className="mt-1 text-xl font-bold tracking-tight break-words md:text-2xl">Hola{user?.name ? ` ${user.name}` : ""}, esto pasó en tu tienda</h2>
        <p className="mt-1 text-sm text-white/80">{fraseDelResumen(s, i, money)}</p>
      </div>
      {porReponer(s, i) > 0 && (
        <Button className="shrink-0 max-sm:w-full" onClick={() => irAAncla(s.stockBajo.length ? "res-stock" : "res-ganadores")}>Ver qué reponer</Button>
      )}
    </section>
  );
}

/** El resumen de la tienda activa. */
export function ResumenDeTienda() {
  const { activeStore, can } = useStores();
  const storeId = activeStore?.id;
  const puedeVer = can("analiticas.ver");
  const activo = { enabled: !!storeId && puedeVer, staleTime: 60_000, refetchInterval: 120_000 };
  const resumen = useQuery({ queryKey: ["dashboard-summary", storeId], queryFn: () => dashboardApi.getSummary(), ...activo });
  const detalle = useQuery({ queryKey: ["dashboard-insights", storeId], queryFn: () => dashboardApi.getInsights(), ...activo });

  // «Ver analíticas» es un permiso: sin él no hay números que mostrar, solo las novedades.
  if (activeStore && !puedeVer) {
    return (
      <div className="space-y-5">
        <Card><p className={vacio}>Tu rol en «{activeStore.name}» no incluye ver el resumen del negocio. Usa el menú para entrar a lo que sí puedes ver.</p></Card>
        <TarjetaConectaIa />
        <Novedades />
      </div>
    );
  }
  if (resumen.isLoading || detalle.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-32 rounded-2xl" />
        <LoadingGrid />
        <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-64 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>
      </div>
    );
  }
  const s = resumen.data?.data;
  if (!s) {
    return (
      <div className="space-y-5">
        <Card><p className={vacio}>No se pudo cargar el resumen. Reintenta en unos segundos.</p></Card>
        <Novedades />
      </div>
    );
  }
  const i = detalle.data?.data;
  return (
    <div className="space-y-4 md:space-y-5">
      <Bienvenida s={s} i={i} />
      <TarjetaConectaIa />
      <TableroDeTienda s={s} i={i} propia puedeConectar={can("canales.conectar")} />
    </div>
  );
}
