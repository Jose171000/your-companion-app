import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Star } from "lucide-react";
import { estrategiaApi, CuentaDelPortafolio, TiendaDeCuenta } from "@/lib/estrategia-api";
import { adminApi } from "@/lib/admin-api";
import { estadoDeTienda, filtrarCuentas, FiltroDePortafolio, fechaYHora, iniciales, separarPortafolio } from "@/lib/estrategia-logic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { BandejaDeSolicitudes } from "./Solicitudes";

const FILTROS: { id: FiltroDePortafolio; titulo: string }[] = [
  { id: "todas", titulo: "Todas" },
  { id: "gestionadas", titulo: "Gestionadas" },
  { id: "sync", titulo: "Solo sincronización" },
  { id: "riesgo", titulo: "En riesgo" },
];

const COLOR = { riesgo: "text-orange-500", bien: "text-sky-600 dark:text-sky-400", asignar: "text-orange-500", sync: "text-muted-foreground" };

function Cifra({ titulo, valor, aviso }: { titulo: string; valor: number; aviso?: boolean }) {
  return (
    <div className="glass rounded-2xl p-3 min-w-0">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={cn("text-2xl font-bold", aviso && valor > 0 && "text-orange-500")}>{valor}</p>
    </div>
  );
}

function FilaDeTienda({ t, superadmin, onAbrir, onGestion }: { t: TiendaDeCuenta; superadmin: boolean; onAbrir: () => void; onGestion: () => void }) {
  const estado = estadoDeTienda(t);
  const principal = t.responsables.find((r) => r.principal) ?? t.responsables[0];
  const mas = t.responsables.length - 1;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 py-3">
      <button type="button" onClick={onAbrir} className="flex-1 min-w-[180px] text-left">
        <p className="text-sm font-semibold hover:underline break-words">{t.name}</p>
        <p className="text-xs text-muted-foreground">
          {t.managed
            ? `Gestionada · ${t.proyectos} ${t.proyectos === 1 ? "proyecto activo" : "proyectos activos"}`
            : t.pidioGestion ? "Solo sincronización · pidió pasar a gestión" : "Solo sincronización"}
          {t.solicitudes > 0 ? ` · ${t.solicitudes} ${t.solicitudes === 1 ? "solicitud abierta" : "solicitudes abiertas"}` : ""}
        </p>
      </button>

      <div className="flex items-center gap-2 w-44 min-w-0">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold" aria-hidden="true">
          {principal ? iniciales(principal.name) : "–"}
        </span>
        <span className="text-xs truncate">
          {principal ? <>{principal.principal && <Star className="inline w-3 h-3 mr-0.5 fill-current" aria-label="Principal" />}{principal.name}{mas > 0 ? ` +${mas}` : ""}</> : t.managed ? "Sin asignar" : "Sin responsable"}
        </span>
      </div>

      <div className="flex items-center gap-2 w-40">
        <Progress value={t.managed ? t.avance ?? 0 : 0} aria-label={`Avance de ${t.name}`} />
        <span className="w-10 text-right text-sm font-semibold" title={t.avanceDelObjetivo ? "Avance del objetivo" : "Avance de los pendientes"}>
          {t.managed && t.avance !== null ? `${t.avance}%` : "–"}
        </span>
      </div>

      <div className="w-36">
        <p className={cn("text-xs font-semibold", COLOR[estado.tono])}>{estado.texto}</p>
        <p className="text-xs text-muted-foreground">{t.proximaReunion ? fechaYHora(t.proximaReunion) : "Sin reunión"}</p>
      </div>

      <div className="w-36 flex justify-end">
        {superadmin && (
          <Button size="sm" variant={t.managed ? "outline" : "default"} onClick={onGestion}>
            {t.managed ? "Quitar de gestión" : "Pasar a gestión"}
          </Button>
        )}
      </div>
    </div>
  );
}

/** El portafolio de la agencia: cifras, cuentas con sus tiendas y carga por responsable. Al abrir una tienda se pasa a sus pestañas. */
export function Portafolio({ onAbrir }: { onAbrir: (tienda: TiendaDeCuenta, cuenta: CuentaDelPortafolio) => void }) {
  const queryClient = useQueryClient();
  const [filtro, setFiltro] = useState<FiltroDePortafolio>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [cambio, setCambio] = useState<TiendaDeCuenta | null>(null);
  const [verSync, setVerSync] = useState(false);
  const query = useQuery({
    queryKey: ["estrategia-portafolio"],
    queryFn: async () => {
      const r = await estrategiaApi.resumenDelPortafolio();
      if (r.error) throw new Error(r.error);
      return r.data!;
    },
  });
  const gestionar = useMutation({
    mutationFn: async (t: TiendaDeCuenta) => {
      const r = await adminApi.cambiarGestion(t.id, !t.managed);
      if (r.error) throw new Error(r.error);
    },
    onSuccess: (_, t) => toast.success(t.managed ? "La tienda vuelve a solo sincronización" : "Tienda en gestión: asígnale un responsable en Superadmin › Gestión"),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      ["estrategia-portafolio", "admin-gestion-tiendas"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    },
  });

  if (query.isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (query.isError || !query.data) return <p className="text-sm text-destructive">No se pudo cargar el portafolio: {(query.error as Error)?.message}</p>;
  const { superadmin, cifras, cuentas, carga } = query.data;
  const visibles = filtrarCuentas(cuentas, filtro, busqueda);
  const maxima = Math.max(1, ...carga.map((c) => c.proyectos));
  const { gestionadas, sync } = separarPortafolio(visibles);
  const cuantasSync = sync.reduce((n, c) => n + c.tiendas.length, 0);
  // Al buscar o filtrar por solo sincronización se muestran sin tener que desplegar.
  const abrirSync = verSync || filtro === "sync" || busqueda.trim() !== "" || gestionadas.length === 0;

  const cuenta = (c: CuentaDelPortafolio) => (
    <section key={c.id} className="glass rounded-2xl p-4 min-w-0" aria-label={c.name}>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{c.name}</h3>
          <p className="text-xs text-muted-foreground">
            {c.ruc ? `RUC ${c.ruc} · ` : ""}{c.tiendas.length} {c.tiendas.length === 1 ? "tienda" : "tiendas"}
          </p>
        </div>
        {c.avance !== null && c.tiendas.some((t) => t.managed) && <Badge variant="outline" className="font-normal">Avance de la cuenta {c.avance}%</Badge>}
      </div>
      {c.tiendas.map((t) => (
        <FilaDeTienda key={t.id} t={t} superadmin={superadmin} onAbrir={() => onAbrir(t, c)} onGestion={() => setCambio(t)} />
      ))}
    </section>
  );

  return (
    <div className="space-y-4 min-w-0">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Cifra titulo="Cuentas" valor={cifras.cuentas} />
        <Cifra titulo="Tiendas gestionadas" valor={cifras.gestionadas} />
        {superadmin && <Cifra titulo="Solo sincronización" valor={cifras.soloSync} />}
        <Cifra titulo="Proyectos en marcha" valor={cifras.proyectos} />
        <Cifra titulo="Tiendas en riesgo" valor={cifras.enRiesgo} aviso />
        <Cifra titulo="Esperan al cliente" valor={cifras.aprobaciones} />
        <Cifra titulo="Solicitudes nuevas" valor={cifras.solicitudes} />
        <Cifra titulo="Reuniones esta semana" valor={cifras.reunionesSemana} />
      </div>

      {superadmin && <BandejaDeSolicitudes />}

      <div className="flex flex-wrap items-center gap-2">
        {FILTROS.filter((f) => superadmin || f.id !== "sync").map((f) => (
          <Button key={f.id} size="sm" className="rounded-full" variant={filtro === f.id ? "default" : "outline"} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>
            {f.titulo}
          </Button>
        ))}
        <div className="relative w-full sm:w-72 sm:ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" aria-label="Buscar" placeholder="Buscar tienda, cuenta o responsable…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
      </div>

      {cuentas.length === 0 && <p className="text-sm text-muted-foreground">No hay tiendas a tu cargo. Un superadmin las asigna en Superadmin → Gestión.</p>}
      {cuentas.length > 0 && visibles.length === 0 && <p className="text-sm text-muted-foreground">Ninguna tienda coincide.</p>}

      {gestionadas.map(cuenta)}

      {cuantasSync > 0 && (
        <>
          <Button variant="outline" className="w-full" aria-expanded={abrirSync} onClick={() => setVerSync(!verSync)}>
            {abrirSync ? "Solo sincronización" : "Ver las de solo sincronización"} ({cuantasSync})
          </Button>
          {abrirSync && sync.map(cuenta)}
        </>
      )}

      {carga.length > 0 && (
        <section className="glass rounded-2xl p-4 space-y-2" aria-label="Carga por responsable">
          <h3 className="font-semibold">Carga por responsable</h3>
          <p className="text-xs text-muted-foreground">Proyectos activos por persona</p>
          {carga.map((p) => (
            <div key={p.userId} className="flex items-center gap-3">
              <span className="w-40 truncate text-sm">{p.name}</span>
              <Progress value={(p.proyectos / maxima) * 100} aria-label={`Carga de ${p.name}`} />
              <span className="w-6 text-right text-sm font-semibold">{p.proyectos}</span>
            </div>
          ))}
        </section>
      )}

      <AlertDialog open={cambio !== null} onOpenChange={(o) => !o && setCambio(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{cambio?.managed ? `¿Quitar de gestión «${cambio.name}»?` : `¿Pasar a gestión «${cambio?.name}»?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {cambio?.managed
                ? "Vuelve a solo sincronización. Su objetivo, proyectos y pendientes se conservan y reaparecen si vuelve a gestión."
                : "La tienda activa objetivos, proyectos y pendientes, y sus clientes los verán en «Estrategia»."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => cambio && gestionar.mutate(cambio)}>{cambio?.managed ? "Quitar de gestión" : "Pasar a gestión"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
