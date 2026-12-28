import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RotateCcw, UserPlus } from "lucide-react";
import { useStores } from "@/contexts/StoreContext";
import { ManageStoreDialog } from "@/components/stores/ManageStoreDialog";
import { asignacionDeValor, RolePicker, valorDeRol, type ValorDeRol } from "@/components/stores/RolePicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { estrategiaApi, type PersonaDeTienda, type TablaDeRoles } from "@/lib/estrategia-api";
import { alternar, cambiosEntre, COLUMNAS_DE_ROL, type AccionDeEstrategia, type ColumnaDeRol, type Matriz, type TipoDeCliente } from "@/lib/roles-estrategia-logic";
import { iniciales } from "@/lib/estrategia-logic";
import { storesApi, type StoreSummary } from "@/lib/stores-api";
import { cn } from "@/lib/utils";

async function exigir<T>(peticion: Promise<{ data?: T; error?: string }>): Promise<T> {
  const r = await peticion;
  if (r.error) throw new Error(r.error);
  return r.data as T;
}

const CLAVE = ["estrategia-roles"];
const casilla = "h-5 w-5 rounded-md border-[#8A887F] data-[state=checked]:border-[#111111] data-[state=checked]:bg-[#111111] data-[state=checked]:text-white dark:data-[state=checked]:border-[#FCCB34] dark:data-[state=checked]:bg-[#FCCB34] dark:data-[state=checked]:text-[#111111]";
const INVITAR = "Invitar personas a la cuenta";
/** Esto no cambia con el tipo de cliente: el equipo de una tienda es siempre de su dueño (y del superadmin). */
const invita = (c: ColumnaDeRol) => c === "dueno";

/** Superadmin: qué puede ver, crear y aprobar cada rol en Estrategia según el tipo de cliente, y las personas de una tienda. */
export function RolesDeEstrategia() {
  const queryClient = useQueryClient();
  const tabla = useQuery({ queryKey: CLAVE, queryFn: () => exigir(estrategiaApi.rolesDeEstrategia()) });
  const [tipo, setTipo] = useState<TipoDeCliente>("agencia");
  // Lo marcado sin guardar, por tipo: cambiar de tipo no lo pierde.
  const [borradores, setBorradores] = useState<Partial<Record<TipoDeCliente, Matriz>>>({});
  const [rol, setRol] = useState<ColumnaDeRol>("dueno");
  const [restaurando, setRestaurando] = useState(false);

  const alGuardar = (mensaje: string) => (data: TablaDeRoles, t: TipoDeCliente) => {
    queryClient.setQueryData(CLAVE, data);
    // Lo que cada quien puede hacer viaja con el tablero, el plan y las reuniones.
    ["estrategia-tablero", "estrategia-plan", "estrategia-realizadas", "estrategia-reunion"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    setBorradores((b) => ({ ...b, [t]: undefined }));
    setRestaurando(false);
    toast.success(mensaje);
  };
  const onError = (e: Error) => toast.error(e.message);
  const guardar = useMutation({ mutationFn: (t: TipoDeCliente) => exigir(estrategiaApi.guardarRoles(t, borradores[t]!)), onSuccess: alGuardar("Permisos guardados: valen desde ahora"), onError });
  const restaurar = useMutation({ mutationFn: (t: TipoDeCliente) => exigir(estrategiaApi.restaurarRoles(t)), onSuccess: alGuardar("Volvieron los permisos iniciales"), onError });

  if (tabla.isLoading) return <Skeleton className="h-96 w-full rounded-2xl" />;
  if (tabla.isError || !tabla.data) return <p className="text-sm text-destructive">No se pudieron cargar los permisos: {(tabla.error as Error)?.message}</p>;

  const { acciones, tipos, tiendas } = tabla.data;
  const actual = tipos.find((t) => t.id === tipo)!;
  const matriz = borradores[tipo] ?? actual.matriz;
  const cambios = cambiosEntre(actual.matriz, matriz);
  const ocupado = guardar.isPending || restaurar.isPending;
  const tocar = (a: AccionDeEstrategia, c: ColumnaDeRol) => setBorradores((b) => ({ ...b, [tipo]: alternar(matriz, a, c) }));
  const nombreDe = (c: ColumnaDeRol) => COLUMNAS_DE_ROL.find((x) => x.id === c)!.nombre;
  const celda = (a: AccionDeEstrategia, titulo: string, c: ColumnaDeRol) =>
    actual.aplica[a][c]
      ? a === "ver" && c === "lider" ? <Checkbox className={casilla} checked disabled title="Quien lleva la cuenta siempre la ve" aria-label={`${titulo} · ${nombreDe(c)}, siempre`} />
      : <Checkbox className={casilla} checked={matriz[a][c]} disabled={ocupado} onCheckedChange={() => tocar(a, c)} aria-label={`${titulo} · ${nombreDe(c)}`} />
      : <span className="text-muted-foreground" title="No aplica a este tipo de cliente">—<span className="sr-only">No aplica</span></span>;

  return (
    <div className="min-w-0 space-y-5">
      <div>
        <h2 className="text-xl font-bold">Roles y permisos</h2>
        <p className="text-sm text-muted-foreground">Qué puede ver, crear y cambiar cada persona en Estrategia, según el tipo de cliente.</p>
      </div>

      <section aria-label="Tipo de cliente" className="grid gap-2.5 md:grid-cols-3">
        {tipos.map((t) => (
          <button key={t.id} type="button" aria-pressed={t.id === tipo} onClick={() => { setTipo(t.id); setRestaurando(false); if (t.id === "herramienta" && rol === "lider") setRol("dueno"); }}
            className={cn("flex min-w-0 flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              t.id === tipo ? "border-[#111111] bg-[#FFFAE6] ring-1 ring-[#111111] dark:border-[#FCCB34] dark:bg-[#FCCB34]/10 dark:ring-[#FCCB34]" : "border-border bg-card hover:border-foreground/40 dark:border-white/10")}>
            <span className="text-[15px] font-bold">{t.nombre}</span>
            <span className="text-[13px] leading-snug text-muted-foreground">{t.ayuda}</span>
            <span className="text-xs font-semibold">{t.tiendas} {t.tiendas === 1 ? "tienda" : "tiendas"}{borradores[t.id] && cambiosEntre(t.matriz, borradores[t.id]!) > 0 ? " · sin guardar" : ""}</span>
          </button>
        ))}
      </section>

      <section aria-label={`Permisos de ${actual.nombre}`} className="rounded-2xl border border-border bg-card dark:border-white/10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 p-4 pb-2">
          <h3 className="text-lg font-bold">Permisos · {actual.nombre}</h3>
          <span className="text-xs text-muted-foreground">
            {actual.cambiado ? `Cambiado${actual.cambiado.por ? ` por ${actual.cambiado.por}` : ""} el ${new Date(actual.cambiado.cuando).toLocaleDateString("es-PE")}` : "Permisos iniciales"}
          </span>
        </div>
        {tipo === "herramienta" && <p className="px-4 pb-2 text-sm text-muted-foreground">Estas tiendas no tienen objetivo, proyectos ni pendientes: por ahora solo se deciden sus reuniones.</p>}

        <table className="hidden w-full text-sm md:table">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left font-semibold">Acción</th>
              <th colSpan={2} className="border-l border-border px-2 py-2 font-semibold dark:border-white/10">Equipo Synkro</th>
              <th colSpan={3} className="border-l border-border px-2 py-2 font-semibold dark:border-white/10">Cliente</th>
            </tr>
            <tr><td /><th className="px-2 pb-2 font-semibold text-foreground">Superadmin</th>{COLUMNAS_DE_ROL.map((c) => <th key={c.id} className="px-2 pb-2 font-semibold text-foreground">{c.nombre}</th>)}</tr>
          </thead>
          <tbody>
            {acciones.map((a) => (
              <tr key={a.id} className="border-t border-border dark:border-white/10">
                <th scope="row" className="px-4 py-2.5 text-left font-medium">{a.titulo}{a.ayuda && <span className="block text-xs font-normal text-muted-foreground">{a.ayuda}</span>}</th>
                <td className="px-2 text-center"><Checkbox className={casilla} checked disabled aria-label={`${a.titulo} · Superadmin, siempre`} /></td>
                {COLUMNAS_DE_ROL.map((c) => <td key={c.id} className="px-2 text-center align-middle">{celda(a.id, a.titulo, c.id)}</td>)}
              </tr>
            ))}
            <tr className="border-t border-border dark:border-white/10">
              <th scope="row" className="px-4 py-2.5 text-left font-medium">{INVITAR}<span className="block text-xs font-normal text-muted-foreground">Fijo: el equipo lo maneja su dueño</span></th>
              <td className="px-2 text-center"><Checkbox className={casilla} checked disabled aria-label={`${INVITAR} · Superadmin, siempre`} /></td>
              {COLUMNAS_DE_ROL.map((c) => <td key={c.id} className="px-2 text-center"><Checkbox className={casilla} checked={invita(c.id)} disabled aria-label={`${INVITAR} · ${c.nombre}, fijo`} /></td>)}
            </tr>
          </tbody>
        </table>

        {/* En el celular la tabla no cabe: se elige el rol y se ven sus permisos. */}
        <div className="px-4 pb-3 md:hidden">
          <div role="group" aria-label="Rol" className="flex flex-wrap gap-1.5 pb-2">
            {COLUMNAS_DE_ROL.filter((c) => tipo !== "herramienta" || c.id !== "lider").map((c) => (
              <button key={c.id} type="button" aria-pressed={rol === c.id} onClick={() => setRol(c.id)}
                className={cn("h-9 rounded-full border px-3 text-[13px] font-semibold", rol === c.id ? "border-[#111111] bg-[#111111] text-white dark:border-[#FCCB34] dark:bg-[#FCCB34] dark:text-[#111111]" : "border-border dark:border-white/15")}>{c.nombre}</button>
            ))}
          </div>
          {acciones.filter((a) => actual.aplica[a.id][rol]).map((a) => (
            <label key={a.id} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-border py-2 text-sm dark:border-white/10">
              <span className="min-w-0 font-medium">{a.titulo}{a.ayuda && <span className="block text-xs font-normal text-muted-foreground">{a.ayuda}</span>}</span>
              {celda(a.id, a.titulo, rol)}
            </label>
          ))}
          <p className="border-t border-border pt-2 text-xs text-muted-foreground dark:border-white/10">El superadmin puede todo. Invitar personas es siempre del dueño.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border p-4 dark:border-white/10">
          {restaurando ? (
            <>
              <span className="mr-auto text-sm">¿Volver a los permisos iniciales de este tipo de cliente?</span>
              <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setRestaurando(false)}>No</Button>
              <Button size="sm" disabled={ocupado} onClick={() => restaurar.mutate(tipo)}>Sí, volver</Button>
            </>
          ) : (
            <>
              <span className="mr-auto text-sm text-muted-foreground" aria-live="polite">
                {cambios ? `${cambios} ${cambios === 1 ? "cambio" : "cambios"} sin guardar · ${actual.tiendas === 1 ? "afecta a 1 tienda" : `afectan a ${actual.tiendas} tiendas`}` : "Toca una casilla para cambiarla"}
              </span>
              {actual.cambiado && !cambios && <Button size="sm" variant="ghost" onClick={() => setRestaurando(true)}><RotateCcw className="h-4 w-4" /> Volver a los iniciales</Button>}
              {cambios > 0 && <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setBorradores((b) => ({ ...b, [tipo]: undefined }))}>Descartar</Button>}
              <Button size="sm" disabled={!cambios || ocupado} onClick={() => guardar.mutate(tipo)}>{guardar.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Guardar cambios</Button>
            </>
          )}
        </div>
      </section>

      <PersonasDeTienda key={tipo} tiendas={tiendas.filter((t) => t.tipo === tipo)} />
    </div>
  );
}

function PersonasDeTienda({ tiendas }: { tiendas: TablaDeRoles["tiendas"] }) {
  const queryClient = useQueryClient();
  const { activeStore, stores } = useStores();
  const [elegida, setElegida] = useState<string | null>(null);
  const [equipo, setEquipo] = useState<StoreSummary | null>(null);
  const tienda = tiendas.find((t) => t.id === elegida) ?? tiendas.find((t) => t.id === activeStore?.id) ?? tiendas[0];
  const clave = ["estrategia-roles-personas", tienda?.id];
  const personas = useQuery({ queryKey: clave, queryFn: () => exigir(estrategiaApi.personasDeEstrategia(tienda!.id)), enabled: !!tienda });
  const roles = useQuery({ queryKey: ["store-roles", tienda?.id], queryFn: () => storesApi.roles(tienda!.id), enabled: !!tienda });
  const refrescar = () => ["estrategia-roles-personas", "store-members", "estrategia-tablero"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
  const cambiar = useMutation({
    mutationFn: (v: { userId: string; valor: ValorDeRol }) => exigir(storesApi.changeRole(tienda!.id, v.userId, asignacionDeValor(v.valor))),
    onSuccess: (r) => toast.success(`Ahora es ${r.roleName}`),
    onError: (e: Error) => toast.error(e.message),
    onSettled: refrescar,
  });
  if (!tienda) return <p className="text-sm text-muted-foreground">Ninguna tienda es de este tipo por ahora.</p>;

  const columna = (p: PersonaDeTienda) => (p.columna === "superadmin" ? "Superadmin" : COLUMNAS_DE_ROL.find((c) => c.id === p.columna)!.nombre);
  return (
    <section aria-label="Personas" className="space-y-2 rounded-2xl border border-border bg-card p-4 dark:border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="w-full text-lg font-bold sm:w-auto">Personas</h3>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
          <Select value={tienda.id} onValueChange={setElegida}>
            <SelectTrigger className="h-9 w-full sm:w-64" aria-label="Tienda"><SelectValue /></SelectTrigger>
            <SelectContent>{tiendas.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}{t.cuenta ? ` · ${t.cuenta}` : ""}</SelectItem>)}</SelectContent>
          </Select>
          <Button size="sm" variant="outline" className="h-9" onClick={() => setEquipo(stores.find((s) => s.id === tienda.id) ?? { id: tienda.id, name: tienda.name, role: "owner", publicEnabled: false })}><UserPlus className="h-4 w-4" /> Invitar</Button>
        </div>
      </div>
      {personas.isLoading && <Skeleton className="h-24 w-full" />}
      {personas.isError && <p className="text-sm text-destructive">{(personas.error as Error).message}</p>}
      {personas.data?.personas.map((p) => (
        <Fragment key={p.id}>
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-2.5 dark:border-white/10">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">{iniciales(p.name)}</span>
            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate text-sm font-semibold">{p.name}</p>
              <p className="truncate text-xs text-muted-foreground">{p.lado === "synkro" ? `Equipo Synkro${p.area ? ` · ${p.area}` : ""}` : "Cliente"} · {p.email}</p>
            </div>
            {p.lado === "cliente" && p.role !== "owner" && p.role ? (
              <div className="w-full space-y-1 sm:w-48">
                <RolePicker value={valorDeRol({ role: p.role, customRoleId: p.customRoleId })} roles={roles.data?.data} triggerClassName="h-9" disabled={cambiar.isPending} onChange={(valor) => cambiar.mutate({ userId: p.id, valor })} />
                {p.customRoleId && <p className="text-xs text-muted-foreground">En esta tabla cuenta como {columna(p)}</p>}
              </div>
            ) : <Badge variant="secondary" className="font-normal">{columna(p)}</Badge>}
          </div>
        </Fragment>
      ))}
      {personas.data && !personas.data.personas.length && <p className="text-sm text-muted-foreground">Todavía no hay nadie en esta tienda.</p>}
      <p className="border-t border-border pt-2.5 text-xs text-muted-foreground dark:border-white/10">«Lector» es «Solo lectura». Los líderes de gestión se asignan en Superadmin › Gestión.</p>
      <ManageStoreDialog store={equipo} onClose={() => { setEquipo(null); refrescar(); }} />
    </section>
  );
}
