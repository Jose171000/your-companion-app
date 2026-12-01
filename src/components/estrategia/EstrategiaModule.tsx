import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { CuentaDelPortafolio, TiendaDeCuenta } from "@/lib/estrategia-api";
import { PESTANAS_DE_TIENDA, PestanaDeEstrategia } from "@/lib/estrategia-logic";
import { useAuth } from "@/contexts/AuthContext";
import { useStores } from "@/contexts/StoreContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Portafolio } from "./Portafolio";
import { TableroDeTienda } from "./TableroDeTienda";
import { ReunionesDeTienda } from "./Reuniones";
import { ReunionesRealizadas } from "./ReunionesRealizadas";
import { SolicitudesDeTienda } from "./Solicitudes";

interface TiendaAbierta {
  id: string;
  name: string;
  managed: boolean;
  cuenta?: string;
}

/**
 * Las pestañas de una tienda. Las de solo sincronización no tienen objetivos ni proyectos: la agencia ve sus reuniones y
 * solicitudes.
 */
function PestanasDeTienda({ tienda, esAgencia, puedeAprobar, puedeReservar, puedeEnviar, pestana, onPestana }: {
  tienda: TiendaAbierta;
  esAgencia: boolean;
  puedeAprobar: boolean;
  puedeReservar: boolean;
  puedeEnviar: boolean;
  pestana: PestanaDeEstrategia;
  onPestana: (p: PestanaDeEstrategia) => void;
}) {
  const visibles = PESTANAS_DE_TIENDA.filter((p) => tienda.managed || !p.soloGestionada);
  const actual = visibles.some((p) => p.id === pestana) ? pestana : visibles[0].id;
  return (
    <Tabs value={actual} onValueChange={(v) => onPestana(v as PestanaDeEstrategia)} className="min-w-0">
      <TabsList className="flex h-auto flex-wrap justify-start">
        {visibles.map((p) => <TabsTrigger key={p.id} value={p.id}>{p.titulo}</TabsTrigger>)}
      </TabsList>
      {tienda.managed && (
        <>
          <TabsContent value="objetivos" className="pt-2">
            <TableroDeTienda storeId={tienda.id} vista="objetivos" puedeAprobar={puedeAprobar} onVerProyectos={() => onPestana("proyectos")} />
          </TabsContent>
          <TabsContent value="proyectos" className="pt-2">
            <TableroDeTienda storeId={tienda.id} vista="proyectos" puedeAprobar={puedeAprobar} />
          </TabsContent>
        </>
      )}
      <TabsContent value="reuniones" className="pt-2 space-y-4">
        <ReunionesDeTienda storeId={tienda.id} puedeReservar={puedeReservar} esAgencia={esAgencia} />
        <ReunionesRealizadas storeId={tienda.id} esAgencia={esAgencia} />
      </TabsContent>
      <TabsContent value="solicitudes" className="pt-2">
        <SolicitudesDeTienda storeId={tienda.id} puedeEnviar={puedeEnviar} />
      </TabsContent>
    </Tabs>
  );
}

/** Para la agencia: el portafolio y, al abrir una tienda, sus pestañas. */
function VistaDeAgencia() {
  const [abierta, setAbierta] = useState<TiendaAbierta | null>(null);
  const [pestana, setPestana] = useState<PestanaDeEstrategia>("objetivos");

  if (!abierta) {
    return (
      <Portafolio
        onAbrir={(t: TiendaDeCuenta, c: CuentaDelPortafolio) => {
          setAbierta({ id: t.id, name: t.name, managed: t.managed, cuenta: c.name });
          setPestana(t.managed ? "objetivos" : "reuniones");
        }}
      />
    );
  }
  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => setAbierta(null)}><ArrowLeft className="w-4 h-4" /> Portafolio</Button>
        <h2 className="text-xl font-bold break-words">{abierta.name}</h2>
        {abierta.cuenta && <Badge variant="outline" className="font-normal">{abierta.cuenta}</Badge>}
        {!abierta.managed && <Badge variant="secondary" className="font-normal">Solo sincronización</Badge>}
      </div>
      <PestanasDeTienda key={abierta.id} tienda={abierta} esAgencia puedeAprobar={false} puedeReservar puedeEnviar={false} pestana={pestana} onPestana={setPestana} />
    </div>
  );
}

/** La sección «Estrategia»: portafolio para la agencia; para el cliente, las pestañas de su tienda. */
export function EstrategiaModule() {
  const { user } = useAuth();
  const { stores, activeStore, can } = useStores();
  const [pestana, setPestana] = useState<PestanaDeEstrategia>("objetivos");
  const agencia = user?.role === "admin" || stores.some((s) => s.responsable);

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
        <ReunionesDeTienda storeId={activeStore.id} puedeReservar={can("reuniones.reservar")} />
        <ReunionesRealizadas storeId={activeStore.id} esAgencia={false} />
        <SolicitudesDeTienda storeId={activeStore.id} puedeEnviar={can("solicitudes.crear")} />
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
        pestana={pestana}
        onPestana={setPestana}
      />
    </div>
  );
}
