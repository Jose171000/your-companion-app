import { Loader2 } from "lucide-react";
import { CaraDeSynkrito } from "@/components/synkrito/Synkrito";
import { plural, type LoteDeMejoras, type ResumenDeOptimizacion } from "@/lib/mejoras-logic";

/** «Mejorar con IA»: lo que Synkrito puede hacer con lo seleccionado. Solo para quien puede editar productos. */
export function PanelDeIa({ seleccionados, resumen, lote, onCombo, onFechas, onFotos, onMejorar, onVerPropuestas }: {
  seleccionados: number; resumen?: ResumenDeOptimizacion; lote?: LoteDeMejoras;
  onCombo: () => void; onFechas: () => void; onFotos: () => void; onMejorar: () => void; onVerPropuestas: () => void;
}) {
  const preparando = !!lote && !lote.terminado;
  const listas = lote?.items.filter((i) => i.estado === "propuesta").length ?? 0;
  const porMejorar = resumen?.porMejorar ?? 0;
  const acciones = [
    { titulo: "Combos y packs", detalle: "Junta productos y crea su portada", pide: "Elige los productos", hacer: onCombo },
    { titulo: "Fechas comerciales", detalle: "Cyber, Black Friday, Navidad, San Valentín…", pide: "Elige 1 o más", hacer: onFechas },
    { titulo: "Fotos con IA", detalle: "Fondo blanco, detalle y varias tomas", pide: "Elige 1 producto", hacer: onFotos },
    {
      titulo: "Mejorar fichas", detalle: "Títulos, descripciones y datos que faltan",
      pide: preparando ? `Preparando ${lote!.terminados} de ${lote!.total}` : listas ? `Revisar ${plural(listas, "propuesta", "propuestas")}` : porMejorar ? `${plural(porMejorar, "ficha", "fichas")} por mejorar` : "Todas completas",
      hacer: preparando || listas ? onVerPropuestas : onMejorar, cargando: preparando,
    },
  ];
  return (
    <section aria-label="Mejorar con IA" className="space-y-3 rounded-2xl bg-[#111111] p-4 text-white dark:bg-[#1A1A1A] sm:px-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <CaraDeSynkrito className="h-11 w-11" />
        <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:basis-0">
          <h2 className="text-base font-bold leading-tight">Mejorar con IA</h2>
          <p className="text-xs text-white/75 sm:text-[13px]">Marca productos de tu catálogo y elige qué hace Synkrito con ellos.</p>
        </div>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-[#FFD21E]">
          {seleccionados ? plural(seleccionados, "seleccionado", "seleccionados") : resumen?.promedio != null ? `Fichas completas al ${resumen.promedio}%` : "Nada seleccionado"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {acciones.map((a) => (
          <button key={a.titulo} type="button" onClick={a.hacer} className="flex min-w-0 flex-col gap-1 rounded-xl border border-white/15 bg-white/5 p-3 text-left transition-colors hover:border-[#FFD21E]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD21E]">
            <span className="text-sm font-bold leading-tight">{a.titulo}</span>
            <span className="hidden text-xs leading-snug text-white/75 sm:block">{a.detalle}</span>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FFD21E]">{a.cargando && <Loader2 className="h-3 w-3 animate-spin" />}{a.pide}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
