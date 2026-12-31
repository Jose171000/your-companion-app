import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminApi, AdminClient } from "@/lib/admin-api";
import { FinanceOverview } from "./FinanceOverview";
import { ControlDeDinero } from "./ControlDeDinero";
import { ClientsTable } from "./ClientsTable";
import { ClientDetailDialog } from "./ClientDetailDialog";
import { CreateClientDialog } from "./CreateClientDialog";
import { DeleteClientDialog } from "./DeleteClientDialog";
import { CrmModule } from "@/components/crm/CrmModule";
import { BillingModule } from "./BillingModule";
import { SuspensionPorPago } from "./SuspensionPorPago";
import { SignupRequests } from "./SignupRequests";
import { SolicitudesDeEliminacion, useSolicitudesDeEliminacion } from "./SolicitudesDeEliminacion";
import { ActividadModule } from "./activity/ActividadModule";
import { CostosModule } from "./CostosModule";
import { ClavesMcpAdmin } from "./ClavesMcpAdmin";
import { AvisosModule } from "./AvisosModule";
import { ReferidosAdmin } from "./ReferidosAdmin";
import { GestionTiendas } from "./GestionTiendas";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { usePestana } from "@/lib/pestanas";
import { PESTANAS_DE_SUPERADMIN } from "@/lib/menu";
import { Search, UserPlus } from "lucide-react";

export function AdminModule() {
  const { user } = useAuth();
  const isAccountant = user?.role === "contador";
  // La actividad de los usuarios la ve solo el superadmin (rol admin), ni siquiera el contador.
  const isSuperadmin = user?.role === "admin";
  const permitidas = isAccountant ? ["finanzas", "facturacion"] : ["finanzas", ...PESTANAS_DE_SUPERADMIN.map((p) => p.id)];
  const [elegida, setElegida] = usePestana("admin", isAccountant ? "facturacion" : "finanzas");
  const pestana = permitidas.includes(elegida) ? elegida : permitidas[0];
  const [search, setSearch] = useState("");
  const [manageTarget, setManageTarget] = useState<AdminClient | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminClient | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: financeResult, isLoading: loadingFinance } = useQuery({
    queryKey: ["admin-finance"],
    queryFn: () => adminApi.getFinanceSummary(),
    staleTime: 30_000,
  });

  const {
    data: clientsResult,
    isLoading: loadingClients,
    isError: clientsError,
  } = useQuery({
    queryKey: ["admin-clients"],
    queryFn: () => adminApi.getClients(),
    staleTime: 30_000,
    enabled: !isAccountant,
  });

  const { data: signupsResult } = useQuery({
    queryKey: ["admin-signups", "pending"],
    queryFn: () => adminApi.getSignups("pending"),
    staleTime: 30_000,
    enabled: !isAccountant,
  });
  const { data: eliminaciones } = useSolicitudesDeEliminacion(isSuperadmin);
  const pendientes = (signupsResult?.data?.conteo?.pendientes ?? 0) + (eliminaciones?.length ?? 0);

  const todas = clientsResult?.data ?? [];
  // Quien solo es editor o visor de la tienda de otro es parte de su equipo, no un cliente: se ve aparte.
  const equipo = todas.filter((c) => c.teamOnly);
  const [verEquipo, setVerEquipo] = useState(false);
  const clients = verEquipo ? todas : todas.filter((c) => !c.teamOnly);
  const term = search.trim().toLowerCase();
  const filtered = term
    ? clients.filter((c) =>
        [c.name, c.lastName, c.email, c.nameCompany, c.profile?.businessName, c.profile?.ruc]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term))
      )
    : clients;

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      <Tabs value={pestana} onValueChange={setElegida}>
        {/* Para el superadmin, Finanzas es otra entrada del menú: no lleva las pestañas de Superadmin. */}
        {(isAccountant || pestana !== "finanzas") && <TabsList className="h-auto flex-wrap justify-start">
          {isAccountant && <TabsTrigger value="finanzas">Finanzas</TabsTrigger>}
          <TabsTrigger value="facturacion">Facturación</TabsTrigger>
          {!isAccountant && <TabsTrigger value="clientes">Clientes ({clients.length})</TabsTrigger>}
          {!isAccountant && (
            <TabsTrigger value="solicitudes">
              Solicitudes
              {pendientes > 0 && (
                <span className="ml-1.5 rounded-full bg-[#FCCB34] px-1.5 text-xs font-semibold text-[#111111]">{pendientes}</span>
              )}
            </TabsTrigger>
          )}
          {!isAccountant && <TabsTrigger value="crm">CRM</TabsTrigger>}
          {isSuperadmin && <TabsTrigger value="referidos">Referidos</TabsTrigger>}
          {isSuperadmin && <TabsTrigger value="notificaciones">Notificaciones</TabsTrigger>}
          {isSuperadmin && <TabsTrigger value="gestion">Gestión</TabsTrigger>}
          {isSuperadmin && <TabsTrigger value="actividad">Actividad</TabsTrigger>}
          {isSuperadmin && <TabsTrigger value="costos">Costos</TabsTrigger>}
          {isSuperadmin && <TabsTrigger value="claves-mcp">Claves MCP</TabsTrigger>}
        </TabsList>}

        <TabsContent value="facturacion" className="pt-6 space-y-10">
          <BillingModule />
          {isSuperadmin && <SuspensionPorPago />}
        </TabsContent>

        <TabsContent value="finanzas" className={isAccountant ? "pt-6 space-y-8" : "mt-0 space-y-8"}>
          <ControlDeDinero />
          <h2 className="text-xl font-bold">Ingresos de clientes</h2>
          <FinanceOverview summary={financeResult?.data} isLoading={loadingFinance} />
        </TabsContent>

        <TabsContent value="clientes" className="pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar por nombre, correo, razón social o RUC…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {equipo.length > 0 && (
              <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer select-none">
                <input type="checkbox" checked={verEquipo} onChange={(e) => setVerEquipo(e.target.checked)} />
                Incluir miembros de equipo ({equipo.length})
              </label>
            )}
            <Button onClick={() => setCreateOpen(true)} className="shrink-0">
              <UserPlus className="w-4 h-4 mr-2" />
              Nueva cuenta
            </Button>
          </div>

          <ClientsTable
            clients={filtered}
            isLoading={loadingClients}
            isError={clientsError}
            onManage={(c) => setManageTarget(c)}
            onDelete={(c) => setDeleteTarget(c)}
            currentUserId={user?.id}
          />
        </TabsContent>
        <TabsContent value="solicitudes" className="pt-6">
          <div className="space-y-8">
            <SolicitudesDeEliminacion clientes={todas} onEliminar={setDeleteTarget} />
            <SignupRequests />
          </div>
        </TabsContent>
        <TabsContent value="crm" className="pt-6">
          <CrmModule />
        </TabsContent>
        {isSuperadmin && (
          <TabsContent value="referidos" className="pt-6">
            <ReferidosAdmin />
          </TabsContent>
        )}
        {isSuperadmin && (
          <TabsContent value="notificaciones" className="pt-6">
            <AvisosModule />
          </TabsContent>
        )}
        {isSuperadmin && (
          <TabsContent value="gestion" className="pt-6">
            <GestionTiendas />
          </TabsContent>
        )}
        {isSuperadmin && (
          <TabsContent value="actividad" className="pt-6">
            <ActividadModule />
          </TabsContent>
        )}
        {isSuperadmin && (
          <TabsContent value="costos" className="pt-6">
            <CostosModule />
          </TabsContent>
        )}
        {isSuperadmin && (
          <TabsContent value="claves-mcp" className="pt-6">
            <ClavesMcpAdmin />
          </TabsContent>
        )}
      </Tabs>

      <ClientDetailDialog client={manageTarget} onClose={() => setManageTarget(null)} />
      <CreateClientDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <DeleteClientDialog client={deleteTarget} onClose={() => setDeleteTarget(null)} />
    </div>
  );
}
