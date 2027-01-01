import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { tiempoRelativo } from "@/lib/notifications-api";
import { synkritoApi } from "@/lib/synkrito-api";
import { cn } from "@/lib/utils";

interface Props {
  storeId: string;
  /** La que está abierta en el chat. */
  actual?: string;
  onAbrir: (id: string) => void;
  onNueva: () => void;
  onBorrada: (id: string) => void;
}

/** Las conversaciones anteriores de esta persona en esta tienda, para seguirlas o borrarlas. */
export function ConversacionesDeSynkrito({ storeId, actual, onAbrir, onNueva, onBorrada }: Props) {
  const queryClient = useQueryClient();
  const clave = ["synkrito-conversaciones", storeId];
  const [porBorrar, setPorBorrar] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);
  const { data: r, isLoading, refetch, isFetching } = useQuery({ queryKey: clave, queryFn: () => synkritoApi.conversaciones(storeId), staleTime: 0, gcTime: 0 });

  const borrar = async (id: string) => {
    setBorrando(true);
    const b = await synkritoApi.borrarConversacion(storeId, id);
    setBorrando(false);
    if (b.error && !/ya no existe/i.test(b.error)) { toast.error(b.error); return; }
    setPorBorrar(null);
    onBorrada(id);
    void queryClient.invalidateQueries({ queryKey: clave });
  };

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain p-4 text-sm scrollbar-thin">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-['Inter'] text-sm font-semibold tracking-normal">Conversaciones</h2>
        <Button size="sm" variant="outline" className="h-8 rounded-full text-xs" onClick={onNueva}>Nueva conversación</Button>
      </div>
      {isLoading ? (
        <p role="status" className="flex items-center gap-2 py-6 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando…</p>
      ) : !r?.data ? (
        <div className="space-y-2 py-4">
          <p className="text-muted-foreground">No pude traer tus conversaciones.</p>
          <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>Reintentar</Button>
        </div>
      ) : !r.data.length ? (
        <p className="py-4 text-muted-foreground">Aún no tienes conversaciones en esta tienda. Lo que hables con Synkrito quedará aquí.</p>
      ) : (
        <ul className="space-y-1.5">
          {r.data.map((c) => (
            <li key={c.id} className={cn("rounded-xl border", c.id === actual ? "border-[#FFD21E] bg-[#FFFAE6] dark:bg-[#FCCB34]/10" : "border-border dark:border-white/10")}>
              {porBorrar === c.id ? (
                <div className="space-y-2 p-3">
                  <p>¿Borrar esta conversación? No se puede recuperar.</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="destructive" disabled={borrando} onClick={() => void borrar(c.id)}>{borrando && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Borrar</Button>
                    <Button size="sm" variant="outline" disabled={borrando} onClick={() => setPorBorrar(null)}>Cancelar</Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center">
                  <button type="button" onClick={() => onAbrir(c.id)} aria-current={c.id === actual || undefined} className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="line-clamp-2 break-words font-medium">{c.titulo}</span>
                    <span className="text-xs text-muted-foreground">{c.id === actual ? "Abierta · " : ""}{tiempoRelativo(c.actualizada)}</span>
                  </button>
                  <Button variant="ghost" size="icon" className="mr-1 h-10 w-10 shrink-0 text-muted-foreground" onClick={() => setPorBorrar(c.id)} aria-label={`Borrar «${c.titulo}»`} title="Borrar">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[11px] text-muted-foreground">Aquí ves tus 50 más recientes. Nadie más de tu tienda las ve; el equipo de Synkro puede leerlas para ayudarte.</p>
    </div>
  );
}
