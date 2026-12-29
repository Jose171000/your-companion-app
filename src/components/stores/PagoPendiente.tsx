import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useStores } from "@/contexts/StoreContext";
import { diaCorto } from "@/lib/dinero-logic";
import { suspensionApi } from "@/lib/suspension-api";
import type { StoreSummary } from "@/lib/stores-api";

/** Lo único que se ve de una tienda suspendida por falta de pago. */
export function PagoPendiente({ tienda }: { tienda: StoreSummary }) {
  const { user, logout } = useAuth();
  const { stores, setActiveStore, refresh } = useStores();
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["pago-pendiente", tienda.id],
    queryFn: () => suspensionApi.pagoPendiente(tienda.id),
    refetchInterval: 60_000,
  });
  // Al registrarse el pago la pantalla se abre sola.
  const yaPago = data?.suspendida === false;
  useEffect(() => { if (yaPago) refresh(); }, [yaPago, refresh]);
  const otras = stores.filter((s) => s.id !== tienda.id && !s.suspendida);
  const comprobar = () => { refresh(); void refetch(); };

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5 text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FCCB34] text-[#111111] flex items-center justify-center">
          <CreditCard className="w-8 h-8" aria-hidden />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">{data?.esDueno === false ? "Esta tienda tiene" : "Tienes"} un pago pendiente</h1>
          <p className="text-muted-foreground">
            El acceso a <b className="text-foreground">{tienda.name}</b> está suspendido. Tus productos, ventas y publicaciones siguen guardados.
          </p>
        </div>

        {isLoading ? <Loader2 className="w-5 h-5 mx-auto animate-spin text-muted-foreground" aria-label="Cargando" /> : isError || !data ? (
          <p className="text-sm text-destructive">No se pudo cargar el detalle del pago. Vuelve a comprobar.</p>
        ) : data.esDueno ? (
          <div className="rounded-2xl border dark:border-white/10 bg-card p-5 text-left space-y-4">
            {data.monto && (
              <div>
                <p className="text-xs text-muted-foreground">Por pagar</p>
                <p className="text-2xl font-bold tabular-nums">{data.monto}</p>
                {data.vencio && <p className="text-sm text-muted-foreground">Venció el {diaCorto(data.vencio)}</p>}
              </div>
            )}
            {data.instrucciones && (
              <div>
                <p className="text-xs text-muted-foreground">Cómo pagar</p>
                <p className="whitespace-pre-line break-words text-sm">{data.instrucciones}</p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">Cuando registremos tu pago, el acceso vuelve solo.</p>
          </div>
        ) : (
          <p className="rounded-2xl border dark:border-white/10 bg-card p-5 text-sm">Pídele al dueño de la tienda que regularice el pago.</p>
        )}

        <div className="flex flex-col sm:flex-row justify-center gap-2">
          <Button onClick={comprobar} disabled={isFetching}>{isFetching && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Volver a comprobar</Button>
          <Button variant="outline" onClick={() => logout()}>Cerrar sesión</Button>
        </div>

        {otras.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">O entra a otra de tus tiendas</p>
            <div className="flex flex-wrap justify-center gap-2">
              {otras.map((s) => <Button key={s.id} size="sm" variant="outline" className="max-w-full" onClick={() => setActiveStore(s.id)}><span className="truncate">{s.name}</span></Button>)}
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground break-words">Entraste como {user?.email}</p>
      </div>
    </main>
  );
}
