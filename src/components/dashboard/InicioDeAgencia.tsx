import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useStores } from "@/contexts/StoreContext";
import { AccionDeHoy, dashboardApi, HoyDeLaAgencia, moneyIn, PendienteDeHoy } from "@/lib/dashboard-api";
import { pedirDestino } from "@/lib/aviso-destino";
import { abrirPestana } from "@/lib/pestanas";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CaraDeSynkrito } from "@/components/synkrito/Synkrito";
import { cn } from "@/lib/utils";
import { NuevaTienda } from "./AgencyControl";

/** Lo comparten el inicio y los contadores del menú. */
export const useHoyDeLaAgencia = (activo: boolean) =>
  useQuery({
    queryKey: ["agencia-hoy"],
    queryFn: async () => {
      const r = await dashboardApi.getToday();
      if (r.error || !r.data) throw new Error(r.error ?? "No se pudo cargar el inicio.");
      return r.data;
    },
    enabled: activo,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });

const PUNTO: Record<PendienteDeHoy["tono"], string> = { rojo: "bg-[#C8331F]", naranja: "bg-[#D97706]", azul: "bg-[#2F5BD3]", gris: "bg-[#8A8880]" };
const caja = "rounded-2xl border border-border dark:border-white/10 bg-card";
const cifra = "font-['Space_Grotesk'] font-bold tracking-tight tabular-nums break-words leading-tight text-2xl";

const deFecha = (iso: string) => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const fechaLarga = (iso: string) => mayuscula(deFecha(iso).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" }));
const saludo = () => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; };
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que hay que decidir se abre ya preparado; nada se envía ni cambia desde aquí. */
function useAccion() {
  const { stores } = useStores();
  return (accion: AccionDeHoy, clave: string) => {
    switch (accion.tipo) {
      case "cartera":
        return pedirDestino({ seccion: "cartera", partes: accion.storeId ? { cartera: { storeId: accion.storeId, pestana: clave === "sin-plan" ? "plan" : "resumen" } } : {} });
      case "errores":
        // Una tienda en la que no participa no se puede abrir por dentro: se muestra su ficha.
        return stores.some((s) => s.id === accion.storeId)
          ? pedirDestino({ storeId: accion.storeId, seccion: "products", partes: { productsFilter: { estado: "con-error" } } })
          : pedirDestino({ seccion: "cartera", partes: { cartera: { storeId: accion.storeId } } });
      case "cobro":
        abrirPestana("admin", "notificaciones");
        return pedirDestino({ seccion: "admin", partes: { aviso: {
          kind: "cobranza", storeIds: [accion.storeId], title: "Tienes un cobro pendiente",
          body: "Hola {cliente}, tu cobro de {monto} venció el {fecha_cobro}. Si ya lo pagaste, envíanos tu comprobante para registrarlo.",
        } } });
      case "reponer":
        abrirPestana("admin", "notificaciones");
        return pedirDestino({ seccion: "admin", partes: { aviso: {
          kind: "aviso", storeIds: [accion.storeId], title: "Se están agotando productos que más vendes",
          body: `Hola {cliente}, estos productos se venden bien y les queda poco stock:\n${accion.productos.map((p) => `- ${p}`).join("\n")}\nRepónlos para no dejar de venderlos.`,
        } } });
      case "tareas":
        return pedirDestino({ seccion: "estrategia", partes: { estrategia: { tienda: accion.tienda, pestana: "proyectos" } } });
      case "solicitudes":
        abrirPestana("estrategia", "cuentas");
        return pedirDestino({ seccion: "estrategia", partes: {} });
      case "altas":
        abrirPestana("admin", "solicitudes");
        return pedirDestino({ seccion: "admin", partes: {} });
    }
  };
}

function Cifras({ c }: { c: HoyDeLaAgencia["cifras"] }) {
  const partes = c.cuotas + c.comisiones + c.proyectos;
  const ancho = (v: number) => `${partes > 0 ? (v / partes) * 100 : 0}%`;
  const [primero] = c.vencido.clientes;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr] gap-3 md:gap-4">
      <div className="rounded-2xl bg-[#111111] dark:bg-[#1F1F1F] text-white p-5 min-w-0">
        <p className="text-xs text-white/75">Por cobrar este ciclo</p>
        <p className={cn(cifra, "mt-1 text-[28px]")}>{moneyIn(c.porCobrar)}</p>
        {partes > 0 && (
          <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
            <span className="bg-[#FFD21E]" style={{ width: ancho(c.cuotas) }} />
            <span className="bg-[#8FB3FF]" style={{ width: ancho(c.comisiones) }} />
            <span className="bg-white/50" style={{ width: ancho(c.proyectos) }} />
          </div>
        )}
        <p className="mt-2.5 text-xs text-white/75">
          <span className="text-[#FFD21E]">Cuotas {moneyIn(c.cuotas)}</span> · <span className="text-[#8FB3FF]">Comisiones {moneyIn(c.comisiones)}</span>
          {c.proyectos > 0 && <> · Proyectos {moneyIn(c.proyectos)}</>} · IGV incl.
        </p>
        {/* En el celular las demás tarjetas no caben antes de la lista: lo urgente va aquí. */}
        {(primero || c.venceHoy > 0) && (
          <p className="mt-2 flex flex-wrap gap-x-4 text-sm font-semibold sm:hidden">
            {primero && <span className="text-[#FF8A78]">{moneyIn(c.vencido.total)} vencido</span>}
            {c.venceHoy > 0 && <span>{moneyIn(c.venceHoy)} hoy</span>}
          </p>
        )}
      </div>
      <div className={cn(caja, "hidden p-5 min-w-0 sm:block")}>
        <p className="text-xs text-muted-foreground">Vencido</p>
        <p className={cn(cifra, "mt-1", primero && "text-[#C8331F] dark:text-[#FF8A78]")}>{moneyIn(c.vencido.total)}</p>
        <p className="mt-1 text-xs text-muted-foreground break-words">
          {!primero ? "Nadie atrasado" : `${primero.nombre} · hace ${plural(primero.dias, "día", "días")}${c.vencido.clientes.length > 1 ? ` · y ${c.vencido.clientes.length - 1} más` : ""}`}
        </p>
      </div>
      <FijoYVentas c={c} className="hidden sm:block" />
    </div>
  );
}

function FijoYVentas({ c, className }: { c: HoyDeLaAgencia["cifras"]; className?: string }) {
  return (
    <>
      <div className={cn(caja, "p-4 sm:p-5 min-w-0", className)}>
        <p className="text-xs text-muted-foreground">Ingreso fijo mensual</p>
        <p className={cn(cifra, "mt-1")}>{moneyIn(c.fijoMensual)}</p>
        <p className="mt-1 text-xs text-muted-foreground">Sin IGV · {plural(c.clientesConCuota, "cliente", "clientes")} con cuota</p>
      </div>
      <div className={cn(caja, "p-4 sm:p-5 min-w-0", className)}>
        <p className="text-xs text-muted-foreground">Ventas de tus clientes este mes</p>
        <p className={cn(cifra, "mt-1")}>{moneyIn(c.ventasDelMes)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{plural(c.pedidosDelMes, "pedido", "pedidos")} · solo productos</p>
      </div>
    </>
  );
}

function Pendientes({ lista }: { lista: PendienteDeHoy[] }) {
  const hacer = useAccion();
  return (
    <section className={cn(caja, "min-w-0")} aria-label="Hoy necesitan tu atención">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-5 pt-5 pb-3">
        <h2 className="font-['Space_Grotesk'] text-lg font-bold">Hoy necesitan tu atención</h2>
        {lista.length > 1 && <span className="text-xs text-muted-foreground">Ordenado por urgencia</span>}
      </div>
      {lista.length === 0 ? (
        <p className="border-t border-border dark:border-white/10 px-5 py-8 text-center text-sm text-muted-foreground">Todo está en orden. No hay cobros vencidos, errores ni tareas esperándote.</p>
      ) : (
        <ul>
          {lista.map((p) => (
            <li key={p.clave} className="relative flex items-center gap-3 border-t border-border dark:border-white/10 px-5 py-3.5 max-md:active:bg-[#F7F6F2] dark:max-md:active:bg-white/5">
              <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", PUNTO[p.tono])} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold break-words">{p.titulo}</p>
                <p className="text-xs text-muted-foreground break-words">{p.detalle}</p>
              </div>
              {/* En el celular toda la fila es el botón. */}
              <Button size="sm" variant="outline" onClick={() => hacer(p.accion, p.clave)} aria-label={`${p.boton}: ${p.titulo}`} data-track={`inicio-${p.accion.tipo}`}
                className="shrink-0 max-md:border-0 max-md:bg-transparent max-md:px-0 max-md:shadow-none max-md:hover:bg-transparent max-md:after:absolute max-md:after:inset-0">
                <span className="hidden md:inline">{p.boton}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground md:hidden" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Semana({ dias }: { dias: HoyDeLaAgencia["semana"] }) {
  return (
    <section className={cn(caja, "p-5 min-w-0")} aria-label="Próximos 7 días">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-['Space_Grotesk'] text-lg font-bold">Próximos 7 días</h2>
        <button type="button" className="text-xs font-semibold underline underline-offset-4" onClick={() => pedirDestino({ seccion: "cartera", partes: {} })}>Ver cartera</button>
      </div>
      <ul className="mt-3 space-y-1.5">
        {dias.map((d, i) => (
          <li key={d.dia} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm", i === 0 ? "bg-[#FFF3C4] text-[#111111]" : "bg-[#F7F6F2] dark:bg-white/5")}>
            <span className={cn("w-14 shrink-0 text-xs font-semibold", i > 0 && "text-muted-foreground")}>
              {i === 0 ? "Hoy" : mayuscula(deFecha(d.dia).toLocaleDateString("es-PE", { weekday: "short", day: "numeric" }).replace(".", ""))}
            </span>
            {d.texto ? (
              <span className="min-w-0 flex-1">
                <span className="font-semibold tabular-nums">{d.texto}</span>
                <span className={cn("block truncate text-xs", i > 0 ? "text-muted-foreground" : "text-[#5A4500]")} title={d.clientes.map((c) => c.nombre).join(", ")}>
                  {d.clientes[0].nombre}{d.clientes.length > 1 ? ` y ${d.clientes.length - 1} más` : ""}
                </span>
              </span>
            ) : <span className={cn("text-xs", i > 0 ? "text-muted-foreground" : "text-[#5A4500]")}>Sin cobros</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Salud({ salud }: { salud: HoyDeLaAgencia["salud"] }) {
  const mayor = Math.max(1, ...salud.tiendas.map((t) => t.conError));
  const total = salud.conProblemas + salud.alDia;
  return (
    <section className={cn(caja, "p-5 min-w-0")} aria-label="Salud de las cuentas">
      <h2 className="font-['Space_Grotesk'] text-lg font-bold">Salud de las cuentas</h2>
      <p className="text-xs text-muted-foreground">{salud.conProblemas ? `${salud.conProblemas} con algo que arreglar · ${salud.alDia} al día` : "Todas al día"}</p>
      {salud.tiendas.length > 0 && (
        <ul className="mt-3 space-y-2.5">
          {salud.tiendas.map((t) => (
            <li key={t.id}>
              <button type="button" className="group w-full text-left" onClick={() => pedirDestino({ seccion: "cartera", partes: { cartera: { storeId: t.id } } })}>
                <span className="flex justify-between gap-3 text-xs">
                  <span className="truncate font-semibold group-hover:underline">{t.nombre}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {[t.conError ? `${t.conError} con error` : null, t.canalesCaidos ? plural(t.canalesCaidos, "canal caído", "canales caídos") : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#F0EEE8] dark:bg-white/10" aria-hidden>
                  <span className="block h-full rounded-full bg-[#C8331F]" style={{ width: `${Math.max(t.conError ? 3 : 0, (t.conError / mayor) * 100)}%` }} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button size="sm" variant="outline" className="mt-4 w-full" onClick={() => pedirDestino({ seccion: "cartera", partes: {} })}>
        {total === 1 ? "Ver la tienda" : `Ver las ${total} tiendas`}
      </Button>
    </section>
  );
}

/** El inicio del superadmin: qué hacer hoy. El detalle de cada cliente está en «Cartera y cobros». */
export function InicioDeAgencia() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch, isFetching } = useHoyDeLaAgencia(true);
  const cuantos = data?.pendientes.length ?? 0;

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <CaraDeSynkrito className="hidden h-16 w-16 sm:inline-flex" />
        <div className="min-w-0 flex-1">
          {data && <p className="text-xs text-muted-foreground">{fechaLarga(data.hoy)}</p>}
          <h2 className="font-['Space_Grotesk'] text-2xl font-bold tracking-tight break-words">{saludo()}{user?.name ? `, ${user.name}` : ""}</h2>
          {data && (
            <p className="text-sm text-muted-foreground">
              {cuantos ? `Synkrito ordenó tu día: ${plural(cuantos, "asunto necesita", "asuntos necesitan")} tu atención. Lo demás está en orden.` : "Synkrito revisó tus cuentas: todo está en orden."}
            </p>
          )}
        </div>
        {/* En el celular se crea desde «Cartera», para que la lista quede a la vista. */}
        <NuevaTienda className="max-sm:hidden" />
      </div>

      {isLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      )}
      {isError && !data && (
        <div className={cn(caja, "p-6 text-sm space-y-3")}>
          <p>{(error as Error).message}</p>
          <Button size="sm" variant="outline" disabled={isFetching} onClick={() => refetch()}>Reintentar</Button>
        </div>
      )}
      {data && (
        <>
          <Cifras c={data.cifras} />
          <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <Pendientes lista={data.pendientes} />
            <div className="grid min-w-0 gap-4 md:gap-5 lg:max-xl:grid-cols-2">
              <Semana dias={data.semana} />
              <Salud salud={data.salud} />
              <div className="grid grid-cols-2 gap-3 sm:hidden"><FijoYVentas c={data.cifras} /></div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
