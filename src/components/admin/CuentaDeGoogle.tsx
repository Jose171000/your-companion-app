import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarClock, Loader2 } from "lucide-react";
import { adminApi } from "@/lib/admin-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

/** La cuenta de Google de la agencia: sin conectarla no se pueden reservar reuniones. */
export function CuentaDeGoogle() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["admin-google"], queryFn: () => exigir(adminApi.googleEstado()) });
  const [confirmar, setConfirmar] = useState(false);
  const conectar = useMutation({
    mutationFn: () => exigir(adminApi.googleConectar()),
    onSuccess: (r) => { window.location.href = r.authUrl; },
    onError: (e: Error) => toast.error(e.message),
  });
  const desconectar = useMutation({
    mutationFn: () => exigir(adminApi.googleDesconectar()),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => { setConfirmar(false); queryClient.invalidateQueries({ queryKey: ["admin-google"] }); },
  });

  const g = query.data;
  if (!g) return null;

  return (
    <section className="glass rounded-2xl p-4 flex flex-wrap items-center gap-3" aria-label="Cuenta de Google">
      <CalendarClock className="w-5 h-5 shrink-0" />
      <div className="flex-1 min-w-[220px]">
        <p className="font-medium">Calendario y reuniones</p>
        <p className="text-sm text-muted-foreground break-words">
          {g.connected ? `Conectado con ${g.email}. Los clientes ya pueden reservar reuniones.`
            : g.configured ? "Conecta la cuenta de Google de la agencia para que los clientes reserven reuniones."
              : "Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en las variables del servidor."}
        </p>
        {!g.connected && g.configured && <p className="text-xs text-muted-foreground break-all">En Google Cloud, la URI de redirección debe ser: {g.redirectUri}</p>}
      </div>
      {g.connected && <Badge variant="outline" className="border-green-500/40 text-green-600 dark:text-green-400">Conectado</Badge>}
      {g.configured && (
        <Button size="sm" variant={g.connected ? "outline" : "default"} disabled={conectar.isPending} onClick={() => conectar.mutate()}>
          {conectar.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {g.connected ? "Volver a conectar" : "Conectar Google"}
        </Button>
      )}
      {g.connected && (
        <Button size="sm" variant={confirmar ? "destructive" : "ghost"} disabled={desconectar.isPending} onClick={() => (confirmar ? desconectar.mutate() : setConfirmar(true))}>
          {confirmar ? "Sí, desconectar" : "Desconectar"}
        </Button>
      )}
    </section>
  );
}
