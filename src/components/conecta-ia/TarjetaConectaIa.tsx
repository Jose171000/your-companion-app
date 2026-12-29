import { useState } from "react";
import { ArrowRight, Plug, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { pedirDestino } from "@/lib/aviso-destino";
import { useConexionesDeIa } from "./useConexionesDeIa";

/** En el inicio, mientras la persona no tenga una IA conectada. Se puede cerrar: la sección sigue en el menú. */
export function TarjetaConectaIa() {
  const { user } = useAuth();
  const clave = `synkro:conecta-ia-cerrada:${user?.id ?? ""}`;
  const [cerrada, setCerrada] = useState(() => { try { return localStorage.getItem(clave) === "1"; } catch { return false; } });
  const { activas } = useConexionesDeIa();
  if (cerrada || !activas || activas.length) return null;

  const cerrar = () => {
    setCerrada(true);
    try { localStorage.setItem(clave, "1"); } catch { /* sin almacenamiento, vuelve a salir la próxima vez */ }
  };
  return (
    <section aria-label="Conecta tu IA" className="relative flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-[#FFD21E] p-4 pr-12 text-[#111111] md:p-5 md:pr-14">
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#FFD21E] max-sm:hidden"><Plug className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1 basis-56">
        <h3 className="text-base font-bold leading-tight md:text-lg">Maneja tu tienda desde Claude u otra IA</h3>
        <p className="mt-0.5 text-sm">Pregúntale qué vendiste o pídele que publique un producto, sin abrir Synkro.</p>
      </div>
      <button type="button" data-track="inicio-conecta-ia" onClick={() => pedirDestino({ seccion: "conecta-ia", partes: {} })}
        className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-sm font-bold text-white hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2 max-sm:w-full">
        Ver cómo conectarla <ArrowRight className="h-4 w-4" />
      </button>
      <button type="button" onClick={cerrar} aria-label="Cerrar este aviso" className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg hover:bg-black/10"><X className="h-4 w-4" /></button>
    </section>
  );
}
