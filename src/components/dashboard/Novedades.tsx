import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useStores } from "@/contexts/StoreContext";
import { AppNotification, notificationsApi, tiempoRelativo } from "@/lib/notifications-api";
import { tipoDe, type TIPOS } from "@/lib/avisos-api";
import { Info, Sparkles, Wallet, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tarjeta } from "./DashboardParts";

const A_LA_VISTA = 3;
const ICONO: Record<(typeof TIPOS)[number]["id"], typeof Info> = { cobranza: Wallet, aviso: Info, novedad: Sparkles, mantenimiento: Wrench };

/** Lo que Synkro le escribió a esta tienda. Sin nada que contar no ocupa lugar. */
export function Novedades({ className }: { className?: string }) {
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
    <Tarjeta
      titulo="Novedades"
      detalle="Lo que Synkro quiere contarte"
      className={className}
      accion={lista.length > A_LA_VISTA && (
        <button type="button" onClick={() => setTodas((v) => !v)} className="text-xs font-semibold underline underline-offset-4">
          {todas ? "Ver menos" : `Ver todas (${lista.length})`}
        </button>
      )}
    >
      <ul className="-mb-2">
        {(todas ? lista : lista.slice(0, A_LA_VISTA)).map((n) => {
          const tipo = tipoDe(n.meta?.kind);
          const Icono = ICONO[tipo.id];
          return (
            <li key={n.id} className="flex gap-3 border-t border-[#F0EEE8] py-3 first:border-t-0 first:pt-1 dark:border-white/10">
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", tipo.chip)} title={tipo.nombre}><Icono className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm break-words", n.read ? "font-medium" : "font-semibold")}>
                  {!n.read && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#C8331F] align-middle" aria-label="Sin leer" />}{n.title}
                </p>
                <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-muted-foreground break-words">{n.body}</p>
                <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                  {tipo.nombre} · {tiempoRelativo(n.createdAt)}
                  {!n.read && <button type="button" disabled={leer.isPending} onClick={() => leer.mutate(n.id)} className="font-semibold text-foreground underline underline-offset-4">Marcar como leída</button>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Tarjeta>
  );
}
