import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, Send } from "lucide-react";
import { estrategiaApi, SolicitudDeLaBandeja, Solicitud, SolicitudDto, TareaIa } from "@/lib/estrategia-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DatosEnviados, SolicitudConIa } from "./SolicitudConIa";
import { TareasDeIa } from "./TareasDeIa";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const ESTADOS: Record<Solicitud["status"], string> = { recibida: "Recibida", en_proceso: "En proceso", terminada: "Terminada", cancelada: "Cancelada" };
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "short" });

function NuevaSolicitudDialog({ tipos, tipoInicial, enviando, onClose, onEnviar }: {
  tipos: Record<string, string>;
  tipoInicial: string | null;
  enviando: boolean;
  onClose: () => void;
  onEnviar: (dto: SolicitudDto) => void;
}) {
  const [type, setType] = useState(tipoInicial ?? "");
  const [title, setTitle] = useState(tipoInicial === "cambiar_plan" ? "Quiero pasar a gestión" : "");
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<SolicitudDto["urgency"]>("normal");
  const valido = !!type && title.trim().length >= 3 && description.trim().length >= 3;

  return (
    <Dialog open onOpenChange={(o) => !o && !enviando && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Enviar solicitud al equipo</DialogTitle>
          <DialogDescription>Le llega por correo al equipo de Synkro y queda registrada aquí.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>¿Qué necesitas?</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger aria-label="Tipo de solicitud"><SelectValue placeholder="Selecciona una opción…" /></SelectTrigger>
              <SelectContent>{Object.entries(tipos).map(([v, t]) => <SelectItem key={v} value={v}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="s-titulo">En una línea</Label>
            <Input id="s-titulo" maxLength={160} placeholder="Ej. Agregar 20 productos nuevos" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="s-desc">Detalles, ideas o instrucciones</Label>
            <Textarea id="s-desc" rows={5} maxLength={4000} placeholder="Si tienes archivos o fotos, pega aquí el enlace (Drive, WeTransfer…)." value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Urgencia</Label>
            <Select value={urgency} onValueChange={(v) => setUrgency(v as SolicitudDto["urgency"])}>
              <SelectTrigger aria-label="Urgencia"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="semana">Esta semana</SelectItem>
                <SelectItem value="urgente">Urgente</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={enviando} onClick={onClose}>Cancelar</Button>
          <Button className="gap-1.5" disabled={!valido || enviando} onClick={() => onEnviar({ type, title: title.trim(), description: description.trim(), urgency })}>
            {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Fila({ s, children }: { s: Solicitud; children?: React.ReactNode }) {
  return (
    <article className="rounded-xl border border-border/60 bg-card p-3 space-y-1.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm font-medium break-words min-w-0">{s.title}</p>
        <Badge variant="outline" className={cn("font-normal", s.status === "terminada" && "border-green-500/40 text-green-600 dark:text-green-400")}>{ESTADOS[s.status]}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {s.typeLabel} · {fecha(s.createdAt)}{s.createdBy ? ` · ${s.createdBy}` : ""}{s.urgency === "urgente" ? " · Urgente" : s.urgency === "semana" ? " · Esta semana" : ""}
      </p>
      <DatosEnviados s={s} />
      {s.response && <p className="text-xs rounded-lg bg-muted/50 p-2 whitespace-pre-line break-words">Respuesta: {s.response}</p>}
      {children}
    </article>
  );
}

const OPCIONES_SOLO_SYNC = [
  { tipo: "capacitacion", titulo: "Capacitación", texto: "Aprende a usar la aplicación: productos, canales y sincronización." },
  { tipo: "asesoria", titulo: "Asesoría", texto: "Revisa con nosotros una duda sobre tus ventas o publicaciones." },
  { tipo: "cambiar_plan", titulo: "Pasar a gestión", texto: "Conversemos para que el equipo gestione tus marketplaces." },
];

/**
 * Las solicitudes de la tienda. En una tienda de solo sincronización es además la portada de «Estrategia»: pedir ayuda, una
 * capacitación o asesoría, o pasar a gestión.
 */
export function SolicitudesDeTienda({ storeId, puedeEnviar, tareasIa }: { storeId: string; puedeEnviar: boolean; tareasIa?: { puedeAplicar: (accion: TareaIa["action"]) => boolean } }) {
  const queryClient = useQueryClient();
  const clave = ["estrategia-solicitudes", storeId];
  const query = useQuery({ queryKey: clave, queryFn: () => exigir(estrategiaApi.solicitudes(storeId)) });
  const [nueva, setNueva] = useState<{ tipo: string | null } | null>(null);
  const enviar = useMutation({
    mutationFn: (dto: SolicitudDto) => exigir(estrategiaApi.enviarSolicitud(storeId, dto)),
    onSuccess: () => { toast.success("Solicitud enviada al equipo"); setNueva(null); },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: clave });
      queryClient.invalidateQueries({ queryKey: ["estrategia-tablero", storeId] });
    },
  });

  if (query.isLoading) return <Skeleton className="h-40 w-full rounded-2xl" />;
  if (query.isError || !query.data) return <p className="text-sm text-destructive">No se pudieron cargar las solicitudes: {(query.error as Error)?.message}</p>;
  const { managed, tipos, solicitudes, esquemas, canales } = query.data;

  return (
    <div className="space-y-4 min-w-0">
      {!managed && puedeEnviar && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {OPCIONES_SOLO_SYNC.map((o) => (
            <article key={o.tipo} className={cn("glass rounded-2xl p-4 flex flex-col gap-2", o.tipo === "cambiar_plan" && "ring-1 ring-[#FCCB34]/60")}>
              <h3 className="font-semibold">{o.titulo}</h3>
              <p className="text-sm text-muted-foreground flex-1">{o.texto}</p>
              <Button variant={o.tipo === "cambiar_plan" ? "default" : "outline"} onClick={() => setNueva({ tipo: o.tipo })}>Pedirlo</Button>
            </article>
          ))}
        </div>
      )}

      <section className="glass rounded-2xl p-4 space-y-3" aria-label="Solicitudes">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{managed ? "Solicitudes al equipo" : "Tus solicitudes"}</h3>
          {puedeEnviar && <Button size="sm" className="gap-1.5" onClick={() => setNueva({ tipo: null })}><Plus className="w-4 h-4" /> Nueva solicitud</Button>}
        </div>
        {solicitudes.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay solicitudes.</p>}
        <div className="space-y-2">{solicitudes.map((s) => <Fila key={s.id} s={s} />)}</div>
      </section>

      {tareasIa && puedeEnviar && <TareasDeIa storeId={storeId} puedeAplicar={tareasIa.puedeAplicar} />}

      {nueva && managed && (
        <SolicitudConIa storeId={storeId} tipos={tipos} esquemas={esquemas} canales={canales} tipoInicial={nueva.tipo} enviando={enviar.isPending} onClose={() => setNueva(null)} onEnviar={(dto) => enviar.mutate(dto)} />
      )}
      {nueva && !managed && <NuevaSolicitudDialog tipos={tipos} tipoInicial={nueva.tipo} enviando={enviar.isPending} onClose={() => setNueva(null)} onEnviar={(dto) => enviar.mutate(dto)} />}
    </div>
  );
}

/** Para el superadmin: lo abierto de todas las tiendas, con respuesta y cierre. */
export function BandejaDeSolicitudes() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["admin-solicitudes"], queryFn: () => exigir(estrategiaApi.bandeja()) });
  const [respondiendo, setRespondiendo] = useState<SolicitudDeLaBandeja | null>(null);
  const [respuesta, setRespuesta] = useState("");
  const responder = useMutation({
    mutationFn: (v: { id: string; status: Solicitud["status"]; response?: string }) => exigir(estrategiaApi.responderSolicitud(v.id, v.status, v.response)),
    onSuccess: (_, v) => { if (v.status === "terminada") toast.success("Cerrada: avisamos por correo a quien la pidió"); setRespondiendo(null); setRespuesta(""); },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin-solicitudes"] }),
  });

  const abiertas = query.data ?? [];
  if (query.isLoading || abiertas.length === 0) return null;

  return (
    <section className="glass rounded-2xl p-4 space-y-3" aria-label="Solicitudes abiertas">
      <h3 className="font-semibold">Solicitudes abiertas · {abiertas.length}</h3>
      <div className="space-y-2">
        {abiertas.map((s) => (
          <Fila key={s.id} s={s}>
            <p className="text-xs break-words"><strong>{s.storeName}</strong> · {s.managed ? "gestionada (también está en su tablero)" : "solo sincronización"}{s.email ? ` · ${s.email}` : ""}</p>
            <p className="text-xs text-muted-foreground whitespace-pre-line break-words">{s.description}</p>
            <div className="flex flex-wrap gap-2">
              {s.status === "recibida" && <Button size="sm" variant="outline" disabled={responder.isPending} onClick={() => responder.mutate({ id: s.id, status: "en_proceso" })}>En proceso</Button>}
              <Button size="sm" onClick={() => { setRespondiendo(s); setRespuesta(""); }}>Terminar</Button>
              <Button size="sm" variant="ghost" disabled={responder.isPending} onClick={() => responder.mutate({ id: s.id, status: "cancelada" })}>Descartar</Button>
            </div>
          </Fila>
        ))}
      </div>
      <Dialog open={respondiendo !== null} onOpenChange={(o) => !o && setRespondiendo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Terminar la solicitud</DialogTitle>
            <DialogDescription>{respondiendo?.title}. Le llegará un correo a quien la pidió.</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Respuesta" rows={4} maxLength={2000} placeholder="Respuesta (opcional)" value={respuesta} onChange={(e) => setRespuesta(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRespondiendo(null)}>Cancelar</Button>
            <Button disabled={responder.isPending} onClick={() => respondiendo && responder.mutate({ id: respondiendo.id, status: "terminada", response: respuesta })}>Terminar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
