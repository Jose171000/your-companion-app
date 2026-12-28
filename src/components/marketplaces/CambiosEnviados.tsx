import { useQuery } from "@tanstack/react-query";
import { syncApi } from "@/lib/sync-api";
import { tiempoRelativo } from "@/lib/notifications-api";
import { Chip } from "@/components/common/Chip";
import { ChangeLine, InterruptorDeRevision, RESOLVED_STYLES } from "./ReviewQueue";

/** Los últimos cambios que salieron a los canales y si se revisan antes de enviarse. El historial completo está en «Revisión». */
export function CambiosEnviados({ storeId, reviewMode, canManage, pendientes, onVer }: { storeId?: string; reviewMode: boolean; canManage: boolean; pendientes: number; onVer: () => void }) {
  const { data } = useQuery({
    queryKey: ["sync-change-requests-history", storeId, "ultimos"],
    queryFn: () => syncApi.changeRequestsHistory({ page: 1, limit: 5 }),
    enabled: !!storeId,
    staleTime: 30_000,
  });
  const ultimos = data?.data?.data ?? [];
  return (
    <section className="rounded-2xl border border-border bg-card p-5 dark:border-white/10" aria-label="Cambios enviados a los canales">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-lg font-bold leading-tight">Cambios enviados a los canales</h3>
        <button type="button" onClick={onVer} className="text-xs font-semibold underline underline-offset-4">{pendientes ? `Revisar ${pendientes} por aprobar` : "Ver historial"}</button>
      </div>
      <InterruptorDeRevision reviewMode={reviewMode} canManage={canManage} className="mt-3 rounded-xl bg-[#F7F6F2] p-4 dark:bg-white/5" />
      {ultimos.length ? (
        <ul className="-mb-2 mt-2">
          {ultimos.map((r) => {
            const e = RESOLVED_STYLES[r.status] ?? RESOLVED_STYLES.rejected;
            return (
              <li key={r.id} className="flex flex-col gap-2 border-t border-[#F0EEE8] py-3 first:border-t-0 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                <ChangeLine r={r} />
                <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  <Chip tono={e.tono} title={r.resultMessage ?? undefined}>{e.label}</Chip> {tiempoRelativo(r.resolvedAt ?? r.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-3 text-sm text-muted-foreground">Todavía no se ha enviado ningún cambio de precio o stock.</p>}
    </section>
  );
}
