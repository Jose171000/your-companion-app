import { useCallback, useEffect, useState } from "react";
import { EstadoDelBorrado, RevisionAntesDeEliminar } from "./RevisionAntesDeEliminar";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, AdminClient } from "@/lib/admin-api";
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
import { toast } from "sonner";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";

interface DeleteClientDialogProps {
  client: AdminClient | null;
  onClose: () => void;
}

export function DeleteClientDialog({ client, onClose }: DeleteClientDialogProps) {
  const queryClient = useQueryClient();
  const [confirmText, setConfirmText] = useState("");
  const [revision, setRevision] = useState<EstadoDelBorrado>({ listo: false, dejarPublicaciones: false });
  const alRevisar = useCallback((e: EstadoDelBorrado) => setRevision(e), []);

  useEffect(() => {
    setConfirmText("");
    setRevision({ listo: false, dejarPublicaciones: false });
  }, [client]);

  const deleteMutation = useMutation({
    mutationFn: () => adminApi.deleteClient(client!.id, revision.dejarPublicaciones),
    onSuccess: (res) => {
      if (res.error) return toast.error(res.error);
      toast.success(res.data?.message ?? "Cuenta eliminada");
      queryClient.invalidateQueries({ queryKey: ["admin-clients"] });
      queryClient.invalidateQueries({ queryKey: ["admin-finance"] });
      queryClient.invalidateQueries({ queryKey: ["solicitudes-de-eliminacion"] });
      onClose();
    },
    onError: () => toast.error("Error al eliminar la cuenta"),
  });

  // Con datos asociados exigimos escribir el correo: evita borrados por error
  const requiresTyping = true;
  const canDelete =
    !deleteMutation.isPending &&
    revision.listo &&
    (!requiresTyping || confirmText.trim().toLowerCase() === client?.email.toLowerCase());

  return (
    <Dialog open={client !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="w-5 h-5" />
            Eliminar cuenta
          </DialogTitle>
          <DialogDescription>
            Vas a eliminar a{" "}
            <span className="font-semibold text-foreground">
              {client?.profile?.businessName || `${client?.name} ${client?.lastName}`}
            </span>{" "}
            ({client?.email}). Esta acción no se puede deshacer.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Se borran sus tiendas con productos, fotos, ventas y canales, y los datos de la persona. Los pagos se conservan sin cuenta.
            Lo que haya creado en tiendas de otros pasa al dueño de cada una.
          </p>
          {client && (
            <div className="p-3 rounded-xl border border-destructive/30 bg-destructive/5">
              <RevisionAntesDeEliminar objetivo={{ tipo: "cuenta", id: client.id }} onEstado={alRevisar} />
            </div>
          )}

          {requiresTyping && (
            <div className="space-y-2">
              <Label>
                Para confirmar, escribe <span className="font-mono text-xs">{client?.email}</span>
              </Label>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={client?.email}
                autoComplete="off"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={() => deleteMutation.mutate()}
            disabled={!canDelete}
          >
            {deleteMutation.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4 mr-2" />
            )}
            Eliminar definitivamente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
