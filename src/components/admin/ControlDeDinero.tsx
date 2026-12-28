import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2, Minus, MoreHorizontal, Pencil, Plus, Wallet } from "lucide-react";
import { Cuenta, dineroApi, MesDeDinero } from "@/lib/dinero-api";
import {
  detalleDeFila, diaCorto, dinero, Fila, FrecuenciaDeFijo, hoyEnLima, leerImporte, moverPeriodo, movimientosDe, nombreDePeriodo, TipoDeMovimiento,
} from "@/lib/dinero-logic";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "No se pudo completar.");
const SIN_CUENTA = "";
const ULTIMA_CUENTA = "synkro:dinero:cuenta";

/** Lo que se está haciendo con una fila (o con un movimiento nuevo). */
type Ventana =
  | { que: "nuevo"; tipo: TipoDeMovimiento }
  | { que: "marcar" | "editar"; tipo: TipoDeMovimiento; fila: Fila }
  | { que: "cuentas" };
type Pregunta = { titulo: string; texto: string; boton: string; hacer: () => Promise<{ message: string }> };

/** Guarda, avisa y refresca todo lo que muestra dinero de la agencia. */
function useGuardar(alTerminar: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hacer: () => Promise<{ message: string }>) => hacer(),
    onSuccess: (r) => { toast.success(r.message); alTerminar(); },
    onError: (e) => toast.error(mensajeDe(e)),
    onSettled: () => {
      for (const clave of ["dinero", "admin-finance", "dashboard-agency", "dashboard-client-detail", "referidos-admin"]) queryClient.invalidateQueries({ queryKey: [clave] });
    },
  });
}

function Campo({ titulo, children, className }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5 min-w-0", className)}>
      <span className="text-sm font-medium">{titulo}</span>
      {children}
    </label>
  );
}

function Lista({ value, onChange, children, disabled }: { value: string; onChange: (v: string) => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-md border dark:border-white/10 border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
      {children}
    </select>
  );
}

function ElegirCuenta({ cuentas, value, onChange }: { cuentas: Cuenta[]; value: string; onChange: (id: string) => void }) {
  return (
    <Lista value={value} onChange={onChange}>
      <option value={SIN_CUENTA}>Sin indicar</option>
      {cuentas.filter((c) => !c.archivada || c.id === value).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
    </Lista>
  );
}

/** La cuenta que se usó la última vez, si sigue existiendo; con una sola cuenta, esa. */
function cuentaHabitual(cuentas: Cuenta[]): string {
  const activas = cuentas.filter((c) => !c.archivada);
  const ultima = localStorage.getItem(ULTIMA_CUENTA);
  return activas.find((c) => c.id === ultima)?.id ?? (activas.length === 1 ? activas[0].id : SIN_CUENTA);
}

function VentanaDeMovimiento({ ventana, mes, onClose }: { ventana: Exclude<Ventana, { que: "cuentas" }>; mes: MesDeDinero; onClose: () => void }) {
  const { que, tipo } = ventana;
  const fila = ventana.que === "nuevo" ? null : ventana.fila;
  const gasto = tipo === "gasto";
  const hoy = hoyEnLima();
  const guardar = useGuardar(onClose);

  const [concepto, setConcepto] = useState(fila?.nombre ?? "");
  /** Lo que sale de la agencia se anota en soles, aunque la comisión de un referido se deba en dólares. */
  const enDolares = fila?.origen === "referido" && fila.moneda !== "PEN";
  const [importe, setImporte] = useState(fila && !enDolares && (fila.monto > 0 || que === "editar") ? fila.monto.toFixed(2) : "");
  const [categoria, setCategoria] = useState(fila?.categoria ?? "");
  const [fecha, setFecha] = useState(que === "editar" ? fila!.pagadoEl ?? fila!.vence ?? hoy : hoy);
  const [cuenta, setCuenta] = useState(que === "editar" ? fila!.cuentaId ?? SIN_CUENTA : cuentaHabitual(mes.cuentas));
  const [hecho, setHecho] = useState(true);
  const [frecuencia, setFrecuencia] = useState<"" | FrecuenciaDeFijo>("");
  /** Tienda que pagó; vacío = no es de un cliente. */
  const [tienda, setTienda] = useState("");

  const esPago = fila?.origen === "pago";
  const esFijo = fila?.origen === "fijo";
  const nuevo = que === "nuevo";
  const conDatos = nuevo || (que === "editar" && !esPago);
  const conFecha = que !== "editar" || (!esPago && !esFijo && !(fila?.recurringId && !fila.hecho));
  const seMueve = nuevo ? hecho || !!tienda : que === "marcar" || !!fila?.hecho;
  const moneda = enDolares ? "PEN" : fila?.moneda ?? mes.tiendas.find((t) => t.id === tienda)?.moneda ?? "PEN";
  const monto = leerImporte(importe);
  const completo = esPago && que === "editar" ? true : monto !== null && (!conFecha || !!fecha) && (!conDatos || !!tienda || (!!concepto.trim() && !!categoria));

  const enviar = () => {
    if (!completo || guardar.isPending) return;
    const accountId = cuenta || undefined;
    if (seMueve && accountId) localStorage.setItem(ULTIMA_CUENTA, accountId);
    guardar.mutate(() => {
      if (nuevo) {
        return tienda
          ? dineroApi.cobrar({ storeId: tienda, de: "suelto", concept: concepto.trim() || undefined, amount: monto!, paidAt: fecha, accountId })
          : dineroApi.anotar({ kind: tipo, concept: concepto.trim(), category: categoria, amount: monto!, date: fecha, paid: hecho, accountId: hecho ? accountId : undefined, frequency: frecuencia || undefined });
      }
      const f = fila!;
      if (que === "marcar") {
        const marca = { paidAt: fecha, amount: monto!, accountId };
        if (f.origen === "plan") return dineroApi.cobrar({ ...marca, storeId: f.storeId!, de: "plan", dueDate: f.vence! });
        if (f.origen === "proyecto") return dineroApi.cobrar({ ...marca, storeId: f.storeId!, de: "proyecto", projectId: f.id });
        if (f.origen === "fijo") return dineroApi.pagarFijo(f.id, { ...marca, dueDate: f.vence! });
        if (f.origen === "referido") return dineroApi.pagarReferido(f.id, marca);
        return dineroApi.pagarApunte(f.id, marca);
      }
      if (esPago) return dineroApi.cuentaDelCobro(f.id, cuenta || null);
      if (esFijo) return dineroApi.editarFijo(f.id, { concept: concepto.trim(), category: categoria, amount: monto! });
      return dineroApi.editarApunte(f.id, {
        concept: concepto.trim(), category: categoria, amount: monto!, ...(conFecha ? { date: fecha } : {}), ...(f.hecho ? { accountId: cuenta || null } : {}),
      });
    });
  };

  const titulo = nuevo ? (gasto ? "Nuevo gasto" : "Nuevo ingreso")
    : que === "marcar" ? (gasto ? "Marcar como pagado" : "Marcar como cobrado")
      : esPago ? "¿Dónde está el dinero?" : esFijo ? "Editar movimiento fijo" : gasto ? "Editar gasto" : "Editar ingreso";
  const ayuda = nuevo ? (gasto ? "Lo que paga la agencia: herramientas, proveedores, impuestos…" : "Un pago que no está en «Por cobrar», de un cliente o de otra persona.")
    : que === "marcar" && fila!.origen === "plan" ? `${fila!.nombre}. Al guardar, su próxima fecha de cobro avanza un periodo.`
      : esFijo && que === "editar" ? "El cambio vale para lo que aún no se paga. Lo ya pagado se queda igual."
        : fila!.nombre;

  return (
    <Dialog open onOpenChange={(v) => !v && !guardar.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{ayuda}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          {nuevo && !gasto && (
            <Campo titulo="¿De quién es?">
              <Lista value={tienda} onChange={setTienda}>
                <option value="">No es de un cliente de Synkro</option>
                {mes.tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </Lista>
              {tienda && <span className="block text-xs text-muted-foreground">Si es la cuota de su plan, márcala en «Por cobrar»: así avanza su próxima fecha.</span>}
            </Campo>
          )}
          {conDatos && (
            <Campo titulo={tienda ? "Motivo (opcional)" : "Motivo"}>
              <Input autoFocus={gasto || !nuevo} maxLength={120} value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder={gasto ? "Ej. Pago de Claude" : "Ej. Comisión de noviembre"} />
            </Campo>
          )}
          {nuevo && !tienda && (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1" role="radiogroup" aria-label="Estado">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" role="radio" aria-checked={hecho === v} onClick={() => setHecho(v)}
                  className={cn("rounded-md py-1.5 text-sm font-medium transition-colors", hecho === v ? "bg-background shadow-sm" : "text-muted-foreground")}>
                  {v ? (gasto ? "Ya lo pagué" : "Ya lo cobré") : (gasto ? "Falta pagar" : "Falta cobrar")}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!(esPago && que === "editar") && (
              <Campo titulo={`Importe (${moneda === "PEN" ? "S/" : moneda})`}>
                <Input inputMode="decimal" autoFocus={que === "marcar"} value={importe} onChange={(e) => setImporte(e.target.value)} placeholder="0.00" aria-invalid={!!importe && monto === null} />
                {importe && monto === null && <span className="block text-xs text-destructive">Escribe un importe como 420 o 99.90.</span>}
                {enDolares && <span className="block text-xs text-muted-foreground">Son {dinero(fila!.monto, fila!.moneda)}: escribe cuánto pagaste en soles.</span>}
                {que === "marcar" && fila!.estimado && <span className="block text-xs text-muted-foreground">Es un estimado: pon lo que de verdad pagó.</span>}
              </Campo>
            )}
            {conFecha && (
              <Campo titulo={seMueve ? "Fecha" : "Vence el"}>
                <Input type="date" value={fecha} max={seMueve ? hoy : undefined} onChange={(e) => setFecha(e.target.value)} />
              </Campo>
            )}
            {conDatos && !tienda && (
              <Campo titulo="¿Qué es?">
                <Lista value={categoria} onChange={setCategoria}>
                  <option value="" disabled>Elige una opción</option>
                  {mes.categorias[tipo].map((c) => <option key={c} value={c}>{c}</option>)}
                </Lista>
              </Campo>
            )}
            {seMueve && (
              <Campo titulo="¿Dónde está el dinero?">
                <ElegirCuenta cuentas={mes.cuentas} value={cuenta} onChange={setCuenta} />
              </Campo>
            )}
            {nuevo && !tienda && (
              <Campo titulo="¿Se repite?">
                <Lista value={frecuencia} onChange={(v) => setFrecuencia(v as "" | FrecuenciaDeFijo)}>
                  <option value="">No, es de una vez</option>
                  <option value="mensual">Cada mes</option>
                  <option value="trimestral">Cada 3 meses</option>
                  <option value="anual">Cada año</option>
                </Lista>
              </Campo>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={guardar.isPending}>Cancelar</Button>
            <Button type="submit" disabled={!completo || guardar.isPending}>
              {guardar.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FilaDeCuenta({ cuenta }: { cuenta: Cuenta }) {
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [inicial, setInicial] = useState(cuenta.saldoInicial.toFixed(2));
  const guardar = useGuardar(() => setEditando(false));
  const saldo = leerImporte(inicial, true);
  if (editando) {
    return (
      <form className="space-y-3 py-3" onSubmit={(e) => { e.preventDefault(); if (nombre.trim() && saldo !== null) guardar.mutate(() => dineroApi.editarCuenta(cuenta.id, { name: nombre.trim(), openingBalance: saldo })); }}>
        <div className="grid grid-cols-2 gap-3">
          <Campo titulo="Nombre"><Input maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
          <Campo titulo="Saldo inicial (S/)"><Input inputMode="decimal" value={inicial} onChange={(e) => setInicial(e.target.value)} /></Campo>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditando(false)}>Cancelar</Button>
          <Button type="submit" size="sm" disabled={!nombre.trim() || saldo === null || guardar.isPending}>Guardar</Button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className={cn("text-sm font-medium truncate", cuenta.archivada && "text-muted-foreground")}>{cuenta.nombre}{cuenta.archivada && " (archivada)"}</p>
        <p className="text-xs text-muted-foreground">Saldo {dinero(cuenta.saldo)}</p>
      </div>
      <div className="flex shrink-0">
        {!cuenta.archivada && <Button size="icon" variant="ghost" aria-label={`Editar ${cuenta.nombre}`} onClick={() => setEditando(true)}><Pencil className="w-4 h-4" /></Button>}
        <Button size="sm" variant="ghost" disabled={guardar.isPending} onClick={() => guardar.mutate(() => dineroApi.editarCuenta(cuenta.id, { archived: !cuenta.archivada }))}>
          {cuenta.archivada ? "Volver a usar" : "Archivar"}
        </Button>
      </div>
    </div>
  );
}

function VentanaDeCuentas({ cuentas, onClose }: { cuentas: Cuenta[]; onClose: () => void }) {
  const [nombre, setNombre] = useState("");
  const [inicial, setInicial] = useState("");
  const crear = useGuardar(() => { setNombre(""); setInicial(""); });
  const saldo = inicial.trim() ? leerImporte(inicial, true) : 0;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cuentas</DialogTitle>
          <DialogDescription>Dónde está el dinero de la agencia. No pongas números de cuenta: basta un nombre que reconozcas.</DialogDescription>
        </DialogHeader>
        {cuentas.length > 0 && <div className="divide-y dark:divide-white/10">{cuentas.map((c) => <FilaDeCuenta key={c.id} cuenta={c} />)}</div>}
        <form className="space-y-3 rounded-xl border dark:border-white/10 p-3" onSubmit={(e) => { e.preventDefault(); if (nombre.trim() && saldo !== null) crear.mutate(() => dineroApi.crearCuenta({ name: nombre.trim(), openingBalance: saldo })); }}>
          <p className="text-sm font-semibold">Agregar cuenta</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Campo titulo="Nombre"><Input maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. BCP soles, Yape, Caja" /></Campo>
            <Campo titulo="Saldo inicial (S/)"><Input inputMode="decimal" value={inicial} onChange={(e) => setInicial(e.target.value)} placeholder="0.00" /></Campo>
          </div>
          <p className="text-xs text-muted-foreground">El saldo inicial es lo que había antes de empezar a anotar en Synkro.</p>
          <Button type="submit" size="sm" disabled={!nombre.trim() || saldo === null || crear.isPending}>Agregar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Cifra({ titulo, valor, detalle, tono }: { titulo: string; valor: number; detalle: string; tono?: string }) {
  return (
    <div className={cn("rounded-2xl border dark:border-white/10 p-4 space-y-1 min-w-0", tono ?? "bg-card")}>
      <p className="text-xs opacity-75">{titulo}</p>
      <p className="text-xl md:text-2xl font-bold tabular-nums whitespace-nowrap">{dinero(valor)}</p>
      <p className="text-xs opacity-75">{detalle}</p>
    </div>
  );
}

function ListaDeFilas({ titulo, tipo, filas, periodo, vacio, soloLectura, onMarcar, onDesmarcar, acciones }: {
  titulo: string; tipo: TipoDeMovimiento; filas: Fila[]; periodo: string; vacio: string; soloLectura: boolean;
  onMarcar: (f: Fila) => void; onDesmarcar: (f: Fila) => void; acciones: (f: Fila) => { texto: string; hacer: () => void }[];
}) {
  const hechas = filas.filter((f) => f.hecho).length;
  const total = filas.filter((f) => f.moneda === "PEN").reduce((s, f) => s + f.monto, 0);
  return (
    <section aria-label={titulo} className="rounded-2xl border dark:border-white/10 bg-card p-4 md:p-5 min-w-0">
      <div className="flex items-baseline justify-between gap-3 pb-2">
        <h3 className="font-semibold text-lg">{titulo}</h3>
        <span className="text-sm text-muted-foreground tabular-nums">{hechas} de {filas.length} · {dinero(total)}</span>
      </div>
      {filas.length === 0 && <p className="border-t dark:border-white/10 py-6 text-sm text-muted-foreground">{vacio}</p>}
      {filas.map((f) => {
        const menu = soloLectura ? [] : acciones(f);
        return (
          <div key={f.clave} className="flex items-center gap-3 border-t dark:border-white/10 py-2.5">
            <Checkbox id={f.clave} checked={f.hecho} disabled={soloLectura || !f.marcable} className="h-5 w-5" aria-label={`Marcar ${f.nombre}`}
              title={f.marcable ? undefined : "Se podrá marcar cuando se cobre lo anterior"} onCheckedChange={() => (f.hecho ? onDesmarcar(f) : onMarcar(f))} />
            <label htmlFor={f.clave} className={cn("flex-1 min-w-0", !soloLectura && f.marcable && "cursor-pointer")}>
              <span className={cn("block text-sm font-medium truncate", f.hecho && "text-muted-foreground line-through")}>{f.nombre}</span>
              <span className={cn("block text-xs text-muted-foreground", f.atrasado && "text-destructive dark:text-red-400")}>{detalleDeFila(f, periodo, tipo)}</span>
            </label>
            <span className={cn("text-sm font-semibold tabular-nums whitespace-nowrap", f.hecho && "text-green-700 dark:text-green-500")}>
              {f.estimado && !f.hecho && f.monto === 0 ? "—" : dinero(f.monto, f.moneda)}
            </span>
            {menu.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 -mr-1" aria-label={`Más opciones de ${f.nombre}`}><MoreHorizontal className="w-4 h-4" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {menu.map((a) => <DropdownMenuItem key={a.texto} onSelect={a.hacer}>{a.texto}</DropdownMenuItem>)}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !soloLectura && <span className="w-7 shrink-0" />}
          </div>
        );
      })}
    </section>
  );
}

/** Todo lo que entra y sale de la agencia en un mes. El contador lo ve, pero no lo cambia. */
export function ControlDeDinero() {
  const { user } = useAuth();
  const soloLectura = user?.role !== "admin";
  const actual = hoyEnLima().slice(0, 7);
  const [periodo, setPeriodo] = useState(actual);
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const confirmar = useGuardar(() => setPregunta(null));

  const { data: mes, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["dinero", periodo],
    queryFn: () => dineroApi.mes(periodo),
    placeholderData: keepPreviousData,
  });

  const desmarcar = (f: Fila) => setPregunta(f.origen === "pago"
    ? { titulo: "¿Eliminar este cobro?", boton: "Eliminar cobro", hacer: () => dineroApi.deshacerCobro(f.id),
        texto: `Se borrará el pago de ${dinero(f.monto, f.moneda)} de ${f.nombre}.${f.vence ? " Su próxima fecha de cobro volverá a la de antes, si nadie la cambió después." : ""}` }
    : { titulo: "¿Volver a dejarlo pendiente?", boton: "Dejar pendiente", hacer: () => dineroApi.deshacerApunte(f.id), texto: `${f.nombre}, ${dinero(f.monto)}. Se quitará de los movimientos y del saldo de la cuenta.` });

  const acciones = (tipo: TipoDeMovimiento) => (f: Fila) => {
    const editar = { texto: f.origen === "pago" ? "Cambiar cuenta" : "Editar", hacer: () => setVentana({ que: "editar", tipo, fila: f }) };
    if (f.origen === "pago") return [editar];
    if (f.origen === "fijo") {
      const dia = diaCorto(f.vence!, periodo);
      return [
        editar,
        { texto: "Omitir esta vez", hacer: () => setPregunta({ titulo: "¿Omitir esta vez?", boton: "Omitir", texto: `${f.nombre} del ${dia} no se contará. Los siguientes seguirán saliendo.`, hacer: () => dineroApi.omitirFijo(f.id, f.vence!) }) },
        { texto: "Dejar de repetir", hacer: () => setPregunta({ titulo: "¿Dejar de repetirlo?", boton: "Dejar de repetir", texto: `${f.nombre} ya no saldrá desde el ${dia}. Lo que ya se pagó se conserva.`, hacer: () => dineroApi.terminarFijo(f.id, f.vence!) }) },
      ];
    }
    if (f.origen === "apunte") {
      return f.recurringId ? [editar] : [editar, { texto: "Eliminar", hacer: () => setPregunta({ titulo: "¿Eliminar este movimiento?", boton: "Eliminar", texto: `${f.nombre}, ${dinero(f.monto)}. No se puede deshacer.`, hacer: () => dineroApi.eliminarApunte(f.id) }) }];
    }
    return [];
  };

  const pendientes = (filas: Fila[]) => { const n = filas.filter((f) => !f.hecho).length; return `${n} ${n === 1 ? "pendiente" : "pendientes"}`; };
  const cuentaDe = (id: string | null) => mes?.cuentas.find((c) => c.id === id)?.nombre ?? "Sin indicar";
  const movimientos = mes ? movimientosDe(mes.cobros, mes.pagos) : [];
  const activas = mes?.cuentas.filter((c) => !c.archivada) ?? [];

  return (
    <div id="fin-control" className="space-y-5 scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Control de dinero</h2>
          <p className="text-sm text-muted-foreground">Todo lo que entra y sale de la agencia.{!soloLectura && " Marca lo cobrado y lo pagado."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center justify-between rounded-lg border dark:border-white/10 max-sm:w-full">
            <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => setPeriodo(moverPeriodo(periodo, -1))}><ChevronLeft className="w-4 h-4" /></Button>
            <button type="button" onClick={() => setPeriodo(actual)} title="Ir al mes actual" className="min-w-[8.5rem] text-center text-sm font-semibold">{nombreDePeriodo(periodo)}</button>
            <Button variant="ghost" size="icon" aria-label="Mes siguiente" onClick={() => setPeriodo(moverPeriodo(periodo, 1))}><ChevronRight className="w-4 h-4" /></Button>
          </div>
          {!soloLectura && (
            <>
              <Button disabled={!mes} className="bg-[#1F7A4D] text-white hover:bg-[#1F7A4D]/90" onClick={() => setVentana({ que: "nuevo", tipo: "ingreso" })}><Plus className="w-4 h-4 mr-1.5" />Ingreso</Button>
              <Button disabled={!mes} className="bg-foreground text-background hover:bg-foreground/90" onClick={() => setVentana({ que: "nuevo", tipo: "gasto" })}><Minus className="w-4 h-4 mr-1.5" />Gasto</Button>
            </>
          )}
        </div>
      </div>

      {isLoading && <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>}
      {isError && !mes && (
        <div className="rounded-2xl border dark:border-white/10 p-6 text-sm space-y-3">
          <p>{mensajeDe(error)}</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>Reintentar</Button>
        </div>
      )}

      {mes && (
        <div className={cn("space-y-5 transition-opacity", isPlaceholderData && "opacity-50 pointer-events-none")}>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Cifra titulo="Ya cobrado" valor={mes.resumen.cobrado} detalle="Ingresos del mes" tono="bg-[#E3F3EA] text-[#0F4D2E] border-transparent dark:border-transparent" />
            <Cifra titulo="Falta por cobrar" valor={mes.resumen.porCobrar} detalle={pendientes(mes.cobros)} />
            <Cifra titulo="Ya pagado" valor={mes.resumen.pagado} detalle="Gastos del mes" />
            <Cifra titulo="Falta por pagar" valor={mes.resumen.porPagar} detalle={pendientes(mes.pagos)} tono="bg-[#FBE3DF] text-[#7A1C12] border-transparent dark:border-transparent" />
            <div className="col-span-2 lg:col-span-1"><Cifra titulo="Queda en el mes" valor={mes.resumen.queda} detalle="Ingresos − gastos, con lo pendiente" tono="bg-[#111111] text-white border-[#111111] dark:border-white/20" /></div>
          </div>
          {mes.resumen.enOtraMoneda > 0 && (
            <p className="text-xs text-muted-foreground">Las cifras de arriba son solo en soles: {mes.resumen.enOtraMoneda === 1 ? "hay 1 movimiento en otra moneda que no se suma" : `hay ${mes.resumen.enOtraMoneda} movimientos en otra moneda que no se suman`}.</p>
          )}
          {mes.sinFecha.length > 0 && (
            <p className="rounded-xl border border-[#FCCB34]/60 bg-[#FCCB34]/10 px-4 py-3 text-sm">
              Con plan pero sin fecha de cobro, por eso no salen en la lista: <b>{mes.sinFecha.join(", ")}</b>. Ponles la fecha desde Cartera y cobros, en la ficha del cliente.
            </p>
          )}

          <div className="grid gap-5 xl:grid-cols-2 items-start">
            <div id="fin-por-cobrar" className="min-w-0 scroll-mt-28"><ListaDeFilas titulo="Por cobrar" tipo="ingreso" filas={mes.cobros} periodo={periodo} soloLectura={soloLectura} vacio="No hay cobros en este mes."
              onMarcar={(fila) => setVentana({ que: "marcar", tipo: "ingreso", fila })} onDesmarcar={desmarcar} acciones={acciones("ingreso")} /></div>
            <div id="fin-por-pagar" className="min-w-0 scroll-mt-28"><ListaDeFilas titulo="Por pagar" tipo="gasto" filas={mes.pagos} periodo={periodo} soloLectura={soloLectura}
              vacio={soloLectura ? "No hay gastos en este mes." : "No hay gastos en este mes. Anota el primero con «Gasto»; si se repite, saldrá solo cada mes."}
              onMarcar={(fila) => setVentana({ que: "marcar", tipo: "gasto", fila })} onDesmarcar={desmarcar} acciones={acciones("gasto")} /></div>
          </div>

          <section id="fin-movimientos" aria-label="Movimientos del mes" className="scroll-mt-28 rounded-2xl border dark:border-white/10 bg-card min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-5 pt-4 pb-3">
              <h3 className="font-semibold text-lg">Movimientos del mes</h3>
              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                {activas.map((c) => <span key={c.id} className="rounded-full bg-secondary px-2.5 py-1 tabular-nums" title="Saldo de hoy">{c.nombre} · {dinero(c.saldo)}</span>)}
                {!soloLectura && <Button size="sm" variant="outline" onClick={() => setVentana({ que: "cuentas" })}><Wallet className="w-4 h-4 mr-1.5" />{activas.length ? "Cuentas" : "Agregar cuentas"}</Button>}
              </div>
            </div>
            {movimientos.length === 0 ? <p className="border-t dark:border-white/10 px-5 py-6 text-sm text-muted-foreground">Todavía no se movió dinero en este mes.</p> : (
              <table className="w-full text-sm">
                <thead className="hidden sm:table-header-group text-left text-xs text-muted-foreground">
                  <tr>{["Fecha", "Motivo", "¿Dónde está el dinero?", "¿Qué es?"].map((h) => <th key={h} className="px-2 py-2 first:pl-5 font-semibold">{h}</th>)}<th className="px-5 py-2 text-right font-semibold">Importe</th></tr>
                </thead>
                <tbody>
                  {movimientos.map((m) => (
                    <tr key={m.clave} className="border-t dark:border-white/10">
                      <td className="hidden sm:table-cell pl-5 pr-2 py-2.5 text-muted-foreground whitespace-nowrap">{diaCorto(m.pagadoEl!, periodo)}</td>
                      <td className="pl-4 sm:pl-2 pr-2 py-2.5 font-medium">
                        {m.nombre}
                        <span className="sm:hidden block text-xs font-normal text-muted-foreground">{diaCorto(m.pagadoEl!, periodo)} · {cuentaDe(m.cuentaId)} · {m.categoria}</span>
                      </td>
                      <td className="hidden sm:table-cell px-2 py-2.5">{cuentaDe(m.cuentaId)}</td>
                      <td className="hidden sm:table-cell px-2 py-2.5 text-muted-foreground">{m.categoria}</td>
                      <td className={cn("px-4 sm:px-5 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap", m.tipo === "ingreso" && "text-green-700 dark:text-green-500")}>
                        {m.tipo === "ingreso" ? "+" : "−"} {dinero(m.monto, m.moneda)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {mes && ventana && (ventana.que === "cuentas"
        ? <VentanaDeCuentas cuentas={mes.cuentas} onClose={() => setVentana(null)} />
        : <VentanaDeMovimiento ventana={ventana} mes={mes} onClose={() => setVentana(null)} />)}

      <AlertDialog open={!!pregunta} onOpenChange={(v) => !v && !confirmar.isPending && setPregunta(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pregunta?.titulo}</AlertDialogTitle>
            <AlertDialogDescription>{pregunta?.texto}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={confirmar.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={confirmar.isPending} onClick={(e) => { e.preventDefault(); if (pregunta) confirmar.mutate(pregunta.hacer); }}>{pregunta?.boton}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
