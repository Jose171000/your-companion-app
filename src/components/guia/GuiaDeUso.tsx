import { useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { GUIAS, guiaDeSeccion, type Guia } from "@/lib/guias";
import { PasosDeGuia } from "./ComoFunciona";

/** El botón «Guía» de arriba: cómo se usa cada herramienta, abierta en la de la pantalla donde está la persona. */
export function GuiaDeUso({ seccion, ve, onIr }: { seccion: string; ve: (g: Guia) => boolean; onIr: (g: Guia) => void }) {
  const [abierta, setAbierta] = useState(false);
  const [cual, setCual] = useState("");
  const guias = GUIAS.filter(ve);
  if (!guias.length) return null;
  const abrir = () => { const id = guiaDeSeccion(seccion); setCual(guias.some((g) => g.id === id) ? id! : ""); setAbierta(true); };
  return (
    <>
      <Button variant="ghost" onClick={abrir} aria-label="Guía de uso" className="h-9 w-9 gap-1.5 rounded-full bg-[#F8F8F5] p-0 text-[#111111] hover:bg-[#EAEAEA] dark:bg-[#1A1A1A] dark:text-[#F8F8F5] dark:hover:bg-[#2A2A2A] md:h-10 md:w-auto md:px-3.5">
        <BookOpen className="h-4 w-4" /><span className="hidden md:inline">Guía</span>
      </Button>
      <Sheet open={abierta} onOpenChange={setAbierta}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader className="pr-6 text-left">
            <SheetTitle>Cómo se usa Synkro</SheetTitle>
            <SheetDescription>Toca una herramienta para ver sus pasos.</SheetDescription>
          </SheetHeader>
          <Accordion type="single" collapsible value={cual} onValueChange={setCual} className="mt-4">
            {guias.map((g) => (
              <AccordionItem key={g.id} value={g.id}>
                <AccordionTrigger className="gap-3 text-left hover:no-underline">
                  <span className="min-w-0"><span className="block text-base font-semibold">{g.titulo}</span><span className="block text-sm font-normal text-muted-foreground">{g.para}</span></span>
                </AccordionTrigger>
                <AccordionContent className="space-y-4">
                  <PasosDeGuia guia={g} />
                  <Button className="w-full gradient-primary" onClick={() => { setAbierta(false); onIr(g); }}>{g.donde.texto}<ArrowRight className="ml-2 h-4 w-4" /></Button>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </SheetContent>
      </Sheet>
    </>
  );
}
