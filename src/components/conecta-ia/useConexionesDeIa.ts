import { useQuery } from "@tanstack/react-query";
import { conexionesActivas } from "@/lib/conecta-ia-logic";
import { storesApi } from "@/lib/stores-api";

/** Mis asistentes conectados. `atento` (con la sección a la vista): se vuelve a mirar cada pocos segundos, para avisar apenas quede uno. */
export function useConexionesDeIa(atento = false) {
  const consulta = useQuery({
    queryKey: ["my-mcp-connections"],
    queryFn: () => storesApi.myMcpConnections(),
    staleTime: 30_000,
    refetchInterval: atento ? 5_000 : false,
    // Al volver de la pestaña del asistente se mira enseguida.
    refetchOnWindowFocus: atento ? "always" : true,
  });
  const datos = consulta.data?.data;
  return { cargando: consulta.isLoading, datos, activas: datos ? conexionesActivas(datos.connections) : undefined };
}
