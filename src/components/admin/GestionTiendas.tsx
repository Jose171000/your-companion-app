import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Search, Star, Trash2, UserPlus, Users } from "lucide-react";
import { adminApi, TiendaEnGestion } from "@/lib/admin-api";
import { agruparPorCuenta, Candidato, candidatos, FiltroDeGestion, resumenDeGestion } from "@/lib/gestion-logic";
import { CuentaDeGoogle } from "./CuentaDeGoogle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const FILTROS: { valor: FiltroDeGestion; texto: string }[] = [
  { valor: "todas", texto: "Todas" },
  { valor: "gestionadas", texto: "Gestionadas" },
  { valor: "sync", texto: "Solo sincronización" },
  { valor: "por-asignar", texto: "Por asignar" },
];

const TIPOS: Record<Candidato["tipo"], string> = { superadmin: "Superadmin", equipo: "Sin tienda propia", cliente: "Cliente" };

/** El servidor devuelve los errores dentro de la respuesta; aquí se vuelven excepciones para que la mutación los muestre. */
async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

function useCambio<V>(accion: (v: V) => Promise<unknown>, alTerminar?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSuccess: () => alTerminar?.(),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-gestion"] });
      queryClient.invalidateQueries({ queryKey: ["stores"] });
    },
  });
}

/** Buscar y elegir una cuenta para ponerla de responsable. */
function ElegirPersona({ tiendas, yaAsignados, elegido, onElegir }: { tiendas: TiendaEnGestion[]; yaAsignados: string[]; elegido: Candidato | null; onElegir: (c: Candidato | null) => void }) {
  const [busqueda, setBusqueda] = useState("");
  const cuentasQuery = useQuery({ queryKey: ["admin-clients"], queryFn: () => adminApi.getClients(), staleTime: 30_000 });
  const lista = candidatos(cuentasQuery.data?.data ?? [], tiendas, yaAsignados, busqueda);

  if (elegido) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border/60 p-3">
        <span className="flex-1 min-w-0 text-sm truncate">{elegido.nombre} · {elegido.email}</span>
        <Button size="sm" variant="ghost" onClick={() => { onElegir(null); setBusqueda(""); }}>Cambiar</Button>
      </div>
    );
  }
  return (
    <>
      <Input id="buscar-responsable" aria-label="Buscar persona" placeholder="Buscar por nombre o correo…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      <div className="max-h-48 overflow-y-auto rounded-lg border border-border/60 divide-y divide-border/50">
        {cuentasQuery.isLoading && <p className="p-3 text-sm text-muted-foreground">Cargando cuentas…</p>}
        {!cuentasQuery.isLoading && lista.length === 0 && <p className="p-3 text-sm text-muted-foreground">No hay cuentas que coincidan.</p>}
        {lista.slice(0, 50).map((c) => (
          <button key={c.id} type="button" onClick={() => onElegir(c)} className="flex w-full items-center gap-2 p-3 text-left hover:bg-muted/50">
            <span className="flex-1 min-w-0">
              <span className="block text-sm truncate">{c.nombre}</span>
              <span className="block text-xs text-muted-foreground truncate">{c.email}</span>
            </span>
            <Badge variant="outline" className="text-[10px] shrink-0">{TIPOS[c.tipo]}</Badge>
          </button>
        ))}
      </div>
    </>
  );
}

/** Un responsable para varias tiendas a la vez. */
function LoteDialog({ seleccion, tiendas, onClose, onHecho }: { seleccion: TiendaEnGestion[]; tiendas: TiendaEnGestion[]; onClose: () => void; onHecho: () => void }) {
  const [elegido, setElegido] = useState<Candidato | null>(null);
  const [area, setArea] = useState("");
  const [principal, setPrincipal] = useState(true);
  const sinGestion = seleccion.filter((t) => !t.managed).length;

  const asignar = useCambio(
    (userId: string) => exigir(adminApi.gestionEnLote({
      storeIds: seleccion.map((t) => t.id),
      userId,
      principal,
      ...(area.trim() ? { area: area.trim() } : {}),
      ...(sinGestion ? { managed: true } : {}),
    })),
    () => { toast.success(`Responsable asignado a ${seleccion.length} ${seleccion.length === 1 ? "tienda" : "tiendas"}`); onHecho(); },
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !asignar.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Asignar responsable a {seleccion.length} {seleccion.length === 1 ? "tienda" : "tiendas"}</DialogTitle>
          <DialogDescription>{seleccion.map((t) => t.name).join(", ")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <ElegirPersona tiendas={tiendas} yaAsignados={[]} elegido={elegido} onElegir={setElegido} />
          {elegido?.tipo === "cliente" && (
            <p className="flex gap-2 rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              Esta cuenta tiene su propia tienda: parece un cliente. Si la asignas, verá los datos de todas las seleccionadas.
            </p>
          )}
          <div className="space-y-1">
            <Label htmlFor="area-lote">De qué se ocupa (opcional)</Label>
            <Input id="area-lote" maxLength={60} placeholder="Marketplaces, publicidad…" value={area} onChange={(e) => setArea(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={principal} onCheckedChange={(v) => setPrincipal(v === true)} />
            Que sea el responsable principal en todas
          </label>
          {sinGestion > 0 && (
            <p className="text-sm text-muted-foreground">
              {sinGestion === 1 ? "Una de ellas está" : `${sinGestion} de ellas están`} en solo sincronización y {sinGestion === 1 ? "pasará" : "pasarán"} a gestión.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={asignar.isPending} onClick={onClose}>Cancelar</Button>
          <Button className="gap-1.5" disabled={!elegido || asignar.isPending} onClick={() => elegido && asignar.mutate(elegido.id)}>
            {asignar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            Asignar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Responsables de una tienda gestionada: ver, hacer principal, quitar y agregar. */
function ResponsablesDialog({ tienda, tiendas, onClose }: { tienda: TiendaEnGestion; tiendas: TiendaEnGestion[]; onClose: () => void }) {
  const [elegido, setElegido] = useState<Candidato | null>(null);
  const [area, setArea] = useState("");
  const [atodas, setAtodas] = useState(false);

  const hermanas = tiendas.filter((t) => t.managed && t.owner?.id === tienda.owner?.id).length;

  const limpiar = () => { setElegido(null); setArea(""); setAtodas(false); };
  const asignar = useCambio(
    (userId: string) => {
      const dto = { userId, ...(area.trim() ? { area: area.trim() } : {}) };
      return atodas && tienda.owner ? exigir(adminApi.asignarResponsableACuenta(tienda.owner.id, dto)) : exigir(adminApi.asignarResponsable(tienda.id, dto));
    },
    () => { toast.success("Responsable asignado"); limpiar(); },
  );
  const hacerPrincipal = useCambio((userId: string) => exigir(adminApi.asignarResponsable(tienda.id, { userId, principal: true })));
  const quitar = useCambio((userId: string) => exigir(adminApi.quitarResponsable(tienda.id, userId)));
  const ocupado = asignar.isPending || hacerPrincipal.isPending || quitar.isPending;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Responsables de {tienda.name}</DialogTitle>
          <DialogDescription>
            Entran a la tienda como un Editor que además aprueba cambios. No ven el equipo del cliente ni los cobros. El principal asume por defecto lo operativo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {tienda.responsables.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay nadie a cargo: lo de esta tienda lo asume Synkro.</p>}
          {tienda.responsables.map((r) => (
            <div key={r.userId} className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 p-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{r.name}</p>
                <p className="text-xs text-muted-foreground truncate">{[r.area, r.email].filter(Boolean).join(" · ")}</p>
              </div>
              {r.principal ? (
                <Badge className="bg-[#FCCB34] text-[#111] hover:bg-[#FCCB34]">Principal</Badge>
              ) : (
                <Button size="sm" variant="outline" disabled={ocupado} onClick={() => hacerPrincipal.mutate(r.userId)}>Hacer principal</Button>
              )}
              <Button size="icon" variant="ghost" aria-label={`Quitar a ${r.name}`} disabled={ocupado} onClick={() => quitar.mutate(r.userId)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="space-y-3 border-t border-border/60 pt-4">
          <Label htmlFor="buscar-responsable">Agregar responsable</Label>
          <ElegirPersona tiendas={tiendas} yaAsignados={tienda.responsables.map((r) => r.userId)} elegido={elegido} onElegir={setElegido} />
          {elegido && (
            <div className="space-y-3">
              {elegido.tipo === "cliente" && (
                <p className="flex gap-2 rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  Esta cuenta tiene su propia tienda: parece un cliente. Si la asignas, verá los datos de {tienda.name}.
                </p>
              )}
              <div className="space-y-1">
                <Label htmlFor="area-responsable">De qué se ocupa (opcional)</Label>
                <Input id="area-responsable" maxLength={60} placeholder="Marketplaces, publicidad…" value={area} onChange={(e) => setArea(e.target.value)} />
              </div>
              {hermanas > 1 && (
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox checked={atodas} onCheckedChange={(v) => setAtodas(v === true)} />
                  Asignar a las {hermanas} tiendas gestionadas de esta cuenta
                </label>
              )}
              <Button className="gap-1.5" disabled={ocupado} onClick={() => asignar.mutate(elegido.id)}>
                {asignar.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                Asignar
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * La pestaña «Gestión» del superadmin: todas las cuentas y tiendas, cuáles gestiona la agencia y quién está a cargo de cada una
 * (docs/modulo-gestion-estrategia.md en el repo del servidor). El servidor comprueba que solo un superadmin pueda cambiarlo.
 */
export function GestionTiendas() {
  const [filtro, setFiltro] = useState<FiltroDeGestion>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [porCambiar, setPorCambiar] = useState<TiendaEnGestion | null>(null);
  const [conResponsables, setConResponsables] = useState<string | null>(null);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [lote, setLote] = useState<"asignar" | "gestionar" | "quitar" | null>(null);

  const query = useQuery({ queryKey: ["admin-gestion"], queryFn: () => exigir(adminApi.gestionTiendas()) });
  const tiendas = useMemo(() => query.data ?? [], [query.data]);
  const cuentas = useMemo(() => agruparPorCuenta(tiendas, filtro, busqueda), [tiendas, filtro, busqueda]);
  const resumen = resumenDeGestion(tiendas);
  const abierta = tiendas.find((t) => t.id === conResponsables) ?? null;
  // La selección se mantiene al filtrar o buscar; la barra dice cuántas hay en total.
  const seleccion = tiendas.filter((t) => marcadas.has(t.id));
  const visibles = cuentas.flatMap((c) => c.tiendas.map((t) => t.id));
  const marcar = (ids: string[], si: boolean) => setMarcadas((antes) => {
    const despues = new Set(antes);
    ids.forEach((id) => (si ? despues.add(id) : despues.delete(id)));
    return despues;
  });
  const estadoDe = (ids: string[]) => {
    const n = ids.filter((id) => marcadas.has(id)).length;
    return n === 0 ? false : n === ids.length ? true : ("indeterminate" as const);
  };
  const terminarLote = () => { setLote(null); setMarcadas(new Set()); };

  const cambiarLote = useCambio(
    (managed: boolean) => exigir(adminApi.gestionEnLote({ storeIds: seleccion.map((t) => t.id), managed })),
    () => { toast.success("Tiendas actualizadas"); terminarLote(); },
  );

  const cambiar = useCambio(
    (t: TiendaEnGestion) => exigir(adminApi.cambiarGestion(t.id, !t.managed)),
    () => {
      toast.success(porCambiar?.managed ? "La tienda quedó en solo sincronización" : "La tienda pasó a gestión");
      // Al entrar a gestión sin nadie a cargo, se ofrece asignar de una vez.
      if (porCambiar && !porCambiar.managed && porCambiar.responsables.length === 0) setConResponsables(porCambiar.id);
      setPorCambiar(null);
    },
  );

  if (query.isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (query.isError) return <p className="text-sm text-destructive">No se pudo cargar la gestión: {(query.error as Error).message}</p>;

  return (
    <div className="space-y-4 min-w-0">
      <CuentaDeGoogle />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[["Tiendas gestionadas", resumen.gestionadas], ["Solo sincronización", resumen.sync], ["Gestionadas sin responsable", resumen.porAsignar]].map(([texto, n]) => (
          <div key={texto} className="glass rounded-2xl p-4">
            <p className="text-sm text-muted-foreground">{texto}</p>
            <p className="text-2xl font-semibold">{n}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar cuenta, tienda o responsable…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar tiendas">
          {FILTROS.map((f) => (
            <Button key={f.valor} size="sm" variant={filtro === f.valor ? "default" : "outline"} aria-pressed={filtro === f.valor} onClick={() => setFiltro(f.valor)}>
              {f.texto}
            </Button>
          ))}
        </div>
      </div>

      {cuentas.length === 0 && <p className="text-sm text-muted-foreground">No hay tiendas con ese filtro.</p>}

      {visibles.length > 0 && (
        <label className="flex w-fit items-center gap-2 text-sm cursor-pointer select-none">
          <Checkbox checked={estadoDe(visibles)} onCheckedChange={(v) => marcar(visibles, v === true)} />
          Seleccionar las {visibles.length} que se ven
        </label>
      )}

      {seleccion.length > 0 && (
        <div className="sticky top-20 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-[#FCCB34]/60 bg-card p-3 shadow-lg">
          <span className="text-sm font-medium mr-auto">{seleccion.length} {seleccion.length === 1 ? "tienda seleccionada" : "tiendas seleccionadas"}</span>
          <Button size="sm" className="gap-1.5" onClick={() => setLote("asignar")}><UserPlus className="w-4 h-4" /> Asignar responsable</Button>
          {seleccion.some((t) => !t.managed) && <Button size="sm" variant="outline" onClick={() => setLote("gestionar")}>Pasar a gestión</Button>}
          {seleccion.some((t) => t.managed) && <Button size="sm" variant="outline" onClick={() => setLote("quitar")}>Quitar de gestión</Button>}
          <Button size="sm" variant="ghost" onClick={() => setMarcadas(new Set())}>Limpiar</Button>
        </div>
      )}

      {cuentas.map((c) => (
        <div key={c.id} className="glass rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2 bg-muted/40 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <Checkbox aria-label={`Seleccionar las tiendas de ${c.nombre}`} checked={estadoDe(c.tiendas.map((t) => t.id))} onCheckedChange={(v) => marcar(c.tiendas.map((t) => t.id), v === true)} />
              <span className="font-semibold">{c.nombre}</span>
              <span className="ml-2 text-xs text-muted-foreground break-all">{c.email}</span>
            </div>
            <span className="text-xs text-muted-foreground">{c.gestionadas} de {c.total} {c.total === 1 ? "tienda gestionada" : "tiendas gestionadas"}</span>
          </div>
          <div className="divide-y divide-border/50">
            {c.tiendas.map((t) => (
              <div key={t.id} className={cn("flex flex-col md:flex-row md:items-center gap-3 px-4 py-3", marcadas.has(t.id) && "bg-[#FCCB34]/10")}>
                <Checkbox aria-label={`Seleccionar ${t.name}`} checked={marcadas.has(t.id)} onCheckedChange={(v) => marcar([t.id], v === true)} />
                <div className="md:w-1/4 min-w-0">
                  <p className="font-medium truncate">{t.name}</p>
                  <Badge variant="outline" className={cn("mt-1 text-[10px]", t.managed && "border-green-500/40 text-green-600 dark:text-green-400")}>
                    {t.managed ? "Gestionada" : "Solo sincronización"}
                  </Badge>
                </div>
                <div className="flex-1 flex flex-wrap items-center gap-1.5 min-w-0">
                  {t.porAsignar && <Badge variant="outline" className="border-yellow-500/40 text-yellow-600 dark:text-yellow-400">Por asignar</Badge>}
                  {t.managed && t.responsables.map((r) => (
                    <Badge key={r.userId} variant="secondary" className="gap-1 font-normal">
                      {r.principal && <Star className="w-3 h-3 fill-current" aria-label="Principal" />}
                      {r.name}{r.area ? ` · ${r.area}` : ""}
                    </Badge>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 md:justify-end">
                  {t.managed && (
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setConResponsables(t.id)}>
                      <Users className="w-4 h-4" /> Responsables
                    </Button>
                  )}
                  <Button size="sm" variant={t.managed ? "ghost" : "default"} onClick={() => setPorCambiar(t)}>
                    {t.managed ? "Quitar de gestión" : "Pasar a gestión"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {abierta && <ResponsablesDialog tienda={abierta} tiendas={tiendas} onClose={() => setConResponsables(null)} />}

      {lote === "asignar" && <LoteDialog seleccion={seleccion} tiendas={tiendas} onClose={() => setLote(null)} onHecho={terminarLote} />}

      <Dialog open={lote === "gestionar" || lote === "quitar"} onOpenChange={(o) => !o && !cambiarLote.isPending && setLote(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{lote === "quitar" ? "Quitar de gestión" : "Pasar a gestión"}: {seleccion.filter((t) => t.managed === (lote === "quitar")).length} tiendas</DialogTitle>
            <DialogDescription>
              {seleccion.filter((t) => t.managed === (lote === "quitar")).map((t) => t.name).join(", ")}
              {lote === "quitar" ? ". Sus responsables pierden el acceso al momento; se conservan por si vuelven." : ". Después puedes asignarles responsable."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={cambiarLote.isPending} onClick={() => setLote(null)}>Cancelar</Button>
            <Button variant={lote === "quitar" ? "destructive" : "default"} disabled={cambiarLote.isPending} onClick={() => cambiarLote.mutate(lote !== "quitar")}>
              {cambiarLote.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={porCambiar !== null} onOpenChange={(o) => !o && !cambiar.isPending && setPorCambiar(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{porCambiar?.managed ? "Quitar de gestión" : "Pasar a gestión"}: {porCambiar?.name}</DialogTitle>
            <DialogDescription>
              {porCambiar?.managed
                ? "Los responsables pierden el acceso a esta tienda al momento. Se conservan, y lo recuperan si vuelve a gestión."
                : porCambiar?.responsables.length
                  ? "Sus responsables anteriores vuelven a tener acceso."
                  : "Después podrás asignar quién queda a cargo."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={cambiar.isPending} onClick={() => setPorCambiar(null)}>Cancelar</Button>
            <Button variant={porCambiar?.managed ? "destructive" : "default"} disabled={cambiar.isPending} onClick={() => porCambiar && cambiar.mutate(porCambiar)}>
              {cambiar.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
