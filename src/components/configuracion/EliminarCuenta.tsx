import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStores } from "@/contexts/StoreContext";
import { cuentaApi, type MiCuenta } from "@/lib/cuenta-api";
import { enLista } from "@/lib/cuenta-logic";
import { datosDe } from "@/lib/linea-api";
import { productsApi } from "@/lib/products-api";
import { syncApi } from "@/lib/sync-api";
import { Panel } from "./Panel";

export function EliminarCuenta({ cuenta, alCambiar }: { cuenta: MiCuenta; alCambiar: (c: MiCuenta) => void }) {
  const { activeStore, can } = useStores();
  const [palabra, setPalabra] = useState("");
  const [motivo, setMotivo] = useState("");
  const [bajando, setBajando] = useState<string | null>(null);
  const { disponible, tiendas, solicitud } = cuenta.eliminacion;
  const alFallar = (e: Error) => { toast.error(e.message); };

  const pedir = useMutation({
    mutationFn: async () => datosDe(await cuentaApi.pedirEliminacion(motivo)),
    onSuccess: (c) => { alCambiar(c); setPalabra(""); setMotivo(""); toast.success("Solicitud enviada"); },
    onError: alFallar,
  });
  const cancelar = useMutation({
    mutationFn: async () => datosDe(await cuentaApi.cancelarEliminacion()),
    onSuccess: (c) => { alCambiar(c); toast.success("Retiraste tu solicitud. Tu cuenta sigue igual."); },
    onError: alFallar,
  });

  if (!disponible) {
    return <Panel titulo="Eliminar cuenta" detalle="Tu cuenta es del equipo de Synkro: se gestiona desde Superadmin › Clientes."><></></Panel>;
  }

  if (solicitud?.estado === "pendiente") {
    return (
      <Panel titulo="Solicitud en revisión" detalle={`La enviaste el ${new Date(solicitud.fecha).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" })}. El equipo de Synkro te responderá por correo.`}>
        <p className="text-sm">Todavía no se borró nada: puedes seguir usando Synkro con normalidad.</p>
        <Button variant="outline" disabled={cancelar.isPending} onClick={() => cancelar.mutate()}>{cancelar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Retirar mi solicitud</Button>
      </Panel>
    );
  }

  const descargar = async (que: string, f: () => Promise<unknown>) => {
    setBajando(que);
    try { await f(); } catch (e) { toast.error((e as Error)?.message || "No se pudo descargar"); } finally { setBajando(null); }
  };
  // Las descargas salen de la tienda que está abierta arriba.
  const propia = activeStore && tiendas.some((t) => t.id === activeStore.id) ? activeStore : null;

  return (
    <Panel titulo="Eliminar mi cuenta" peligro>
      <div className="space-y-3 text-sm leading-relaxed">
        {tiendas.length > 0
          ? <p>Se eliminarán tu cuenta y {tiendas.length === 1 ? "tu tienda" : "tus tiendas"} <b>{enLista(tiendas.map((t) => t.nombre))}</b>, con sus productos, ventas, canales conectados y equipo. No se puede deshacer.</p>
          : <p>Se eliminarán tu cuenta y tu acceso a las tiendas donde colaboras. Esas tiendas siguen igual.</p>}
        <p className="text-muted-foreground">Al enviarla no se borra nada todavía. El equipo de Synkro la revisa contigo: {tiendas.length > 0 ? "qué hacer con tus publicaciones en los canales y si queda algún cobro pendiente." : "te responderá por correo."}</p>
        {solicitud?.estado === "mantenida" && <p className="rounded-xl border border-border bg-muted/40 p-3">Tu solicitud anterior se cerró y tu cuenta se mantuvo.{solicitud.respuesta ? ` Te respondimos: «${solicitud.respuesta}»` : ""}</p>}
      </div>

      {propia && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Antes, descarga lo de «{propia.name}»</p>
          <div className="flex flex-wrap gap-2">
            {can("productos.ver") && <Button variant="outline" size="sm" disabled={!!bajando} onClick={() => descargar("productos", () => productsApi.exportProducts("xlsx"))}>{bajando === "productos" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Productos</Button>}
            {can("ventas.ver") && <Button variant="outline" size="sm" disabled={!!bajando} onClick={() => descargar("ventas", () => syncApi.downloadSales())}>{bajando === "ventas" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Ventas</Button>}
          </div>
        </div>
      )}

      <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); if (palabra.trim() === "ELIMINAR") pedir.mutate(); }}>
        <div className="space-y-1.5">
          <Label htmlFor="eliminar-motivo">¿Por qué te vas? (opcional)</Label>
          <Textarea id="eliminar-motivo" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="eliminar-palabra">Escribe ELIMINAR para confirmar</Label>
          <Input id="eliminar-palabra" className="h-11" autoComplete="off" value={palabra} onChange={(e) => setPalabra(e.target.value)} />
        </div>
        <Button type="submit" variant="destructive" disabled={palabra.trim() !== "ELIMINAR" || pedir.isPending}>{pedir.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Enviar solicitud</Button>
      </form>
    </Panel>
  );
}
