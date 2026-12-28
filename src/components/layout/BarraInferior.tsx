import { Menu } from "lucide-react";
import type { Lugar } from "@/lib/menu";
import { cn } from "@/lib/utils";
import { ICONOS } from "./Sidebar";

/** Las pestañas de abajo en el celular. Su alto está en `--barra` (index.css), para que nada quede tapado. */
export function BarraInferior({ pestanas, actual, onIr, onMas }: {
  pestanas: { id: string; etiqueta: string; lugar: Lugar }[];
  actual: string | null;
  onIr: (l: Lugar) => void;
  onMas: () => void;
}) {
  const boton = (es: boolean) => cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    es ? "text-[#111111] dark:text-[#FCCB34]" : "text-[#6B6A63] dark:text-[#A1A1AA]");
  const icono = (es: boolean) => cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", es && "bg-[#FFF3C4] dark:bg-[#FCCB34]/20");
  const enOtra = !pestanas.some((p) => p.id === actual);
  return (
    <nav aria-label="Navegación" className="fixed inset-x-0 bottom-0 z-40 flex h-[var(--barra)] border-t border-border bg-white pb-[env(safe-area-inset-bottom)] dark:border-white/20 dark:bg-[#111111] md:hidden">
      {pestanas.map((p) => {
        const Icono = ICONOS[p.id];
        const es = p.id === actual;
        return (
          <button key={p.id} type="button" onClick={() => onIr(p.lugar)} aria-current={es ? "page" : undefined} className={boton(es)}>
            <span className={icono(es)}><Icono className="h-5 w-5" strokeWidth={1.8} /></span>
            <span className="max-w-full truncate px-1">{p.etiqueta}</span>
          </button>
        );
      })}
      <button type="button" onClick={onMas} aria-label="Más: abrir el menú" className={boton(enOtra)}>
        <span className={icono(enOtra)}><Menu className="h-5 w-5" strokeWidth={1.8} /></span>
        <span>Más</span>
      </button>
    </nav>
  );
}
