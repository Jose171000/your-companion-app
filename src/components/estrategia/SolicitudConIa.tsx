import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Circle, ImagePlus, Loader2, Send, Sparkles, X } from "lucide-react";
import { CampoDeSolicitud, DatosDeSolicitud, estrategiaApi, Solicitud, SolicitudDto } from "@/lib/estrategia-api";
import { campoCompleto, camposQueFaltan, datosParaEnviar } from "@/lib/estrategia-logic";
import { uploadApi } from "@/lib/upload-api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface Mensaje { rol: "usuario" | "asistente"; texto: string }

const SALUDO: Mensaje = {
  rol: "asistente",
  texto: "Cuéntame qué necesitas del equipo y yo lo voy anotando. Puedo ayudarte a crear productos, pedir contenido, cambiar precios o promociones, o prender y apagar productos.",
};

/** Las fotos de una solicitud: se suben a la nube y se guardan sus direcciones. */
function Fotos({ campo, valor, onCambio }: { campo: CampoDeSolicitud; valor: string[]; onCambio: (v: string[]) => void }) {
  const [subiendo, setSubiendo] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  const subir = async (lista: FileList | null) => {
    const archivos = Array.from(lista ?? []).slice(0, Math.max(0, 10 - valor.length));
    if (!archivos.length) return;
    setSubiendo(true);
    try {
      const r = await uploadApi.uploadImages(archivos);
      if (r.error || !r.data) throw new Error(r.error ?? "No se pudieron subir las fotos");
      onCambio([...valor, ...r.data.images.map((i) => i.url)]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSubiendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {valor.map((u) => (
          <div key={u} className="relative h-16 w-16 overflow-hidden rounded-lg border border-border/60">
            <img src={u} alt="Foto adjunta" className="h-full w-full object-cover" />
            <button type="button" aria-label="Quitar foto" className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white" onClick={() => onCambio(valor.filter((x) => x !== u))}><X className="h-3 w-3" /></button>
          </div>
        ))}
        {valor.length < 10 && (
          <Button type="button" variant="outline" className="h-16 w-16 flex-col gap-1 text-xs" disabled={subiendo} onClick={() => entrada.current?.click()}>
            {subiendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {subiendo ? "" : "Subir"}
          </Button>
        )}
      </div>
      <input ref={entrada} type="file" accept="image/jpeg" multiple className="sr-only" aria-label={campo.etiqueta} onChange={(e) => subir(e.target.files)} />
      <p className="text-xs text-muted-foreground">{valor.length} {valor.length === 1 ? "foto" : "fotos"}{campo.minimo ? ` · mínimo ${campo.minimo}` : ""} · solo JPG, hasta 10</p>
    </div>
  );
}

/** Un campo del formulario, dibujado según su tipo. */
function CampoDelFormulario({ campo, canales, datos, onCambio }: { campo: CampoDeSolicitud; canales: { valor: string; etiqueta: string }[]; datos: DatosDeSolicitud; onCambio: (clave: string, v: unknown) => void }) {
  const v = datos[campo.clave];
  const id = `sol-${campo.clave}`;
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{campo.etiqueta}{campo.requerido ? " *" : ""}</Label>
      {campo.tipo === "texto" && <Input id={id} maxLength={200} placeholder={campo.ayuda} value={(v as string) ?? ""} onChange={(e) => onCambio(campo.clave, e.target.value)} />}
      {campo.tipo === "texto_largo" && <Textarea id={id} rows={3} maxLength={2000} placeholder={campo.ayuda} value={(v as string) ?? ""} onChange={(e) => onCambio(campo.clave, e.target.value)} />}
      {campo.tipo === "numero" && <Input id={id} type="number" min={0} value={(v as number | string) ?? ""} onChange={(e) => onCambio(campo.clave, e.target.value === "" ? undefined : Number(e.target.value))} />}
      {campo.tipo === "fecha" && <Input id={id} type="date" value={(v as string) ?? ""} onChange={(e) => onCambio(campo.clave, e.target.value || undefined)} />}
      {campo.tipo === "opciones" && (
        <Select value={(v as string) ?? ""} onValueChange={(x) => onCambio(campo.clave, x)}>
          <SelectTrigger id={id} aria-label={campo.etiqueta}><SelectValue placeholder="Elige una opción…" /></SelectTrigger>
          <SelectContent>{campo.opciones?.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.etiqueta}</SelectItem>)}</SelectContent>
        </Select>
      )}
      {campo.tipo === "canales" && (
        <div className="flex flex-wrap gap-3" role="group" aria-label={campo.etiqueta}>
          {canales.map((c) => {
            const lista = (v as string[] | undefined) ?? [];
            return (
              <label key={c.valor} className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox checked={lista.includes(c.valor)} onCheckedChange={(on) => onCambio(campo.clave, on === true ? [...lista, c.valor] : lista.filter((x) => x !== c.valor))} />
                {c.etiqueta}
              </label>
            );
          })}
        </div>
      )}
      {campo.tipo === "fotos" && <Fotos campo={campo} valor={(v as string[]) ?? []} onCambio={(x) => onCambio(campo.clave, x)} />}
      {campo.ayuda && campo.tipo !== "texto" && campo.tipo !== "texto_largo" && campo.tipo !== "fotos" && <p className="text-xs text-muted-foreground">{campo.ayuda}</p>}
    </div>
  );
}

/**
 * Pedirle algo al equipo, conversando con la IA o con el formulario: los dos llenan los mismos campos, así que se puede pasar de
 * uno a otro sin perder nada. Se puede enviar incompleta: el equipo pide lo que falte.
 */
export function SolicitudConIa({ storeId, tipos, esquemas, canales, tipoInicial, enviando, onClose, onEnviar }: {
  storeId: string;
  tipos: Record<string, string>;
  esquemas: Record<string, CampoDeSolicitud[]>;
  canales: { valor: string; etiqueta: string }[];
  tipoInicial?: string | null;
  enviando: boolean;
  onClose: () => void;
  onEnviar: (dto: SolicitudDto) => void;
}) {
  const [modo, setModo] = useState<"chat" | "form">("chat");
  const [tipo, setTipo] = useState<string | null>(tipoInicial && esquemas[tipoInicial] ? tipoInicial : null);
  const [datos, setDatos] = useState<DatosDeSolicitud>({});
  const [mensajes, setMensajes] = useState<Mensaje[]>([SALUDO]);
  const [entrada, setEntrada] = useState("");
  const [urgencia, setUrgencia] = useState<NonNullable<SolicitudDto["urgency"]>>("normal");
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { fin.current?.scrollIntoView({ block: "end" }); }, [mensajes]);

  const campos = tipo ? esquemas[tipo] ?? [] : [];
  const obligatorios = campos.filter((c) => c.requerido || (c.tipo === "fotos" && (c.minimo ?? 0) > 0));
  const faltan = camposQueFaltan(campos, datos);
  const listos = obligatorios.length - faltan.length;

  const conversar = useMutation({
    mutationFn: async (texto: string) => {
      const siguientes: Mensaje[] = [...mensajes, { rol: "usuario", texto }];
      setMensajes(siguientes);
      // El saludo es nuestro, no de la IA: no se le manda.
      const r = await estrategiaApi.chatDeSolicitud(storeId, { mensajes: siguientes.slice(1), tipo, datos });
      if (r.error || !r.data) throw new Error(r.error ?? "No pude responder");
      return r.data;
    },
    onSuccess: (r) => {
      if (r.tipo) setTipo(r.tipo);
      setDatos((antes) => ({ ...antes, ...r.datos }));
      setMensajes((m) => [...m, { rol: "asistente", texto: r.respuesta }]);
    },
    onError: (e: Error) => setMensajes((m) => [...m, { rol: "asistente", texto: e.message }]),
  });

  const enviarMensaje = () => {
    const texto = entrada.trim();
    if (!texto || conversar.isPending) return;
    setEntrada("");
    conversar.mutate(texto);
  };

  const hayAlgo = !!tipo && Object.keys(datosParaEnviar(datos)).length > 0;

  return (
    <Dialog open onOpenChange={(o) => !o && !enviando && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nueva solicitud</DialogTitle>
          <DialogDescription>Pídelo conversando con la IA o con el formulario: los dos llenan lo mismo.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem] items-start min-w-0">
          <div className="space-y-3 min-w-0">
            <div className="flex gap-2" role="group" aria-label="Cómo pedirlo">
              <Button size="sm" className="gap-1.5 rounded-full" variant={modo === "chat" ? "default" : "outline"} aria-pressed={modo === "chat"} onClick={() => setModo("chat")}><Sparkles className="h-4 w-4" /> Chat con IA</Button>
              <Button size="sm" className="rounded-full" variant={modo === "form" ? "default" : "outline"} aria-pressed={modo === "form"} onClick={() => setModo("form")}>Formulario</Button>
            </div>

            {tipo && <p className="text-xs text-muted-foreground">Tipo detectado: <strong className="text-foreground">{tipos[tipo]}</strong></p>}

            {modo === "chat" ? (
              <div className="space-y-3">
                <div className="max-h-[22rem] min-h-[12rem] space-y-2 overflow-y-auto rounded-xl border border-border/60 bg-muted/20 p-3" aria-live="polite">
                  {mensajes.map((m, i) => (
                    <div key={i} className={cn("max-w-[85%] rounded-xl px-3 py-2 text-sm whitespace-pre-line break-words", m.rol === "usuario" ? "ml-auto bg-[#FCCB34] text-[#111]" : "bg-card border border-border/60")}>{m.texto}</div>
                  ))}
                  {conversar.isPending && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Escribiendo…</div>}
                  <div ref={fin} />
                </div>
                {campos.some((c) => c.tipo === "fotos") && (
                  <div className="space-y-1">
                    <Label>{campos.find((c) => c.tipo === "fotos")!.etiqueta}</Label>
                    <Fotos campo={campos.find((c) => c.tipo === "fotos")!} valor={(datos.fotos as string[]) ?? []} onCambio={(v) => setDatos((d) => ({ ...d, fotos: v }))} />
                  </div>
                )}
                <div className="flex gap-2">
                  <Textarea aria-label="Escribe lo que necesitas" rows={2} maxLength={2000} placeholder="Escribe lo que necesitas…" value={entrada} onChange={(e) => setEntrada(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviarMensaje(); } }} />
                  <Button className="self-end gap-1.5" disabled={!entrada.trim() || conversar.isPending} onClick={enviarMensaje}><Send className="h-4 w-4" /> Enviar</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>¿Qué necesitas que hagamos? *</Label>
                  <Select value={tipo ?? ""} onValueChange={(v) => setTipo(v)}>
                    <SelectTrigger aria-label="Tipo de solicitud"><SelectValue placeholder="Selecciona una opción…" /></SelectTrigger>
                    <SelectContent>{Object.keys(esquemas).map((t) => <SelectItem key={t} value={t}>{tipos[t]}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                {campos.map((c) => <CampoDelFormulario key={c.clave} campo={c} canales={canales} datos={datos} onCambio={(k, v) => setDatos((d) => ({ ...d, [k]: v }))} />)}
              </div>
            )}
          </div>

          <aside className="space-y-3 min-w-0 rounded-xl border border-border/60 p-3" aria-label="Lo que se necesita">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold">Lo que se necesita</h3>
              {tipo && obligatorios.length > 0 && <span className="text-xs text-muted-foreground">{listos} de {obligatorios.length}</span>}
            </div>
            {!tipo && <p className="text-xs text-muted-foreground">Cuando sepamos qué pides, aquí verás qué datos hacen falta.</p>}
            <ul className="space-y-1.5">
              {campos.map((c) => {
                const hecho = campoCompleto(c, datos);
                return (
                  <li key={c.clave} className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-1.5 min-w-0">
                      {hecho ? <Check className="h-3.5 w-3.5 shrink-0 text-green-600" aria-label="Listo" /> : <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Falta" />}
                      <span className={cn("truncate", !c.requerido && "text-muted-foreground")}>{c.etiqueta}</span>
                    </span>
                    {c.tipo === "fotos" && (c.minimo ?? 0) > 0 && <span className="text-xs text-muted-foreground shrink-0">{((datos.fotos as string[]) ?? []).length} de {c.minimo}</span>}
                    {!hecho && c.requerido && c.tipo !== "fotos" && <span className="text-xs text-yellow-600 dark:text-yellow-400 shrink-0">Falta</span>}
                  </li>
                );
              })}
            </ul>
            <div className="space-y-1">
              <Label className="text-xs">Urgencia</Label>
              <Select value={urgencia} onValueChange={(v) => setUrgencia(v as typeof urgencia)}>
                <SelectTrigger aria-label="Urgencia"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="semana">Esta semana</SelectItem>
                  <SelectItem value="urgente">Urgente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full gap-1.5" disabled={!hayAlgo || enviando} onClick={() => tipo && onEnviar({ type: tipo, data: datosParaEnviar(datos), urgency: urgencia })}>
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Enviar al equipo
            </Button>
            <p className="text-xs text-muted-foreground">Puedes enviarla incompleta: el equipo te pedirá lo que falte. Le llega un correo y queda como pendiente de tu proyecto.</p>
            <Button variant="ghost" size="sm" className="w-full" disabled={enviando} onClick={onClose}>Cancelar</Button>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Las fotos de una solicitud ya enviada. */
export function DatosEnviados({ s }: { s: Solicitud }) {
  const fotos = (s.data?.fotos as string[] | undefined) ?? [];
  if (!fotos.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {fotos.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Foto adjunta" className="h-10 w-10 rounded-md object-cover border border-border/60" /></a>)}
    </div>
  );
}
