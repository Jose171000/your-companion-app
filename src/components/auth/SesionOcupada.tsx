import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { authApi } from "@/lib/api";
import { EVENTO_SESION_OCUPADA } from "@/lib/dispositivo";
import { Loader2, MonitorSmartphone } from "lucide-react";

/** Pantalla que tapa la app cuando la cuenta se está usando en otro dispositivo. Sin pedir volver a iniciar sesión. */
export function SesionOcupada() {
  const { logout } = useAuth();
  const [ocupada, setOcupada] = useState(false);
  const [revisando, setRevisando] = useState(false);

  const reintentar = useCallback(async () => {
    setRevisando(true);
    const libre = await authApi.latido();
    setRevisando(false);
    if (libre) setOcupada(false);
  }, []);

  useEffect(() => {
    const alOcupar = () => setOcupada(true);
    window.addEventListener(EVENTO_SESION_OCUPADA, alOcupar);
    return () => window.removeEventListener(EVENTO_SESION_OCUPADA, alOcupar);
  }, []);

  // Mientras está bloqueada, revisa sola cada medio minuto por si la otra sesión ya terminó.
  useEffect(() => {
    if (!ocupada) return;
    const t = window.setInterval(() => { void authApi.latido().then((libre) => { if (libre) setOcupada(false); }); }, 30_000);
    return () => window.clearInterval(t);
  }, [ocupada]);

  if (!ocupada) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 p-6 backdrop-blur-sm" role="alertdialog" aria-modal="true">
      <div className="w-full max-w-md space-y-4 rounded-xl border bg-card p-6 text-center shadow-lg">
        <MonitorSmartphone className="mx-auto h-10 w-10 text-primary" />
        <h2 className="text-lg font-semibold">Tu cuenta se está usando en otro dispositivo</h2>
        <p className="text-sm text-muted-foreground">
          Este usuario ya está en uso en otro dispositivo. Cada usuario se puede usar desde un solo dispositivo a la vez. Cuando la otra sesión se cierre o quede inactiva unos minutos, podrás continuar aquí.
        </p>
        <div className="rounded-lg bg-muted/60 p-3 text-left text-sm">
          <p className="font-medium">¿Varias personas usan esta cuenta?</p>
          <p className="mt-1 text-muted-foreground">
            Cada integrante de tu equipo debe tener su propio usuario. Para crearlos, entra desde el dispositivo donde la cuenta ya está abierta:
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Abre el selector de tiendas (arriba) y elige <span className="font-medium text-foreground">Administrar</span>.</li>
            <li>Ve a la pestaña <span className="font-medium text-foreground">Invitar</span>.</li>
            <li>Escribe el correo de la persona y elige su rol. Le llegará una invitación para crear su propio usuario.</li>
          </ol>
          <p className="mt-2 text-muted-foreground">Si no eres quien administra la tienda, pídeselo a esa persona.</p>
        </div>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          <Button onClick={reintentar} disabled={revisando}>
            {revisando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Ya se cerró la otra sesión, reintentar
          </Button>
          <Button variant="outline" onClick={() => { setOcupada(false); void logout(); }}>Cerrar sesión aquí</Button>
        </div>
      </div>
    </div>
  );
}
