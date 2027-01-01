import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp, ChevronDown, ChevronUp, History, Loader2, Paperclip, SquarePen, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStores } from "@/contexts/StoreContext";
import { ACEPTAR_FOTOS, prepararFotos, resumenDeErrores } from "@/lib/fotos";
import type { Permiso } from "@/lib/store-permissions";
import { synkritoApi } from "@/lib/synkrito-api";
import { ALTO_COMPACTO_PX, ALTO_INICIAL, altoValido, BotonDeSynkrito, conEstado, enBloques, idNuevo, MAX_FOTOS, MAX_TEXTO, MensajeDelChat, resumenDeRespuesta, sigueRespondiendo, sugerenciasPara, Trozo } from "@/lib/synkrito-logic";
import { cn } from "@/lib/utils";
import { AvisoDeRespuesta, type RespuestaSinLeer } from "./AvisoDeRespuesta";
import { ConversacionesDeSynkrito } from "./ConversacionesDeSynkrito";
import { SaludoDeSynkrito } from "./SaludoDeSynkrito";
import { TarjetaDePropuesta } from "./TarjetaDePropuesta";

/** Lo que puede cambiar con una acción de Synkrito: se vuelve a pedir para que la pantalla no quede vieja. */
const CONSULTAS_QUE_CAMBIAN = ["products", "sync-listings", "sync-change-requests", "sync-change-requests-history", "sync-status", "product-sheet", "variant-compat"];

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

export function TextoDeRespuesta({ texto }: { texto: string }) {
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

/** Cuál conversación está abierta en cada tienda. Solo su identificador: lo hablado está en el servidor. */
const CLAVE_ABIERTAS = "synkrito_conversaciones";
const abiertasGuardadas = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(CLAVE_ABIERTAS) ?? "{}") ?? {}; } catch { return {}; }
};
const CADA_CUANTO_MIRAR = 3000;

const CLAVE_ALTO = "synkrito_alto";
/** Pegado abajo, a todo lo ancho: solo en pantallas angostas (el corte «sm» de los estilos). */
const pegadoAbajo = () => window.matchMedia("(max-width: 639px)").matches;
const altoGuardado = () => {
  try { return altoValido(Number(localStorage.getItem(CLAVE_ALTO)) || ALTO_INICIAL, window.innerHeight); } catch { return ALTO_INICIAL; }
};

interface Props {
  abierto: boolean;
  onAbierto: (abierto: boolean) => void;
  /** Sección que se está viendo. */
  pantalla: string;
  onIr: (boton: BotonDeSynkrito) => void;
}

/**
 * Synkrito: el chat que flota sobre toda la app. La conversación es de una persona en una tienda y se guarda en el servidor: al
 * recargar sigue ahí. El navegador solo recuerda cuál estaba abierta, porque lo hablado puede traer cifras del negocio.
 */
export function Synkrito({ abierto, onAbierto, pantalla, onIr }: Props) {
  const { activeStore, can } = useStores();
  const storeId = activeStore?.id;
  const [charlas, setCharlas] = useState<Record<string, MensajeDelChat[]>>({});
  /** La conversación abierta en cada tienda; sin ella, la próxima pregunta empieza una. */
  const [abiertas, setAbiertas] = useState(abiertasGuardadas);
  const [trayendo, setTrayendo] = useState<Record<string, "si" | "fallo" | undefined>>({});
  const [viendoLista, setViendoLista] = useState(false);
  /** Pregunta en curso de cada tienda. El número evita que una respuesta llegue a una conversación que ya se reinició. */
  const [pensando, setPensando] = useState<Record<string, number>>({});
  /** Lo que respondió en cada tienda con el chat cerrado: se avisa en su logo hasta que se lea. */
  const [sinLeer, setSinLeer] = useState<Record<string, RespuestaSinLeer | undefined>>({});
  /** Ya se cerró, pero se sigue viendo mientras se encoge hacia su botón. */
  const [cerrando, setCerrando] = useState(false);
  const vez = useRef(0);
  const enCurso = useRef<Record<string, number>>({});
  const [borrador, setBorrador] = useState("");
  const queryClient = useQueryClient();
  const [adjuntas, setAdjuntas] = useState<Record<string, string[]>>({});
  const [subiendo, setSubiendo] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const estaAbierto = useRef(abierto);
  estaAbierto.current = abierto;
  const tiendaVista = useRef(storeId);
  tiendaVista.current = storeId;
  const [alto, setAlto] = useState(altoGuardado);
  const arrastre = useRef<{ y: number; alto: number } | null>(null);
  const compacto = alto * window.innerHeight < ALTO_COMPACTO_PX;
  const campo = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  const mensajes = (storeId && charlas[storeId]) || [];
  const espera = !!storeId && !!pensando[storeId];
  const haciendo = mensajes.some((m) => m.propuestas?.some((p) => p.estado === "haciendo"));
  const fotos = (storeId && adjuntas[storeId]) || [];
  const cargando = !!storeId && trayendo[storeId] === "si";
  /** Sin lo anterior a la vista no se pregunta: Synkrito no sabría de qué se hablaba. */
  const sinTraer = !!storeId && !!trayendo[storeId];

  const recordar = (id: string, conversacion: string | undefined) => setAbiertas((a) => {
    const { [id]: _anterior, ...resto } = a;
    const nuevas = conversacion ? { ...resto, [id]: conversacion } : resto;
    try { localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify(nuevas)); } catch { /* no es indispensable */ }
    return nuevas;
  });

  const marcar = (id: string, n: number) => {
    enCurso.current[id] = n;
    setPensando((p) => ({ ...p, [id]: n }));
  };

  /** Trae una conversación guardada. Si se recargó mientras respondía, espera a que la respuesta aparezca. */
  const traer = async (id: string, conversacion: string) => {
    const n = ++vez.current;
    marcar(id, 0);
    enCurso.current[id] = n;
    setTrayendo((t) => ({ ...t, [id]: "si" }));
    recordar(id, conversacion);
    let r = await synkritoApi.conversacion(id, conversacion);
    if (enCurso.current[id] !== n) return;
    setTrayendo((t) => ({ ...t, [id]: r.data || /ya no existe/i.test(r.error ?? "") ? undefined : "fallo" }));
    if (!r.data) {
      // Se borró en otro lado, o es de quien usó antes este navegador.
      if (/ya no existe/i.test(r.error ?? "")) { recordar(id, undefined); setCharlas((c) => ({ ...c, [id]: [] })); }
      marcar(id, 0);
      return;
    }
    setCharlas((c) => ({ ...c, [id]: r.data!.mensajes }));
    while (r.data && sigueRespondiendo(r.data, Date.now())) {
      marcar(id, n);
      await new Promise((listo) => setTimeout(listo, CADA_CUANTO_MIRAR));
      if (enCurso.current[id] !== n) return;
      const otra = await synkritoApi.conversacion(id, conversacion);
      if (enCurso.current[id] !== n) return;
      if (otra.data) { r = otra; setCharlas((c) => ({ ...c, [id]: otra.data!.mensajes })); }
      else if (!/conexión/i.test(otra.error ?? "")) break;
    }
    marcar(id, 0);
  };

  // Al abrir el chat después de recargar, se sigue donde se quedó.
  const porTraer = abierto && storeId && !charlas[storeId] && !trayendo[storeId] ? abiertas[storeId] : undefined;
  useEffect(() => {
    if (storeId && porTraer) void traer(storeId, porTraer);
  }, [storeId, porTraer]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setViendoLista(false), [storeId]);

  // Si el navegador no avisa del final (sin animaciones, o con la pestaña de fondo), se quita igual.
  useEffect(() => {
    if (!cerrando) return;
    if (abierto) return setCerrando(false);
    const t = setTimeout(() => setCerrando(false), 400);
    return () => clearTimeout(t);
  }, [cerrando, abierto]);

  useEffect(() => {
    if (abierto && storeId) setSinLeer((s) => (s[storeId] ? { ...s, [storeId]: undefined } : s));
  }, [abierto, storeId]);

  useEffect(() => {
    // En una pantalla táctil no: el teclado taparía las sugerencias.
    if (abierto && window.matchMedia("(hover: hover)").matches) campo.current?.focus();
  }, [abierto, storeId]);

  useEffect(() => {
    const el = lista.current;
    const ultimo = el?.lastElementChild as HTMLElement | null | undefined;
    // Se muestra desde el comienzo de lo último: una respuesta larga se lee de arriba hacia abajo.
    // Con `offsetTop`, que no cambia mientras el chat se despliega (al abrirse está encogido).
    if (abierto && el && ultimo) el.scrollTop = ultimo.offsetTop - el.offsetTop - 12;
  }, [abierto, mensajes.length, espera, viendoLista]);

  // El campo crece con lo que se escribe, hasta un tope (2 px son sus bordes, que scrollHeight no cuenta).
  useEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 120)}px`;
  }, [borrador, abierto, compacto, viendoLista]);

  // La pantalla y las ventanas se acomodan al espacio que deja el chat (ver «Synkrito» en index.css).
  const visible = abierto && !!storeId;
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    raiz.style.setProperty("--synkrito-alto", `${(alto * 100).toFixed(2)}dvh`);
    raiz.classList.toggle("con-synkrito", visible);
    return () => raiz.classList.remove("con-synkrito");
  }, [alto, visible]);

  // Una ventana abierta se queda con el foco y no dejaría escribir en el chat. Ese control escucha en `document`: se le corta un
  // paso antes, solo cuando el foco va al chat, y los campos de la ventana reciben su aviso normal.
  useEffect(() => {
    if (!visible) return;
    const enElChat = (x: EventTarget | null) => x instanceof Element && !!x.closest("[data-synkrito]");
    const alEntrar = (e: FocusEvent) => { if (enElChat(e.target)) e.stopPropagation(); };
    const alSalir = (e: FocusEvent) => { if (enElChat(e.relatedTarget)) e.stopPropagation(); };
    const raiz = document.documentElement;
    raiz.addEventListener("focusin", alEntrar);
    raiz.addEventListener("focusout", alSalir);
    return () => {
      raiz.removeEventListener("focusin", alEntrar);
      raiz.removeEventListener("focusout", alSalir);
    };
  }, [visible]);

  if (!storeId) return null;

  const ponerAlto = (nuevo: number) => {
    const a = altoValido(nuevo, window.innerHeight);
    setAlto(a);
    try { localStorage.setItem(CLAVE_ALTO, String(a)); } catch { /* no es indispensable */ }
  };
  const agarrar = (e: React.PointerEvent) => {
    if (!pegadoAbajo() || (e.target as Element).closest("button")) return;
    arrastre.current = { y: e.clientY, alto };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const arrastrar = (e: React.PointerEvent) => {
    if (arrastre.current) ponerAlto(arrastre.current.alto + (arrastre.current.y - e.clientY) / window.innerHeight);
  };
  const soltar = () => { arrastre.current = null; };

  const ir = (b: BotonDeSynkrito) => {
    // Que se vea la pantalla a la que lleva, sin perder las instrucciones.
    if (pegadoAbajo()) ponerAlto(Math.min(alto, 0.4));
    onIr(b);
  };

  const agregar = (id: string, m: MensajeDelChat) => setCharlas((c) => ({ ...c, [id]: [...(c[id] ?? []), m] }));

  /** Si la persona no tiene a la vista esa conversación, su logo se lo dice. */
  const avisar = (id: string, titulo: string, texto: string) => {
    if (estaAbierto.current && tiendaVista.current === id) return;
    setSinLeer((s) => ({ ...s, [id]: { titulo, texto: resumenDeRespuesta(texto), cuantas: (s[id]?.cuantas ?? 0) + 1, globo: true } }));
  };

  const preguntar = async (texto: string, conFotos: string[] = []) => {
    const limpio = texto.trim().slice(0, MAX_TEXTO) || (conFotos.length ? "Te adjunto fotos." : "");
    if (!limpio || sinTraer || enCurso.current[storeId] || haciendo) return;
    const id = storeId;
    const n = ++vez.current;
    const conversacion = abiertas[id] ?? idNuevo();
    if (!abiertas[id]) recordar(id, conversacion);
    const conPregunta: MensajeDelChat[] = [...mensajes, { de: "persona", texto: limpio, ...(conFotos.length ? { fotos: conFotos } : {}) }];
    setCharlas((c) => ({ ...c, [id]: conPregunta }));
    marcar(id, n);
    const r = await synkritoApi.preguntar(id, conversacion, conPregunta, pantalla);
    if (enCurso.current[id] !== n) return;
    marcar(id, 0);
    const respuesta: MensajeDelChat = r.data
      ? { de: "synkrito", texto: r.data.texto, botones: r.data.botones, propuestas: (r.data.propuestas ?? []).map((p) => ({ ...p, estado: "pendiente" as const })) }
      : { de: "synkrito", texto: r.error ?? "No pude responder. Inténtalo de nuevo.", error: true };
    agregar(id, respuesta);
    avisar(id, respuesta.error ? "No pude responderte" : respuesta.propuestas?.length ? "Preparé un cambio: falta que lo confirmes" : "Ya te respondí", respuesta.texto);
  };

  const ponerEstado = (id: string, propuesta: string, estado: "haciendo" | "hecha" | "fallida" | "descartada") =>
    setCharlas((c) => ({ ...c, [id]: conEstado(c[id] ?? [], propuesta, estado) }));

  const confirmar = async (propuesta: string) => {
    if (haciendo || espera) return;
    const id = storeId;
    ponerEstado(id, propuesta, "haciendo");
    const r = await synkritoApi.confirmar(id, abiertas[id], propuesta);
    ponerEstado(id, propuesta, r.data?.bien ? "hecha" : "fallida");
    // Sin respuesta no se sabe si llegó a hacerse: se dice, para que no lo repita a ciegas.
    const sinConexion = !r.data && /conexión/i.test(r.error ?? "");
    const resultado: MensajeDelChat = r.data
      ? { de: "synkrito", texto: r.data.texto, botones: r.data.botones }
      : { de: "synkrito", texto: sinConexion ? "Se cortó la conexión. Revisa en la app si el cambio llegó a hacerse antes de pedírmelo de nuevo." : r.error ?? "No se pudo hacer.", error: true };
    agregar(id, resultado);
    avisar(id, r.data?.bien ? "Terminé lo que me pediste" : "No pude hacer el cambio", resultado.texto);
    CONSULTAS_QUE_CAMBIAN.forEach((k) => void queryClient.invalidateQueries({ queryKey: [k] }));
  };

  const descartar = (propuesta: string) => {
    ponerEstado(storeId, propuesta, "descartada");
    if (abiertas[storeId]) void synkritoApi.descartar(storeId, abiertas[storeId], propuesta);
  };

  const adjuntar = async (lista: FileList | null) => {
    const archivos = [...(lista ?? [])].slice(0, MAX_FOTOS - fotos.length);
    if (archivo.current) archivo.current.value = "";
    if (!archivos.length) return;
    const id = storeId;
    setSubiendo(true);
    const { validas, errores } = await prepararFotos(archivos);
    if (errores.length) toast.error(resumenDeErrores(errores));
    if (validas.length) {
      const r = await synkritoApi.subirFotos(id, validas);
      if (r.data) setAdjuntas((a) => ({ ...a, [id]: [...(a[id] ?? []), ...r.data!.fotos].slice(0, MAX_FOTOS) }));
      else toast.error(r.error ?? "No se pudieron subir las fotos.");
    }
    setSubiendo(false);
    campo.current?.focus();
  };

  const enviar = () => {
    if ((!borrador.trim() && !fotos.length) || espera || sinTraer || haciendo || subiendo) return;
    void preguntar(borrador, fotos);
    setBorrador("");
    setAdjuntas((a) => ({ ...a, [storeId]: [] }));
  };

  /** Deja la actual guardada y empieza otra. Si estaba respondiendo, su respuesta queda en la anterior. */
  const empezarOtra = () => {
    marcar(storeId, 0);
    recordar(storeId, undefined);
    setTrayendo((t) => ({ ...t, [storeId]: undefined }));
    setViendoLista(false);
    setSinLeer((s) => ({ ...s, [storeId]: undefined }));
    setCharlas((c) => ({ ...c, [storeId]: [] }));
    setAdjuntas((a) => ({ ...a, [storeId]: [] }));
    campo.current?.focus();
  };

  const abrirConversacion = (id: string) => {
    setViendoLista(false);
    if (id === abiertas[storeId] && charlas[storeId]) return;
    setSinLeer((s) => ({ ...s, [storeId]: undefined }));
    setAdjuntas((a) => ({ ...a, [storeId]: [] }));
    setCharlas((c) => ({ ...c, [storeId]: [] }));
    void traer(storeId, id);
  };

  const cerrar = () => {
    setCerrando(true);
    onAbierto(false);
    // Al cerrar, el foco vuelve al botón (aparece en el siguiente dibujo).
    requestAnimationFrame(() => boton.current?.focus());
  };

  const aviso = sinLeer[storeId];
  const trabajando = espera || haciendo;
  // Siempre montado, con el chat abierto o cerrado: lleva la cuenta de cuándo saludar. No saluda si está trabajando o tiene una respuesta.
  const saludo = <SaludoDeSynkrito abierto={abierto || trabajando || !!aviso} pantalla={pantalla} onAbrir={() => onAbierto(true)} />;

  return (
    <>
      {saludo}
      {!abierto && <>
        <AvisoDeRespuesta aviso={aviso} onAbrir={() => onAbierto(true)} onCerrar={() => setSinLeer((s) => ({ ...s, [storeId]: aviso && { ...aviso, globo: false } }))} />
        <button
          ref={boton}
          type="button"
          onClick={() => onAbierto(true)}
          aria-label={aviso ? `Hablar con Synkrito: ${aviso.cuantas === 1 ? "1 respuesta" : `${aviso.cuantas} respuestas`} sin leer` : trabajando ? "Hablar con Synkrito: está trabajando" : "Hablar con Synkrito"}
          title={aviso ? aviso.titulo : trabajando ? "Synkrito está trabajando…" : "Hablar con Synkrito"}
          data-track="synkrito-abrir"
          className="fixed bottom-[calc(1rem+var(--barra))] right-4 z-40 h-14 w-14 rounded-full border-2 border-[#111111] bg-[#FFF1B8] shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:bottom-6 md:right-6"
        >
          <CaraDeSynkrito className="h-full w-full" />
          {aviso ? (
            <span aria-hidden className="absolute -right-1 -top-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-background bg-red-600 px-1 text-xs font-bold text-white motion-safe:animate-in motion-safe:zoom-in">{aviso.cuantas}</span>
          ) : trabajando && (
            <span aria-hidden className="absolute -right-1 -top-1 inline-flex h-6 items-center gap-0.5 rounded-full border-2 border-background bg-[#111111] px-1.5">
              {[0, 150, 300].map((d) => <span key={d} className="h-1 w-1 animate-bounce rounded-full bg-[#FFD21E] motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />)}
            </span>
          )}
        </button>
      </>}
      {(abierto || cerrando) && <section
        {...(abierto ? {} : { inert: "", "aria-hidden": true })}
        onAnimationEnd={(e) => { if (!abierto && e.target === e.currentTarget) setCerrando(false); }}
        role="dialog"
        aria-label="Chat con Synkrito"
        data-track-ignore
        data-synkrito
        // Con una ventana abierta la app bloquea el desplazamiento de lo demás: el chat se tiene que poder seguir leyendo.
        onTouchMove={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}
        className={cn("synkrito-despliega fixed inset-x-0 bottom-0 z-40 flex h-[var(--synkrito-alto)] flex-col overflow-hidden rounded-t-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(620px,calc(100dvh-3rem))] sm:w-[390px] sm:rounded-2xl", abierto ? "pointer-events-auto" : "synkrito-recoge pointer-events-none")}
      >
        <header
          onPointerDown={agarrar}
          onPointerMove={arrastrar}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          className="relative flex shrink-0 cursor-ns-resize touch-none select-none items-center gap-3 bg-[#111111] px-4 pb-2 pt-4 text-white sm:cursor-auto sm:touch-auto sm:select-auto sm:py-3"
        >
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Alto del chat"
            aria-valuenow={Math.round(alto * 100)}
            aria-valuemin={0}
            aria-valuemax={85}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              ponerAlto(alto + (e.key === "ArrowUp" ? 0.08 : -0.08));
            }}
            className="absolute inset-x-0 top-0 flex h-4 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FFD21E] sm:hidden"
          >
            <span className="h-1 w-10 rounded-full bg-white/50" />
          </div>
          <CaraDeSynkrito className="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-tight">Synkrito</p>
            <p className="truncate text-xs text-white/70">{activeStore.name}</p>
          </div>
          <Button variant="ghost" size="icon" className="h-9 w-9 text-white hover:bg-white/15 hover:text-white sm:hidden" onClick={() => ponerAlto(compacto ? ALTO_INICIAL : 0)} aria-label={compacto ? "Agrandar el chat" : "Achicar el chat"}>
            {compacto ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
          </Button>
          {mensajes.length > 0 && (
            <Button variant="ghost" size="icon" className="h-9 w-9 text-white hover:bg-white/15 hover:text-white" onClick={empezarOtra} disabled={haciendo} aria-label="Nueva conversación" title="Nueva conversación">
              <SquarePen className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className={cn("h-9 w-9 text-white hover:bg-white/15 hover:text-white", viendoLista && "bg-white/15")} onClick={() => { if (compacto && !viendoLista) ponerAlto(ALTO_INICIAL); setViendoLista(!viendoLista); }} disabled={haciendo} aria-pressed={viendoLista} aria-label="Conversaciones" title="Conversaciones">
            <History className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9 text-white hover:bg-white/15 hover:text-white" onClick={cerrar} aria-label="Cerrar">
            <X className="h-5 w-5" />
          </Button>
        </header>

        {viendoLista ? (
          <ConversacionesDeSynkrito
            storeId={storeId}
            actual={abiertas[storeId]}
            onAbrir={abrirConversacion}
            onNueva={empezarOtra}
            onBorrada={(id) => { if (id === abiertas[storeId]) { marcar(storeId, 0); recordar(storeId, undefined); setTrayendo((t) => ({ ...t, [storeId]: undefined })); setCharlas((c) => ({ ...c, [storeId]: [] })); } }}
          />
        ) : <>
        <div ref={lista} className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 text-sm scrollbar-thin" aria-live="polite">
          {cargando && <p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Trayendo tu conversación…</p>}
          {trayendo[storeId] === "fallo" && (
            <div className="space-y-2">
              <p className="text-muted-foreground">No pude traer tu conversación.</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => abiertas[storeId] && void traer(storeId, abiertas[storeId])}>Reintentar</Button>
                <Button size="sm" variant="outline" onClick={empezarOtra}>Nueva conversación</Button>
              </div>
            </div>
          )}
          {mensajes.length === 0 && !trayendo[storeId] && (
            <div className="space-y-4">
              <p className="w-fit max-w-[88%] rounded-2xl rounded-tl-md bg-muted px-3.5 py-2.5">
                Hola, soy Synkrito. Te explico cómo hacer las cosas, busco los datos de tu tienda y preparo cambios para que los confirmes. ¿Qué necesitas?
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
            <div key={i} className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-[#FFD21E] px-3.5 py-2.5 text-[#111111]">
              {!!m.fotos?.length && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {m.fotos.map((f, j) => <img key={f} src={f} alt={`Foto adjunta ${j + 1}`} onError={(e) => { e.currentTarget.style.display = "none"; }} className="h-14 w-14 rounded-lg object-cover" />)}
                </div>
              )}
              <p className="whitespace-pre-wrap break-words">{m.texto}</p>
            </div>
          ) : (
            <div key={i} className="max-w-[92%] space-y-2">
              <div className={cn("w-fit max-w-full break-words rounded-2xl rounded-tl-md px-3.5 py-2.5", m.error ? "bg-destructive/10 text-destructive" : "bg-muted")}>
                <TextoDeRespuesta texto={m.texto} />
              </div>
              {m.propuestas?.map((p) => (
                <TarjetaDePropuesta key={p.id} propuesta={p} bloqueada={haciendo || espera} onConfirmar={() => void confirmar(p.id)} onDescartar={() => descartar(p.id)} />
              ))}
              {!!m.botones?.length && (
                <div className="flex flex-wrap gap-2">
                  {m.botones.map((b) => (
                    <Button key={b.texto} size="sm" variant="outline" className="h-8 rounded-full text-xs" onClick={() => ir(b)}>{b.texto}</Button>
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

        <form className={cn("shrink-0 border-t border-border p-3", compacto && "max-sm:hidden")} onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          {(fotos.length > 0 || subiendo) && (
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {fotos.map((f, i) => (
                <span key={f} className="relative">
                  <img src={f} alt={`Foto ${i + 1}`} className="h-12 w-12 rounded-lg border border-border object-cover" />
                  <button type="button" aria-label={`Quitar la foto ${i + 1}`} onClick={() => setAdjuntas((a) => ({ ...a, [storeId]: fotos.filter((x) => x !== f) }))} className="absolute -right-1.5 -top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-white">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
              {subiendo && <span role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Subiendo…</span>}
            </div>
          )}
          <div className="flex items-end gap-2">
            {can("productos.editar") && (
              <>
                <input ref={archivo} type="file" accept={ACEPTAR_FOTOS} multiple hidden onChange={(e) => void adjuntar(e.target.files)} />
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10 shrink-0 rounded-xl" disabled={subiendo || fotos.length >= MAX_FOTOS} onClick={() => archivo.current?.click()} aria-label="Adjuntar fotos JPG" title="Adjuntar fotos JPG">
                  <Paperclip className="h-5 w-5" />
                </Button>
              </>
            )}
            <textarea
              ref={campo}
              value={borrador}
              onChange={(e) => setBorrador(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }}
              rows={1}
              maxLength={MAX_TEXTO}
              placeholder="Pregunta o pide algo…"
              aria-label="Tu mensaje"
              // 16 px en el celular: con menos, el iPhone acerca la pantalla al escribir.
              className="max-h-[120px] min-h-[42px] flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            />
            <Button type="submit" size="icon" disabled={(!borrador.trim() && !fotos.length) || espera || sinTraer || haciendo || subiendo} aria-label="Enviar" className="h-10 w-10 shrink-0 rounded-xl bg-[#FFD21E] text-[#111111] hover:bg-[#FFD21E]/85">
              <ArrowUp className="h-5 w-5" />
            </Button>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">Usa IA y puede equivocarse. Nada cambia hasta que lo confirmes.</p>
        </form>
        </>}
      </section>}
    </>
  );
}
