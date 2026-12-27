import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { agregar, hexDe } from "@/lib/linea-logic";
import { cn } from "@/lib/utils";

/** Un color: con el selector o escribiendo su código. Vacío = se usa el de cada diseño. */
export function CampoDeColor({ nombre, uso, valor, puedeEditar, onChange }: { nombre: string; uso: string; valor: string | null; puedeEditar: boolean; onChange: (v: string | null) => void }) {
  const [texto, setTexto] = useState(valor ?? "");
  useEffect(() => setTexto(valor ?? ""), [valor]);
  const cerrar = () => {
    const hex = hexDe(texto);
    if (!texto.trim()) onChange(null); else if (hex) { onChange(hex); setTexto(hex); } else setTexto(valor ?? "");
  };
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className={cn("relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border focus-within:ring-2 focus-within:ring-ring dark:border-white/20", !valor && "border-dashed")} style={{ background: valor ?? undefined }}>
        <input type="color" aria-label={`Elegir color ${nombre.toLowerCase()}`} disabled={!puedeEditar} value={valor ?? "#ffffff"} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{nombre}</p>
        <p className="truncate text-xs text-muted-foreground">{uso}</p>
      </div>
      <Input aria-label={`Código del color ${nombre.toLowerCase()}`} placeholder="Sin elegir" disabled={!puedeEditar} value={texto} maxLength={7} onChange={(e) => setTexto(e.target.value)} onBlur={cerrar} onKeyDown={(e) => e.key === "Enter" && cerrar()} className="h-9 w-28 shrink-0 font-mono text-xs" />
    </div>
  );
}

function Agregar({ lista, max, largo, ejemplo, titulo, onChange }: { titulo: string; lista: string[]; max: number; largo: number; ejemplo: string; onChange: (l: string[]) => void }) {
  const [texto, setTexto] = useState("");
  if (lista.length >= max) return <p className="text-xs text-muted-foreground">Llegaste al máximo de {max}.</p>;
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!texto.trim()) return; onChange(agregar(lista, texto, max)); setTexto(""); }}>
      <Input aria-label={`Agregar a «${titulo}»`} placeholder={`Ej.: ${ejemplo}`} value={texto} maxLength={largo} onChange={(e) => setTexto(e.target.value)} className="h-9 min-w-0" />
      <Button type="submit" size="icon" variant="outline" aria-label="Agregar" title="Agregar" className="h-9 w-9 shrink-0" disabled={!texto.trim()}><Plus className="h-4 w-4" /></Button>
    </form>
  );
}

interface ListaProps { titulo: string; detalle?: string; lista: string[]; max: number; largo: number; ejemplo: string; puedeEditar: boolean; onChange: (l: string[]) => void }

/** Una lista de textos cortos, como etiquetas o en renglones. */
export function ListaDeTextos({ titulo, detalle, lista, max, largo, ejemplo, puedeEditar, onChange, enRenglones }: ListaProps & { enRenglones?: boolean }) {
  return (
    <div className="min-w-0 space-y-2">
      <div><h3 className="text-sm font-medium">{titulo}</h3>{detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}</div>
      {lista.length > 0 && (
        <ul className={enRenglones ? "space-y-1.5" : "flex flex-wrap gap-2"}>
          {lista.map((t) => (
            <li key={t} className={cn("flex min-w-0 max-w-full items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1.5 text-sm text-secondary-foreground", enRenglones && "justify-between")}>
              <span className="min-w-0 break-words">{t}</span>
              {puedeEditar && <button type="button" aria-label={`Quitar «${t}»`} onClick={() => onChange(lista.filter((x) => x !== t))} className="shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>}
            </li>
          ))}
        </ul>
      )}
      {puedeEditar ? <Agregar lista={lista} max={max} largo={largo} ejemplo={ejemplo} titulo={titulo} onChange={onChange} /> : !lista.length && <p className="text-sm text-muted-foreground">Nada todavía</p>}
    </div>
  );
}
