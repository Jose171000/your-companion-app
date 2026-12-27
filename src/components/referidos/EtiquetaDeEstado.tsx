import { cn } from "@/lib/utils";
import { ESTADOS, EstadoDeReferido } from "@/lib/referidos-logic";

const TONO: Record<EstadoDeReferido, string> = {
  registrado: "bg-[#E4EAF5] text-[#23395D]",
  conversacion: "bg-[#FFF1B8] text-[#5C4700]",
  cerrado: "bg-[#E3F3EA] text-[#0F4D2E]",
  perdido: "bg-[#ECEAE4] text-[#55534C]",
};

export function EtiquetaDeEstado({ estado }: { estado: EstadoDeReferido }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", TONO[estado])}>{ESTADOS[estado]}</span>;
}
