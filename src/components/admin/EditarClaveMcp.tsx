import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, X } from "lucide-react";
import { adminApi, ClaveMcpAdmin, PermisosDePlataforma } from "@/lib/admin-api";
import { storesApi } from "@/lib/stores-api";
import { esDeAgencia, esDelicado } from "@/lib/mcp-permisos";
import type { Permiso } from "@/lib/store-permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const DIAS_TIENDA = [
  { valor: "igual", etiqueta: "Dejar como está" },
  { valor: "30", etiqueta: "30 días desde hoy" },
  { valor: "90", etiqueta: "90 días desde hoy" },
  { valor: "365", etiqueta: "1 año desde hoy" },
];
const DIAS_PLATAFORMA = [
  { valor: "igual", etiqueta: "Dejar como está" },
  { valor: "7", etiqueta: "7 días desde hoy" },
  { valor: "30", etiqueta: "30 días desde hoy" },
  { valor: "90", etiqueta: "90 días desde hoy (máximo)" },
];

/**
 * Edición de una clave o conexión activa por un superadmin: nombre, permisos, caducidad (claves de tienda y de plataforma) y
 * tiendas (conexiones de asistentes: se pueden quitar). Nunca le da más poder del que su dueño tiene hoy; no se puede ver ni
 * cambiar el valor de la clave.
 */
export function EditarClaveMcp({ clave, plataforma, titulo, alTerminar, alCancelar }: {
  clave: ClaveMcpAdmin;
  plataforma?: PermisosDePlataforma;
  titulo: (clave: string) => string;
  alTerminar: () => void;
  alCancelar: () => void;
}) {
  const esPlataforma = clave.kind === "platform";
  const esConexion = clave.kind === "user";
  const [nombre, setNombre] = useState(clave.name);
  const [permisos, setPermisos] = useState<Set<string>>(new Set(clave.permissions));
  const [dias, setDias] = useState("igual");
  const [tiendas, setTiendas] = useState<{ id: string; name: string | null }[]>(clave.stores ?? []);

  const disponiblesTienda = useQuery({ queryKey: ["mcp-permissions"], queryFn: () => storesApi.mcpPermissions(), staleTime: Infinity, enabled: !esPlataforma });
  const opciones: { clave: string; titulo: string }[] = esPlataforma
    ? (plataforma?.permissions ?? []).map((p) => ({ clave: p.clave, titulo: p.titulo }))
    : (disponiblesTienda.data?.data?.permissions ?? [])
        // Aprobar, borrar y la agencia los da el dueño de la conexión: aquí solo se le puede quitar.
        .filter((p) => !esDelicado(p) || (clave.permissions as string[]).includes(p))
        .map((p: Permiso) => ({ clave: p as string, titulo: titulo(p) }))
        .concat(clave.permissions.filter(esDeAgencia).map((p) => ({ clave: p, titulo: titulo(p) })));

  const guardar = useMutation({
    mutationFn: () => {
      const cuerpo: { name?: string; permissions?: string[]; expiresInDays?: number; storeIds?: string[] } = {};
      if (nombre.trim() !== clave.name) cuerpo.name = nombre.trim();
      if ([...permisos].sort().join() !== [...clave.permissions].sort().join()) cuerpo.permissions = [...permisos];
      if (!esConexion && dias !== "igual") cuerpo.expiresInDays = Number(dias);
      if (esConexion && tiendas.length !== (clave.stores?.length ?? 0)) cuerpo.storeIds = tiendas.map((t) => t.id);
      return adminApi.updateMcpKey(clave.id, cuerpo);
    },
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return; }
      toast.success("Cambios guardados");
      alTerminar();
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <div className="space-y-1.5">
        <Label htmlFor={`edit-nombre-${clave.id}`}>Nombre</Label>
        <Input id={`edit-nombre-${clave.id}`} value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} />
      </div>

      <div className="space-y-1">
        <Label>Permisos</Label>
        {opciones.map((p) => (
          <label key={p.clave} className="flex cursor-pointer items-center gap-2 rounded p-1 hover:bg-secondary/40">
            <Checkbox checked={permisos.has(p.clave)} onCheckedChange={(v) => setPermisos((previos) => { const s = new Set(previos); if (v === true) s.add(p.clave); else { s.delete(p.clave); if (p.clave === "agencia.ver") s.delete("agencia.cambiar"); } return s; })} />
            <span className="text-sm">{p.titulo}</span>
          </label>
        ))}
        <p className="text-xs text-muted-foreground">El servidor completa lo que cada permiso necesita. Aunque marques más, la clave nunca puede más de lo que su dueño tiene hoy en cada tienda.</p>
      </div>

      {esConexion && (
        <div className="space-y-1.5">
          <Label>Tiendas de la conexión</Label>
          <div className="flex flex-wrap gap-1.5">
            {tiendas.map((t) => (
              <Badge key={t.id} variant="secondary" className="gap-1 text-[11px] font-normal">
                {t.name ?? t.id.slice(0, 8)}
                {tiendas.length > 1 && (
                  <button type="button" aria-label={`Quitar ${t.name ?? "tienda"}`} className="rounded hover:text-destructive" onClick={() => setTiendas((previas) => previas.filter((x) => x.id !== t.id))}>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Aquí solo se pueden quitar. Para añadir una tienda, la persona lo hace desde su asistente o su cuenta.</p>
        </div>
      )}

      {!esConexion && (
        <div className="space-y-1.5">
          <Label>Caducidad</Label>
          <Select value={dias} onValueChange={setDias}>
            <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
            <SelectContent>{(esPlataforma ? DIAS_PLATAFORMA : DIAS_TIENDA).map((c) => <SelectItem key={c.valor} value={c.valor}>{c.etiqueta}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}

      <div className="flex gap-2">
        <Button size="sm" className="gap-1.5" disabled={guardar.isPending || nombre.trim().length < 2 || permisos.size === 0} onClick={() => guardar.mutate()}>
          {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Guardar
        </Button>
        <Button size="sm" variant="outline" onClick={alCancelar}>Cancelar</Button>
      </div>
    </div>
  );
}
