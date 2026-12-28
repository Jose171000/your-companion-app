import { Camera, CalendarHeart, Loader2, MoreHorizontal, PackagePlus, Rocket, Sparkles, Tag, Trash2, Wand2, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const boton = "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD21E] disabled:opacity-50";
/** En el celular solo cabe la acción principal: las demás están en «⋯». */
const soloAncho = "max-md:hidden";
const oscuro = "bg-white/10 text-white hover:bg-white/20";

/** Lo que se puede hacer con los productos marcados: acompaña abajo mientras se recorre el catálogo. Lo que no se pasa, no se ofrece. */
export function BarraDeSeleccion({ cuantos, onMejorar, onPublicar, publicar, onCombo, textoDeCombo, onFechas, onFotos, onGenerar, onDescuento, onEliminar, onQuitar }: {
  cuantos: number;
  onMejorar?: () => void;
  onPublicar?: () => void;
  publicar: { cargando: boolean; falta: boolean };
  onCombo?: () => void;
  textoDeCombo: string;
  onFechas: () => void;
  onFotos?: () => void;
  onGenerar: () => void;
  onDescuento?: () => void;
  onEliminar?: () => void;
  onQuitar: () => void;
}) {
  return (
    <div role="toolbar" aria-label="Acciones sobre la selección" className="sticky bottom-[calc(1rem+var(--barra))] z-30 flex max-w-full items-center gap-1.5 rounded-2xl bg-[#111111] p-2 text-white shadow-[0_10px_30px_rgba(17,17,17,.3)] dark:border dark:border-white/15 dark:bg-[#1F1F1F] w-fit md:mx-auto">
      <button type="button" onClick={onQuitar} aria-label="Quitar la selección" title="Quitar la selección" className={cn(boton, "px-2 hover:bg-white/10")}><X className="h-4 w-4" /></button>
      <span className="shrink-0 pr-1 text-sm font-semibold tabular-nums" aria-live="polite">{cuantos}<span className="hidden sm:inline"> {cuantos === 1 ? "seleccionado" : "seleccionados"}</span><span className="sr-only sm:hidden"> seleccionados</span></span>
      <div className="flex min-w-0 flex-wrap gap-1.5">
        {onMejorar && <button type="button" onClick={onMejorar} className={cn(boton, "bg-[#FFD21E] text-[#111111] hover:bg-[#FFD21E]/90")}><Wand2 className="h-3.5 w-3.5" /> Mejorar fichas</button>}
        {onPublicar && (
          <button type="button" disabled={!publicar.falta} onClick={onPublicar} className={cn(boton, oscuro, soloAncho)}
            title={publicar.cargando ? "Revisando en qué canales falta publicar…" : publicar.falta ? "Publica en los canales conectados donde aún no están" : "Ya están publicados en todos los canales conectados"}>
            {publicar.cargando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />} Publicar
          </button>
        )}
        {onCombo && <button type="button" onClick={onCombo} className={cn(boton, oscuro, soloAncho)}><PackagePlus className="h-3.5 w-3.5" /> {textoDeCombo}</button>}
        <button type="button" onClick={onFechas} className={cn(boton, oscuro, soloAncho)}><CalendarHeart className="h-3.5 w-3.5" /> Fecha comercial</button>
        {onFotos && <button type="button" onClick={onFotos} className={cn(boton, oscuro, soloAncho)}><Camera className="h-3.5 w-3.5" /> Fotos con IA</button>}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><button type="button" aria-label="Más acciones" className={cn(boton, oscuro, "px-2.5")}><MoreHorizontal className="h-4 w-4" /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-56">
          {onPublicar && <DropdownMenuItem className="md:hidden" disabled={!publicar.falta} onClick={onPublicar}><Rocket className="mr-2 h-4 w-4" />{publicar.falta || publicar.cargando ? "Publicar en canales" : "Ya están en todos los canales"}</DropdownMenuItem>}
          {onCombo && <DropdownMenuItem className="md:hidden" onClick={onCombo}><PackagePlus className="mr-2 h-4 w-4" />{textoDeCombo}</DropdownMenuItem>}
          <DropdownMenuItem className="md:hidden" onClick={onFechas}><CalendarHeart className="mr-2 h-4 w-4" />Fecha comercial</DropdownMenuItem>
          {onFotos && <DropdownMenuItem className="md:hidden" onClick={onFotos}><Camera className="mr-2 h-4 w-4" />Fotos con IA</DropdownMenuItem>}
          <DropdownMenuItem onClick={onGenerar}><Sparkles className="mr-2 h-4 w-4" />Generar con IA</DropdownMenuItem>
          {onDescuento && <DropdownMenuItem onClick={onDescuento}><Tag className="mr-2 h-4 w-4" />Descuento</DropdownMenuItem>}
          {onEliminar && <><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive focus:text-destructive" onClick={onEliminar}><Trash2 className="mr-2 h-4 w-4" />Eliminar</DropdownMenuItem></>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
