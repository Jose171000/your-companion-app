import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useStores } from "@/contexts/StoreContext";
import { AppNotification, notificationsApi, tiempoRelativo } from "@/lib/notifications-api";
import { tipoDe } from "@/lib/avisos-api";
import { cn } from "@/lib/utils";
import { Card, SectionTitle } from "./DashboardParts";

const A_LA_VISTA = 3;

/** Lo que Synkro le escribió a esta tienda. Sin nada que contar no ocupa lugar. */
export function Novedades() {
  const { activeStore } = useStores();
  const storeId = activeStore?.id;
  const queryClient = useQueryClient();
  const [todas, setTodas] = useState(false);
  const { data } = useQuery({
    // Empieza con «notifications»: leer algo en la campana también refresca este bloque.
    queryKey: ["notifications", "novedades", storeId],
    enabled: !!storeId,
    queryFn: () => notificationsApi.announcements(storeId!),
    staleTime: 60_000,
  });
  const leer = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const lista: AppNotification[] = data?.data?.items ?? [];
  if (!lista.length) return null;

  return (
    <section>
      <div className="flex items-start justify-between gap-3">
        <SectionTitle title="Novedades" subtitle="Lo que Synkro quiere contarte" />
        {lista.length > A_LA_VISTA && (
          <button type="button" onClick={() => setTodas((v) => !v)} className="text-sm font-medium underline underline-offset-4 shrink-0">
            {todas ? "Ver menos" : `Ver todas (${lista.length})`}
          </button>
        )}
      </div>
      <Card className="p-0 md:p-0 divide-y divide-border">
        {(todas ? lista : lista.slice(0, A_LA_VISTA)).map((n) => {
          const tipo = tipoDe(n.meta?.kind);
          return (
            <div key={n.id} className={cn("p-4", !n.read && "bg-primary/5")}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", tipo.chip)}>{tipo.nombre}</span>
                <span className="text-xs text-muted-foreground">Synkro · {tiempoRelativo(n.createdAt)}</span>
                {!n.read && (
                  <button type="button" disabled={leer.isPending} onClick={() => leer.mutate(n.id)} className="ml-auto text-xs font-medium underline underline-offset-4">
                    Marcar como leída
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-sm font-semibold break-words">{n.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground whitespace-pre-line break-words">{n.body}</p>
            </div>
          );
        })}
      </Card>
    </section>
  );
}
