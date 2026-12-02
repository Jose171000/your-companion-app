import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, ExternalLink, Loader2, Paperclip, Trash2 } from "lucide-react";
import { estrategiaApi, MensajeDelTablon, ProyectoDelPlan, Tarea } from "@/lib/estrategia-api";
import { agendaDelProyecto, fechaCorta, haceCuanto, iniciales, listasDelProyecto } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ChecksInDelProyecto } from "./ChecksInDelProyecto";
import { ColinaDelProyecto } from "./ColinaDelProyecto";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const hoyEnLima = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);

/** «2.4 MB», «850 KB». */
const tamanoLegible = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 space-y-2" aria-label={titulo}>
      <h3 className="text-lg font-bold text-[#b58900] dark:text-[#FCCB34]">{titulo}</h3>
      <div className="glass rounded-2xl p-4 space-y-3">{children}</div>
    </section>
  );
}

function Mensaje({ m, hijo = false, onBorrar, borrando }: { m: MensajeDelTablon; hijo?: boolean; onBorrar: (id: string) => void; borrando: boolean }) {
  const [seguro, setSeguro] = useState(false);
  return (
    <div className={cn("space-y-1", hijo && "border-t border-border/60 pt-2")}>
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-muted text-[11px] font-semibold" aria-hidden="true">{iniciales(m.authorName ?? "?")}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{m.authorName ?? "Alguien"} <span className="font-normal text-muted-foreground">· {m.authorSide === "synkro" ? "Synkro" : "Cliente"}</span></p>
          <p className="text-xs text-muted-foreground">{haceCuanto(m.createdAt)}</p>
        </div>
        {m.puedeBorrar && (
          <Button size="sm" variant={seguro ? "destructive" : "ghost"} className="h-7 px-2 text-xs" disabled={borrando} aria-label={seguro ? "Confirmar que se borra" : "Borrar mensaje"} onClick={() => (seguro ? onBorrar(m.id) : setSeguro(true))}>
            {seguro ? "Sí, borrar" : <Trash2 className="h-3.5 w-3.5" />}
          </Button>
        )}
      </div>
      {m.title && <p className="text-sm font-semibold break-words">{m.title}</p>}
      <p className="text-sm text-muted-foreground whitespace-pre-line break-words">{m.body}</p>
    </div>
  );
}

/**
 * El espacio de un proyecto, estilo Basecamp: tablón de mensajes, pendientes en listas, documentos (enlaces), agenda y solicitudes.
 * Son los mismos datos del tablero; el servidor decide quién puede escribir y esto solo muestra u oculta los botones.
 */
export function EspacioDeProyecto({ storeId, proyectoId, proyecto, tareas, agencia, puedeEscribir, puedeMover, onMover, moviendo, equipo, cliente }: {
  storeId: string;
  proyectoId: string;
  proyecto?: ProyectoDelPlan;
  tareas: Tarea[];
  agencia: boolean;
  puedeEscribir: boolean;
  puedeMover: (t: Tarea) => boolean;
  onMover: (id: string, status: Tarea["status"]) => void;
  moviendo: boolean;
  /** Nombres de las personas, para el encabezado. */
  equipo: string[];
  cliente: string[];
}) {
  const queryClient = useQueryClient();
  const clave = ["estrategia-espacio", storeId, proyectoId];
  const espacio = useQuery({ queryKey: clave, queryFn: () => exigir(estrategiaApi.espacio(storeId, proyectoId)) });
  const reuniones = useQuery({ queryKey: ["estrategia-reuniones", storeId], queryFn: () => exigir(estrategiaApi.reuniones(storeId)) });
  const solicitudes = useQuery({ queryKey: ["estrategia-solicitudes", storeId], queryFn: () => exigir(estrategiaApi.solicitudes(storeId)) });
  const [nuevo, setNuevo] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [respondiendo, setRespondiendo] = useState<string | null>(null);
  const [respuesta, setRespuesta] = useState("");
  const [nombreDoc, setNombreDoc] = useState("");
  const [enlaceDoc, setEnlaceDoc] = useState("");
  const [agregando, setAgregando] = useState(false);
  const [docPorBorrar, setDocPorBorrar] = useState<string | null>(null);

  const alTerminar = { onError: (e: Error) => toast.error(e.message), onSettled: () => queryClient.invalidateQueries({ queryKey: clave }) };
  const escribir = useMutation({
    mutationFn: (dto: { title?: string; body: string; parentId?: string }) => exigir(estrategiaApi.escribirMensaje(storeId, proyectoId, dto)),
    onSuccess: (_, v) => { if (v.parentId) { setRespondiendo(null); setRespuesta(""); } else { setNuevo(false); setTitulo(""); setTexto(""); } },
    ...alTerminar,
  });
  // Pasar el pendiente de una solicitud a este proyecto (solo la agencia).
  const convertir = useMutation({
    mutationFn: (id: string) => exigir(estrategiaApi.convertirSolicitud(storeId, id, proyectoId)),
    onSuccess: () => toast.success("El pendiente de la solicitud pasó a este proyecto"),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => ['estrategia-solicitudes', 'estrategia-tablero', 'estrategia-plan'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k, storeId] })),
  });
  const borrarMensaje = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.borrarMensaje(storeId, proyectoId, id)), ...alTerminar });
  const agregarDoc = useMutation({
    mutationFn: () => exigir(estrategiaApi.agregarDocumento(storeId, proyectoId, { title: nombreDoc.trim(), url: enlaceDoc.trim() })),
    onSuccess: () => { setAgregando(false); setNombreDoc(""); setEnlaceDoc(""); },
    ...alTerminar,
  });
  // Archivos: hasta 5 MB. El servidor revisa que de verdad sean lo que dicen; aquí solo se avisa pronto si pesa de más.
  const entradaDeArchivo = useRef<HTMLInputElement>(null);
  const subirArchivo = useMutation({
    mutationFn: async (archivo: File) => {
      if (archivo.size > 5 * 1024 * 1024) throw new Error("El archivo pesa más de 5 MB. Súbelo a Drive y pega el enlace.");
      return exigir(estrategiaApi.subirArchivo(storeId, proyectoId, archivo));
    },
    onSuccess: () => toast.success("Archivo subido"),
    onSettled: () => { if (entradaDeArchivo.current) entradaDeArchivo.current.value = ""; queryClient.invalidateQueries({ queryKey: clave }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const descargar = useMutation({
    mutationFn: (d: { id: string; nombre: string }) => estrategiaApi.descargarArchivo(storeId, proyectoId, d.id, d.nombre),
    onError: (e: Error) => toast.error(e.message),
  });
  const borrarDoc = useMutation({ mutationFn: (id: string) => exigir(estrategiaApi.borrarDocumento(storeId, proyectoId, id)), onSuccess: () => setDocPorBorrar(null), ...alTerminar });

  const listas = listasDelProyecto(tareas, agencia);
  const agenda = agendaDelProyecto(reuniones.data?.reuniones ?? [], tareas, proyecto, hoyEnLima());
  const abiertas = (solicitudes.data?.solicitudes ?? []).filter((s) => s.status === "recibida" || s.status === "en_proceso").slice(0, 3);
  // El cliente no recibe la lista de la agencia con las tareas: sus nombres llegan con las reuniones (con quién reservar).
  const synkro = equipo.length ? equipo : (reuniones.data?.equipo ?? []).map((e) => e.name);
  const personas = [...synkro.map((n) => ({ n })), ...cliente.map((n) => ({ n }))];
  const datos = espacio.data;

  return (
    <div className="space-y-5 min-w-0">
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex -space-x-2" aria-hidden="true">
            {personas.slice(0, 5).map((p, i) => <span key={i} className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-background bg-muted text-xs font-semibold">{iniciales(p.n)}</span>)}
          </div>
          <span className="text-sm text-muted-foreground">
            {personas.length === 0 ? "Sin personas todavía" : `${personas.length} ${personas.length === 1 ? "persona" : "personas"} · ${synkro.length} del equipo, ${cliente.length} del cliente`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {proyecto?.endDate && <Badge variant="outline" className="font-normal">Cierra el {fechaCorta(proyecto.endDate)}</Badge>}
          {datos?.ultimaActividad && <Badge variant="outline" className="font-normal">Última actividad {haceCuanto(datos.ultimaActividad)}</Badge>}
        </div>
      </div>

      {espacio.isLoading && <Skeleton className="h-48 w-full rounded-2xl" />}
      {espacio.isError && <p className="text-sm text-destructive">No se pudo cargar el espacio: {(espacio.error as Error).message}</p>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
        <Seccion titulo="Tablón de mensajes">
          {datos && datos.mensajes.length === 0 && !nuevo && <p className="text-sm text-muted-foreground">Todavía no hay mensajes. Aquí se habla de todo lo de este proyecto.</p>}
          {datos?.mensajes.map((m) => (
            <div key={m.id} className="space-y-2 rounded-xl border border-border/60 bg-card p-3">
              <Mensaje m={m} onBorrar={(id) => borrarMensaje.mutate(id)} borrando={borrarMensaje.isPending} />
              {m.respuestas.map((r) => <Mensaje key={r.id} m={r} hijo onBorrar={(id) => borrarMensaje.mutate(id)} borrando={borrarMensaje.isPending} />)}
              {puedeEscribir && (respondiendo === m.id ? (
                <div className="space-y-2 border-t border-border/60 pt-2">
                  <Textarea aria-label="Tu respuesta" rows={2} maxLength={4000} placeholder="Escribe tu respuesta" value={respuesta} onChange={(e) => setRespuesta(e.target.value)} />
                  <div className="flex gap-2">
                    <Button size="sm" disabled={!respuesta.trim() || escribir.isPending} onClick={() => escribir.mutate({ body: respuesta, parentId: m.id })}>
                      {escribir.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Responder
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setRespondiendo(null); setRespuesta(""); }}>Cancelar</Button>
                  </div>
                </div>
              ) : (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => { setRespondiendo(m.id); setRespuesta(""); }}>Responder</Button>
              ))}
            </div>
          ))}
          {puedeEscribir && (nuevo ? (
            <div className="space-y-2">
              <Input aria-label="Título del mensaje" maxLength={160} placeholder="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
              <Textarea aria-label="Mensaje" rows={3} maxLength={4000} placeholder="¿Qué quieres decir al equipo?" value={texto} onChange={(e) => setTexto(e.target.value)} />
              <div className="flex gap-2">
                <Button size="sm" disabled={!titulo.trim() || !texto.trim() || escribir.isPending} onClick={() => escribir.mutate({ title: titulo, body: texto })}>
                  {escribir.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Publicar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setNuevo(false)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setNuevo(true)}>Nuevo mensaje</Button>
          ))}
        </Seccion>

        <Seccion titulo="Tareas y pendientes">
          {datos && <ColinaDelProyecto storeId={storeId} proyectoId={proyectoId} puntos={datos.colina} puedeEditar={agencia} />}
          {listas.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay pendientes en este proyecto.</p>}
          {listas.map((l, i) => (
            <div key={l.titulo}>
              <p className="mb-1 text-sm font-semibold">Lista {i + 1}: {l.titulo}</p>
              {l.tareas.map((t) => {
                const bloqueada = t.status === "revision_cliente" || !puedeMover(t);
                return (
                  <label key={t.id} className={cn("flex items-start gap-2.5 border-t border-border/60 py-2 text-sm", bloqueada ? "cursor-default" : "cursor-pointer")}>
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 flex-none accent-[#FCCB34]"
                      checked={t.status === "listo"}
                      disabled={bloqueada || moviendo}
                      onChange={(e) => onMover(t.id, e.target.checked ? "listo" : "por_hacer")}
                      aria-label={t.title}
                    />
                    <span className={cn("min-w-0 break-words", t.status === "listo" && "text-muted-foreground line-through")}>
                      {t.title}
                      {t.dueDate && t.status !== "listo" && <span className={cn("ml-1.5 text-xs", t.vencida ? "text-red-500" : "text-muted-foreground")}>{t.vencida ? "venció" : "vence"} {fechaCorta(t.dueDate)}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          ))}
          {listas.some((l) => l.tareas.some((t) => t.status === "revision_cliente")) && <p className="text-xs text-muted-foreground">Lo que espera revisión se aprueba desde el Tablero.</p>}
        </Seccion>

        <Seccion titulo="Documentos y archivos">
          {datos && datos.documentos.length === 0 && !agregando && <p className="text-sm text-muted-foreground">Guarda aquí los enlaces del proyecto: Drive, Docs, hojas de cálculo.</p>}
          {datos?.documentos.map((d) => (
            <div key={d.id} className="flex items-center gap-2 border-t border-border/60 py-2 first:border-t-0 first:pt-0">
              {d.archivo ? (
                <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm hover:underline" disabled={descargar.isPending} onClick={() => descargar.mutate({ id: d.id, nombre: d.archivo!.nombre })}>
                  <Download className="h-4 w-4 flex-none text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{d.title}</span>
                  {d.archivo.tamano !== null && <span className="flex-none text-xs text-muted-foreground">{tamanoLegible(d.archivo.tamano)}</span>}
                  <span className="sr-only">(se descarga)</span>
                </button>
              ) : (
                <a href={d.url ?? undefined} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-2 text-sm hover:underline">
                  <ExternalLink className="h-4 w-4 flex-none text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{d.title}</span>
                  <span className="sr-only">(se abre en otra pestaña)</span>
                </a>
              )}
              {d.side === "synkro" && <Badge variant="outline" className="font-normal">Synkro</Badge>}
              {d.puedeBorrar && (
                <Button size="sm" variant={docPorBorrar === d.id ? "destructive" : "ghost"} className="h-7 px-2 text-xs" disabled={borrarDoc.isPending} aria-label={docPorBorrar === d.id ? "Confirmar que se quita" : `Quitar ${d.title}`} onClick={() => (docPorBorrar === d.id ? borrarDoc.mutate(d.id) : setDocPorBorrar(d.id))}>
                  {docPorBorrar === d.id ? "Sí, quitar" : <Trash2 className="h-3.5 w-3.5" />}
                </Button>
              )}
            </div>
          ))}
          {puedeEscribir && (agregando ? (
            <div className="space-y-2">
              <Input aria-label="Nombre del documento" maxLength={160} placeholder="Nombre" value={nombreDoc} onChange={(e) => setNombreDoc(e.target.value)} />
              <Input aria-label="Enlace del documento" maxLength={500} placeholder="https://docs.google.com/…" value={enlaceDoc} onChange={(e) => setEnlaceDoc(e.target.value)} />
              <div className="flex gap-2">
                <Button size="sm" disabled={!nombreDoc.trim() || !enlaceDoc.trim() || agregarDoc.isPending} onClick={() => agregarDoc.mutate()}>
                  {agregarDoc.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Guardar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAgregando(false)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setAgregando(true)}>Agregar enlace</Button>
              <Button size="sm" variant="outline" className="gap-1.5" disabled={subirArchivo.isPending} onClick={() => entradaDeArchivo.current?.click()}>
                {subirArchivo.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />}Subir archivo
              </Button>
              <input ref={entradaDeArchivo} type="file" className="sr-only" tabIndex={-1} aria-label="Elegir un archivo para subir" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.csv,.txt" onChange={(e) => { const f = e.target.files?.[0]; if (f) subirArchivo.mutate(f); }} />
            </div>
          ))}
          {puedeEscribir && !agregando && <p className="text-xs text-muted-foreground">Archivos de hasta 5 MB: PDF, Word, Excel, PowerPoint, imágenes, CSV o texto.</p>}
        </Seccion>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
        <Seccion titulo="Agenda">
          {agenda.length === 0 && <p className="text-sm text-muted-foreground">No hay reuniones ni fechas por venir.</p>}
          {agenda.map((a, i) => (
            <div key={i} className="flex items-baseline justify-between gap-3 text-sm">
              <span className={cn("min-w-0 break-words", a.tipo === "reunion" && "font-semibold")}>{a.titulo}</span>
              <span className="flex-none text-muted-foreground">{fechaCorta(a.fecha)}</span>
            </div>
          ))}
        </Seccion>

        <Seccion titulo="Check-ins automáticos">
          <ChecksInDelProyecto storeId={storeId} proyectoId={proyectoId} puedeResponder={puedeEscribir} />
        </Seccion>

        <Seccion titulo="Solicitudes del cliente">
          {abiertas.length === 0 && <p className="text-sm text-muted-foreground">No hay solicitudes abiertas.</p>}
          {abiertas.map((s) => (
            <div key={s.id} className="space-y-0.5 text-sm">
              <p className="font-medium break-words">{s.title}</p>
              <p className="text-xs text-muted-foreground">{s.typeLabel}{s.createdBy ? ` · ${s.createdBy}` : ""} · {haceCuanto(s.createdAt)} · {s.status === "en_proceso" ? "en proceso" : "recibida"}</p>
              {s.task && s.task.projectId === proyectoId && <Badge variant="outline" className="font-normal">Ya es una tarea de este proyecto</Badge>}
              {s.task && s.task.projectId && s.task.projectId !== proyectoId && <p className="text-xs text-muted-foreground">Es una tarea de «{s.task.projectName}»</p>}
              {agencia && s.task && s.task.projectId !== proyectoId && (
                <Button size="sm" variant="outline" className="mt-1 h-7 text-xs" disabled={convertir.isPending} onClick={() => convertir.mutate(s.id)}>
                  {convertir.isPending && convertir.variables === s.id && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Convertir en tarea de este proyecto
                </Button>
              )}
            </div>
          ))}
        </Seccion>
      </div>
    </div>
  );
}
