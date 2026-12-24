import { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStores } from "@/contexts/StoreContext";
import type { Permiso } from "@/lib/store-permissions";
import { synkritoApi } from "@/lib/synkrito-api";
import { BotonDeSynkrito, enBloques, MAX_TEXTO, MensajeDelChat, sugerenciasPara, Trozo } from "@/lib/synkrito-logic";
import { cn } from "@/lib/utils";

/** El dibujo de Synkrito sobre un fondo claro: es negro, y en modo oscuro se perdería. */
export function CaraDeSynkrito({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FFF1B8]", className)}>
      <img src="/synkrito.svg" alt="" className="h-[88%] w-[88%]" />
    </span>
  );
}

const Linea = ({ trozos }: { trozos: Trozo[] }) => (
  <>{trozos.map((t, i) => (t.negrita ? <strong key={i} className="font-semibold">{t.texto}</strong> : <span key={i}>{t.texto}</span>))}</>
);

function TextoDeRespuesta({ texto }: { texto: string }) {
  return (
    <div className="space-y-2">
      {enBloques(texto).map((b, i) => {
        if (b.tipo === "parrafo") return <p key={i}>{b.lineas.map((l, j) => <span key={j} className="block"><Linea trozos={l} /></span>)}</p>;
        const items = b.items.map((it, j) => <li key={j}><Linea trozos={it} /></li>);
        return b.tipo === "numerada"
          ? <ol key={i} start={b.desde} className="list-decimal space-y-1 pl-5">{items}</ol>
          : <ul key={i} className="list-disc space-y-1 pl-5">{items}</ul>;
      })}
    </div>
  );
}

interface Props {
  abierto: boolean;
  onAbierto: (abierto: boolean) => void;
  /** Sección que se está viendo. */
  pantalla: string;
  onIr: (boton: BotonDeSynkrito) => void;
}

/**
 * Synkrito: el chat que flota sobre toda la app. La conversación es de una tienda y vive solo en memoria: se borra al recargar o
 * al cerrar sesión, porque puede traer cifras del negocio.
 */
export function Synkrito({ abierto, onAbierto, pantalla, onIr }: Props) {
  const { activeStore, can } = useStores();
  const storeId = activeStore?.id;
  const [charlas, setCharlas] = useState<Record<string, MensajeDelChat[]>>({});
  /** Pregunta en curso de cada tienda. El número evita que una respuesta llegue a una conversación que ya se reinició. */
  const [pensando, setPensando] = useState<Record<string, number>>({});
  const vez = useRef(0);
  const enCurso = useRef<Record<string, number>>({});
  const [borrador, setBorrador] = useState("");
  const campo = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  const mensajes = (storeId && charlas[storeId]) || [];
  const espera = !!storeId && !!pensando[storeId];

  useEffect(() => {
    // En una pantalla táctil no: el teclado taparía las sugerencias.
    if (abierto && window.matchMedia("(hover: hover)").matches) campo.current?.focus();
  }, [abierto, storeId]);

  useEffect(() => {
    const el = lista.current;
    if (abierto && el) el.scrollTop = el.scrollHeight;
  }, [abierto, mensajes.length, espera]);

  // El campo crece con lo que se escribe, hasta un tope (2 px son sus bordes, que scrollHeight no cuenta).
  useEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 120)}px`;
  }, [borrador, abierto]);

  if (!storeId) return null;

  const marcar = (id: string, n: number) => {
    enCurso.current[id] = n;
    setPensando((p) => ({ ...p, [id]: n }));
  };

  const preguntar = async (texto: string) => {
    const limpio = texto.trim().slice(0, MAX_TEXTO);
    if (!limpio || enCurso.current[storeId]) return;
    const id = storeId;
    const n = ++vez.current;
    const conPregunta: MensajeDelChat[] = [...mensajes, { de: "persona", texto: limpio }];
    setCharlas((c) => ({ ...c, [id]: conPregunta }));
    marcar(id, n);
    const r = await synkritoApi.preguntar(id, conPregunta, pantalla);
    if (enCurso.current[id] !== n) return;
    marcar(id, 0);
    const respuesta: MensajeDelChat = r.data
      ? { de: "synkrito", texto: r.data.texto, botones: r.data.botones }
      : { de: "synkrito", texto: r.error ?? "No pude responder. Inténtalo de nuevo.", error: true };
    setCharlas((c) => ({ ...c, [id]: [...conPregunta, respuesta] }));
  };

  const enviar = () => {
    if (!borrador.trim() || espera) return;
    void preguntar(borrador);
    setBorrador("");
  };

  const reiniciar = () => {
    marcar(storeId, 0);
    setCharlas((c) => ({ ...c, [storeId]: [] }));
    campo.current?.focus();
  };

  const cerrar = () => {
    onAbierto(false);
    // Al cerrar, el foco vuelve al botón (aparece en el siguiente dibujo).
    requestAnimationFrame(() => boton.current?.focus());
  };

  if (!abierto) {
    return (
      <button
        ref={boton}
        type="button"
        onClick={() => onAbierto(true)}
        aria-label="Hablar con Synkrito"
        title="Hablar con Synkrito"
        data-track="synkrito-abrir"
        className="fixed bottom-4 right-4 z-40 h-14 w-14 rounded-full border-2 border-[#111111] bg-[#FFF1B8] shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:bottom-6 md:right-6"
      >
        <CaraDeSynkrito className="h-full w-full" />
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-label="Chat con Synkrito"
      data-track-ignore
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}
      className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col overflow-hidden rounded-t-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(620px,calc(100dvh-3rem))] sm:w-[390px] sm:rounded-2xl"
    >
      <header className="flex items-center gap-3 bg-[#111111] px-4 py-3 text-white">
        <CaraDeSynkrito className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">Synkrito</p>
          <p className="truncate text-xs text-white/70">{activeStore.name}</p>
        </div>
        {mensajes.length > 0 && (
          <Button variant="ghost" size="icon" className="h-9 w-9 text-white hover:bg-white/15 hover:text-white" onClick={reiniciar} aria-label="Empezar de nuevo" title="Empezar de nuevo">
            <RotateCcw className="h-4 w-4" />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="h-9 w-9 text-white hover:bg-white/15 hover:text-white" onClick={cerrar} aria-label="Cerrar">
          <X className="h-5 w-5" />
        </Button>
      </header>

      <div ref={lista} className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 text-sm scrollbar-thin" aria-live="polite">
        {mensajes.length === 0 && (
          <div className="space-y-4">
            <p className="w-fit max-w-[88%] rounded-2xl rounded-tl-md bg-muted px-3.5 py-2.5">
              Hola, soy Synkrito. Te explico cómo hacer las cosas en Synkro y busco los datos de tu tienda. ¿Qué necesitas?
            </p>
            <div className="flex flex-wrap gap-2">
              {sugerenciasPara((p) => can(p as Permiso)).map((s) => (
                <button key={s} type="button" onClick={() => void preguntar(s)} className="rounded-full border border-border px-3 py-1.5 text-left text-xs transition-colors hover:bg-muted">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {mensajes.map((m, i) => m.de === "persona" ? (
          <p key={i} className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#FFD21E] px-3.5 py-2.5 text-[#111111]">{m.texto}</p>
        ) : (
          <div key={i} className="max-w-[92%] space-y-2">
            <div className={cn("w-fit max-w-full break-words rounded-2xl rounded-tl-md px-3.5 py-2.5", m.error ? "bg-destructive/10 text-destructive" : "bg-muted")}>
              <TextoDeRespuesta texto={m.texto} />
            </div>
            {!!m.botones?.length && (
              <div className="flex flex-wrap gap-2">
                {m.botones.map((b) => (
                  <Button key={b.texto} size="sm" variant="outline" className="h-8 rounded-full text-xs" onClick={() => onIr(b)}>{b.texto}</Button>
                ))}
              </div>
            )}
          </div>
        ))}

        {espera && (
          <div className="flex w-fit items-center gap-1 rounded-2xl rounded-tl-md bg-muted px-3.5 py-3" role="status" aria-label="Synkrito está escribiendo">
            {[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />)}
          </div>
        )}
      </div>

      <form className="border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <div className="flex items-end gap-2">
          <textarea
            ref={campo}
            value={borrador}
            onChange={(e) => setBorrador(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }}
            rows={1}
            maxLength={MAX_TEXTO}
            placeholder="Escribe tu pregunta…"
            aria-label="Tu pregunta"
            // 16 px en el celular: con menos, el iPhone acerca la pantalla al escribir.
            className="max-h-[120px] min-h-[42px] flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          />
          <Button type="submit" size="icon" disabled={!borrador.trim() || espera} aria-label="Enviar" className="h-10 w-10 shrink-0 rounded-xl bg-[#FFD21E] text-[#111111] hover:bg-[#FFD21E]/85">
            <ArrowUp className="h-5 w-5" />
          </Button>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">Usa IA y puede equivocarse. Solo consulta, no cambia nada.</p>
      </form>
    </section>
  );
}
