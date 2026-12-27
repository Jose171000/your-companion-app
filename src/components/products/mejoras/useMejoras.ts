import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productsApi } from "@/lib/products-api";
import type { LoteDeMejoras } from "@/lib/mejoras-logic";

const llave = (storeId: string) => `synkro-mejoras:${storeId}`;
const leer = (storeId: string): string | null => { try { return localStorage.getItem(llave(storeId)); } catch { return null; } };
const recordar = (storeId: string, id: string | null) => {
  try { if (id) localStorage.setItem(llave(storeId), id); else localStorage.removeItem(llave(storeId)); } catch { /* sin almacenamiento: vale mientras la página esté abierta */ }
};

/**
 * Todo lo de «Mejorar fichas» que necesita la lista de productos: el resumen de la tienda, el puntaje de lo que se ve y la última
 * tanda de propuestas (se recuerda por tienda, para no perder al recargar lo que la IA ya preparó; el servidor la guarda 24 horas).
 */
export function useMejoras(storeId: string, idsVisibles: string[], puedeEditar: boolean) {
  const queryClient = useQueryClient();
  const [loteId, setLoteId] = useState<string | null>(() => leer(storeId));
  const [abierto, setAbierto] = useState(false);
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => { setLoteId(leer(storeId)); setAbierto(false); }, [storeId]);

  // Bajo «products»: lo que refresca la lista refresca también los puntajes.
  const { data: resumen } = useQuery({
    queryKey: ["products", "optimization", "summary", storeId],
    queryFn: () => productsApi.optimizationSummary(),
    enabled: !!storeId,
    staleTime: 30_000,
  });
  const { data: fichas } = useQuery({
    queryKey: ["products", "optimization", storeId, idsVisibles],
    queryFn: () => productsApi.optimization(idsVisibles),
    enabled: idsVisibles.length > 0,
    staleTime: 30_000,
  });
  const { data: lote, isError } = useQuery({
    queryKey: ["mejoras-fichas", storeId, loteId],
    queryFn: async () => {
      const res = await productsApi.improvements(loteId!);
      if (res.error || !res.data) throw new Error(res.error ?? "No se pudo leer el avance");
      return res.data;
    },
    enabled: puedeEditar && !!loteId && !!storeId,
    refetchInterval: (q) => (q.state.data && !q.state.data.terminado ? 3000 : false),
    staleTime: 10_000,
    retry: 1,
  });
  // Una tanda que el servidor ya no tiene (pasaron 24 horas): se olvida.
  useEffect(() => { if (isError) { recordar(storeId, null); setLoteId(null); } }, [isError, storeId]);

  const onLote = useCallback((nuevo: LoteDeMejoras) => {
    queryClient.setQueryData(["mejoras-fichas", storeId, nuevo.id], nuevo);
    recordar(storeId, nuevo.id);
    setLoteId(nuevo.id);
  }, [queryClient, storeId]);

  const abrir = useCallback((nuevos: string[]) => { setIds(nuevos); setAbierto(true); }, []);
  const contexto = useMemo(() => ({ fichas: fichas?.data ?? {}, mejorar: puedeEditar ? (id: string) => abrir([id]) : undefined }), [fichas, puedeEditar, abrir]);

  return {
    resumen: resumen?.data,
    lote,
    contexto,
    abrir: puedeEditar ? abrir : undefined,
    dialogo: { open: abierto, onOpenChange: setAbierto, productIds: ids, lote, onLote, maximo: resumen?.data?.maximo ?? 25 },
  };
}
