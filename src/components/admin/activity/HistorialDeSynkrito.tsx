import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { ChevronRight, Copy, Loader2, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { CaraDeSynkrito, TextoDeRespuesta } from "@/components/synkrito/Synkrito";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { FiltroDeActividad } from "@/lib/activity-admin-api";
import { historialSynkritoApi, ResumenDeSynkrito } from "@/lib/historial-synkrito-api";
import type { EstadoDePropuesta } from "@/lib/synkrito-logic";
import { cn } from "@/lib/utils";

const TARJETA = "glass rounded-2xl border border-border dark:border-white/10 p-4 md:p-6 min-w-0";
const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const cuantas = (n: number, una: string, varias: string) => `${n.toLocaleString("es-PE")} ${n === 1 ? una : varias}`;
const ESTADO: Record<EstadoDePropuesta, string> = { pendiente: "Sin confirmar", haciendo: "En curso", hecha: "Confirmado", fallida: "Falló", descartada: "Descartado", caducada: "No lo confirmó" };

async function cargar<T>(promesa: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await promesa;
  if (r.error || r.data === undefined) throw new Error(r.error ?? "No se pudo cargar el historial");
  return r.data;
}

/** El resumen como texto, para pegarlo en un correo o en WhatsApp. */
function comoTexto(r: ResumenDeSynkrito, titulo: string): string {
  const nombre = (id: string) => r.personas.find((p) => p.userId === id)?.nombre ?? "";
  const lista = (t: string, l: string[]) => (l.length ? `\n\n${t}\n${l.map((x) => `- ${x}`).join("\n")}` : "");
  return `${titulo}\n\n${r.resumen}${lista("Lo que más piden", r.temas.map((t) => `${t.tema} (${t.veces})${t.ejemplo ? `: ${t.ejemplo}` : ""}`))}${lista("Quedó sin resolver", r.sinResolver)}${lista("Qué puedes hacer", r.sugerencias)}${r.porPersona.length > 1 ? lista("Por persona", r.porPersona.map((p) => `${nombre(p.userId)}: ${p.resumen}`)) : ""}`;
}

/** Superadmin › Actividad › Conversaciones con Synkrito: qué le pide cada persona, con su resumen. Usa los filtros de Actividad. */
export function HistorialDeSynkrito({ filtro, nombrePersona, elegir }: { filtro: FiltroDeActividad; nombrePersona?: string; elegir: (userId: string) => void }) {
  const [texto, setTexto] = useState("");
  const [buscar, setBuscar] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);
  const deQue = JSON.stringify([filtro.from, filtro.to, filtro.userId, filtro.platformRoles, filtro.storeRoles]);
  const [lugar, setLugar] = useState({ deQue: "", pagina: 1 });
  // Al cambiar los filtros o la búsqueda se vuelve a la primera página.
  const clave = `${deQue}|${buscar}`;
  const pagina = lugar.deQue === clave ? lugar.pagina : 1;

  useEffect(() => {
    const t = setTimeout(() => setBuscar(texto.trim()), 400);
    return () => clearTimeout(t);
  }, [texto]);

  const lista = useQuery({
    queryKey: ["historial-synkrito", clave, pagina],
    queryFn: () => cargar(historialSynkritoApi.listar(filtro, buscar, pagina)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const resumen = useMutation({ mutationFn: async () => ({ deQue, r: await cargar(historialSynkritoApi.resumir(filtro)) }), onError: (e: Error) => toast.error(e.message) });
  // Un resumen de otro periodo u otra persona no se muestra como si fuera de este.
  const hecho = resumen.data?.deQue === deQue ? resumen.data.r : null;
  const d = lista.data;
  const paginas = d ? Math.max(1, Math.ceil(d.total / d.porPagina)) : 1;
  const de = nombrePersona ?? (filtro.userId ? "esta persona" : "todas las personas");

  return (
    <div className="space-y-6">
      <section className={TARJETA}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold">Resumen con IA</h3>
            <p className="text-xs text-muted-foreground">Qué le pidió a Synkrito {de} en este periodo.</p>
          </div>
          <div className="flex gap-2">
            {hecho && (
              <Button variant="outline" onClick={() => void navigator.clipboard.writeText(comoTexto(hecho, `Conversaciones con Synkrito · ${de} · ${filtro.from} a ${filtro.to}`)).then(() => toast.success("Resumen copiado"), () => toast.error("No se pudo copiar"))}>
                <Copy className="mr-2 h-4 w-4" />Copiar
              </Button>
            )}
            <Button disabled={resumen.isPending || !d?.personas.length} onClick={() => resumen.mutate()} data-track="historial-synkrito-resumir">
              {resumen.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              {resumen.isPending ? "Resumiendo…" : hecho ? "Resumir otra vez" : filtro.userId ? "Resumir a esta persona" : "Resumir a todos"}
            </Button>
          </div>
        </div>
        {hecho && <Resumen r={hecho} elegir={elegir} />}
      </section>

      {!filtro.userId && !!d?.personas.length && (
        <section className={TARJETA}>
          <h3 className="font-semibold">Quién habla con Synkrito</h3>
          <p className="mb-3 text-xs text-muted-foreground">Toca a una persona para ver solo sus conversaciones.</p>
          <ul className="max-h-80 divide-y divide-border/50 overflow-y-auto">
            {d.personas.map((p) => (
              <li key={p.userId}>
                <button type="button" data-track="historial-synkrito-persona" onClick={() => elegir(p.userId)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-secondary/30">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.nombre}</span>
                    <span className="block text-xs text-muted-foreground">{cuantas(p.conversaciones, "conversación", "conversaciones")} · {cuantas(p.preguntas, "mensaje suyo", "mensajes suyos")} · {fechaHora(p.ultima)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={TARJETA}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">Conversaciones</h3>
            <p className="text-xs text-muted-foreground">{d ? cuantas(d.total, "conversación", "conversaciones") : "Cargando…"}</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={100} placeholder="Buscar en lo que se habló" aria-label="Buscar en lo que se habló" className="pl-9" />
          </div>
        </div>
        {lista.isError ? (
          <div className="space-y-2 text-sm">
            <p>{(lista.error as Error).message}</p>
            <Button size="sm" variant="outline" onClick={() => void lista.refetch()}>Reintentar</Button>
          </div>
        ) : !d ? <Skeleton className="h-40 w-full rounded-xl" /> : !d.conversaciones.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{buscar ? "Nada coincide con esa búsqueda." : "No hay conversaciones con estos filtros."}</p>
        ) : (
          <ul className={cn("space-y-2", lista.isPlaceholderData && "opacity-60")}>
            {d.conversaciones.map((c) => (
              <li key={c.id}>
                <button type="button" data-track="historial-synkrito-abrir" onClick={() => setAbierta(c.id)} className="w-full rounded-xl border border-border p-3 text-left transition-colors hover:bg-secondary/20 dark:border-white/10">
                  <span className="line-clamp-2 break-words text-sm font-medium">{c.titulo}</span>
                  <span className="mt-0.5 block break-words text-xs text-muted-foreground">{c.nombre} · {c.tienda} · {cuantas(c.preguntas, "mensaje suyo", "mensajes suyos")} · {fechaHora(c.actualizada)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {paginas > 1 && (
          <div className="mt-4 flex items-center justify-between gap-2 text-sm">
            <Button size="sm" variant="outline" disabled={pagina <= 1} onClick={() => setLugar({ deQue: clave, pagina: pagina - 1 })}>Anterior</Button>
            <span className="text-xs text-muted-foreground">Página {pagina} de {paginas}</span>
            <Button size="sm" variant="outline" disabled={pagina >= paginas} onClick={() => setLugar({ deQue: clave, pagina: pagina + 1 })}>Siguiente</Button>
          </div>
        )}
      </section>

      <p className="text-xs text-muted-foreground">
        Solo aparecen quienes aceptaron el aviso de privacidad nuevo, que explica que el equipo de Synkro puede leer estas conversaciones. Se guardan 2 años; si la persona borra una, desaparece también de aquí.
      </p>

      <Conversacion id={abierta} cerrar={() => setAbierta(null)} />
    </div>
  );
}

function Resumen({ r, elegir }: { r: ResumenDeSynkrito; elegir: (userId: string) => void }) {
  const Lista = ({ titulo, items }: { titulo: string; items: string[] }) => (!items.length ? null : (
    <div>
      <h4 className="mb-1.5 text-sm font-semibold">{titulo}</h4>
      <ul className="list-disc space-y-1 pl-5 text-sm">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  ));
  return (
    <div className="mt-4 space-y-5 border-t border-border pt-4 dark:border-white/10">
      <p className="text-sm leading-relaxed">{r.resumen}</p>
      {!!r.temas.length && (
        <div>
          <h4 className="mb-1.5 text-sm font-semibold">Lo que más piden</h4>
          <ul className="space-y-2">
            {r.temas.map((t, i) => (
              <li key={i} className="flex items-start justify-between gap-3 text-sm">
                <span className="min-w-0"><span className="font-medium">{t.tema}</span>{t.ejemplo && <span className="block text-xs text-muted-foreground">{t.ejemplo}</span>}</span>
                <span className="shrink-0 rounded-full bg-secondary/60 px-2 py-0.5 text-xs tabular-nums" title="En cuántas conversaciones aparece">{t.veces}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <Lista titulo="Quedó sin resolver" items={r.sinResolver} />
        <Lista titulo="Qué puedes hacer" items={r.sugerencias} />
      </div>
      {r.personas.length > 1 && !!r.porPersona.length && (
        <div>
          <h4 className="mb-1.5 text-sm font-semibold">Por persona</h4>
          <ul className="space-y-2">
            {r.porPersona.map((p) => (
              <li key={p.userId} className="text-sm">
                <button type="button" className="font-medium underline underline-offset-2" onClick={() => elegir(p.userId)}>{r.personas.find((x) => x.userId === p.userId)?.nombre}</button>
                <span className="block text-muted-foreground">{p.resumen}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {r.incluidas < r.conversaciones ? `Entraron ${r.incluidas} de ${r.conversaciones} conversaciones, las más recientes de cada persona. Para verlas todas, elige un periodo más corto. ` : `Hecho con ${cuantas(r.incluidas, "conversación", "conversaciones")}. `}
        Lo escribe la IA: confirma lo importante en la conversación.
      </p>
    </div>
  );
}

function Conversacion({ id, cerrar }: { id: string | null; cerrar: () => void }) {
  const { data: c, error, isLoading } = useQuery({ queryKey: ["historial-synkrito-una", id], enabled: !!id, queryFn: () => cargar(historialSynkritoApi.ver(id!)), staleTime: 0, gcTime: 0 });
  return (
    <Dialog open={!!id} onOpenChange={(o) => !o && cerrar()}>
      <DialogContent className="flex max-h-[85dvh] max-w-2xl flex-col gap-3">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="line-clamp-2 break-words text-base">{c?.titulo ?? "Conversación"}</DialogTitle>
          <DialogDescription>{c ? `${c.nombre} · ${c.tienda}` : "Cargando…"}</DialogDescription>
        </DialogHeader>
        <div className="-mx-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-2 text-sm" tabIndex={0} aria-label="Mensajes">
          {isLoading && <Skeleton className="h-40 w-full rounded-xl" />}
          {error && <p>{(error as Error).message}</p>}
          {c?.mensajes.map((m, i) => {
            const suyo = m.de === "persona";
            return (
              <div key={i} className={cn("flex gap-2", suyo && "justify-end")}>
                {!suyo && <CaraDeSynkrito className="h-7 w-7" />}
                <div className={cn("min-w-0 max-w-[85%] space-y-2", suyo && "text-right")}>
                  <div className={cn("inline-block max-w-full break-words rounded-2xl px-3 py-2 text-left", suyo ? "bg-primary text-primary-foreground" : m.error ? "border border-destructive/40 bg-destructive/10" : "bg-secondary/50")}>
                    {suyo ? <p className="whitespace-pre-wrap">{m.texto}</p> : <TextoDeRespuesta texto={m.texto} />}
                  </div>
                  {!!m.fotos?.length && (
                    <div className={cn("flex flex-wrap gap-2", suyo && "justify-end")}>
                      {m.fotos.map((f) => <a key={f} href={f} target="_blank" rel="noreferrer"><img src={f} alt="Foto adjunta" loading="lazy" className="h-16 w-16 rounded-lg border border-border object-cover" /></a>)}
                    </div>
                  )}
                  {m.propuestas?.map((p) => (
                    <div key={p.id} className="rounded-xl border border-border p-3 text-left dark:border-white/10">
                      <p className="font-medium">{p.titulo} <span className="font-normal text-muted-foreground">· {ESTADO[p.estado] ?? p.estado}</span></p>
                      {p.filas.map((f, j) => <p key={j} className="mt-1 break-words text-xs text-muted-foreground"><span className="text-foreground">{f.titulo}</span>{f.detalles.length ? `: ${f.detalles.join(" · ")}` : ""}</p>)}
                    </div>
                  ))}
                  <p className="text-[11px] text-muted-foreground">{fechaHora(m.cuando)}</p>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
