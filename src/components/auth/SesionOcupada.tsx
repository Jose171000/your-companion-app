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
          Por seguridad, cada cuenta se usa desde un solo dispositivo a la vez. Cuando se cierre o quede inactiva la otra sesión, podrás continuar aquí.
        </p>
        <p className="text-sm text-muted-foreground">
          Si eres parte del equipo, pide a quien administra la tienda que te cree tu propio usuario con tu rol.
        </p>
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
