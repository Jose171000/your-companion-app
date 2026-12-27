import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cuentaApi } from "@/lib/cuenta-api";
import { problemaDeClave } from "@/lib/cuenta-logic";
import { datosDe } from "@/lib/linea-api";
import { Panel } from "./Panel";

const cerradas = (n: number) => (n === 0 ? "" : n === 1 ? " Cerramos tu otra sesión." : ` Cerramos tus otras ${n} sesiones.`);

function Clave({ id, titulo, ayuda, valor, nueva, onChange }: { id: string; titulo: string; ayuda?: string; valor: string; nueva?: boolean; onChange: (v: string) => void }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="max-w-md space-y-1.5">
      <Label htmlFor={id}>{titulo}</Label>
      <div className="relative">
        <Input id={id} type={ver ? "text" : "password"} value={valor} onChange={(e) => onChange(e.target.value)} autoComplete={nueva ? "new-password" : "current-password"} maxLength={72} className="h-11 pr-11" aria-describedby={ayuda ? `${id}-ayuda` : undefined} />
        <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground">
          {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {ayuda && <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

export function Seguridad() {
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [problema, setProblema] = useState<string | null>(null);

  const cambiar = useMutation({
    mutationFn: async () => datosDe(await cuentaApi.cambiarClave(actual, nueva)),
    onSuccess: (r) => { setActual(""); setNueva(""); setRepetida(""); toast.success(`Contraseña actualizada.${cerradas(r.sesionesCerradas ?? 0)}`); },
    onError: (e: Error) => setProblema(e.message),
  });
  const cerrar = useMutation({
    mutationFn: async () => datosDe(await cuentaApi.cerrarOtras()),
    onSuccess: (r) => { toast.success(r.cerradas ? `Listo.${cerradas(r.cerradas)}` : "No tenías otras sesiones abiertas."); },
    onError: (e: Error) => { toast.error(e.message); },
  });
  const poner = (f: (v: string) => void) => (v: string) => { f(v); setProblema(null); };

  return (
    <div className="space-y-4">
      <Panel titulo="Cambiar contraseña" detalle="Al cambiarla se cierra tu sesión en los demás equipos.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const p = problemaDeClave(actual, nueva, repetida); setProblema(p); if (!p) cambiar.mutate(); }}>
          <Clave id="clave-actual" titulo="Contraseña actual" valor={actual} onChange={poner(setActual)} />
          <Clave id="clave-nueva" titulo="Nueva contraseña" ayuda="Mínimo 8 caracteres, con un número." nueva valor={nueva} onChange={poner(setNueva)} />
          <Clave id="clave-repetida" titulo="Repite la nueva contraseña" nueva valor={repetida} onChange={poner(setRepetida)} />
          {problema && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{problema}</p>}
          <Button type="submit" disabled={cambiar.isPending || !actual || !nueva || !repetida} className="bg-[#FFD21E] font-semibold text-[#111111] hover:bg-[#F5C400]">
            {cambiar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Actualizar contraseña
          </Button>
        </form>
      </Panel>
      <Panel titulo="Sesiones abiertas" detalle="Si entraste desde un equipo que ya no usas o no reconoces, ciérralo desde aquí. Los otros equipos salen en 15 minutos como máximo.">
        <Button variant="outline" disabled={cerrar.isPending} onClick={() => cerrar.mutate()}>
          {cerrar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Cerrar las demás sesiones
        </Button>
      </Panel>
    </div>
  );
}
