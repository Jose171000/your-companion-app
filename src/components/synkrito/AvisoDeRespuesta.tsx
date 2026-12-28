import { X } from "lucide-react";

export interface RespuestaSinLeer {
  titulo: string;
  /** El comienzo de la última respuesta. */
  texto: string;
  cuantas: number;
  /** Falso si cerró el globo: queda el número en el logo. */
  globo: boolean;
}

/** El globo sobre el logo cuando Synkrito responde con el chat cerrado. Se queda hasta que se abra o se cierre. */
export function AvisoDeRespuesta({ aviso, onAbrir, onCerrar }: { aviso?: RespuestaSinLeer; onAbrir: () => void; onCerrar: () => void }) {
  // La región existe siempre: así el lector de pantalla anuncia la respuesta cuando llega.
  return (
    <div role="status" className="fixed bottom-[calc(5rem+var(--barra))] right-4 z-40 md:bottom-24 md:right-6">
      {aviso?.globo && (
        <div className="relative w-[min(300px,calc(100vw-2rem))] rounded-2xl rounded-br-md border border-[#FFD21E] bg-background text-sm shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
          <button type="button" onClick={onAbrir} data-track="synkrito-respuesta-abrir" data-track-ignore className="block w-full rounded-2xl rounded-br-md p-3.5 pr-10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="block font-semibold">{aviso.titulo}</span>
            <span className="mt-0.5 line-clamp-4 block break-words text-muted-foreground">{aviso.texto}</span>
            <span className="mt-2 block text-xs font-semibold underline underline-offset-2">Ver respuesta</span>
          </button>
          <button type="button" onClick={onCerrar} aria-label="Cerrar el aviso" className="absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
