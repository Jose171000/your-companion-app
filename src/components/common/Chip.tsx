import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export type Tono = "rojo" | "ambar" | "azul" | "gris" | "verde" | "amarillo";

/** Los colores de estado de la app, en claro y en oscuro. */
export const TONOS: Record<Tono, string> = {
  rojo: "bg-[#FBE3DF] text-[#A3261A] dark:bg-red-500/15 dark:text-red-300",
  ambar: "bg-[#FDEBC8] text-[#8A4B06] dark:bg-amber-500/15 dark:text-amber-300",
  azul: "bg-[#EEF2FF] text-[#2F4BB3] dark:bg-blue-500/15 dark:text-blue-300",
  gris: "bg-[#F0EEE8] text-[#5F5E58] dark:bg-white/10 dark:text-white/70",
  verde: "bg-[#E3F3EA] text-[#1A6B43] dark:bg-emerald-500/15 dark:text-emerald-300",
  amarillo: "bg-[#FFF3C4] text-[#5A4500] dark:bg-[#FCCB34]/15 dark:text-[#FCCB34]",
};

export function Chip({ tono = "gris", className, ...props }: { tono?: Tono } & React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold", TONOS[tono], className)} {...props} />;
}

const ELEGIDA = "border-[#111111] bg-[#111111] text-white dark:border-white dark:bg-white dark:text-[#111111]";
const base = "shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors";
const libre = "border-border bg-card text-foreground hover:border-[#111111]/40 dark:border-white/15 dark:hover:border-white/40";

/** Un filtro o periodo en forma de píldora: el elegido va en negro. */
export const Pildora = forwardRef<HTMLButtonElement, { activa: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>>(({ activa, className, ...props }, ref) => (
  <button ref={ref} type="button" aria-pressed={activa} className={cn(base, "inline-flex h-9 items-center gap-1.5", activa ? ELEGIDA : libre, className)} {...props} />
));
Pildora.displayName = "Pildora";

/** Lo mismo para las pestañas (`TabsList` y `TabsTrigger`). */
export const PESTANAS = "h-auto gap-2 rounded-none bg-transparent p-0";
export const PESTANA = cn(base, "h-9", libre, "data-[state=active]:border-[#111111] data-[state=active]:bg-[#111111] data-[state=active]:text-white data-[state=active]:shadow-none dark:data-[state=active]:border-white dark:data-[state=active]:bg-white dark:data-[state=active]:text-[#111111]");

/** Pestañas subrayadas, en una fila que se desliza si no caben: para las secciones de una pantalla que además tiene filtros en píldora. */
export const PESTANAS_EN_LINEA = "h-auto min-w-0 flex-1 justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0 sin-barra";
export const PESTANA_EN_LINEA = "h-11 shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-3 text-sm font-medium text-muted-foreground shadow-none hover:text-foreground focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=active]:border-[#FCCB34] data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none sm:px-4";

/** Un interruptor de pocas opciones dentro de una tarjeta. */
export function Opciones<T extends string>({ valor, opciones, onChange, etiqueta }: { valor: T; opciones: readonly { id: T; label: string }[]; onChange: (v: T) => void; etiqueta: string }) {
  return (
    <div className="flex max-w-full flex-wrap gap-1" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => onChange(o.id)}
          className={cn("rounded-full px-3 py-1.5 text-xs transition-colors", valor === o.id ? cn("font-semibold", TONOS.amarillo) : "text-muted-foreground hover:text-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
