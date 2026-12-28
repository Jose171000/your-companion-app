import { useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2, X } from "lucide-react";
import {
  Audiencia, avisosApi, AvisoGuardado, ContenidoDeAviso, PLANES, PlanDeTienda, Recordatorios, TIPOS, tipoDe, TiendaParaAviso, VistaPrevia,
} from "@/lib/avisos-api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { useDestinoPendiente } from "@/lib/aviso-destino";

const VACIO: ContenidoDeAviso = { kind: "aviso", title: "", body: "", audience: "todas", storeIds: [], plans: [], byEmail: false };
const DESTINOS: { id: Audiencia; nombre: string; detalle: string }[] = [
  { id: "todas", nombre: "Todas las tiendas", detalle: "" },
  { id: "tiendas", nombre: "Tiendas específicas", detalle: "Elige una o varias" },
  { id: "plan", nombre: "Por plan", detalle: "Cuota, comisión o sin plan" },
];
const VARIABLES = ["{cliente}", "{monto}", "{fecha_cobro}"];

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" }) : "—");
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "No se pudo completar.");
/** Valor de un campo de fecha y hora, en la hora de quien usa la app. */
const paraCampo = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

const paraQuien = (a: AvisoGuardado) =>
  a.status === "sent"
    ? plural(a.storesCount, "tienda", "tiendas")
    : a.audience === "todas"
      ? "Todas las tiendas"
      : a.audience === "tiendas"
        ? plural(a.storeIds?.length ?? 0, "tienda", "tiendas")
        : (a.plans ?? []).map((p) => PLANES.find((x) => x.id === p)?.nombre).join(", ") || "Por plan";

function Panel({ titulo, children, className }: { titulo?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border dark:border-white/10 bg-card p-5", className)}>
      {titulo && <h3 className="font-semibold text-lg mb-4">{titulo}</h3>}
      {children}
    </section>
  );
}

function Chip({ kind }: { kind: string }) {
  const t = tipoDe(kind);
  return <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap", t.chip)}>{t.nombre}</span>;
}

function ElegirTiendas({ tiendas, elegidas, onChange }: { tiendas: TiendaParaAviso[]; elegidas: string[]; onChange: (ids: string[]) => void }) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const busca = texto.trim().toLowerCase();
  const opciones = tiendas.filter((t) => !elegidas.includes(t.id) && t.nombre.toLowerCase().includes(busca));
  return (
    <div className="rounded-xl border dark:border-white/10 p-2.5 space-y-2" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAbierto(false); }}>
      <div className="flex flex-wrap gap-1.5">
        {elegidas.map((id) => {
          const nombre = tiendas.find((t) => t.id === id)?.nombre ?? "Tienda eliminada";
          return (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-secondary pl-2.5 pr-1 py-1 text-sm">
              {nombre}
              <button type="button" aria-label={`Quitar ${nombre}`} onClick={() => onChange(elegidas.filter((x) => x !== id))} className="rounded-full p-0.5 hover:bg-background">
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          );
        })}
        <input
          value={texto}
          onChange={(e) => { setTexto(e.target.value); setAbierto(true); }}
          onFocus={() => setAbierto(true)}
          placeholder="+ Agregar tienda"
          aria-label="Agregar tienda"
          className="flex-1 min-w-[140px] bg-transparent text-sm outline-none py-1"
        />
      </div>
      {abierto && (
        <div className="max-h-44 overflow-y-auto border-t dark:border-white/10 pt-1">
          {opciones.length === 0 ? (
            <p className="text-sm text-muted-foreground p-2">No hay más tiendas con ese nombre.</p>
          ) : (
            opciones.map((t) => (
              <button key={t.id} type="button" onClick={() => { onChange([...elegidas, t.id]); setTexto(""); }} className="flex w-full justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-secondary">
                <span className="truncate">{t.nombre}</span>
                <span className="text-xs text-muted-foreground shrink-0">{PLANES.find((p) => p.id === t.plan)?.nombre}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function Automaticas() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["avisos", "recordatorios"], queryFn: avisosApi.recordatorios });
  const cambiar = useMutation({
    mutationFn: (r: Partial<Recordatorios>) => avisosApi.cambiarRecordatorios(r),
    onSuccess: (r) => queryClient.setQueryData(["avisos", "recordatorios"], r),
    onError: (e) => toast.error(mensajeDe(e)),
  });
  const filas: { clave: keyof Recordatorios; titulo: string; detalle: string }[] = [
    { clave: "dueSoon", titulo: "Recordatorio de cobro", detalle: "2 días antes y el día del vencimiento" },
    { clave: "overdue", titulo: "Cobro vencido", detalle: "Al día siguiente, solo si sigue pendiente" },
    { clave: "byEmail", titulo: "También por correo", detalle: "Además de la campana" },
  ];
  return (
    <Panel titulo="Automáticas">
      <div className="divide-y dark:divide-white/10 -mt-2">
        {filas.map((f) => (
          <label key={f.clave} className="flex items-center justify-between gap-3 py-3 cursor-pointer">
            <span>
              <span className="block text-sm font-semibold">{f.titulo}</span>
              <span className="block text-xs text-muted-foreground">{f.detalle}</span>
            </span>
            <Switch checked={!!data?.[f.clave]} disabled={!data || cambiar.isPending} onCheckedChange={(v) => cambiar.mutate({ [f.clave]: v })} aria-label={f.titulo} />
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-2">Salen desde las 8:00 a. m. (hora de Perú) y solo le llegan al dueño de la tienda.</p>
    </Panel>
  );
}

function Resultado({ v, cargando }: { v?: VistaPrevia; cargando: boolean }) {
  if (!v) return cargando ? <p className="text-sm text-muted-foreground">Calculando a quién le llega…</p> : null;
  return (
    <div className="space-y-1.5 text-sm">
      {v.desconocidas.length > 0 && (
        <p className="text-destructive">No conozco {v.desconocidas.map((d) => `{${d}}`).join(", ")}. Revisa cómo está escrito.</p>
      )}
      <p>
        Llegará a <b>{plural(v.tiendas, "tienda", "tiendas")}</b> y <b>{plural(v.personas, "persona", "personas")}</b>.
      </p>
      {v.omitidas.length > 0 && (
        <details className="text-muted-foreground">
          <summary className="cursor-pointer">No le llegará a {plural(v.omitidas.length, "tienda", "tiendas")}</summary>
          <ul className="mt-1 max-h-40 overflow-y-auto list-disc pl-5">
            {v.omitidas.map((o, i) => <li key={i}>{o.nombre}: {o.motivo}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

export function AvisosModule() {
  const queryClient = useQueryClient();
  const formulario = useRef<HTMLDivElement>(null);
  const mensaje = useRef<HTMLTextAreaElement>(null);
  const [c, setC] = useState<ContenidoDeAviso>(VACIO);
  const [id, setId] = useState<string | undefined>();
  const [programar, setProgramar] = useState(false);
  const [cuando, setCuando] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [borrar, setBorrar] = useState<AvisoGuardado | null>(null);
  // Desde el inicio llega con el texto propuesto: aquí se revisa y se envía.
  useDestinoPendiente("aviso", (a) => {
    setId(undefined);
    setProgramar(false);
    setCuando("");
    setC({ ...VACIO, ...a, audience: "tiendas" });
  });
  const cambia = (p: Partial<ContenidoDeAviso>) => setC((x) => ({ ...x, ...p }));

  const { data: opciones } = useQuery({ queryKey: ["avisos", "opciones"], queryFn: avisosApi.opciones, staleTime: 60_000 });
  const tiendas = opciones?.tiendas ?? [];
  const { data: lista, isLoading, isError } = useQuery({
    queryKey: ["avisos", "lista"],
    queryFn: avisosApi.listar,
    // Mientras uno se está enviando, se sigue de cerca.
    refetchInterval: (q) => (q.state.data?.enviados.some((e) => e.status === "sending") ? 3_000 : 60_000),
  });

  // La vista previa espera a que se deje de escribir.
  const clave = useMemo(() => JSON.stringify(c), [c]);
  const [consulta, setConsulta] = useState(clave);
  useEffect(() => {
    const t = setTimeout(() => setConsulta(clave), 500);
    return () => clearTimeout(t);
  }, [clave]);
  const { data: previa, isFetching, error: errorPrevia } = useQuery({
    queryKey: ["avisos", "previa", consulta],
    queryFn: () => avisosApi.vistaPrevia(JSON.parse(consulta)),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const alDia = consulta === clave && !isFetching && !errorPrevia;

  const limpiar = () => { setC(VACIO); setId(undefined); setProgramar(false); setCuando(""); };
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ["avisos", "lista"] });

  const guardar = useMutation({
    mutationFn: (accion: "borrador" | "enviar" | "programar") =>
      avisosApi.guardar({ ...c, accion, ...(accion === "programar" ? { scheduledAt: new Date(cuando).toISOString() } : {}) }, id),
    onSuccess: (r) => {
      toast.success(r.message);
      limpiar();
      refrescar();
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (e) => { toast.error(mensajeDe(e)); refrescar(); },
  });
  const cancelar = useMutation({ mutationFn: avisosApi.cancelar, onSuccess: (r) => toast.success(r.message), onError: (e) => toast.error(mensajeDe(e)), onSettled: refrescar });
  const eliminar = useMutation({
    mutationFn: avisosApi.eliminar,
    onSuccess: (r, borrado) => { toast.success(r.message); if (borrado === id) limpiar(); },
    onError: (e) => toast.error(mensajeDe(e)),
    onSettled: () => { setBorrar(null); refrescar(); },
  });

  const editar = (a: AvisoGuardado) => {
    setId(a.id);
    setC({ kind: a.kind, title: a.title, body: a.body, audience: a.audience, storeIds: a.storeIds ?? [], plans: a.plans ?? [], byEmail: a.byEmail });
    setProgramar(!!a.scheduledAt);
    setCuando(a.scheduledAt ? paraCampo(new Date(a.scheduledAt)) : "");
    formulario.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const insertar = (v: string) => {
    const el = mensaje.current;
    const i = el?.selectionStart ?? c.body.length, f = el?.selectionEnd ?? i;
    cambia({ body: c.body.slice(0, i) + v + c.body.slice(f) });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(i + v.length, i + v.length); });
  };

  const listo = !!c.title.trim() && !!c.body.trim() && alDia && !!previa?.personas && !previa.desconocidas.length && (!programar || !!cuando) && !guardar.isPending;
  const destino = plural(previa?.tiendas ?? 0, "tienda", "tiendas");
  const casilla = "flex items-center gap-2 text-sm cursor-pointer";

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Avisa a todas las tiendas o solo a algunas: cobros, novedades, mantenimientos. Llegan a la campana y a «Novedades» de su resumen.
      </p>

      <div ref={formulario} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] items-start scroll-mt-24">
        <Panel titulo={id ? "Editar notificación" : "Nueva notificación"}>
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-sm font-semibold">Tipo</p>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo">
                {TIPOS.map((t) => (
                  <button key={t.id} type="button" role="radio" aria-checked={c.kind === t.id} onClick={() => cambia({ kind: t.id })}
                    className={cn("h-9 rounded-lg border dark:border-white/10 px-3.5 text-sm font-semibold transition-colors", c.kind === t.id ? "bg-foreground text-background border-foreground" : "hover:bg-secondary")}>
                    {t.nombre}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {c.kind === "cobranza" ? "Los avisos de cobro solo le llegan al dueño de la tienda." : "Le llega a todo el equipo de cada tienda."}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Para quién</p>
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Para quién">
                {DESTINOS.map((d) => (
                  <button key={d.id} type="button" role="radio" aria-checked={c.audience === d.id} onClick={() => cambia({ audience: d.id })}
                    className={cn("rounded-xl border dark:border-white/10 p-3 text-left transition-colors", c.audience === d.id ? "border-foreground ring-1 ring-foreground bg-primary/10" : "hover:bg-secondary")}>
                    <span className="block text-sm font-semibold">{d.nombre}</span>
                    <span className="block text-xs text-muted-foreground">{d.id === "todas" ? (opciones ? plural(tiendas.length, "tienda", "tiendas") : "…") : d.detalle}</span>
                  </button>
                ))}
              </div>
              {c.audience === "tiendas" && <ElegirTiendas tiendas={tiendas} elegidas={c.storeIds ?? []} onChange={(storeIds) => cambia({ storeIds })} />}
              {c.audience === "plan" && (
                <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border dark:border-white/10 p-3">
                  {PLANES.map((p) => (
                    <label key={p.id} className={casilla}>
                      <Checkbox checked={!!c.plans?.includes(p.id)} onCheckedChange={(v) => cambia({ plans: v ? [...(c.plans ?? []), p.id] : (c.plans ?? []).filter((x: PlanDeTienda) => x !== p.id) })} />
                      {p.nombre} <span className="text-muted-foreground">({tiendas.filter((t) => t.plan === p.id).length})</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">Título</span>
              <Input maxLength={120} value={c.title} onChange={(e) => cambia({ title: e.target.value })} placeholder="Tu cobro vence hoy" />
            </label>
            <div className="space-y-1.5">
              <label htmlFor="aviso-mensaje" className="text-sm font-semibold">Mensaje</label>
              <Textarea id="aviso-mensaje" ref={mensaje} rows={4} maxLength={2000} value={c.body} onChange={(e) => cambia({ body: e.target.value })}
                placeholder="Hola {cliente}, tu cobro de {monto} vence el {fecha_cobro}." />
              <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-1.5">
                Se completan solas para cada tienda:
                {VARIABLES.map((v) => (
                  <button key={v} type="button" onClick={() => insertar(v)} className="rounded-md border dark:border-white/10 px-1.5 py-0.5 font-mono text-foreground hover:bg-secondary">{v}</button>
                ))}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <fieldset className="rounded-xl border dark:border-white/10 p-3 space-y-2">
                <legend className="px-1 text-sm font-semibold">Dónde llega</legend>
                <p className={cn(casilla, "cursor-default")}><Checkbox checked disabled /> En la app (campana y Novedades)</p>
                <label className={casilla}><Checkbox checked={c.byEmail} onCheckedChange={(v) => cambia({ byEmail: !!v })} /> Correo</label>
                {c.byEmail && opciones?.correoDePrueba && <p className="text-xs text-muted-foreground">En este entorno los correos no salen: se ven en los logs del servidor.</p>}
              </fieldset>
              <fieldset className="rounded-xl border dark:border-white/10 p-3 space-y-2">
                <legend className="px-1 text-sm font-semibold">Cuándo</legend>
                <label className={casilla}><input type="radio" name="cuando" className="accent-foreground" checked={!programar} onChange={() => setProgramar(false)} /> Enviar ahora</label>
                <label className={casilla}><input type="radio" name="cuando" className="accent-foreground" checked={programar} onChange={() => setProgramar(true)} /> Programar fecha y hora</label>
                {programar && <Input type="datetime-local" aria-label="Fecha y hora" min={paraCampo(new Date())} value={cuando} onChange={(e) => setCuando(e.target.value)} />}
              </fieldset>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {id && <Button variant="ghost" onClick={limpiar}>Descartar cambios</Button>}
              <Button variant="outline" disabled={guardar.isPending || (!c.title.trim() && !c.body.trim())} onClick={() => guardar.mutate("borrador")}>Guardar borrador</Button>
              <Button disabled={!listo} onClick={() => setConfirmar(true)}>
                {guardar.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {programar ? "Programar" : "Enviar"} a {destino}
              </Button>
            </div>
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel>
            <p className="text-sm font-semibold text-muted-foreground mb-3">Así lo verá el cliente{previa?.ejemplo?.tienda ? ` · ${previa.ejemplo.tienda}` : ""}</p>
            <div className="rounded-xl bg-secondary/60 p-3.5 space-y-1 mb-3">
              <Chip kind={c.kind} />
              <p className="text-sm font-bold break-words">{previa?.ejemplo?.titulo || c.title || "Título"}</p>
              <p className="text-sm text-muted-foreground whitespace-pre-line break-words">{previa?.ejemplo?.cuerpo || c.body || "Tu mensaje aparecerá aquí."}</p>
            </div>
            {errorPrevia ? <p className="text-sm text-destructive">{mensajeDe(errorPrevia)}</p> : <Resultado v={previa} cargando={isFetching} />}
          </Panel>
          <Automaticas />
        </div>
      </div>

      {!!lista?.pendientes.length && (
        <Panel titulo="Borradores y programadas">
          <div className="divide-y dark:divide-white/10 -mt-2">
            {lista.pendientes.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-medium break-words">{a.title || "Sin título"}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.status === "scheduled" ? `Sale el ${fecha(a.scheduledAt)}` : "Borrador"} · {paraQuien(a)}{a.byEmail ? " · con correo" : ""}
                  </p>
                </div>
                <Chip kind={a.kind} />
                <div className="flex gap-1">
                  {a.status === "scheduled" && <Button size="sm" variant="outline" disabled={cancelar.isPending} onClick={() => cancelar.mutate(a.id)}>Cancelar envío</Button>}
                  <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => editar(a)}><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Eliminar" onClick={() => setBorrar(a)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Panel titulo="Enviadas">
        {isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        ) : isError ? (
          <p className="text-sm text-destructive">No se pudo cargar la lista.</p>
        ) : !lista?.enviados.length ? (
          <p className="text-sm text-muted-foreground">Todavía no has enviado ninguna.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  {["Notificación", "Tipo", "Para", "Enviada", "Leída por"].map((t) => <th key={t} className="py-2 pr-4 font-semibold">{t}</th>)}
                </tr>
              </thead>
              <tbody>
                {lista.enviados.map((a) => (
                  <tr key={a.id} className="border-t dark:border-white/10 align-top">
                    <td className="py-3 pr-4 font-medium max-w-[320px] break-words">{a.title}</td>
                    <td className="py-3 pr-4"><Chip kind={a.kind} /></td>
                    <td className="py-3 pr-4 whitespace-nowrap">{paraQuien(a)}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{a.status === "sending" ? "Enviando…" : `${a.automatic ? "Automática · " : ""}${fecha(a.sentAt)}`}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {a.leidas} de {a.personas}
                      {a.byEmail && (
                        <span className={cn("block text-xs", a.correosConError ? "text-destructive" : "text-muted-foreground")}>
                          {plural(a.correosEnviados, "correo", "correos")}{a.correosConError ? ` · ${a.correosConError} con error` : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿{programar ? "Programar" : "Enviar"} a {destino}?</AlertDialogTitle>
            <AlertDialogDescription>
              «{c.title}» le llegará a {plural(previa?.personas ?? 0, "persona", "personas")}{c.byEmail ? ", en la app y por correo" : ", en la app"}
              {programar && cuando ? `, el ${fecha(new Date(cuando).toISOString())}` : ""}. {programar ? "Podrás cancelarlo antes de esa hora." : "Una vez enviado no se puede retirar."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={() => guardar.mutate(programar ? "programar" : "enviar")}>{programar ? "Programar" : "Enviar"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!borrar} onOpenChange={(v) => !v && setBorrar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{borrar?.title || "Sin título"}»?</AlertDialogTitle>
            <AlertDialogDescription>{borrar?.status === "scheduled" ? "Ya no se enviará." : "Se borra el borrador."} No se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={() => borrar && eliminar.mutate(borrar.id)}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
