import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Copy, ExternalLink, Eye, Loader2, MessageSquareQuote, PauseCircle, Plug, ShieldCheck, Unplug } from "lucide-react";
import { useStores } from "@/contexts/StoreContext";
import { API_BASE_URL } from "@/lib/api";
import { ASISTENTES, EJEMPLOS_DE_AGENCIA, ejemplosPara, type IdDeIa, loQueSeCopia, nombreDeConexion, recienConectadas } from "@/lib/conecta-ia-logic";
import { accesoALaAgencia } from "@/lib/mcp-permisos";
import { ClavesMcpDelDueno } from "@/components/stores/ClavesMcpTab";
import { MisConexionesMcp } from "@/components/stores/MisConexionesMcp";
import { cn } from "@/lib/utils";
import { useConexionesDeIa } from "./useConexionesDeIa";

const DIRECCION = `${API_BASE_URL}/api/v1/mcp`;
const tarjeta = "min-w-0 rounded-2xl border bg-card p-4 dark:border-white/10 md:p-5";

function BotonDeCopiar({ texto, etiqueta, className, onCopiado }: { texto: string; etiqueta: string; className?: string; onCopiado?: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
      onCopiado?.();
    } catch { toast.error("No se pudo copiar. Selecciona el texto y cópialo a mano."); }
  };
  return (
    <button type="button" onClick={copiar} data-track="conecta-ia-copiar" className={cn("flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-sm font-bold text-white hover:bg-black dark:bg-[#FFD21E] dark:text-[#111111] dark:hover:bg-[#FCCB34]", className)}>
      {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copiado ? "Copiado" : etiqueta}
    </button>
  );
}

function Ejemplo({ texto }: { texto: string }) {
  return (
    <li>
      <button type="button" data-track="conecta-ia-ejemplo" className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm hover:bg-secondary/60 dark:border-white/10"
        onClick={() => navigator.clipboard.writeText(texto).then(() => toast.success("Copiado: pégalo en tu IA"), () => toast.error("No se pudo copiar."))}>
        <MessageSquareQuote className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1">{texto}</span><Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

function Paso({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 border-t py-4 first:border-t-0 first:pt-0 last:pb-0 dark:border-white/10">
      <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-[#FFD21E] dark:bg-[#FFD21E] dark:text-[#111111]">{n}</span>
      <div className="min-w-0 flex-1 space-y-3">
        <h4 className="pt-0.5 text-base font-semibold leading-snug">{titulo}</h4>
        {children}
      </div>
    </li>
  );
}

function Guia({ esperando, onCopiado }: { esperando: boolean; onCopiado: () => void }) {
  const [cual, setCual] = useState<IdDeIa>("claude");
  const ia = ASISTENTES.find((a) => a.id === cual)!;
  const texto = loQueSeCopia(ia, DIRECCION);
  return (
    <ol>
      <Paso n={1} titulo="Elige tu IA">
        <div role="group" aria-label="Tu IA" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {ASISTENTES.map((a) => (
            <button key={a.id} type="button" aria-pressed={a.id === cual} onClick={() => setCual(a.id)}
              className={cn("min-h-11 rounded-xl border px-4 text-sm font-semibold transition-colors", a.id === cual ? "border-[#111111] bg-[#FFF3C4] text-[#111111] dark:border-[#FCCB34] dark:bg-[#FCCB34]/20 dark:text-[#FCCB34]" : "hover:bg-secondary/60 dark:border-white/15")}>
              {a.nombre}
            </button>
          ))}
        </div>
      </Paso>
      <Paso n={2} titulo={ia.comando ? "Copia este comando y úsalo" : `Copia esta dirección y pégala en ${ia.id === "otra" ? "tu IA" : ia.nombre}`}>
        <div className="flex flex-wrap gap-2">
          <span className="flex min-h-11 min-w-0 flex-1 basis-60 select-all items-center rounded-xl border bg-secondary/40 px-3.5 py-2 font-mono text-xs break-all dark:border-white/15 sm:text-sm">{texto}</span>
          <BotonDeCopiar texto={texto} etiqueta={ia.comando ? "Copiar comando" : "Copiar dirección"} onCopiado={onCopiado} className="max-sm:w-full" />
        </div>
        {ia.abrir && (
          <a href={ia.abrir.url} target="_blank" rel="noopener noreferrer" data-track="conecta-ia-abrir" className="flex min-h-11 w-fit items-center gap-2 rounded-xl border-2 border-[#111111] px-4 text-sm font-bold hover:bg-secondary/60 dark:border-white/40 max-sm:w-full max-sm:justify-center">
            {ia.abrir.texto} <ExternalLink className="h-4 w-4" />
          </a>
        )}
        <ul className="list-disc space-y-1.5 pl-5 text-sm">{ia.pasos.map((p) => <li key={p}>{p}</li>)}</ul>
        {ia.nota && <p className="text-xs text-muted-foreground">{ia.nota}</p>}
      </Paso>
      <Paso n={3} titulo="Dale permiso en Synkro">
        <p className="text-sm">Tu IA te traerá a una pantalla de Synkro. Elige qué tiendas puede ver y qué puede hacer, y pulsa «Permitir». Nunca le des tu contraseña: no la necesita.</p>
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          {esperando ? <><Loader2 className="h-4 w-4 shrink-0 animate-spin" /> Esperando tu conexión. Cuando quede lista, te avisamos aquí.</> : "Cuando quede lista, te avisamos aquí."}
        </p>
      </Paso>
    </ol>
  );
}

const SEGURIDAD = [
  { Icono: ShieldCheck, titulo: "Te pregunta antes de publicar", detalle: "Antes de publicar un producto o cambiar la ficha de uno publicado, te lo muestra en el chat y espera tu sí." },
  { Icono: Eye, titulo: "Precio y stock, como tú decidas", detalle: "En lo que ya está publicado, los cambios de precio, stock y descuento siguen tu interruptor «Revisar antes de enviar» (Canales › Revisión): encendido, esperan a que alguien los apruebe; apagado, salen directo." },
  { Icono: PauseCircle, titulo: "Aprobar y borrar viene apagado", detalle: "Lo enciendes tú, por separado, en cada asistente. Aun así te muestra antes lo que va a hacer y espera tu sí." },
  { Icono: Unplug, titulo: "La cortas cuando quieras", detalle: "Solo ve las tiendas que eliges y hace lo que tu rol permite. Quítala desde esta pantalla y pierde el acceso." },
];

/**
 * «Conecta tu IA»: cómo manejar Synkro desde Claude, ChatGPT u otro asistente (MCP). La conexión es de la persona y puede ver
 * varias tiendas; lo propio de la tienda activa (equipo, claves y registro) está al final y solo lo ve su dueño.
 */
export function ConectaTuIaModule({ visible }: { visible: boolean }) {
  const { activeStore, can } = useStores();
  const [copiado, setCopiado] = useState(false);
  const [otra, setOtra] = useState(false);
  const [avanzado, setAvanzado] = useState(false);
  const { activas, datos } = useConexionesDeIa(visible);

  const vistas = useRef<Set<string> | null>(null);
  const ids = activas?.map((c) => c.id).join();
  useEffect(() => {
    if (!activas) return;
    const nuevas = recienConectadas(vistas.current, activas);
    vistas.current = new Set([...(vistas.current ?? []), ...activas.map((c) => c.id)]);
    if (!nuevas.length) return;
    toast.success(`${nombreDeConexion(nuevas[0].name)} ya está conectado a Synkro`);
    setCopiado(false);
    setOtra(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Solo cuando cambia qué hay conectado, no en cada consulta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  const conectada = !!activas?.length;
  const cerrada = activeStore && datos?.stores.find((t) => t.id === activeStore.id)?.puedeConectar === false;
  const esSuperadmin = !!datos?.agencyPermissions?.length;
  const conAgencia = !!activas?.some((c) => accesoALaAgencia(c.permissions) !== "nada");
  const ejemplos = ejemplosPara((p) => !activeStore || can(p));

  return (
    <div className="space-y-5">
      <section aria-label="Conecta tu IA" className="flex items-center gap-6 rounded-[20px] bg-[#FFD21E] p-5 text-[#111111] md:p-7">
        <div className="min-w-0 flex-1 space-y-3">
          <h2 className="text-2xl font-bold leading-tight md:text-[34px]">{conectada ? "Tu IA ya maneja Synkro contigo" : "Maneja tu tienda desde Claude, ChatGPT u otra IA"}</h2>
          <p className="max-w-2xl text-[15px] leading-relaxed">
            {conectada
              ? "Abre tu asistente y escríbele como a una persona de tu equipo. Abajo tienes ideas para empezar."
              : "Synkro también funciona dentro del asistente que ya usas. Le escribes lo que necesitas y él lo consulta o lo hace en tu tienda. Se conecta una vez, en tres pasos."}
          </p>
          {conectada && (
            <p className="flex w-fit max-w-full items-center gap-2 rounded-full bg-[#111111] px-3.5 py-2 text-sm font-semibold text-white">
              <Check className="h-4 w-4 shrink-0 text-[#FFD21E]" /><span className="truncate">Conectado: {[...new Set(activas.map((c) => nombreDeConexion(c.name)))].join(", ")}</span>
            </p>
          )}
        </div>
        <img src="/synkrito.svg" alt="" className="hidden h-40 w-40 object-contain md:block" />
      </section>

      {cerrada && (
        <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          El dueño de «{activeStore.name}» todavía no permite que el equipo conecte su IA a esta tienda. Pídele que lo active en «Conecta tu IA» › «Equipo, claves y registro».
        </p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          {conectada && <div className={tarjeta}><MisConexionesMcp /></div>}
          <section aria-label="Cómo conectarla" className={tarjeta}>
            {conectada ? (
              <button type="button" aria-expanded={otra} onClick={() => setOtra(!otra)} className="flex min-h-11 w-full items-center gap-2 text-left text-lg font-semibold">
                <Plug className="h-5 w-5 shrink-0" /><span className="flex-1">Conectar otra IA</span><ChevronDown className={cn("h-4 w-4 transition-transform", otra && "rotate-180")} />
              </button>
            ) : <h3 className="text-lg font-semibold">Conéctala en 3 pasos</h3>}
            {(!conectada || otra) && <div className="pt-4"><Guia esperando={copiado} onCopiado={() => setCopiado(true)} /></div>}
          </section>
          <section aria-label="Tú tienes el control" className={tarjeta}>
            <h3 className="text-lg font-semibold">Tú tienes el control</h3>
            <ul>
              {SEGURIDAD.map(({ Icono, titulo, detalle }) => (
                <li key={titulo} className="flex gap-3 border-t py-3 first:border-t-0 last:pb-0 dark:border-white/10">
                  <Icono className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
                  <span><span className="block text-sm font-semibold">{titulo}</span><span className="block text-sm text-muted-foreground">{detalle}</span></span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          {ejemplos.length > 0 && (
            <section aria-label="Qué puedes pedirle" className={tarjeta}>
              <h3 className="text-lg font-semibold">Qué puedes pedirle</h3>
              <p className="text-sm text-muted-foreground">Toca una frase para copiarla y pégala en tu IA.</p>
              {ejemplos.map((g) => (
                <div key={g.titulo} className="pt-4">
                  <h4 className="pb-1.5 text-sm font-semibold">{g.titulo}</h4>
                  <ul className="space-y-1.5">
                    {g.ejemplos.map((e) => <Ejemplo key={e.texto} texto={e.texto} />)}
                  </ul>
                </div>
              ))}
              {esSuperadmin && (
                <div className="pt-4">
                  <h4 className="pb-1.5 text-sm font-semibold">{EJEMPLOS_DE_AGENCIA.titulo}</h4>
                  <p className="pb-2 text-xs text-muted-foreground">
                    {conAgencia ? "Solo tú y los demás superadmins pueden pedir esto." : conectada ? "Primero dale acceso a la agencia en «Mis asistentes conectados»." : "Al conectar tu IA, marca lo que puede hacer con tu agencia."}
                  </p>
                  <ul className="space-y-1.5">{EJEMPLOS_DE_AGENCIA.ejemplos.map((t) => <Ejemplo key={t} texto={t} />)}</ul>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {activeStore?.role === "owner" && (
        <section aria-label="Equipo, claves y registro" className={tarjeta}>
          <button type="button" aria-expanded={avanzado} onClick={() => setAvanzado(!avanzado)} className="flex min-h-11 w-full items-center gap-3 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">Equipo, claves y registro</span>
              <span className="block break-words text-sm text-muted-foreground">De «{activeStore.name}»: si tu equipo puede conectar su IA, claves manuales y lo que las IA han cambiado.</span>
            </span>
            <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", avanzado && "rotate-180")} />
          </button>
          {avanzado && <div className="pt-4"><ClavesMcpDelDueno key={activeStore.id} storeId={activeStore.id} soloAvanzado /></div>}
        </section>
      )}
    </div>
  );
}
