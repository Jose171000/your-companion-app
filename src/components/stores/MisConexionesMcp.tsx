import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bot, Plus, Trash2, X } from "lucide-react";
import { conexionesActivas, nombreDeConexion } from "@/lib/conecta-ia-logic";
import { type AccesoALaAgencia, accesoALaAgencia, conAccesoALaAgencia, conDelicado, PERMISOS_DELICADOS } from "@/lib/mcp-permisos";
import { storesApi } from "@/lib/stores-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const ACCESOS: { valor: AccesoALaAgencia; texto: string }[] = [{ valor: "nada", texto: "Nada" }, { valor: "ver", texto: "Solo ver" }, { valor: "cambiar", texto: "Ver y trabajar" }];

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : null);

/**
 * Mis asistentes conectados (Claude, ChatGPT…): una conexión por asistente y por persona, con las tiendas que ve. Aquí se
 * añaden tiendas nuevas con un clic, se le quita alguna o se corta la conexión entera.
 */
export function MisConexionesMcp() {
  const queryClient = useQueryClient();
  const [revocando, setRevocando] = useState<string | null>(null);
  const consulta = useQuery({ queryKey: ["my-mcp-connections"], queryFn: () => storesApi.myMcpConnections() });
  const refrescar = () => {
    queryClient.invalidateQueries({ queryKey: ["my-mcp-connections"] });
    queryClient.invalidateQueries({ queryKey: ["store-api-keys"] });
  };

  const cambiar = useMutation({
    mutationFn: ({ id, storeIds }: { id: string; storeIds: string[] }) => storesApi.updateMcpConnection(id, { storeIds }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return; }
      toast.success("Listo: el asistente ya ve el cambio");
      refrescar();
    },
  });
  const cambiarPermisos = useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: string[] }) => storesApi.updateMcpConnection(id, { permissions } as Parameters<typeof storesApi.updateMcpConnection>[1]),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return; }
      toast.success("Listo. Abre un chat nuevo en tu asistente para que lo vea");
      refrescar();
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  const revocar = useMutation({
    mutationFn: (id: string) => storesApi.revokeMcpConnection(id),
    onSuccess: (res) => {
      setRevocando(null);
      if (res.error) { toast.error(res.error); return; }
      toast.success("Conexión cortada: el asistente ya no tiene acceso");
      refrescar();
    },
  });

  if (consulta.isLoading) return <Skeleton className="h-24 w-full" />;
  const datos = consulta.data?.data;
  if (!datos) return null;
  const activas = conexionesActivas(datos.connections);
  if (!activas.length) return null;

  return (
    <section className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-semibold"><Bot className="h-4 w-4" /> Mis asistentes conectados</p>
      {activas.map((c) => {
        const incluidas = new Set(c.stores.map((t) => t.id));
        const faltan = datos.stores.filter((t) => !incluidas.has(t.id));
        return (
          <div key={c.id} className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{nombreDeConexion(c.name)}</p>
                <p className="text-xs text-muted-foreground">
                  Conectado {fecha(c.createdAt)} · {c.lastUsedAt ? `último uso ${fecha(c.lastUsedAt)}` : "sin usar"}
                  {c.expiresAt && ` · pide permiso de nuevo el ${fecha(c.expiresAt)}`}
                </p>
              </div>
              {revocando === c.id ? (
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs">¿Cortar?</span>
                  <Button size="sm" variant="destructive" disabled={revocar.isPending} onClick={() => revocar.mutate(c.id)}>Sí, cortar</Button>
                  <Button size="sm" variant="outline" onClick={() => setRevocando(null)}>No</Button>
                </div>
              ) : (
                <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label={`Cortar ${c.name}`} onClick={() => setRevocando(c.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Ve:</span>
              {c.stores.map((t) => (
                <Badge key={t.id} variant="secondary" className="gap-1 text-[11px] font-normal">
                  {t.name ?? "Tienda"}
                  {c.stores.length > 1 && (
                    <button type="button" aria-label={`Quitar ${t.name ?? "tienda"}`} className="rounded hover:text-destructive" disabled={cambiar.isPending}
                      onClick={() => cambiar.mutate({ id: c.id, storeIds: c.stores.map((x) => x.id).filter((i) => i !== t.id) })}>
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </Badge>
              ))}
            </div>
            {!!datos.delicatePermissions?.length && (
              <div className="space-y-1 rounded-lg border border-border p-2.5" role="group" aria-label={`Aprobar y borrar con ${nombreDeConexion(c.name)}`}>
                <p className="text-xs font-semibold">Aprobar y borrar</p>
                <p className="text-xs text-muted-foreground">Siempre te muestra antes lo que va a hacer y espera tu confirmación.</p>
                {PERMISOS_DELICADOS.filter((p) => datos.delicatePermissions!.includes(p.clave)).map((p) => (
                  <label key={p.clave} className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-sm">{p.titulo}</span>
                      <span className="block text-xs text-muted-foreground">{p.ayuda}</span>
                    </span>
                    <Switch checked={(c.permissions as string[]).includes(p.clave)} disabled={cambiarPermisos.isPending} aria-label={p.titulo} data-track="conecta-ia-delicado"
                      onCheckedChange={(v) => cambiarPermisos.mutate({ id: c.id, permissions: conDelicado(c.permissions, p.clave, v) })} />
                  </label>
                ))}
              </div>
            )}
            {!!datos.agencyPermissions?.length && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">En tu agencia puede:</span>
                <div role="group" aria-label={`Acceso de ${nombreDeConexion(c.name)} a la agencia`} className="flex rounded-xl border border-border p-0.5">
                  {ACCESOS.map((a) => {
                    const puesto = accesoALaAgencia(c.permissions) === a.valor;
                    return (
                      <button key={a.valor} type="button" aria-pressed={puesto} disabled={cambiarPermisos.isPending} data-track="conecta-ia-agencia"
                        onClick={() => { if (!puesto) cambiarPermisos.mutate({ id: c.id, permissions: conAccesoALaAgencia(c.permissions, a.valor) }); }}
                        className={cn("min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors", puesto ? "bg-[#111111] text-white dark:bg-[#FFD21E] dark:text-[#111111]" : "hover:bg-secondary/60")}>
                        {a.texto}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {faltan.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-secondary/40 p-2">
                <span className="text-xs text-muted-foreground">No ve todavía:</span>
                {faltan.map((t) => (
                  <Button key={t.id} size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" disabled={!t.puedeConectar || cambiar.isPending}
                    title={t.puedeConectar ? "Dar acceso a esta tienda" : "El dueño de esta tienda no permite asistentes de IA para el equipo"}
                    onClick={() => cambiar.mutate({ id: c.id, storeIds: [...c.stores.map((x) => x.id), t.id] })}>
                    <Plus className="h-3 w-3" /> {t.name}
                  </Button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
