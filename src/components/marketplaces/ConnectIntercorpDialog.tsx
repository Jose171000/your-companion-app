import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { syncApi } from "@/lib/sync-api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KeyRound, Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Intercorp Retail (Plaza Vea, Oechsle, Promart…) no tiene API: Synkro entra al Seller Center con el correo y la contraseña de
 * un usuario de la cuenta. Se comprueban antes de guardarse; la contraseña queda cifrada y no vuelve al navegador. Por ahora
 * Synkro solo LEE productos y pedidos.
 */
export function ConnectIntercorpDialog({ open, onOpenChange }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [label, setLabel] = useState("");
  const queryClient = useQueryClient();

  const reset = () => {
    setEmail("");
    setPassword("");
    setLabel("");
  };

  const connect = useMutation({
    mutationFn: () => syncApi.connectIntercorp(email.trim(), password, label),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Intercorp conectado: ${res.data?.nickname ?? ""}`);
      queryClient.invalidateQueries({ queryKey: ["sync-connections"] });
      reset();
      onOpenChange(false);
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const listo = /\S+@\S+\.\S+/.test(email.trim()) && password.length > 0;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-4 h-4" />
            Conectar Intercorp Retail
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                Plaza Vea, Oechsle, Promart y las demás tiendas de Intercorp se manejan desde su Seller Center, que no tiene
                API. Synkro entra con un usuario de tu cuenta:
              </p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Recomendado: en el Seller Center crea un usuario solo para Synkro (así, si cambias tu contraseña, la conexión
                  no se corta).
                </li>
                <li>Escribe aquí su correo y su contraseña.</li>
              </ol>
              <p className="text-xs">
                La contraseña se guarda cifrada y nunca se muestra. Por ahora Synkro solo lee tus productos y tus pedidos: no
                envía stock ni precio a Intercorp. Los usuarios que entran con Office 365 no sirven.
              </p>
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="intercorp-email">Correo</Label>
            <Input
              id="intercorp-email"
              type="email"
              autoComplete="off"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="intercorp-password">Contraseña</Label>
            <Input
              id="intercorp-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && listo && !connect.isPending) connect.mutate();
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="intercorp-label">Nombre de la cuenta (opcional)</Label>
            <Input
              id="intercorp-label"
              autoComplete="off"
              maxLength={60}
              placeholder="Ej. Intercorp"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={connect.isPending}>
            Cancelar
          </Button>
          <Button onClick={() => connect.mutate()} disabled={!listo || connect.isPending}>
            {connect.isPending && <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />}
            {connect.isPending ? "Comprobando…" : "Conectar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
