import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FotoDePersona } from "@/components/common/FotoDePersona";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useFormDraft } from "@/contexts/FormDraftContext";
import { cuentaApi, prepararFoto, type MiCuenta } from "@/lib/cuenta-api";
import { cambiosDePerfil, erroresDePerfil, inicialesDe, type DatosDePerfil } from "@/lib/cuenta-logic";
import { datosDe } from "@/lib/linea-api";
import { Panel } from "./Panel";

const datosDeCuenta = (c: MiCuenta): DatosDePerfil => ({ nombre: c.nombre, apellido: c.apellido, celular: c.celular, ruc: c.empresa?.ruc ?? "", razonSocial: c.empresa?.razonSocial ?? "" });

export function MiPerfil({ cuenta, alCambiar }: { cuenta: MiCuenta; alCambiar: (c: MiCuenta) => void }) {
  const { refreshUser } = useAuth();
  const { setDirty } = useFormDraft();
  const queryClient = useQueryClient();
  const archivo = useRef<HTMLInputElement>(null);
  const antes = datosDeCuenta(cuenta);
  const [borrador, setBorrador] = useState<DatosDePerfil | null>(null);
  const [revisado, setRevisado] = useState(false);
  const ahora = borrador ?? antes;
  const cambios = cambiosDePerfil(antes, ahora);
  const errores = erroresDePerfil(antes, ahora);
  const hay = cambios.length > 0;
  useEffect(() => { setDirty("settings", hay); return () => setDirty("settings", false); }, [hay, setDirty]);

  /** El nombre y la foto también se ven arriba y en el equipo. */
  const refrescar = () => { void refreshUser(); queryClient.invalidateQueries({ queryKey: ["store-members"] }); };
  const alFallar = (e: Error) => { toast.error(e.message); };

  const guardar = useMutation({
    mutationFn: async () => {
      const v = (k: keyof DatosDePerfil) => (cambios.includes(k) ? ahora[k].trim() : undefined);
      return datosDe(await cuentaApi.guardar({ name: v("nombre"), lastName: v("apellido"), cellPhone: v("celular"), ruc: v("ruc"), businessName: v("razonSocial") }));
    },
    onSuccess: (c) => { alCambiar(c); setBorrador(null); setRevisado(false); refrescar(); toast.success("Perfil guardado"); },
    onError: alFallar,
  });
  const foto = useMutation({
    mutationFn: async (f: File | null) => (f ? datosDe(await cuentaApi.subirFoto(await prepararFoto(f))) : datosDe(await cuentaApi.quitarFoto())),
    onSuccess: (r) => { alCambiar({ ...cuenta, foto: r.foto }); refrescar(); toast.success(r.foto ? "Foto cambiada" : "Foto quitada"); },
    onError: alFallar,
  });

  const campo = (k: keyof DatosDePerfil, titulo: string, props: React.ComponentProps<typeof Input> = {}) => {
    const error = revisado ? errores[k] : undefined;
    return (
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor={`cuenta-${k}`}>{titulo}</Label>
        <Input
          id={`cuenta-${k}`} value={ahora[k]} className="h-11" aria-invalid={!!error} aria-describedby={error ? `cuenta-${k}-error` : undefined} {...props}
          onChange={(e) => { const { value } = e.target; setBorrador((b) => ({ ...(b ?? antes), [k]: value })); }}
        />
        {error && <p id={`cuenta-${k}-error`} className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>
    );
  };

  return (
    <Panel titulo="Mi perfil">
      <div className="flex flex-wrap items-center gap-4">
        <FotoDePersona foto={cuenta.foto} iniciales={inicialesDe(cuenta.nombre, cuenta.apellido)} className="h-16 w-16 text-xl" />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={foto.isPending} onClick={() => archivo.current?.click()}>
            {foto.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}{cuenta.foto ? "Cambiar foto" : "Subir foto"}
          </Button>
          {cuenta.foto && <Button type="button" variant="ghost" size="sm" disabled={foto.isPending} onClick={() => foto.mutate(null)}>Quitar</Button>}
        </div>
        <input ref={archivo} type="file" accept="image/*" className="hidden" aria-label="Elegir foto" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) foto.mutate(f); }} />
      </div>

      <form className="space-y-5" noValidate onSubmit={(e) => { e.preventDefault(); setRevisado(true); if (hay && !Object.keys(errores).length) guardar.mutate(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          {campo("nombre", "Nombre", { autoComplete: "given-name", maxLength: 80 })}
          {campo("apellido", "Apellido", { autoComplete: "family-name", maxLength: 80 })}
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="cuenta-correo">Correo</Label>
            <Input id="cuenta-correo" type="email" value={cuenta.correo} readOnly className="h-11 bg-muted text-muted-foreground" aria-describedby="cuenta-correo-ayuda" />
            <p id="cuenta-correo-ayuda" className="text-xs text-muted-foreground">Es con el que inicias sesión. Para cambiarlo, escríbele al equipo de Synkro.</p>
          </div>
          {campo("celular", "Celular", { type: "tel", autoComplete: "tel", placeholder: "+51 987 654 321", maxLength: 20 })}
          {cuenta.empresa && campo("ruc", "RUC", { inputMode: "numeric", placeholder: "11 dígitos", maxLength: 11 })}
          {cuenta.empresa && campo("razonSocial", "Razón social", { autoComplete: "organization", maxLength: 200 })}
        </div>
        {cuenta.empresa && <p className="text-xs text-muted-foreground">El RUC y la razón social son los que usamos para tus comprobantes de pago.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {hay && <Button type="button" variant="ghost" disabled={guardar.isPending} onClick={() => { setBorrador(null); setRevisado(false); }}>Descartar</Button>}
          <Button type="submit" disabled={!hay || guardar.isPending} className="min-w-[120px] bg-[#FFD21E] font-semibold text-[#111111] hover:bg-[#F5C400]">
            {guardar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Guardar
          </Button>
        </div>
      </form>
    </Panel>
  );
}
