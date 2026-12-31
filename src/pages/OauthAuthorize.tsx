import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Bot, Loader2, ShieldCheck } from "lucide-react";
import { storesApi } from "@/lib/stores-api";
import { ActivityTracker } from "@/components/activity/ActivityTracker";
import type { Permiso } from "@/lib/store-permissions";
import { alternarAgencia, alternarPermiso, AYUDA_DE_ESCRITURA, esDelicado, PERMISOS_DE_AGENCIA, PERMISOS_DELICADOS, type PermisoDeAgencia, SENSIBLES, TITULO_EN_MCP } from "@/lib/mcp-permisos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";

/** Los datos de la solicitud, tal como los manda el asistente en la dirección (RFC 6749). */
const CAMPOS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "resource"] as const;

/**
 * Pantalla de permiso de un asistente de IA (OAuth del MCP). La persona ya inició sesión: ve qué asistente pide acceso, elige
 * las tiendas (todas marcadas de entrada) y lo que puede hacer (todo marcado de entrada, menos aprobar, borrar y la agencia), y aprueba o rechaza. Al terminar, la
 * app la devuelve al asistente. En cada tienda, el asistente nunca puede más de lo que el rol de la persona permite ahí.
 */
export default function OauthAuthorize() {
  const [params] = useSearchParams();
  const solicitud = useMemo(() => {
    const s: Record<string, string> = {};
    for (const c of CAMPOS) { const v = params.get(c); if (v) s[c] = v; }
    return s;
  }, [params]);

  const info = useQuery({ queryKey: ["oauth-info", solicitud], queryFn: () => storesApi.oauthInfo(solicitud), retry: false });
  const catalogo = useQuery({ queryKey: ["permissions-catalog"], queryFn: () => storesApi.catalog(), staleTime: Infinity });

  const [tiendas, setTiendas] = useState<Set<string>>(new Set());
  const [permisos, setPermisos] = useState<Set<Permiso>>(new Set());
  const [agencia, setAgencia] = useState<Set<PermisoDeAgencia>>(new Set());
  const [yendo, setYendo] = useState(false);

  const datos = info.data?.data;
  useEffect(() => {
    if (!datos) return;
    setTiendas(new Set(datos.stores.filter((t) => t.canConnect).map((t) => t.id)));
    setPermisos(new Set(datos.permissions.defaults));
  }, [datos]);

  const titulo = (clave: Permiso) => TITULO_EN_MCP[clave] ?? catalogo.data?.data?.permisos.find((p) => p.clave === clave)?.titulo ?? clave;
  const ayuda = (clave: Permiso) => AYUDA_DE_ESCRITURA[clave] ?? catalogo.data?.data?.permisos.find((p) => p.clave === clave)?.ayuda ?? "";

  const volver = (url: string) => {
    setYendo(true);
    window.location.assign(url);
  };

  const aprobar = useMutation({
    mutationFn: () => storesApi.oauthApprove(solicitud, { storeIds: [...tiendas], permissions: [...permisos, ...agencia] }),
    onSuccess: (res) => {
      if (res.error || !res.data) { toast.error(res.error ?? "No se pudo aprobar"); return; }
      volver(res.data.redirectUrl);
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  const rechazar = useMutation({
    mutationFn: () => storesApi.oauthDeny(solicitud),
    onSuccess: (res) => {
      if (res.data) volver(res.data.redirectUrl);
      else toast.error(res.error ?? "No se pudo rechazar");
    },
  });

  const sensibles = SENSIBLES.filter((p) => permisos.has(p));
  const escribe = [...permisos].some((p) => AYUDA_DE_ESCRITURA[p]);
  const ocupado = aprobar.isPending || rechazar.isPending || yendo;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      {/* El mismo aviso de privacidad obligatorio de la app: sin aceptarlo no se puede conectar un asistente (el servidor también lo comprueba). */}
      <ActivityTracker section="asistente-ia" />
      <div className="w-full max-w-lg space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
        {info.isLoading && <Skeleton className="h-64 w-full" />}

        {!info.isLoading && !datos && (
          <div className="space-y-2 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-destructive" />
            <p className="text-sm font-semibold">No se puede continuar con esta conexión</p>
            <p className="text-xs text-muted-foreground">{info.data?.error ?? "La solicitud no es válida o ya venció. Vuelve a tu asistente y pulsa Conectar de nuevo."}</p>
          </div>
        )}

        {datos && (
          <>
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-lg font-semibold"><Bot className="h-5 w-5" /> «{datos.client.name}» quiere conectarse a Synkro</p>
              <p className="text-xs text-muted-foreground">
                Al aprobar volverás a <span className="font-mono">{datos.client.redirectHost}</span>. Solo apruebas si tú iniciaste esta conexión desde tu asistente.
              </p>
            </div>

            <section className="space-y-2">
              <p className="text-sm font-semibold">¿A qué tiendas puede acceder?</p>
              {datos.stores.length === 0 && <p className="text-xs text-muted-foreground">No tienes tiendas a las que conectar un asistente.</p>}
              {datos.stores.map((t) => (
                <label key={t.id} className={`flex items-start gap-2.5 rounded-lg border border-border p-2.5 ${t.canConnect ? "cursor-pointer hover:bg-secondary/40" : "opacity-60"}`}>
                  <Checkbox className="mt-0.5" checked={tiendas.has(t.id)} disabled={!t.canConnect || ocupado}
                    onCheckedChange={(v) => setTiendas((previas) => { const s = new Set(previas); if (v === true) s.add(t.id); else s.delete(t.id); return s; })} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm">{t.name}<Badge variant="secondary" className="text-[10px] font-normal">{t.role === "owner" ? "Dueño" : "Invitado"}</Badge></span>
                    <span className="block text-xs text-muted-foreground">
                      {t.canConnect
                        ? t.role === "owner" ? "Puede hacer lo que elijas abajo." : "Solo hará lo que tu rol permite en esta tienda."
                        : "El dueño no permite asistentes de IA para el equipo. Pídele que lo active en «Conecta tu IA»."}
                    </span>
                  </span>
                </label>
              ))}
              <p className="text-xs text-muted-foreground">Las tiendas que crees o te asignen después no se añaden solas: tu asistente te preguntará.</p>
            </section>

            <section className="space-y-1.5">
              <p className="text-sm font-semibold">¿Qué puede hacer?</p>
              {datos.permissions.all.filter((p) => !esDelicado(p)).map((p) => (
                <label key={p} className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 hover:bg-secondary/40">
                  <Checkbox className="mt-0.5" checked={permisos.has(p)} disabled={ocupado} onCheckedChange={(v) => setPermisos((previos) => alternarPermiso(previos, p, v === true))} />
                  <span className="min-w-0">
                    <span className="text-sm">{titulo(p)}</span>
                    <span className="block text-xs text-muted-foreground">{ayuda(p)}</span>
                  </span>
                </label>
              ))}
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Publica en los canales y edita fichas ya publicadas solo tras tu confirmación en el chat. En lo ya publicado, los cambios de precio y stock quedan pendientes hasta que alguien los apruebe.
              </p>
              {(escribe || sensibles.length > 0) && (
                <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {escribe ? "Podrá cambiar datos de tus tiendas. " : ""}
                  {sensibles.length > 0 ? `${sensibles.map(titulo).join(" y ")}: lo que lea pasa al modelo de IA de tu asistente. ` : ""}
                  Desmarca lo que no quieras dar.
                </p>
              )}
            </section>

            {datos.permissions.all.some(esDelicado) && (
              <section className="space-y-1.5 rounded-xl border border-border p-3" aria-label="Aprobar y borrar">
                <p className="text-sm font-semibold">¿Puede aprobar y borrar?</p>
                <p className="text-xs text-muted-foreground">Viene apagado. Si lo marcas, siempre te muestra antes en el chat lo que va a hacer y espera tu confirmación. Puedes cambiarlo después en «Conecta tu IA».</p>
                {PERMISOS_DELICADOS.filter((p) => (datos.permissions.all as string[]).includes(p.clave)).map((p) => (
                  <label key={p.clave} className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 hover:bg-secondary/40">
                    <Checkbox className="mt-0.5" checked={permisos.has(p.clave)} disabled={ocupado} onCheckedChange={(v) => setPermisos((previos) => alternarPermiso(previos, p.clave, v === true))} />
                    <span className="min-w-0">
                      <span className="text-sm">{p.titulo}</span>
                      <span className="block text-xs text-muted-foreground">{p.ayuda}</span>
                    </span>
                  </label>
                ))}
              </section>
            )}

            {!!datos.permissions.agency?.length && (
              <section className="space-y-1.5 rounded-xl border border-border p-3" aria-label="Tu agencia">
                <p className="text-sm font-semibold">¿Y con tu agencia?</p>
                <p className="text-xs text-muted-foreground">Solo lo ves porque eres superadmin. Viene apagado: márcalo si quieres manejar la agencia desde este asistente.</p>
                {PERMISOS_DE_AGENCIA.filter((p) => datos.permissions.agency!.includes(p.clave)).map((p) => (
                  <label key={p.clave} className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 hover:bg-secondary/40">
                    <Checkbox className="mt-0.5" checked={agencia.has(p.clave)} disabled={ocupado} onCheckedChange={(v) => setAgencia((previos) => alternarAgencia(previos, p.clave, v === true))} />
                    <span className="min-w-0">
                      <span className="text-sm">{p.titulo}</span>
                      <span className="block text-xs text-muted-foreground">{p.ayuda}</span>
                    </span>
                  </label>
                ))}
                {agencia.size > 0 && (
                  <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Lo que consulte, con cobros y datos de contacto de tus clientes y prospectos, pasa al modelo de IA de tu asistente.
                  </p>
                )}
              </section>
            )}

            <div className="flex gap-2">
              <Button className="gradient-primary flex-1 gap-1.5" disabled={ocupado || tiendas.size === 0 || permisos.size === 0} onClick={() => aprobar.mutate()} data-track="aprobar-asistente-mcp">
                {(aprobar.isPending || yendo) && <Loader2 className="h-4 w-4 animate-spin" />} Permitir
              </Button>
              <Button variant="outline" disabled={ocupado} onClick={() => rechazar.mutate()}>Cancelar</Button>
            </div>
            <p className="text-center text-xs text-muted-foreground">Podrás cortar esta conexión cuando quieras en Synkro, menú «Conecta tu IA».</p>
          </>
        )}
      </div>
    </div>
  );
}
