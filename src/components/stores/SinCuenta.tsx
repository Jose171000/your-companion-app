import { useState } from "react";
import { Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useStores } from "@/contexts/StoreContext";
import { CreateStoreDialog } from "./CreateStoreDialog";

/** Quien entra sin pertenecer a ninguna cuenta (por ejemplo, porque la suya se eliminó) lo ve aquí y crea una para seguir. */
export function SinCuenta() {
  const { user, logout } = useAuth();
  const { canCreateStores } = useStores();
  const [creando, setCreando] = useState(false);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-5">
        <div className="w-20 h-20 mx-auto rounded-2xl glass flex items-center justify-center border border-border">
          <Store className="w-10 h-10 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-bold">Tu usuario no pertenece a ninguna cuenta</h1>
        <p className="text-muted-foreground">
          {canCreateStores
            ? "Para usar la plataforma debes crear una."
            : "Pide al dueño de la cuenta que te invite, o escríbenos para crear la tuya."}
        </p>
        <p className="text-xs text-muted-foreground">Entraste como {user?.email}</p>
        <div className="flex justify-center gap-2">
          {canCreateStores && <Button className="gradient-primary" onClick={() => setCreando(true)}>Crear cuenta</Button>}
          <Button variant="outline" onClick={() => logout()}>Cerrar sesión</Button>
        </div>
      </div>
      <CreateStoreDialog open={creando} onOpenChange={setCreando} />
    </div>
  );
}
