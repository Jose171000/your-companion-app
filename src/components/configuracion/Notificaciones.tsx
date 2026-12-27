import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { cuentaApi, type EstadoDeCanal, type Preferencia } from "@/lib/cuenta-api";
import { TEXTO_DE_TEMA, type Canal, type Tema } from "@/lib/cuenta-logic";
import { datosDe } from "@/lib/linea-api";
import { Panel } from "./Panel";

const CANALES: { id: Canal; nombre: string }[] = [{ id: "campana", nombre: "Campana" }, { id: "correo", nombre: "Correo" }];

export function Notificaciones({ preferencias, alCambiar }: { preferencias: Preferencia[]; alCambiar: (p: Preferencia[]) => void }) {
  const cambiar = useMutation({
    mutationFn: async (x: { tema: Tema; canal: Canal; activo: boolean }) => datosDe(await cuentaApi.preferencia(x.tema, x.canal, x.activo)),
    onSuccess: alCambiar,
    onError: (e: Error) => { toast.error(e.message); },
  });
  // Mientras se guarda, el interruptor ya se ve en su nueva posición.
  const enCurso = cambiar.isPending ? cambiar.variables : null;

  const interruptor = (tema: Tema, canal: Canal, e: EstadoDeCanal) => {
    if (e.modo === "no") return <span className="text-xs text-muted-foreground">No aplica</span>;
    if (e.modo === "fijo") return <span className="text-xs text-muted-foreground">Siempre</span>;
    const activo = enCurso?.tema === tema && enCurso.canal === canal ? enCurso.activo : e.activo;
    return <Switch checked={activo} disabled={cambiar.isPending} onCheckedChange={(v) => cambiar.mutate({ tema, canal, activo: v })} aria-label={`${TEXTO_DE_TEMA[tema].titulo}: ${canal}`} />;
  };

  return (
    <Panel titulo="Qué notificaciones recibo" detalle="Solo cambia lo que recibes tú, no lo de tu equipo. Los errores de publicación y los avisos importantes de Synkro llegan siempre.">
      <div>
        <div className="hidden grid-cols-[minmax(0,1fr)_6rem_6rem] gap-3 pb-2 text-xs font-medium text-muted-foreground sm:grid" aria-hidden>
          <span />{CANALES.map((c) => <span key={c.id} className="text-center">{c.nombre}</span>)}
        </div>
        {preferencias.map((p) => (
          <div key={p.tema} className="grid grid-cols-2 gap-3 border-t border-border py-4 sm:grid-cols-[minmax(0,1fr)_6rem_6rem] sm:items-center dark:border-white/10">
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <p className="text-sm font-semibold">{TEXTO_DE_TEMA[p.tema].titulo}</p>
              <p className="text-xs text-muted-foreground">{TEXTO_DE_TEMA[p.tema].detalle}</p>
            </div>
            {CANALES.map((c) => (
              <div key={c.id} className="flex min-h-[28px] items-center gap-2 sm:justify-center">
                <span className="text-xs text-muted-foreground sm:hidden">{c.nombre}</span>{interruptor(p.tema, c.id, p[c.id])}
              </div>
            ))}
          </div>
        ))}
      </div>
    </Panel>
  );
}
