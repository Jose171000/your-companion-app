import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** La foto de una persona o, si no tiene, sus iniciales. */
export function FotoDePersona({ foto, iniciales, className }: { foto?: string | null; iniciales: string; className?: string }) {
  return (
    <Avatar className={cn("h-10 w-10", className)}>
      {foto && <AvatarImage src={foto} alt="" className="object-cover" />}
      <AvatarFallback className="bg-[#FFF3C4] font-semibold text-[#111111]">{iniciales}</AvatarFallback>
    </Avatar>
  );
}
