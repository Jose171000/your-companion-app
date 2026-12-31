import { useRef, useState } from "react";
import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ACEPTAR_LOGOS, problemaDelLogo, type Logo } from "@/lib/linea-logic";
import { cn } from "@/lib/utils";

interface Acciones { puedeEditar: boolean; ocupado: string | null; onSubir: (archivo: File, uso: Logo["uso"], nombre?: string) => void; onQuitar: (l: Logo) => void }

function useElegir(alElegir: (f: File) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const campo = (
    <input ref={ref} type="file" accept={ACEPTAR_LOGOS} className="hidden" onChange={(e) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      const problema = problemaDelLogo(f);
      if (problema) toast.error(problema); else alElegir(f);
    }} />
  );
  return { campo, abrir: () => ref.current?.click() };
}

function Cuadro({ uso, titulo, detalle, logo, puedeEditar, ocupado, onSubir, onQuitar }: Acciones & { uso: "principal" | "blanco"; titulo: string; detalle: string; logo?: Logo }) {
  const { campo, abrir } = useElegir((f) => onSubir(f, uso));
  const subiendo = ocupado === uso;
  return (
    <div className="min-w-0 space-y-2">
      {campo}
      <button type="button" disabled={!puedeEditar || !!ocupado} onClick={abrir} aria-label={`${logo ? "Cambiar" : "Subir"} ${titulo.toLowerCase()}`}
        className={cn("flex h-28 w-full items-center justify-center rounded-xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
          uso === "blanco" ? "bg-[#111111] text-neutral-400" : "bg-white text-neutral-500", logo ? "border-border dark:border-white/10" : "border-dashed border-neutral-400")}>
        {subiendo ? <Loader2 className="h-5 w-5 animate-spin" /> : logo ? <img src={logo.url} alt={titulo} className="max-h-full max-w-full object-contain" />
          : <span className="flex flex-col items-center gap-1 text-xs"><ImagePlus className="h-5 w-5" />{puedeEditar ? "Subir" : "Sin logo"}</span>}
      </button>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0"><span className="block text-sm font-medium">{titulo}</span><span className="block text-xs text-muted-foreground">{detalle}</span></p>
        {logo && puedeEditar && <Button type="button" size="sm" variant="ghost" className="h-7 shrink-0 px-2 text-xs" disabled={!!ocupado} onClick={() => onQuitar(logo)}>Quitar</Button>}
      </div>
    </div>
  );
}

function NuevaCategoria({ ocupado, onSubir, onCerrar }: Pick<Acciones, "ocupado" | "onSubir"> & { onCerrar: () => void }) {
  const [nombre, setNombre] = useState("");
  const { campo, abrir } = useElegir((f) => { onSubir(f, "categoria", nombre.trim()); onCerrar(); });
  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) abrir(); }}>
      {campo}
      <Input autoFocus aria-label="Nombre de la categoría" placeholder="Sandalias" maxLength={30} value={nombre} onChange={(e) => setNombre(e.target.value)} className="h-9 min-w-0 flex-1 basis-36" />
      <Button type="submit" size="sm" disabled={!nombre.trim() || !!ocupado}>Elegir logo</Button>
      <Button type="button" size="sm" variant="ghost" onClick={onCerrar}>Cancelar</Button>
    </form>
  );
}

/** Los logos se guardan al subirlos; no esperan al botón de guardar. */
export function Logos({ logos, ...a }: Acciones & { logos: Logo[] }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4">
        <Cuadro {...a} uso="principal" titulo="Logo principal" detalle="PNG o SVG con fondo transparente" logo={logos.find((l) => l.uso === "principal")} />
        <Cuadro {...a} uso="blanco" titulo="Logo en blanco" detalle="Opcional, para fondos oscuros" logo={logos.find((l) => l.uso === "blanco")} />
      </div>
      {logos.some((l) => l.uso !== "blanco" && !l.transparente) && <p className="text-xs text-muted-foreground">Algún logo trae su propio fondo: en las imágenes saldrá dentro de un recuadro blanco.</p>}
    </div>
  );
}

/** Para quien vende líneas con logo propio: en cada fecha comercial se elige cuál poner. */
export function LogosDeCategorias({ logos, ...a }: Acciones & { logos: Logo[] }) {
  const [nueva, setNueva] = useState(false);
  const categorias = logos.filter((l) => l.uso === "categoria");
  return (
      <div className="space-y-2">
        <div><h3 className="text-sm font-medium">Logos de categorías</h3><p className="text-xs text-muted-foreground">Si una línea de productos tiene su propio logo. Eliges cuál poner en cada fecha comercial.</p></div>
        <ul className="flex flex-wrap gap-2">
          {categorias.map((l) => (
            <li key={l.id} className="flex max-w-full items-center gap-2 rounded-lg border border-border py-1 pl-1 pr-2 text-sm dark:border-white/10">
              <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded bg-white p-0.5"><img src={l.url} alt="" className="max-h-full max-w-full object-contain" /></span>
              <span className="truncate">{l.nombre}</span>
              {a.puedeEditar && <button type="button" aria-label={`Quitar logo de ${l.nombre}`} disabled={!!a.ocupado} onClick={() => a.onQuitar(l)} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>}
            </li>
          ))}
          {a.puedeEditar && !nueva && <li><Button type="button" size="sm" variant="outline" className="h-10" disabled={!!a.ocupado} onClick={() => setNueva(true)}>{a.ocupado === "categoria" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}Categoría</Button></li>}
          {!a.puedeEditar && !categorias.length && <li className="text-sm text-muted-foreground">Ninguno</li>}
        </ul>
        {nueva && <NuevaCategoria ocupado={a.ocupado} onSubir={a.onSubir} onCerrar={() => setNueva(false)} />}
      </div>
  );
}
