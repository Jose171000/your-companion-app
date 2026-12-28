import { useQuery } from "@tanstack/react-query";
import { dashboardApi, DashboardAccount, MARKETPLACE_LABEL, money } from "@/lib/dashboard-api";
import { Chip } from "@/components/common/Chip";
import { cn } from "@/lib/utils";
import { CAJA, LoadingGrid, SectionTitle } from "./DashboardParts";
import { AgencyControl } from "./AgencyControl";

export { ResumenDeTienda as DashboardModule } from "./ResumenDeTienda";

function FilaCuenta({ cuenta }: { cuenta: DashboardAccount }) {
  const { canalesCaidos, publicaciones, problemasSinLeer } = cuenta;
  return (
    <li className="grid grid-cols-12 items-center gap-x-2 gap-y-2.5 border-t border-border px-4 py-3.5 text-sm first:border-t-0 dark:border-white/10">
      <div className="col-span-12 min-w-0 md:col-span-4">
        <p className="font-semibold break-words">{cuenta.empresa || cuenta.nombre}</p>
        <p className="truncate text-xs text-muted-foreground">{cuenta.email}</p>
      </div>
      <div className="col-span-12 flex flex-wrap gap-1 md:col-span-3">
        {cuenta.canales.length === 0
          ? <span className="text-xs text-muted-foreground">Sin canales</span>
          : cuenta.canales.map((c, i) => <Chip key={`${c.marketplace}-${i}`} tono={c.status === "active" ? "verde" : "rojo"}>{MARKETPLACE_LABEL[c.marketplace] ?? c.marketplace}</Chip>)}
      </div>
      <div className="col-span-6 tabular-nums md:col-span-2">
        <p className="font-medium">{money(cuenta.ventas.importe)}</p>
        <p className="text-xs text-muted-foreground">{cuenta.ventas.pedidos} ped.</p>
      </div>
      <div className="col-span-6 tabular-nums md:col-span-1">
        <p className="font-medium">{publicaciones.publicados}</p>
        <p className="text-xs text-muted-foreground">activas</p>
      </div>
      <div className="col-span-12 flex flex-wrap gap-1 md:col-span-2 md:justify-end">
        {canalesCaidos > 0 && <Chip tono="rojo">{canalesCaidos} {canalesCaidos === 1 ? "canal caído" : "canales caídos"}</Chip>}
        {publicaciones.conError > 0 && <Chip tono="ambar">{publicaciones.conError} con error</Chip>}
        {!canalesCaidos && !publicaciones.conError && (problemasSinLeer > 0 ? <Chip tono="ambar">{problemasSinLeer} {problemasSinLeer === 1 ? "aviso" : "avisos"} sin leer</Chip> : <Chip tono="verde">Al día</Chip>)}
      </div>
    </li>
  );
}

function PanelDeAgencia() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-accounts"],
    queryFn: () => dashboardApi.getAccounts(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingGrid />;
  if (isError || !data?.data) return null;
  const { cuentas } = data.data;

  return (
    <section>
      <SectionTitle title="Salud de las cuentas" subtitle="Canales caídos y publicaciones con error, quién necesita atención primero" />
      {cuentas.length === 0
        ? <p className={cn(CAJA, "p-8 text-center text-sm text-muted-foreground")}>Todavía no hay clientes registrados.</p>
        : <ul className={cn(CAJA, "overflow-hidden")}>{cuentas.map((c) => <FilaCuenta key={c.id} cuenta={c} />)}</ul>}
    </section>
  );
}

/** «Cartera y cobros»: cuánto vende y qué se le cobra a cada cliente, y la salud de sus cuentas. Solo superadmins. */
export function CarteraModule() {
  return (
    <div className="space-y-8">
      <AgencyControl />
      <PanelDeAgencia />
    </div>
  );
}
