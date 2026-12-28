import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { estrategiaApi, CuentaDelPortafolio, TareaIa, TiendaDeCuenta } from "@/lib/estrategia-api";
import { PestanaDeEstrategia, pestanasDe } from "@/lib/estrategia-logic";
import { useAuth } from "@/contexts/AuthContext";
import { useStores } from "@/contexts/StoreContext";
import { useDestinoPendiente } from "@/lib/aviso-destino";
import { usePestana } from "@/lib/pestanas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Portafolio } from "./Portafolio";
import { TableroDeTienda } from "./TableroDeTienda";
import { ReunionesDeTienda } from "./Reuniones";
import { ReunionesRealizadas } from "./ReunionesRealizadas";
import { SolicitudesDeTienda } from "./Solicitudes";
import { RolesDeEstrategia } from "./RolesDeEstrategia";
import { Destino, ResumenDelCliente } from "./ResumenDelCliente";

interface TiendaAbierta {
  id: string;
  name: string;
  managed: boolean;
  cuenta?: string;
}

/**
 * Las pestañas de una tienda. El cliente tiene su Resumen; la agencia, Objetivos y «Vista del cliente». Las de solo sincronización
 * no tienen objetivos ni proyectos: la agencia ve sus reuniones y solicitudes.
 */
function PestanasDeTienda({ tienda, esAgencia, puedeAprobar, puedeReservar, puedeEnviar, puedeAplicar, pestana, onPestana }: {
  tienda: TiendaAbierta;
  esAgencia: boolean;
  puedeAprobar: boolean;
  puedeReservar: boolean;
  puedeEnviar: boolean;
  /** Quien puede aplicar una tarea de la IA de esa clase (aprobar cambios y el permiso de lo que toca). */
  puedeAplicar: (accion: TareaIa["action"]) => boolean;
  pestana: PestanaDeEstrategia;
  onPestana: (p: PestanaDeEstrategia) => void;
}) {
  // El proyecto y la reunión abiertos viven aquí para poder llegar a ellos desde la portada.
  const [proyecto, setProyecto] = useState<string | null>(null);
  const [reunion, setReunion] = useState<string | null>(null);
  // El mismo tablero que usan las pestañas: trae lo que su rol le permite.
  const tablero = useQuery({
    queryKey: ["estrategia-tablero", tienda.id, false],
    queryFn: async () => { const r = await estrategiaApi.tablero(tienda.id, false); if (r.error) throw new Error(r.error); return r.data!; },
    enabled: tienda.managed && !esAgencia,
  });
  const visibles = pestanasDe(tienda.managed, esAgencia, !!tablero.data?.puede?.objetivo);
  const actual = visibles.some((p) => p.id === pestana) ? pestana : visibles[0].id;
  const ir = (d: Destino) => {
    if (d.proyecto !== undefined) setProyecto(d.proyecto);
    if (d.reunion !== undefined) setReunion(d.reunion);
    onPestana(d.pestana);
  };
  const cambiar = (p: PestanaDeEstrategia) => {
    // Al cambiar de pestaña se vuelve a la lista, no a la página que había quedado abierta.
    if (p !== actual) { setProyecto(null); setReunion(null); }
    onPestana(p);
  };

  return (
    <Tabs value={actual} onValueChange={(v) => cambiar(v as PestanaDeEstrategia)} className="min-w-0">
      <TabsList className="flex h-auto flex-wrap justify-start">
        {visibles.map((p) => <TabsTrigger key={p.id} value={p.id}>{p.titulo}</TabsTrigger>)}
      </TabsList>
      {tienda.managed && (
        <>
          <TabsContent value="resumen" className="pt-2">
            <ResumenDelCliente storeId={tienda.id} puedeAprobar={puedeAprobar} puedeReservar={puedeReservar} onIr={ir} />
          </TabsContent>
          <TabsContent value="objetivos" className="pt-2">
            <TableroDeTienda storeId={tienda.id} vista="objetivos" puedeAprobar={puedeAprobar} proyecto={null} onProyecto={() => undefined} onVerProyectos={() => onPestana("proyectos")} />
          </TabsContent>
          <TabsContent value="proyectos" className="pt-2">
            <TableroDeTienda storeId={tienda.id} vista="proyectos" puedeAprobar={puedeAprobar} puedeCrearTareas={puedeEnviar} proyecto={proyecto} onProyecto={setProyecto} />
          </TabsContent>
          <TabsContent value="vista" className="pt-2 space-y-3">
            <p className="rounded-xl border border-border/60 bg-muted/40 p-3 text-sm">Así ve el cliente esta tienda. Aquí no se puede aprobar ni reservar.</p>
            <ResumenDelCliente storeId={tienda.id} comoCliente puedeAprobar={false} puedeReservar={false} onIr={ir} />
          </TabsContent>
        </>
      )}
      <TabsContent value="reuniones" className="pt-2 space-y-4">
        {!reunion && <ReunionesDeTienda storeId={tienda.id} puedeReservar={puedeReservar} esAgencia={esAgencia} />}
        <ReunionesRealizadas storeId={tienda.id} esAgencia={esAgencia} puedeReservar={puedeReservar} abierta={reunion} onAbrir={setReunion} />
      </TabsContent>
      <TabsContent value="solicitudes" className="pt-2">
        <SolicitudesDeTienda storeId={tienda.id} puedeEnviar={puedeEnviar || esAgencia} tareasIa={{ puedeAplicar }} />
      </TabsContent>
    </Tabs>
  );
}

/** Para la agencia: el portafolio y, al abrir una tienda, sus pestañas. Desde el menú se entra directo a las de la tienda activa. */
function VistaDeAgencia() {
  const { user } = useAuth();
  const { activeStore } = useStores();
  const [elegida, setElegida] = useState<TiendaAbierta | null>(null);
  const [pestana, setPestana] = usePestana("estrategia", "cuentas");
  // Si se cambia de tienda arriba, lo que se abra desde el menú es de la nueva.
  useEffect(() => setElegida(null), [activeStore?.id]);
  useDestinoPendiente("estrategia", (d) => { setElegida(d.tienda); setPestana(d.pestana); });
  const suya = activeStore && (user?.role === "admin" || activeStore.responsable);
  if (pestana === "roles" && user?.role === "admin") return <RolesDeEstrategia />;
  const abierta = pestana === "cuentas" || pestana === "roles" ? null : elegida ?? (suya ? { id: activeStore.id, name: activeStore.name, managed: !!activeStore.managed } : null);

  if (!abierta) {
    return (
      <Portafolio
        onAbrir={(t: TiendaDeCuenta, c: CuentaDelPortafolio) => {
          setElegida({ id: t.id, name: t.name, managed: t.managed, cuenta: c.name });
          setPestana(t.managed ? "objetivos" : "reuniones");
        }}
      />
    );
  }
  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => { setElegida(null); setPestana("cuentas"); }}><ArrowLeft className="w-4 h-4" /> Todas las cuentas</Button>
        <h2 className="text-xl font-bold break-words">{abierta.name}</h2>
        {abierta.cuenta && <Badge variant="outline" className="font-normal">{abierta.cuenta}</Badge>}
        {!abierta.managed && <Badge variant="secondary" className="font-normal">Solo sincronización</Badge>}
      </div>
      <PestanasDeTienda key={abierta.id} tienda={abierta} esAgencia puedeAprobar={false} puedeReservar puedeEnviar={false} puedeAplicar={() => true} pestana={pestana as PestanaDeEstrategia} onPestana={setPestana} />
    </div>
  );
}

/** La sección «Estrategia»: portafolio para la agencia; para el cliente, las pestañas de su tienda. */
export function EstrategiaModule() {
  const { user } = useAuth();
  const { stores, activeStore, can } = useStores();
  const [pestana, setPestana] = usePestana("estrategia", "resumen");
  const agencia = user?.role === "admin" || stores.some((s) => s.responsable);
  // Aplicar una tarea de la IA exige poder aprobar cambios y el permiso de lo que toca.
  const puedeAplicar = (accion: TareaIa["action"]) => can("cambios.aprobar") && can(accion === "apagar" || accion === "prender" ? "canales.publicar" : accion === "renombrar" || accion === "contenido" ? "productos.editar" : "inventario.editar");

  if (agencia) return <VistaDeAgencia />;
  if (!activeStore) return <p className="text-sm text-muted-foreground">Elige una tienda.</p>;

  // Solo sincronización: una sola página, con lo que puede pedir y reservar.
  if (!activeStore.managed) {
    return (
      <div key={activeStore.id} className="space-y-4">
        <div>
          <h2 className="text-xl font-bold">{activeStore.name}</h2>
          <p className="text-sm text-muted-foreground">Pide ayuda, una capacitación o asesoría, o pasa a gestión para que lo hagamos por ti.</p>
        </div>
        <SoloSincronizacion storeId={activeStore.id} puedeReservar={can("reuniones.reservar")} puedeEnviar={can("solicitudes.crear")} puedeAplicar={puedeAplicar} />
      </div>
    );
  }
  return (
    <div key={activeStore.id} className="space-y-3 min-w-0">
      <h2 className="text-xl font-bold break-words">{activeStore.name}</h2>
      <PestanasDeTienda
        tienda={{ id: activeStore.id, name: activeStore.name, managed: true }}
        esAgencia={false}
        puedeAprobar={can("estrategia.aprobar")}
        puedeReservar={can("reuniones.reservar")}
        puedeEnviar={can("solicitudes.crear")}
        puedeAplicar={puedeAplicar}
        pestana={pestana as PestanaDeEstrategia}
        onPestana={setPestana}
      />
    </div>
  );
}

/** La página única de una tienda sin gestión. */
function SoloSincronizacion({ storeId, puedeReservar, puedeEnviar, puedeAplicar }: { storeId: string; puedeReservar: boolean; puedeEnviar: boolean; puedeAplicar: (accion: TareaIa["action"]) => boolean }) {
  const [reunion, setReunion] = useState<string | null>(null);
  return (
    <>
      {!reunion && <ReunionesDeTienda storeId={storeId} puedeReservar={puedeReservar} />}
      <ReunionesRealizadas storeId={storeId} esAgencia={false} puedeReservar={puedeReservar} abierta={reunion} onAbrir={setReunion} />
      {!reunion && <SolicitudesDeTienda storeId={storeId} puedeEnviar={puedeEnviar} tareasIa={{ puedeAplicar }} />}
    </>
  );
}
