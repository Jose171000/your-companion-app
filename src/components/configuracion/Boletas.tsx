import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { channelName, money } from "@/components/marketplaces/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { boletasApi, enMarcha, TEXTO_DE_ESTADO, type CanalDeBoletas, type ConfigDeBoletas, type ModoDeBoletas } from "@/lib/boletas-api";
import { datosDe } from "@/lib/linea-api";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

/** Boletas electrónicas de la tienda: un interruptor por canal, la conexión con APISUNAT y las últimas emitidas. */
export function Boletas({ storeId }: { storeId: string }) {
  const queryClient = useQueryClient();
  const clave = ["boletas-config", storeId];
  const config = useQuery({ queryKey: clave, queryFn: async () => datosDe(await boletasApi.config()), refetchOnWindowFocus: false });
  const alCambiar = (c: ConfigDeBoletas) => queryClient.setQueryData(clave, c);

  if (config.isError) return <Panel titulo="No se pudo cargar" detalle={(config.error as Error).message}><Button variant="outline" onClick={() => config.refetch()}>Reintentar</Button></Panel>;
  if (!config.data) return <Skeleton className="h-80 w-full rounded-2xl" />;
  return (
    <div className="space-y-4">
      <PorCanal config={config.data} alCambiar={alCambiar} />
      <Conexion config={config.data} alCambiar={alCambiar} />
      <Ultimas storeId={storeId} />
    </div>
  );
}

function PorCanal({ config, alCambiar }: { config: ConfigDeBoletas; alCambiar: (c: ConfigDeBoletas) => void }) {
  const cambiar = useMutation({
    mutationFn: async (x: { canal: string; activo?: boolean; subir?: boolean }) => datosDe(await boletasApi.canal(x.canal, { activo: x.activo, subir: x.subir })),
    onSuccess: (c, x) => {
      alCambiar(c);
      if (x.activo !== undefined) toast.success(`Boletas automáticas de ${channelName(x.canal)} ${x.activo ? "encendidas" : "apagadas"}`);
    },
    onError: (e: Error) => { toast.error(e.message); },
  });
  const enCurso = cambiar.isPending ? cambiar.variables : null;
  const valor = (c: CanalDeBoletas, campo: "activo" | "subir") => (enCurso?.canal === c.canal ? enCurso[campo] : undefined) ?? c[campo];
  const conectado = config.tieneToken[config.modo];
  const prueba = config.modo === "sandbox";

  return (
    <Panel titulo="Boletas automáticas" detalle="Enciende o apaga cada canal cuando quieras. Al encenderlo solo cuentan las ventas nuevas; al apagarlo deja de emitir y las boletas que ya salieron no cambian."
      extra={prueba && <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">Modo prueba</span>}>
      <div>
        {config.canales.map((c) => (
          <div key={c.canal} className="space-y-3 border-t border-border py-4 dark:border-white/10">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{channelName(c.canal)}</p>
                <p className="text-xs text-muted-foreground">
                  {!c.disponible ? "Todavía no está listo: lo podrás encender aquí mismo."
                    : c.activo ? "Emite la boleta cuando el pedido pasa a Enviado."
                      : conectado ? "Apagado: puedes emitir boletas a mano desde cada venta." : "Guarda primero el token de APISUNAT."}
                </p>
              </div>
              <Switch checked={valor(c, "activo")} disabled={cambiar.isPending || !c.disponible || (!conectado && !c.activo)} onCheckedChange={(activo) => cambiar.mutate({ canal: c.canal, activo })} aria-label={`Boletas automáticas de ${channelName(c.canal)}`} />
            </div>
            {c.disponible && c.activo && (
              <div className="flex items-center justify-between gap-4 rounded-xl bg-secondary/40 p-3">
                <div className="min-w-0">
                  <p className="text-sm">Cargar el PDF en {channelName(c.canal)}</p>
                  <p className="text-xs text-muted-foreground">{prueba ? "En modo prueba nunca se carga nada en tus pedidos." : "Se carga sola apenas SUNAT acepta la boleta."}</p>
                </div>
                <Switch checked={!prueba && valor(c, "subir")} disabled={cambiar.isPending || prueba} onCheckedChange={(subir) => cambiar.mutate({ canal: c.canal, subir })} aria-label={`Cargar el PDF en ${channelName(c.canal)}`} />
              </div>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Conexion({ config, alCambiar }: { config: ConfigDeBoletas; alCambiar: (c: ConfigDeBoletas) => void }) {
  const [modo, setModo] = useState<ModoDeBoletas>(config.modo);
  const [token, setToken] = useState("");
  const [serie, setSerie] = useState(config.serie);
  const [siguiente, setSiguiente] = useState("");
  useEffect(() => { setModo(config.modo); setSerie(config.serie); }, [config.modo, config.serie]);
  const actual = config.siguiente[modo];

  const guardar = useMutation({
    mutationFn: async () => datosDe(await boletasApi.guardar({ modo, serie, ...(token.trim() ? { token: token.trim() } : {}), ...(siguiente ? { siguiente: Number(siguiente) } : {}) })),
    onSuccess: (c) => { alCambiar(c); setToken(""); setSiguiente(""); toast.success("Conexión guardada"); },
    onError: (e: Error) => { toast.error(e.message); },
  });
  const serieValida = /^B[A-Z0-9]{3}$/.test(serie);
  const cambio = modo !== config.modo || serie !== config.serie || !!token.trim() || !!siguiente;

  return (
    <Panel titulo="Conexión con APISUNAT" detalle="Con la cuenta de APISUNAT de tu empresa. El token se guarda cifrado y no se vuelve a mostrar.">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); guardar.mutate(); }}>
        {config.produccionDisponible && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Modo">
            {(["sandbox", "produccion"] as const).map((m) => (
              <Button key={m} type="button" size="sm" variant={modo === m ? "default" : "outline"} aria-pressed={modo === m} onClick={() => { setModo(m); setToken(""); setSiguiente(""); }}>{m === "sandbox" ? "Prueba" : "Producción"}</Button>
            ))}
            {modo === "produccion" && config.modo !== "produccion" && <p className="w-full text-xs text-amber-700 dark:text-amber-300">En producción las boletas son reales y llegan a SUNAT.</p>}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="boletas-token">Token {modo === "sandbox" ? "de prueba" : "de producción"}</Label>
          <Input id="boletas-token" type="password" autoComplete="new-password" value={token} onChange={(e) => setToken(e.target.value)} placeholder={config.tieneToken[modo] ? "Guardado. Escribe otro solo para cambiarlo." : "Pega aquí el token"} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="boletas-serie">Serie</Label>
            <Input id="boletas-serie" value={serie} maxLength={4} onChange={(e) => setSerie(e.target.value.toUpperCase())} aria-invalid={!serieValida} />
            {!serieValida && <p className="text-xs text-red-600 dark:text-red-400">Empieza con B y tiene 4 caracteres, como B001.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="boletas-siguiente">Número de la próxima boleta</Label>
            <Input id="boletas-siguiente" inputMode="numeric" value={siguiente} maxLength={8} onChange={(e) => setSiguiente(e.target.value.replace(/\D/g, ""))} placeholder={actual ? String(actual) : modo === "sandbox" ? "Se elige solo" : "El que sigue a tu última boleta"} />
          </div>
        </div>
        <Button type="submit" disabled={!cambio || !serieValida || guardar.isPending}>{guardar.isPending ? "Guardando…" : "Guardar"}</Button>
      </form>
    </Panel>
  );
}

function Ultimas({ storeId }: { storeId: string }) {
  const lista = useQuery({
    queryKey: ["boletas", storeId], queryFn: async () => datosDe(await boletasApi.lista()),
    refetchInterval: (q) => (q.state.data?.some(enMarcha) ? 15_000 : false),
  });
  return (
    <Panel titulo="Últimas boletas" detalle="Para reintentar, ver el motivo completo o anular, abre la venta.">
      {lista.isError ? <p className="text-sm text-muted-foreground">{(lista.error as Error).message}</p>
        : !lista.data ? <Skeleton className="h-24 w-full" />
          : !lista.data.length ? <p className="text-sm text-muted-foreground">Todavía no hay boletas.</p>
            : (
              <ul>
                {lista.data.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-border py-3 dark:border-white/10">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="text-sm font-medium">{b.numero ?? "Sin número"}{b.modo === "sandbox" && <span className="ml-2 text-xs font-normal text-muted-foreground">prueba</span>}</p>
                      <p className="text-xs text-muted-foreground">{channelName(b.canal)} · Pedido #{b.orderNumber ?? "—"}{b.total != null && ` · ${money(b.total)}`}</p>
                      {(b.motivo || b.motivoSubida) && <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">{b.motivo ?? b.motivoSubida}</p>}
                    </div>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", TEXTO_DE_ESTADO[b.estado].tono)}>{TEXTO_DE_ESTADO[b.estado].texto}</span>
                  </li>
                ))}
              </ul>
            )}
    </Panel>
  );
}
