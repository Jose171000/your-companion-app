import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Briefcase, CheckCircle2, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { dashboardApi, moneyIn, ProyectoDeTienda, StoreProjectDto } from "@/lib/dashboard-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { desglosarIgv, fechaCorta } from "./DashboardParts";

/** Fecha de hoy en Lima (UTC-5) como YYYY-MM-DD. */
const hoyEnLima = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

const dias = (n: number) => `${n} ${n === 1 ? "día hábil" : "días hábiles"}`;

const VERDE = "bg-green-500/10 text-green-500 border-green-500/30";
const AMBAR = "bg-amber-500/10 text-amber-500 border-amber-500/30";
const ROJO = "bg-destructive/10 text-destructive border-destructive/30";
const GRIS = "bg-secondary text-muted-foreground border-border";

/** Cómo va la entrega, en pocas palabras. */
export function etiquetaDeEntrega(p: ProyectoDeTienda): { texto: string; tono: string } {
  switch (p.entrega) {
    case "esperando_pago": return { texto: "Esperando pago", tono: GRIS };
    case "en_curso": return { texto: `Quedan ${dias(p.diasHabiles ?? 0)}`, tono: VERDE };
    case "por_vencer": return { texto: `Vence en ${dias(p.diasHabiles ?? 0)}`, tono: AMBAR };
    case "vence_hoy": return { texto: "Se entrega hoy", tono: AMBAR };
    case "atrasado": return { texto: p.diasHabiles ? `Atrasado ${dias(Math.abs(p.diasHabiles))}` : "Atrasado", tono: ROJO };
    default: return { texto: p.entregadoATiempo === false ? "Entregado con atraso" : "Entregado", tono: p.entregadoATiempo === false ? AMBAR : VERDE };
  }
}

const textoDeSaldo = (p: ProyectoDeTienda) =>
  p.saldo <= 0 ? "Pagado" : `Pagado ${moneyIn(p.pagado, p.moneda)} de ${moneyIn(p.total.total, p.moneda)} · falta ${moneyIn(p.saldo, p.moneda)}`;

/** Un proyecto en solo lectura: lo usa también el dueño de la tienda en su Dashboard. */
export function ResumenDeProyecto({ p, children }: { p: ProyectoDeTienda; children?: React.ReactNode }) {
  const e = etiquetaDeEntrega(p);
  return (
    <div className="rounded-xl border border-border p-3 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium break-words min-w-0">{p.nombre}</p>
        <Badge className={cn("text-[10px] shrink-0", e.tono)}>{e.texto}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {p.entrega === "entregado" && p.entregadoEl
          ? `Entregado el ${fechaCorta(p.entregadoEl)}`
          : p.fechaLimite
            ? `Entrega hasta el ${fechaCorta(p.fechaLimite)}`
            : `${dias(p.diasDePlazo)} desde el primer pago`}
      </p>
      <p className="text-xs">{textoDeSaldo(p)}</p>
      {children}
    </div>
  );
}

/** Los proyectos de pago único de un cliente, en su ficha (solo superadmin). */
export function ProyectosDelCliente({ clienteId, proyectos, moneda, igv }: { clienteId: string; proyectos: ProyectoDeTienda[]; moneda: string; igv: number }) {
  const [editando, setEditando] = useState<string | null>(null); // id del proyecto, o "nuevo"
  return (
    <div className="rounded-xl border border-border p-3 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium flex items-center gap-1.5"><Briefcase className="w-4 h-4" /> Proyectos de pago único</p>
        {editando !== "nuevo" && (
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setEditando("nuevo")}>
            <Plus className="w-3.5 h-3.5" /> Agregar proyecto
          </Button>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Van aparte del plan: un cliente mensual puede tener además un proyecto. El plazo corre en días hábiles (lunes a viernes, sin feriados de Perú) desde el primer pago.
      </p>
      {editando === "nuevo" && <FormularioDeProyecto clienteId={clienteId} moneda={moneda} igv={igv} onClose={() => setEditando(null)} />}
      {proyectos.length === 0 && editando !== "nuevo" && <p className="text-xs text-muted-foreground">Sin proyectos.</p>}
      {proyectos.map((p) =>
        editando === p.id ? (
          <FormularioDeProyecto key={p.id} clienteId={clienteId} proyecto={p} moneda={p.moneda} igv={igv} onClose={() => setEditando(null)} />
        ) : (
          <ResumenDeProyecto key={p.id} p={p}>
            <AccionesDeProyecto clienteId={clienteId} p={p} onEditar={() => setEditando(p.id)} />
          </ResumenDeProyecto>
        ),
      )}
    </div>
  );
}

function useRefrescar() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of ["dashboard-agency", "dashboard-client-detail", "dashboard-insights", "admin-finance"]) queryClient.invalidateQueries({ queryKey: [key] });
  };
}

function AccionesDeProyecto({ clienteId, p, onEditar }: { clienteId: string; p: ProyectoDeTienda; onEditar: () => void }) {
  const refrescar = useRefrescar();
  const [abierto, setAbierto] = useState<"pago" | "entrega" | null>(null);
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(hoyEnLima());

  const alTerminar = (mensaje: string) => (res: { error?: string }) => {
    if (res.error) return toast.error(res.error);
    toast.success(mensaje);
    setAbierto(null);
    refrescar();
  };
  const pagar = useMutation({
    mutationFn: () => dashboardApi.registerStorePayment(clienteId, { amount: Number(monto), type: "unico", concept: `Proyecto ${p.nombre}`, paidAt: fecha, projectId: p.id }),
    onSuccess: alTerminar("Pago registrado"),
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  const entregar = useMutation({
    mutationFn: (el: string | null) => dashboardApi.updateProject(p.id, { deliveredAt: el }),
    onSuccess: alTerminar("Entrega guardada"),
    onError: () => toast.error("Error al conectar con el servidor"),
  });
  const borrar = useMutation({
    mutationFn: () => dashboardApi.deleteProject(p.id),
    onSuccess: alTerminar("Proyecto eliminado"),
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const abrir = (cual: "pago" | "entrega") => {
    // Se propone lo que toca cobrar ahora; si no toca nada, el saldo.
    setMonto(String(p.porCobrarAhora || p.saldo || ""));
    setFecha(hoyEnLima());
    setAbierto(abierto === cual ? null : cual);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {p.saldo > 0 && (
          <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => abrir("pago")}>
            <Wallet className="w-3.5 h-3.5" /> Registrar pago
          </Button>
        )}
        {p.entregadoEl ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => entregar.mutate(null)} disabled={entregar.isPending}>Quitar entrega</Button>
        ) : (
          <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => abrir("entrega")}>
            <CheckCircle2 className="w-3.5 h-3.5" /> Marcar entregado
          </Button>
        )}
        <Button type="button" size="sm" variant="ghost" className="gap-1.5" onClick={onEditar}>
          <Pencil className="w-3.5 h-3.5" /> Editar
        </Button>
        {p.pagos === 0 && (
          <Button type="button" size="sm" variant="ghost" className="gap-1.5 text-destructive" disabled={borrar.isPending}
            onClick={() => { if (window.confirm(`¿Eliminar el proyecto «${p.nombre}»?`)) borrar.mutate(); }}>
            <Trash2 className="w-3.5 h-3.5" /> Eliminar
          </Button>
        )}
      </div>
      {abierto && (
        <div className="flex flex-wrap items-end gap-2">
          {abierto === "pago" && (
            <div className="space-y-1">
              <Label htmlFor={`monto-${p.id}`} className="text-xs">Monto recibido ({p.moneda})</Label>
              <Input id={`monto-${p.id}`} type="number" min="0" step="0.01" className="w-36" value={monto} onChange={(e) => setMonto(e.target.value)} />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor={`fecha-${p.id}`} className="text-xs">{abierto === "pago" ? "Fecha del pago" : "Entregado el"}</Label>
            <Input id={`fecha-${p.id}`} type="date" className="w-44" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <Button type="button" size="sm" disabled={!fecha || (abierto === "pago" && !(Number(monto) > 0)) || pagar.isPending || entregar.isPending}
            onClick={() => (abierto === "pago" ? pagar.mutate() : entregar.mutate(fecha))}>
            Guardar
          </Button>
        </div>
      )}
    </div>
  );
}

function FormularioDeProyecto({ clienteId, proyecto, moneda, igv, onClose }: { clienteId: string; proyecto?: ProyectoDeTienda; moneda: string; igv: number; onClose: () => void }) {
  const refrescar = useRefrescar();
  const [nombre, setNombre] = useState(proyecto?.nombre ?? "");
  const [monto, setMonto] = useState(proyecto ? String(proyecto.monto) : "");
  const [conIgv, setConIgv] = useState(proyecto?.incluyeIgv ?? false);
  const [porcentaje, setPorcentaje] = useState(String(proyecto?.porcentajeInicial ?? 100));
  const [inicio, setInicio] = useState(proyecto?.inicio ?? "");
  const [plazo, setPlazo] = useState(String(proyecto?.diasDePlazo ?? 45));
  const [limite, setLimite] = useState(proyecto?.fechaLimiteManual ?? "");

  const d = desglosarIgv(Number(monto) || 0, conIgv, igv);
  const pct = Number(porcentaje);
  const listo = !!nombre.trim() && Number(monto) > 0 && pct >= 0 && pct <= 100 && porcentaje !== "" && Number.isInteger(Number(plazo)) && Number(plazo) >= 1;

  const guardar = useMutation({
    mutationFn: () => {
      const dto: StoreProjectDto = {
        name: nombre.trim(), amount: Number(monto), includesIgv: conIgv, upfrontPercent: pct,
        startDate: inicio || null, businessDays: Number(plazo), dueDate: limite || null,
      };
      return proyecto ? dashboardApi.updateProject(proyecto.id, dto) : dashboardApi.createProject(clienteId, dto);
    },
    onSuccess: (res) => {
      if (res.error) return toast.error(res.error);
      toast.success("Proyecto guardado");
      refrescar();
      onClose();
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  return (
    <div className="rounded-xl bg-secondary/30 p-3 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pr-nombre">Nombre del proyecto</Label>
          <Input id="pr-nombre" value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} placeholder="Página web" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pr-monto">Monto total ({moneda})</Label>
          <Input id="pr-monto" type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="1500" />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={conIgv} onChange={(e) => setConIgv(e.target.checked)} />
            El monto ya incluye IGV
          </label>
          <p className="text-[11px] text-muted-foreground">Total a cobrar: {moneyIn(d.total, moneda)}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pr-pct">Pago al inicio (%)</Label>
          <Input id="pr-pct" type="number" min="0" max="100" step="1" value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} />
          <p className="text-[11px] text-muted-foreground">
            {pct >= 100 ? "Paga todo al inicio" : `Al inicio ${moneyIn((d.total * (pct || 0)) / 100, moneda)} · al entregar ${moneyIn(d.total - (d.total * (pct || 0)) / 100, moneda)}`}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pr-inicio">Fecha del primer pago</Label>
          <Input id="pr-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          <p className="text-[11px] text-muted-foreground">Déjala vacía si aún no paga: se llena al registrar el primer pago.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pr-plazo">Plazo (días hábiles)</Label>
          <Input id="pr-plazo" type="number" min="1" step="1" value={plazo} onChange={(e) => setPlazo(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pr-limite">Fecha límite a mano (opcional)</Label>
          <Input id="pr-limite" type="date" value={limite} onChange={(e) => setLimite(e.target.value)} />
          <p className="text-[11px] text-muted-foreground">Vacía: se calcula sola con el plazo.</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={() => guardar.mutate()} disabled={!listo || guardar.isPending}>
          {guardar.isPending ? "Guardando…" : "Guardar proyecto"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>Cancelar</Button>
      </div>
    </div>
  );
}
