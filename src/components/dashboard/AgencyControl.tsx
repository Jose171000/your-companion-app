import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { dashboardApi, AgencyClient, moneyIn } from "@/lib/dashboard-api";
import { useDestinoPendiente } from "@/lib/aviso-destino";
import { adminApi } from "@/lib/admin-api";
import { EstadoDelBorrado, RevisionAntesDeEliminar } from "@/components/admin/RevisionAntesDeEliminar";
import { storesApi } from "@/lib/stores-api";
import { Chip } from "@/components/common/Chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CalendarClock, ChevronDown, Coins, Copy, Percent, Plus, Trash2, Wallet } from "lucide-react";
import {
  Card,
  desglosarIgv,
  DesgloseIgv,
  etiquetaIgv,
  fechaCorta,
  Kpi,
  LoadingGrid,
  NOMBRE_DE_FRECUENCIA,
  textoDePago,
  TONO_DE_PAGO,
} from "./DashboardParts";
import { TableroDeTienda } from "./ResumenDeTienda";
import { ListaDeCartera, NOMBRE_RECOMENDACION, TONO_RECOMENDACION } from "./ListaDeCartera";
import { ProyectosDelCliente } from "./Proyectos";

// ─── Detalle: el dashboard de la tienda, tal como lo ve su dueño ──────────────

function DetalleDelCliente({ clienteId }: { clienteId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-client-detail", clienteId],
    queryFn: () => dashboardApi.getClientDetail(clienteId),
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }
  if (isError || !data?.data) {
    return <p className="text-sm text-muted-foreground">No se pudo cargar el detalle de este cliente. Reintenta en unos segundos.</p>;
  }

  return (
    <div className="space-y-5">
      <TableroDeTienda s={data.data.resumen} i={data.data.insights} />
    </div>
  );
}

// ─── Registrar un pago recibido ───────────────────────────────────────────────

/** Fecha de hoy en Lima (UTC-5) como YYYY-MM-DD. */
const hoyEnLima = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

function RegistrarPago({ cliente }: { cliente: AgencyClient }) {
  const queryClient = useQueryClient();
  const { plan } = cliente;
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(hoyEnLima());
  const [concepto, setConcepto] = useState("");
  const [recurrente, setRecurrente] = useState(true);

  useEffect(() => {
    setMonto(plan.cobro.total > 0 ? String(plan.cobro.total) : "");
    setConcepto(`Cobro ${cliente.nombre}`);
    setFecha(hoyEnLima());
    setRecurrente(plan.modelo !== "ninguno");
  }, [cliente.id, plan.cobro.total, plan.modelo, cliente.nombre]);

  const registrar = useMutation({
    mutationFn: () =>
      dashboardApi.registerStorePayment(cliente.id, {
        amount: Number(monto),
        type: recurrente ? "recurrente" : "unico",
        ...(recurrente ? { frequency: plan.frecuencia as any } : {}),
        concept: concepto.trim() || `Cobro ${cliente.nombre}`,
        paidAt: fecha,
      }),
    onSuccess: (res) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? "No se pudo registrar el pago");
        return;
      }
      toast.success(res.data.proximoPago ? `Pago registrado. Próximo cobro: ${fechaCorta(res.data.proximoPago)}` : "Pago registrado");
      queryClient.invalidateQueries({ queryKey: ["dashboard-agency"] });
      queryClient.invalidateQueries({ queryKey: ["agencia-hoy"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-client-detail"] });
      queryClient.invalidateQueries({ queryKey: ["admin-finance"] });
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const listo = Number(monto) > 0 && !!fecha;

  return (
    <div className="rounded-xl border border-border dark:border-white/10 p-3 space-y-3">
      <p className="text-sm font-medium flex items-center gap-1.5">
        <Wallet className="w-4 h-4" /> Registrar un pago recibido
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="pago-monto">Monto recibido ({plan.moneda})</Label>
          <Input id="pago-monto" type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pago-fecha">Fecha del pago</Label>
          <Input id="pago-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="pago-concepto">Concepto</Label>
          <Input id="pago-concepto" value={concepto} onChange={(e) => setConcepto(e.target.value)} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={recurrente} onChange={(e) => setRecurrente(e.target.checked)} />
        Es el cobro de su plan: adelantar la fecha del próximo cobro un periodo
      </label>
      <Button size="sm" onClick={() => registrar.mutate()} disabled={!listo || registrar.isPending}>
        {registrar.isPending ? "Registrando…" : "Registrar pago"}
      </Button>
    </div>
  );
}

/** Últimos pagos de la tienda (vienen del detalle). */
function PagosDeLaTienda({ clienteId, moneda }: { clienteId: string; moneda: string }) {
  const { data } = useQuery({
    queryKey: ["dashboard-client-detail", clienteId],
    queryFn: () => dashboardApi.getClientDetail(clienteId),
    staleTime: 60_000,
  });
  const pagos = data?.data?.pagos ?? [];
  if (!pagos.length) return <p className="text-xs text-muted-foreground">Todavía no hay pagos registrados de esta tienda.</p>;
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground mb-2">Pagos recibidos</p>
      <div className="divide-y divide-border dark:divide-white/10 rounded-xl border border-border">
        {pagos.map((p) => (
          <div key={p.id} className="flex justify-between gap-3 px-3 py-2 text-sm">
            <span className="text-muted-foreground truncate">{fechaCorta(p.fecha)} · {p.concepto}</span>
            <span className="font-medium shrink-0">{moneyIn(p.monto, moneda)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Ficha de la tienda (cliente): cobro, detalle, propuesta y plan ──────────────────────

/** Selector «el IGV va aparte / ya lo incluye» con el ejemplo calculado debajo. */
function SelectorDeIgv({
  id,
  incluye,
  onChange,
  ejemplo,
}: {
  id: string;
  incluye: boolean;
  onChange: (incluye: boolean) => void;
  ejemplo: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>IGV</Label>
      <Select value={incluye ? "incluido" : "aparte"} onValueChange={(v) => onChange(v === "incluido")}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="aparte">El IGV va aparte (se suma)</SelectItem>
          <SelectItem value="incluido">El monto ya incluye IGV</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-[11px] text-muted-foreground">{ejemplo}</p>
    </div>
  );
}

function refrescarTodo(queryClient: ReturnType<typeof useQueryClient>) {
  for (const key of ["dashboard-agency", "agencia-hoy", "dashboard-client-detail", "dashboard-accounts", "admin-clients", "admin-finance", "stores"]) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
}

/** Borrar una tienda con todo lo suyo: solo superadmin, y hay que escribir su nombre. */
function ZonaDePeligro({ cliente, onDeleted }: { cliente: AgencyClient; onDeleted: () => void }) {
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState("");
  const [revision, setRevision] = useState<EstadoDelBorrado>({ listo: false, dejarPublicaciones: false });
  const alRevisar = useCallback((e: EstadoDelBorrado) => setRevision(e), []);
  const eliminar = useMutation({
    mutationFn: () => adminApi.deleteStore(cliente.id, revision.dejarPublicaciones),
    onSuccess: (res) => {
      if (res.error) return toast.error(res.error);
      const r = res.data?.resumen;
      toast.success(r ? `Tienda eliminada: ${r.pedidos} pedidos, ${r.productos} productos y ${r.canales} canales` : "Tienda eliminada");
      refrescarTodo(queryClient);
      onDeleted();
    },
    onError: () => toast.error("No se pudo eliminar la tienda"),
  });
  const coincide = texto.trim().toLowerCase() === cliente.nombre.trim().toLowerCase();

  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 space-y-3">
      <p className="text-sm font-medium flex items-center gap-1.5 text-destructive"><Trash2 className="w-4 h-4" /> Eliminar tienda</p>
      <p className="text-xs text-muted-foreground">
        Se borran sus productos, fotos, ventas, canales conectados e invitaciones. Las personas no se eliminan y los pagos se conservan sin tienda. No se puede deshacer.
      </p>
      <RevisionAntesDeEliminar objetivo={{ tipo: "tienda", id: cliente.id }} onEstado={alRevisar} />
      <div className="space-y-1.5">
        <Label htmlFor="borrar-tienda">Para confirmar, escribe «{cliente.nombre}»</Label>
        <Input id="borrar-tienda" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={cliente.nombre} autoComplete="off" />
      </div>
      <Button variant="destructive" size="sm" disabled={!coincide || !revision.listo || eliminar.isPending} onClick={() => eliminar.mutate()}>
        {eliminar.isPending ? "Eliminando…" : "Eliminar definitivamente"}
      </Button>
    </div>
  );
}

function FichaDelCliente({ cliente, igv, pestana, onClose }: { cliente: AgencyClient | null; igv: number; pestana: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("resumen");
  const [modelo, setModelo] = useState("ninguno");
  const [cuota, setCuota] = useState("");
  const [cuotaConIgv, setCuotaConIgv] = useState(false);
  const [frecuencia, setFrecuencia] = useState("mensual");
  const [tasa, setTasa] = useState("");
  const [comisionConIgv, setComisionConIgv] = useState(false);
  const [proximoPago, setProximoPago] = useState("");
  const [vigenteDesde, setVigenteDesde] = useState("");
  const [notas, setNotas] = useState("");

  // Al abrir otro cliente, la ficha parte de su resumen (o de donde se pidió); al guardar algo del mismo, se queda en su pestaña.
  useEffect(() => { setTab(pestana); }, [cliente?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // El formulario parte del plan actual del cliente.
  useEffect(() => {
    if (!cliente) return;
    setModelo(cliente.plan.modelo);
    setCuota(cliente.plan.cuotaFija != null ? String(cliente.plan.cuotaFija) : "");
    setCuotaConIgv(cliente.plan.cuotaIncluyeIgv);
    setFrecuencia(cliente.plan.frecuencia || "mensual");
    setTasa(cliente.plan.tasa != null ? String(cliente.plan.tasa) : "");
    setComisionConIgv(cliente.plan.comisionIncluyeIgv);
    setProximoPago(cliente.plan.proximoPago ?? "");
    setVigenteDesde("");
    setNotas(cliente.notasDePropuesta ?? "");
  }, [cliente]);

  const guardar = useMutation({
    mutationFn: () => {
      const conPlan = modelo !== "ninguno";
      const cobraCuota = modelo === "fijo" || modelo === "mixto";
      const cobraComision = modelo === "comision" || modelo === "mixto";
      return dashboardApi.updateStorePlan(cliente!.id, {
        billingModel: modelo as any,
        monthlyFee: cobraCuota && cuota !== "" ? Number(cuota) : null,
        feeIncludesIgv: cuotaConIgv,
        feeFrequency: frecuencia as any,
        commissionRate: cobraComision && tasa !== "" ? Number(tasa) : null,
        commissionIncludesIgv: comisionConIgv,
        nextDueDate: conPlan && proximoPago ? proximoPago : null,
        ...(vigenteDesde ? { planStartDate: vigenteDesde } : {}),
        proposalNotes: notas.trim() || null,
      });
    },
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Plan guardado");
      queryClient.invalidateQueries({ queryKey: ["agencia-hoy"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-agency"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-client-detail"] });
      queryClient.invalidateQueries({ queryKey: ["admin-clients"] });
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  if (!cliente) return null;
  const { plan, propuesta } = cliente;
  const conPlan = modelo !== "ninguno";
  const cobraCuota = modelo === "fijo" || modelo === "mixto";
  const cobraComision = modelo === "comision" || modelo === "mixto";
  const moneda = plan.moneda;

  const copiar = () =>
    navigator.clipboard.writeText(propuesta.texto).then(
      () => toast.success("Propuesta copiada"),
      () => toast.error("No se pudo copiar; selecciónala y cópiala a mano")
    );

  const ejemploCuota = (() => {
    const d = desglosarIgv(Number(cuota) || 0, cuotaConIgv, igv);
    return `${cuotaConIgv ? "Con IGV incluido" : "Con IGV aparte"}: ${moneyIn(d.subtotal, moneda)} + ${moneyIn(d.igv, moneda)} de IGV = ${moneyIn(d.total, moneda)}`;
  })();
  const ejemploComision = (() => {
    const base = ((Number(tasa) || 0) * 1000) / 100;
    const d = desglosarIgv(base, comisionConIgv, igv);
    return `Por cada ${moneyIn(1000, moneda)} vendidos: comisión ${moneyIn(d.subtotal, moneda)} + ${moneyIn(d.igv, moneda)} de IGV = ${moneyIn(d.total, moneda)}`;
  })();

  return (
    <Dialog open={!!cliente} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[820px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cliente.nombre}</DialogTitle>
          <DialogDescription>A nombre de {cliente.dueno}</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="resumen">Cobro</TabsTrigger>
            <TabsTrigger value="detalle">Detalle del negocio</TabsTrigger>
            <TabsTrigger value="propuesta">Propuesta</TabsTrigger>
            <TabsTrigger value="plan">Plan y cobro</TabsTrigger>
          </TabsList>

          {/* ── Cobro ── */}
          <TabsContent value="resumen" className="pt-4 space-y-4">
            {plan.modelo === "ninguno" ? (
              <p className="text-sm text-muted-foreground">
                Este cliente no tiene un plan definido. Fíjalo en la pestaña «Plan y cobro» para ver qué cobrarle y cuándo.
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5" /> Próximo cobro
                    </p>
                    <p className="text-2xl font-bold tracking-tight">{plan.proximoPago ? fechaCorta(plan.proximoPago) : "Sin fecha definida"}</p>
                    <p className="text-xs text-muted-foreground">
                      {plan.ciclo.conFechaPactada
                        ? `Ventas contadas del ${fechaCorta(plan.ciclo.desde)} al ${fechaCorta(plan.ciclo.hasta)}`
                        : "Sin fecha: se cuenta el mes en curso. Define el próximo cobro en «Plan y cobro»."}
                    </p>
                  </div>
                  {plan.estadoPago && (
                    <Chip tono={TONO_DE_PAGO[plan.estadoPago]} className="shrink-0">{textoDePago(plan.estadoPago, plan.diasParaPago)}</Chip>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    {plan.cobro.cuota && (
                      <div className="rounded-xl bg-[#F7F6F2] dark:bg-white/5 p-3 text-sm">
                        <p className="text-xs text-muted-foreground">Cuota fija ({NOMBRE_DE_FRECUENCIA[plan.frecuencia] ?? ""})</p>
                        <p className="font-semibold">
                          {moneyIn(plan.cobro.cuota.pactado, moneda)}{" "}
                          <span className="text-xs font-normal text-muted-foreground">{etiquetaIgv(plan.cuotaIncluyeIgv)}</span>
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {moneyIn(plan.cobro.cuota.subtotal, moneda)} + {moneyIn(plan.cobro.cuota.igv, moneda)} IGV = {moneyIn(plan.cobro.cuota.total, moneda)}
                        </p>
                      </div>
                    )}
                    {plan.cobro.comision && (
                      <div className="rounded-xl bg-[#F7F6F2] dark:bg-white/5 p-3 text-sm">
                        <p className="text-xs text-muted-foreground">
                          Comisión {plan.tasa}% sobre {moneyIn(plan.ventasCiclo, moneda)} en productos
                        </p>
                        <p className="font-semibold">
                          {moneyIn(plan.cobro.comision.pactado, moneda)}{" "}
                          <span className="text-xs font-normal text-muted-foreground">{etiquetaIgv(plan.comisionIncluyeIgv)}</span>
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {moneyIn(plan.cobro.comision.subtotal, moneda)} + {moneyIn(plan.cobro.comision.igv, moneda)} IGV = {moneyIn(plan.cobro.comision.total, moneda)}
                          {plan.comisionProyectada != null && ` · a su fecha de cobro, a este ritmo: ${moneyIn(plan.comisionProyectada, moneda)}`}
                        </p>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1.5">Total a cobrar en esa fecha</p>
                    <DesgloseIgv importe={plan.cobro} moneda={moneda} porcentaje={plan.igvPorcentaje} />
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F7F6F2] dark:bg-white/5 p-3">
                <p className="text-xs text-muted-foreground">Ventas este mes (solo productos)</p>
                <p className="text-xl font-bold">{moneyIn(cliente.ventas.mes, moneda)}</p>
                <p className="text-[11px] text-muted-foreground">{cliente.ventas.pedidosMes} pedidos</p>
              </div>
              <div className="rounded-xl bg-[#F7F6F2] dark:bg-white/5 p-3">
                <p className="text-xs text-muted-foreground">Último pago</p>
                <p className="text-xl font-bold">{cliente.ultimoPago ? moneyIn(cliente.ultimoPago.monto, moneda) : "—"}</p>
                <p className="text-[11px] text-muted-foreground">{cliente.ultimoPago ? fechaCorta(cliente.ultimoPago.fecha) : "Sin pagos registrados"}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Ventas de los meses anteriores</p>
              <div className="divide-y divide-border dark:divide-white/10 rounded-xl border border-border">
                {cliente.ventas.mesesAnteriores.map((m) => (
                  <div key={m.periodo} className="flex justify-between px-3 py-2 text-sm">
                    <span className="text-muted-foreground">{m.periodo}</span>
                    <span className="font-medium">{moneyIn(m.importe, moneda)}</span>
                  </div>
                ))}
              </div>
            </div>

            <PagosDeLaTienda clienteId={cliente.id} moneda={moneda} />
            <RegistrarPago cliente={cliente} />
          </TabsContent>

          {/* ── Detalle del negocio (se carga al abrirla) ── */}
          <TabsContent value="detalle" className="pt-4">
            {tab === "detalle" && <DetalleDelCliente clienteId={cliente.id} />}
          </TabsContent>

          {/* ── Propuesta ── */}
          <TabsContent value="propuesta" className="pt-4 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{propuesta.titulo}</p>
                <p className="text-xs text-muted-foreground">
                  Ventas promedio en productos: {moneyIn(propuesta.ventasPromedio, moneda)} al mes
                  {propuesta.tendencia === "sube" && " · en alza"}
                  {propuesta.tendencia === "baja" && " · a la baja"}
                </p>
              </div>
              <Chip tono={TONO_RECOMENDACION[propuesta.recomendacion]} className="shrink-0">{NOMBRE_RECOMENDACION[propuesta.recomendacion]}</Chip>
            </div>

            {propuesta.escenarios.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                {propuesta.escenarios.map((e) => (
                  <div key={e.modelo} className="rounded-xl bg-[#F7F6F2] dark:bg-white/5 p-3">
                    <p className="text-xs text-muted-foreground">{e.etiqueta}</p>
                    <p className="text-lg font-bold">{moneyIn(e.costoMensual, moneda)}</p>
                    <p className="text-[11px] text-muted-foreground">al mes, sin IGV</p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Borrador para el cliente</Label>
                <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={copiar}>
                  <Copy className="w-3.5 h-3.5" /> Copiar
                </Button>
              </div>
              <p className="text-sm rounded-xl bg-[#F7F6F2] dark:bg-white/5 p-3 leading-relaxed whitespace-pre-wrap">{propuesta.texto}</p>
              <p className="text-[11px] text-muted-foreground">
                Se calcula con lo que vende y con el plan pactado, siempre sobre el precio de los productos y sin IGV. Es una referencia: ajústala antes de enviarla.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notas-propuesta">Tus apuntes para este cliente</Label>
              <Textarea id="notas-propuesta" rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Lo hablado con el cliente, condiciones, fechas de revisión…" />
              <Button size="sm" onClick={() => guardar.mutate()} disabled={guardar.isPending}>Guardar apuntes</Button>
            </div>
          </TabsContent>

          {/* ── Plan y cobro ── */}
          <TabsContent value="plan" className="pt-4 space-y-4">
            <div className="space-y-2">
              <Label>Cómo se le cobra</Label>
              <Select value={modelo} onValueChange={setModelo}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ninguno">Sin plan definido</SelectItem>
                  <SelectItem value="fijo">Cuota fija</SelectItem>
                  <SelectItem value="comision">Comisión sobre ventas</SelectItem>
                  <SelectItem value="mixto">Cuota fija + comisión</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {conPlan && (
              <div className="rounded-xl border border-border dark:border-white/10 p-3 space-y-3">
                <p className="text-sm font-medium flex items-center gap-1.5"><CalendarClock className="w-4 h-4" /> Cuándo se cobra</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-vence">Próxima fecha de cobro</Label>
                    <Input id="plan-vence" type="date" value={proximoPago} onChange={(e) => setProximoPago(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Se cobra</Label>
                    <Select value={frecuencia} onValueChange={setFrecuencia}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mensual">Cada mes</SelectItem>
                        <SelectItem value="trimestral">Cada trimestre</SelectItem>
                        <SelectItem value="anual">Cada año</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="plan-desde">Plan vigente desde (opcional)</Label>
                    <Input id="plan-desde" type="date" value={vigenteDesde} onChange={(e) => setVigenteDesde(e.target.value)} />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Las ventas se cuentan desde un periodo antes de esa fecha (o desde que rige el plan, si fue después) hasta el día anterior al cobro. Al registrar un pago recurrente del cliente, la fecha avanza sola.
                </p>
              </div>
            )}

            {cobraCuota && (
              <div className="rounded-xl border border-border dark:border-white/10 p-3 space-y-3">
                <p className="text-sm font-medium flex items-center gap-1.5"><Coins className="w-4 h-4" /> Cuota fija</p>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-cuota">Monto de la cuota ({moneda})</Label>
                  <Input id="plan-cuota" type="number" min="0" step="0.01" value={cuota} onChange={(e) => setCuota(e.target.value)} placeholder="1000" />
                </div>
                <SelectorDeIgv id="igv-cuota" incluye={cuotaConIgv} onChange={setCuotaConIgv} ejemplo={ejemploCuota} />
              </div>
            )}

            {cobraComision && (
              <div className="rounded-xl border border-border dark:border-white/10 p-3 space-y-3">
                <p className="text-sm font-medium flex items-center gap-1.5"><Percent className="w-4 h-4" /> Comisión sobre ventas</p>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-tasa">Porcentaje sobre sus ventas (%)</Label>
                  <Input id="plan-tasa" type="number" min="0" max="100" step="0.1" value={tasa} onChange={(e) => setTasa(e.target.value)} placeholder="5" />
                  <p className="text-[11px] text-muted-foreground">
                    Se aplica sobre el precio de los productos que pagó el comprador. No incluye costos de envío ni otros cargos.
                  </p>
                </div>
                <SelectorDeIgv id="igv-comision" incluye={comisionConIgv} onChange={setComisionConIgv} ejemplo={ejemploComision} />
              </div>
            )}

            <Button onClick={() => guardar.mutate()} disabled={guardar.isPending}>
              {guardar.isPending ? "Guardando…" : "Guardar plan"}
            </Button>

            <ProyectosDelCliente clienteId={cliente.id} proyectos={cliente.proyectos ?? []} moneda={moneda} igv={igv} />

            <ZonaDePeligro cliente={cliente} onDeleted={onClose} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

/** Crea una tienda a nombre de un cliente aprobado: los clientes no pueden crear tiendas por su cuenta. */
export function NuevaTienda({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [dueno, setDueno] = useState("");

  const { data: cuentas } = useQuery({
    queryKey: ["admin-clients"],
    queryFn: () => adminApi.getClients(),
    staleTime: 30_000,
    enabled: abierto,
  });

  const crear = useMutation({
    mutationFn: () => storesApi.create(nombre.trim(), dueno),
    onSuccess: (res: any) => {
      if (res?.error) return toast.error(res.error);
      toast.success("Tienda creada");
      refrescarTodo(queryClient);
      setAbierto(false);
      setNombre("");
      setDueno("");
    },
    onError: () => toast.error("No se pudo crear la tienda"),
  });

  return (
    <>
      <Button size="sm" className={className} onClick={() => setAbierto(true)}>
        <Plus className="w-4 h-4" />
        Nueva tienda
      </Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nueva tienda</DialogTitle>
            <DialogDescription>Se crea a nombre del cliente que elijas. Él podrá conectar canales e invitar a su equipo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nt-nombre">Nombre de la tienda</Label>
              <Input id="nt-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Laihome" />
            </div>
            <div className="space-y-1.5">
              <Label>Dueño</Label>
              <Select value={dueno} onValueChange={setDueno}>
                <SelectTrigger><SelectValue placeholder="Elige una cuenta" /></SelectTrigger>
                <SelectContent>
                  {(cuentas?.data ?? []).map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {(u.nameCompany || `${u.name} ${u.lastName ?? ""}`).trim()} · {u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
            <Button onClick={() => crear.mutate()} disabled={!nombre.trim() || !dueno || crear.isPending}>
              {crear.isPending ? "Creando…" : "Crear tienda"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Módulo ───────────────────────────────────────────────────────────────────

/** Control de la cartera para superadmins: cuánto vende cada cliente, qué hay que cobrarle y cuándo. */
export function AgencyControl() {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [pestana, setPestana] = useState("resumen");
  const [totales, setTotales] = useState(false);
  const abrir = (id: string | null, p = "resumen") => { setPestana(p); setAbierto(id); };
  // Desde el inicio se llega a la ficha de un cliente.
  useDestinoPendiente("cartera", (p) => abrir(p.storeId, p.pestana));
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-agency"],
    queryFn: () => dashboardApi.getAgency(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingGrid count={8} />;
  if (isError || !data?.data) return <Card><p className="text-sm text-muted-foreground">No se pudo cargar la cartera. Reintenta en unos segundos.</p></Card>;

  const a = data.data;
  const t = a.totales;
  const seleccionado = a.clientes.find((c) => c.id === abierto) ?? null;
  const detalleIgv = (x: { subtotal: number; igv: number }) => `Sin IGV ${moneyIn(x.subtotal)} · IGV ${moneyIn(x.igv)}`;
  const clientes = (n: number) => `${n} ${n === 1 ? "cliente" : "clientes"}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {a.clientes.length} {a.clientes.length === 1 ? "tienda" : "tiendas"} · <span className="font-semibold text-foreground">{moneyIn(t.porIngresar.total)}</span> por cobrar este ciclo
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" aria-expanded={totales} onClick={() => setTotales((v) => !v)}>
            {totales ? "Ocultar totales" : "Ver totales"} <ChevronDown className={cn("w-4 h-4 transition-transform", totales && "rotate-180")} />
          </Button>
          <NuevaTienda />
        </div>
      </div>

      {totales && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <Kpi label="Por ingresar hasta su fecha de cobro" value={moneyIn(t.porIngresar.total)} hint={`IGV incluido · ${detalleIgv(t.porIngresar)}${t.porIngresarProyectos?.total ? ` · incluye ${moneyIn(t.porIngresarProyectos.total)} de proyectos` : ""}`} />
          <Kpi label="En cuotas fijas" value={moneyIn(t.porIngresarCuotas.total)} hint={`IGV incluido · ${detalleIgv(t.porIngresarCuotas)}`} />
          <Kpi label="En comisiones acumuladas" value={moneyIn(t.porIngresarComisiones.total)} hint={`IGV incluido · ${detalleIgv(t.porIngresarComisiones)}`} />
          <Kpi label="Cobrado este mes" value={moneyIn(t.cobradoEsteMes)} tone="success" />
          <Kpi label="Cobros vencidos" value={moneyIn(t.vencidos.total)} hint={t.vencidos.cantidad ? `${clientes(t.vencidos.cantidad)} · IGV incl.` : "Nadie atrasado"} tone={t.vencidos.cantidad ? "danger" : "default"} />
          <Kpi label="Por cobrar en 7 días" value={moneyIn(t.proximos.total)} hint={t.proximos.cantidad ? `${clientes(t.proximos.cantidad)} · IGV incl.` : "Nada próximo"} tone={t.proximos.cantidad ? "warning" : "default"} />
          <Kpi label="Ventas de todas las tiendas este mes" value={moneyIn(t.ventasDelMes)} hint={`Solo productos · ${t.pedidosDelMes} pedidos`} />
          <Kpi label="Ingreso fijo mensual" value={moneyIn(t.ingresoFijoMensual)} hint={`Sin IGV · ${clientes(t.porModelo.fijo + t.porModelo.mixto)} con cuota`} />
        </div>
      )}

      <ListaDeCartera clientes={a.clientes} onFicha={abrir} />

      <FichaDelCliente cliente={seleccionado} igv={a.igvPorcentaje} pestana={pestana} onClose={() => abrir(null)} />
    </div>
  );
}
