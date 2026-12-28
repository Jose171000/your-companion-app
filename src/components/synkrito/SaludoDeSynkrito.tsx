import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { CALLADO_TRAS_CERRAR, motivoParaSaludar, saludoPara, VENTANA_DE_SALTOS } from "@/lib/synkrito-saludos";

const CLAVE = "synkrito_saludos";
/** Desde que la persona vuelve a moverse, cuánto se queda el globo si no lo toca. */
const VISIBLE_MS = 15_000;

interface Memoria { dia: string; veces: number; ultimo: number; calladoHasta: number }
const hoy = () => new Date().toLocaleDateString("sv");

/** Se recuerda en este navegador, para no saludar de más al recargar. */
function leer(): Memoria {
  let m: Partial<Memoria> = {};
  try { m = JSON.parse(localStorage.getItem(CLAVE) ?? "{}") ?? {}; } catch { /* sin memoria se empieza de cero */ }
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  return { dia: hoy(), veces: m.dia === hoy() ? num(m.veces) : 0, ultimo: num(m.ultimo), calladoHasta: num(m.calladoHasta) };
}
function guardar(cambio: Partial<Memoria>) {
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), ...cambio })); } catch { /* no es indispensable */ }
}

/** El globo con el que Synkrito ofrece ayuda sin que se lo pidan. */
export function SaludoDeSynkrito({ abierto, pantalla, onAbrir }: { abierto: boolean; pantalla: string; onAbrir: () => void }) {
  const { user } = useAuth();
  const [saludo, setSaludo] = useState<{ titulo: string; texto: string } | null>(null);
  const [encima, setEncima] = useState(false);
  const [volvio, setVolvio] = useState(false);
  const datos = useRef({ inicio: Date.now(), actividad: Date.now(), escritura: 0, saltos: [] as number[] });
  const actual = useRef({ abierto, pantalla, nombre: user?.name });
  actual.current = { abierto, pantalla, nombre: user?.name };

  const saltar = () => {
    const ahora = Date.now();
    datos.current.saltos = [...datos.current.saltos.filter((t) => ahora - t <= VENTANA_DE_SALTOS), ahora];
  };

  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    saltar();
  }, [pantalla]);

  useEffect(() => {
    if (!abierto) return;
    setSaludo(null);
    datos.current.saltos = [];
    // Ya está hablando con él: el siguiente saludo cuenta desde aquí.
    guardar({ ultimo: Date.now() });
  }, [abierto]);

  useEffect(() => {
    const moverse = () => { datos.current.actividad = Date.now(); setVolvio(true); };
    const escribir = () => { moverse(); datos.current.escritura = Date.now(); datos.current.saltos = []; };
    const tocar = (e: Event) => {
      const pestana = (e.target as Element | null)?.closest?.('[role="tab"]');
      if (pestana && pestana.getAttribute("aria-selected") !== "true") saltar();
      moverse();
    };
    // Al volver a la app se empieza de nuevo: el rato fuera no cuenta como estar quieto.
    const volver = () => { if (!document.hidden) { datos.current.inicio = Date.now(); datos.current.actividad = Date.now(); } };
    const pasivo = { passive: true, capture: true } as const;
    const oyentes: [string, (e: Event) => void][] = [["pointermove", moverse], ["wheel", moverse], ["touchmove", moverse], ["keydown", moverse], ["pointerdown", tocar], ["input", escribir], ["submit", escribir]];
    oyentes.forEach(([n, f]) => window.addEventListener(n, f, pasivo));
    document.addEventListener("visibilitychange", volver);

    const reloj = window.setInterval(() => {
      const m = leer();
      const d = datos.current;
      const motivo = motivoParaSaludar({
        ahora: Date.now(), inicio: d.inicio, ultimaActividad: d.actividad, ultimaEscritura: d.escritura, saltos: d.saltos,
        ultimoSaludo: m.ultimo, calladoHasta: m.calladoHasta, saludosDeHoy: m.veces,
        ocupado: actual.current.abierto || document.hidden || !!document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'),
      });
      if (!motivo) return;
      guardar({ veces: m.veces + 1, ultimo: Date.now() });
      d.saltos = [];
      setVolvio(motivo !== "quieto");
      setSaludo(saludoPara(motivo, actual.current.pantalla, actual.current.nombre));
    }, 3000);

    return () => {
      oyentes.forEach(([n, f]) => window.removeEventListener(n, f, pasivo));
      document.removeEventListener("visibilitychange", volver);
      window.clearInterval(reloj);
    };
  }, []);

  // A quien está quieto le espera hasta que vuelva; con el ratón o el foco encima, no se va.
  useEffect(() => {
    if (!saludo || !volvio || encima) return;
    const t = window.setTimeout(() => setSaludo(null), VISIBLE_MS);
    return () => window.clearTimeout(t);
  }, [saludo, volvio, encima]);

  const cerrar = () => {
    guardar({ calladoHasta: Date.now() + CALLADO_TRAS_CERRAR });
    setSaludo(null);
    setEncima(false);
  };

  // La región existe siempre: así el lector de pantalla anuncia el saludo cuando aparece.
  return (
    <div role="status" className="fixed bottom-[calc(5rem+var(--barra))] right-4 z-40 md:bottom-24 md:right-6">
      {saludo && !abierto && (
        <div
          onPointerEnter={() => setEncima(true)}
          onPointerLeave={() => setEncima(false)}
          onFocus={() => setEncima(true)}
          onBlur={() => setEncima(false)}
          className="relative w-[min(280px,calc(100vw-2rem))] rounded-2xl rounded-br-md border border-border bg-background text-sm shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
        >
          <button type="button" onClick={onAbrir} data-track="synkrito-saludo-abrir" className="block w-full rounded-2xl rounded-br-md p-3.5 pr-10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="block font-semibold">{saludo.titulo}</span>
            <span className="mt-0.5 block text-muted-foreground">{saludo.texto}</span>
            <span className="mt-2 block text-xs font-semibold underline underline-offset-2">Hablar con Synkrito</span>
          </button>
          <button type="button" onClick={cerrar} aria-label="Cerrar el saludo" data-track="synkrito-saludo-cerrar" className="absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
