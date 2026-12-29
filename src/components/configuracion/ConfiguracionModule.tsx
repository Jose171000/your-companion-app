import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GestionDeTienda } from "@/components/stores/ManageStoreDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStores } from "@/contexts/StoreContext";
import { cuentaApi, type MiCuenta } from "@/lib/cuenta-api";
import { datosDe } from "@/lib/linea-api";
import { cn } from "@/lib/utils";
import { Boletas } from "./Boletas";
import { EliminarCuenta } from "./EliminarCuenta";
import { MiPerfil } from "./MiPerfil";
import { Notificaciones } from "./Notificaciones";
import { Panel } from "./Panel";
import { Seguridad } from "./Seguridad";

const PARTES = [
  { id: "perfil", titulo: "Mi perfil" },
  { id: "seguridad", titulo: "Contraseña y seguridad" },
  { id: "equipo", titulo: "Mi equipo" },
  { id: "boletas", titulo: "Boletas" },
  { id: "notificaciones", titulo: "Notificaciones" },
  { id: "eliminar", titulo: "Eliminar cuenta" },
];

/** La cuenta de la persona: sus datos, su seguridad, su equipo y qué se le notifica. */
export function ConfiguracionModule() {
  const queryClient = useQueryClient();
  const { activeStore, can } = useStores();
  const conBoletas = !!activeStore && can("canales.conectar");
  const clave = ["mi-cuenta"];
  const cuenta = useQuery({ queryKey: clave, queryFn: async () => datosDe(await cuentaApi.ver()), refetchOnWindowFocus: false });
  const alCambiar = (c: MiCuenta) => queryClient.setQueryData(clave, c);

  const conCuenta = (f: (c: MiCuenta) => React.ReactNode) => {
    if (cuenta.data) return f(cuenta.data);
    if (cuenta.isError) return <Panel titulo="No se pudo cargar" detalle={(cuenta.error as Error).message}><Button variant="outline" onClick={() => cuenta.refetch()}>Reintentar</Button></Panel>;
    return <Skeleton className="h-80 w-full rounded-2xl" />;
  };

  return (
    <Tabs defaultValue="perfil" className="flex max-w-5xl flex-col gap-4 md:flex-row md:items-start md:gap-6">
      <TabsList aria-label="Secciones de Configuración" className="h-auto w-full shrink-0 justify-start gap-1 overflow-x-auto bg-transparent p-0 md:w-56 md:flex-col md:items-stretch">
        {PARTES.filter((p) => p.id !== "boletas" || conBoletas).map((p) => (
          <TabsTrigger key={p.id} value={p.id} className={cn(
            "min-h-[42px] shrink-0 justify-start rounded-[10px] px-3 text-left font-medium shadow-none data-[state=active]:bg-[#FFF3C4] data-[state=active]:font-semibold data-[state=active]:text-[#111111] data-[state=active]:shadow-none dark:data-[state=active]:bg-[#FCCB34]/20 dark:data-[state=active]:text-[#FCCB34]",
            p.id === "eliminar" && "text-red-700 dark:text-red-400",
          )}>{p.titulo}</TabsTrigger>
        ))}
      </TabsList>

      <div className="min-w-0 flex-1">
        {/* Queda montado: lo que se estaba escribiendo no se pierde al mirar otra sección. */}
        <TabsContent value="perfil" forceMount className="mt-0 data-[state=inactive]:hidden">{conCuenta((c) => <MiPerfil cuenta={c} alCambiar={alCambiar} />)}</TabsContent>
        <TabsContent value="seguridad" className="mt-0"><Seguridad /></TabsContent>
        <TabsContent value="equipo" className="mt-0">
          {activeStore
            ? <Panel titulo="Mi equipo" detalle={<>Quienes pueden entrar a <b>{activeStore.name}</b>.{activeStore.role !== "owner" && " Solo el dueño de la tienda puede invitar o cambiar roles."}</>}><GestionDeTienda key={activeStore.id} store={activeStore} enPagina /></Panel>
            : <Panel titulo="Mi equipo" detalle="Todavía no tienes una tienda abierta."><></></Panel>}
        </TabsContent>
        {conBoletas && <TabsContent value="boletas" className="mt-0"><Boletas key={activeStore!.id} storeId={activeStore!.id} /></TabsContent>}
        <TabsContent value="notificaciones" className="mt-0">{conCuenta((c) => <Notificaciones preferencias={c.preferencias} alCambiar={(preferencias) => alCambiar({ ...c, preferencias })} />)}</TabsContent>
        <TabsContent value="eliminar" className="mt-0">{conCuenta((c) => <EliminarCuenta cuenta={c} alCambiar={alCambiar} />)}</TabsContent>
      </div>
    </Tabs>
  );
}
