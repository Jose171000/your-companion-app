import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Star } from "lucide-react";
import { estrategiaApi } from "@/lib/estrategia-api";
import { useAuth } from "@/contexts/AuthContext";
import { useStores } from "@/contexts/StoreContext";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { TableroDeTienda } from "./TableroDeTienda";
import { ReunionesDeTienda } from "./Reuniones";
import { ReunionesRealizadas } from "./ReunionesRealizadas";
import { BandejaDeSolicitudes, SolicitudesDeTienda } from "./Solicitudes";

/** Para la agencia: las tiendas gestionadas a su cargo, con su avance; al abrir una, su tablero. */
function Portafolio({ esSuperadmin }: { esSuperadmin: boolean }) {
  const [abierta, setAbierta] = useState<{ id: string; name: string } | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const query = useQuery({
    queryKey: ["estrategia-portafolio"],
    queryFn: async () => {
      const r = await estrategiaApi.portafolio();
      if (r.error) throw new Error(r.error);
      return r.data ?? [];
    },
  });

  if (abierta) {
    return (
      <div className="space-y-4">
        <TableroDeTienda storeId={abierta.id} nombre={abierta.name} puedeAprobar={false} onVolver={() => setAbierta(null)} />
        <ReunionesDeTienda storeId={abierta.id} puedeReservar esAgencia />
        <ReunionesRealizadas storeId={abierta.id} esAgencia />
        <SolicitudesDeTienda storeId={abierta.id} puedeEnviar={false} />
      </div>
    );
  }
  if (query.isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (query.isError) return <p className="text-sm text-destructive">No se pudo cargar el portafolio: {(query.error as Error).message}</p>;

  const tiendas = query.data ?? [];
  const termino = busqueda.trim().toLowerCase();
  const visibles = termino
    ? tiendas.filter((t) => [t.name, t.account, ...t.responsables.map((r) => r.name)].some((v) => v.toLowerCase().includes(termino)))
    : tiendas;

  if (tiendas.length === 0) {
    return (
      <div className="space-y-4">
        {esSuperadmin && <BandejaDeSolicitudes />}
        <p className="text-sm text-muted-foreground">No hay tiendas en gestión a tu cargo. Un superadmin las activa en Superadmin → Gestión.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 min-w-0">
      {esSuperadmin && <BandejaDeSolicitudes />}
      <div className="relative w-full sm:max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar tienda, cuenta o responsable…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {visibles.map((t) => (
          <button key={t.id} type="button" onClick={() => setAbierta({ id: t.id, name: t.name })} className="glass rounded-2xl p-4 text-left space-y-3 hover:ring-1 hover:ring-[#FCCB34]/60 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold truncate">{t.name}</p>
                <p className="text-xs text-muted-foreground truncate">{t.account}</p>
              </div>
              <span className="text-2xl font-bold shrink-0">{t.avance === null ? "—" : `${t.avance}%`}</span>
            </div>
            <Progress value={t.avance ?? 0} aria-label={`Avance de ${t.name}`} />
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground mr-1">{t.total === 0 ? "Sin pendientes" : `${t.total - t.porEstado.listo} ${t.total - t.porEstado.listo === 1 ? "pendiente abierto" : "pendientes abiertos"}`}</span>
              {t.vencidas > 0 && <Badge variant="outline" className="border-red-500/40 text-red-500">{t.vencidas} {t.vencidas === 1 ? "vencido" : "vencidos"}</Badge>}
              {t.porEstado.revision_cliente > 0 && <Badge variant="outline">{t.porEstado.revision_cliente} en revisión del cliente</Badge>}
              {t.porConfirmar > 0 && <Badge variant="outline" className="border-yellow-500/40 text-yellow-600 dark:text-yellow-400">{t.porConfirmar} por confirmar</Badge>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {t.responsables.length === 0 && <Badge variant="outline">Sin responsable: lo asume Synkro</Badge>}
              {t.responsables.map((r) => (
                <Badge key={r.userId} variant="secondary" className="gap-1 font-normal">
                  {r.principal && <Star className="w-3 h-3 fill-current" aria-label="Principal" />}{r.name}
                </Badge>
              ))}
            </div>
          </button>
        ))}
      </div>
      {visibles.length === 0 && <p className="text-sm text-muted-foreground">Ninguna tienda coincide.</p>}
    </div>
  );
}

/** La sección «Estrategia»: portafolio para la agencia; para el cliente, el tablero (si está gestionada) y sus solicitudes. */
export function EstrategiaModule() {
  const { user } = useAuth();
  const { stores, activeStore, can } = useStores();
  const agencia = user?.role === "admin" || stores.some((s) => s.responsable);

  if (agencia) return <Portafolio esSuperadmin={user?.role === "admin"} />;
  if (!activeStore) return <p className="text-sm text-muted-foreground">Elige una tienda.</p>;
  return (
    <div key={activeStore.id} className="space-y-4">
      {activeStore.managed ? (
        <TableroDeTienda storeId={activeStore.id} nombre={activeStore.name} puedeAprobar={can("estrategia.aprobar")} />
      ) : (
        <div>
          <h2 className="text-xl font-bold">{activeStore.name}</h2>
          <p className="text-sm text-muted-foreground">Pide ayuda, una capacitación o asesoría, o pasa a gestión para que lo hagamos por ti.</p>
        </div>
      )}
      <ReunionesDeTienda storeId={activeStore.id} puedeReservar={can("reuniones.reservar")} />
      <ReunionesRealizadas storeId={activeStore.id} esAgencia={false} />
      <SolicitudesDeTienda storeId={activeStore.id} puedeEnviar={can("solicitudes.crear")} />
    </div>
  );
}
