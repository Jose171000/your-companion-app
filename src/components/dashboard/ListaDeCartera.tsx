import { useMemo, useState } from "react";
import { ChevronRight, Copy, Search } from "lucide-react";
import { toast } from "sonner";
import { useStores } from "@/contexts/StoreContext";
import { AgencyClient, MARKETPLACE_LABEL, moneyIn } from "@/lib/dashboard-api";
import { avisoDeCobro, entraEn, FILTROS, filtrarCartera, FiltroDeCartera, inicialesDeTienda } from "@/lib/cartera-logic";
import { pedirDestino } from "@/lib/aviso-destino";
import { abrirPestana } from "@/lib/pestanas";
import { Chip, Pildora, Tono } from "@/components/common/Chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { CAJA, etiquetaIgv, fechaCorta, NOMBRE_DE_MODELO, textoDePago, TONO_DE_PAGO } from "./DashboardParts";
import { etiquetaDeEntrega } from "./Proyectos";

export const TONO_RECOMENDACION: Record<string, Tono> = {
  pasar_a_comision: "verde", pasar_a_fijo: "ambar", definir_plan: "amarillo", mantener: "gris", sin_datos: "gris",
};
export const NOMBRE_RECOMENDACION: Record<string, string> = {
  pasar_a_comision: "Proponer comisión", pasar_a_fijo: "Revisar cuota", definir_plan: "Definir plan", mantener: "Mantener", sin_datos: "Sin datos",
};

const COLUMNAS = "lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1.2fr)_minmax(130px,1.15fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.1fr)]";
/** Desde este ancho el detalle vive al lado de la lista; en pantallas más chicas se abre encima. */
const CON_PANEL = "(min-width: 1400px)";

export function Iniciales({ nombre, className }: { nombre: string; className?: string }) {
  return (
    <span aria-hidden className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF3C4] text-xs font-bold text-[#5A4500] dark:bg-[#FCCB34]/15 dark:text-[#FCCB34]", className)}>
      {inicialesDeTienda(nombre)}
    </span>
  );
}

const textoDeCanales = (c: AgencyClient) =>
  c.canales.length === 0 ? "Sin canales" : `${c.canales.length} ${c.canales.length === 1 ? "canal" : "canales"}${c.canalesCaidos ? ` · ${c.canalesCaidos} ${c.canalesCaidos === 1 ? "caído" : "caídos"}` : ""}`;

const textoDelPlan = (c: AgencyClient) => [
  c.plan.cuotaFija != null ? `${moneyIn(c.plan.cuotaFija, c.plan.moneda)} ${etiquetaIgv(c.plan.cuotaIncluyeIgv)}` : null,
  c.plan.tasa != null ? `${c.plan.tasa}% ${etiquetaIgv(c.plan.comisionIncluyeIgv)}` : null,
].filter(Boolean).join(" · ");

const Rotulo = ({ children }: { children: React.ReactNode }) => <span className="block text-[11px] text-muted-foreground lg:hidden">{children}</span>;

function Fila({ c, elegida, onElegir }: { c: AgencyClient; elegida: boolean; onElegir: () => void }) {
  const anterior = c.ventas.mesesAnteriores[0]?.importe ?? 0;
  const variacion = anterior > 0 ? Math.round(((c.ventas.mes - anterior) / anterior) * 100) : null;
  const conPlan = c.plan.modelo !== "ninguno";
  return (
    <li className="border-t border-border dark:border-white/10 max-lg:first:border-t-0">
      <button type="button" onClick={onElegir} aria-current={elegida || undefined}
        className={cn("grid w-full grid-cols-2 items-center gap-x-3 gap-y-3 px-4 py-3.5 text-left text-sm transition-colors hover:bg-[#F7F6F2] dark:hover:bg-white/5", COLUMNAS,
          elegida && "min-[1400px]:bg-[#FFFAE6] dark:min-[1400px]:bg-[#FCCB34]/10")}>
        <span className="flex min-w-0 items-center gap-3 max-lg:col-span-2">
          <Iniciales nombre={c.nombre} />
          <span className="min-w-0 flex-1">
            <span className="block break-words font-semibold leading-snug">{c.nombre}</span>
            <span className={cn("block text-xs text-muted-foreground", c.canalesCaidos > 0 && "text-[#A3261A] dark:text-red-300")}>{textoDeCanales(c)}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground lg:hidden" />
        </span>

        <span className="min-w-0">
          <Rotulo>Plan</Rotulo>
          <span className="block">{NOMBRE_DE_MODELO[c.plan.modelo]}</span>
          {textoDelPlan(c) && <span className="block text-xs text-muted-foreground">{textoDelPlan(c)}</span>}
          {(c.proyectos ?? []).filter((p) => p.abierto).map((p) => {
            const e = etiquetaDeEntrega(p);
            return (
              <span key={p.id} className="mt-1 block">
                <Chip tono={e.tono} className="whitespace-normal">Proyecto · {e.texto.charAt(0).toLowerCase() + e.texto.slice(1)}</Chip>
                {p.saldo > 0 && <span className="block text-[11px] text-muted-foreground">Falta {moneyIn(p.saldo, p.moneda)}</span>}
              </span>
            );
          })}
        </span>

        <span className="min-w-0">
          <Rotulo>Cobro</Rotulo>
          {conPlan && c.plan.proximoPago ? (
            <>
              {c.plan.estadoPago && <Chip tono={TONO_DE_PAGO[c.plan.estadoPago]}>{textoDePago(c.plan.estadoPago, c.plan.diasParaPago)}</Chip>}
              <span className="mt-0.5 block text-xs text-muted-foreground">{fechaCorta(c.plan.proximoPago)}</span>
            </>
          ) : <span className="text-xs text-muted-foreground">{conPlan ? "Sin fecha de cobro" : "—"}</span>}
        </span>

        <span className="min-w-0 tabular-nums">
          <Rotulo>Ventas del mes</Rotulo>
          <span className="block font-medium">{moneyIn(c.ventas.mes, c.plan.moneda)}</span>
          <span className="block text-xs text-muted-foreground">
            {c.ventas.pedidosMes} ped.
            {variacion !== null && <span className={cn("ml-1", variacion >= 0 ? "text-[#1A6B43] dark:text-emerald-300" : "text-[#A3261A] dark:text-red-300")}>{variacion >= 0 ? "+" : ""}{variacion}%</span>}
          </span>
        </span>

        <span className="min-w-0 tabular-nums">
          <Rotulo>Por cobrar (con IGV)</Rotulo>
          <span className={cn("block", conPlan ? "font-semibold" : "text-muted-foreground")}>{conPlan ? moneyIn(c.plan.cobro.total, c.plan.moneda) : "—"}</span>
        </span>

        <span className="min-w-0 max-lg:col-span-2">
          <Rotulo>Propuesta</Rotulo>
          <Chip tono={TONO_RECOMENDACION[c.propuesta.recomendacion]}>{NOMBRE_RECOMENDACION[c.propuesta.recomendacion]}</Chip>
        </span>
      </button>
    </li>
  );
}

function Panel({ c, onFicha, enHoja, onSalir }: { c: AgencyClient; onFicha: (pestana: string) => void; enHoja?: boolean; onSalir?: () => void }) {
  const { stores } = useStores();
  const suya = stores.find((s) => s.id === c.id);
  const { plan, propuesta } = c;
  const conPlan = plan.modelo !== "ninguno";
  const abiertos = (c.proyectos ?? []).filter((p) => p.abierto && p.saldo > 0);

  // La hoja del celular no debe quedar encima de la pantalla a la que se va.
  const ir = (d: Parameters<typeof pedirDestino>[0]) => { onSalir?.(); pedirDestino(d); };
  const notificar = () => {
    abrirPestana("admin", "notificaciones");
    ir({ seccion: "admin", partes: { aviso: avisoDeCobro(c.id, plan.estadoPago) } });
  };
  const copiar = () => navigator.clipboard.writeText(propuesta.texto).then(() => toast.success("Propuesta copiada"), () => toast.error("No se pudo copiar"));
  const acceso = "flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm font-medium hover:underline underline-offset-4";

  return (
    <div className="space-y-4">
      <div className={cn("flex items-center gap-3", enHoja && "pr-6")}>
        <Iniciales nombre={c.nombre} className="h-11 w-11 text-sm" />
        <div className="min-w-0">
          <p className="font-['Space_Grotesk'] text-lg font-bold leading-tight break-words">{c.nombre}</p>
          <p className="text-xs text-muted-foreground break-words">{c.canales.map((x) => MARKETPLACE_LABEL[x.marketplace] ?? x.marketplace).join(", ") || "Sin canales"}</p>
        </div>
      </div>

      <div className="rounded-xl bg-[#FFFAE6] p-4 dark:bg-[#FCCB34]/10">
        {conPlan ? (
          <>
            <p className="text-xs text-[#5A4500] dark:text-white/70">Por cobrar{plan.estadoPago ? ` · ${textoDePago(plan.estadoPago, plan.diasParaPago).toLowerCase()}` : ""}</p>
            <p className="mt-1 font-['Space_Grotesk'] text-2xl font-bold tabular-nums break-words">{moneyIn(plan.cobro.total, plan.moneda)}</p>
            <p className="mt-0.5 text-xs text-[#5A4500] dark:text-white/70">IGV incluido · {NOMBRE_DE_MODELO[plan.modelo]}{textoDelPlan(c) ? `: ${textoDelPlan(c)}` : ""}</p>
          </>
        ) : <p className="text-sm">No tiene un plan definido: fija su cuota o comisión y su fecha de cobro.</p>}
        {abiertos.map((p) => <p key={p.id} className="mt-2 text-xs break-words">Proyecto «{p.nombre}»: falta {moneyIn(p.saldo, p.moneda)}</p>)}
      </div>

      <div className="grid gap-2">
        <Button onClick={() => onFicha("plan")}>{conPlan ? "Editar plan y fecha de cobro" : "Definir su plan"}</Button>
        {conPlan && plan.proximoPago && <Button variant="outline" onClick={notificar}>Notificar cobro</Button>}
        <Button variant="outline" onClick={() => onFicha("resumen")}>Ver cobro y registrar un pago</Button>
      </div>

      <div className="border-t border-border pt-4 dark:border-white/10">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold">Propuesta</p>
          <Chip tono={TONO_RECOMENDACION[propuesta.recomendacion]}>{NOMBRE_RECOMENDACION[propuesta.recomendacion]}</Chip>
        </div>
        <p className="mt-2 line-clamp-5 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">{propuesta.texto}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
          <button type="button" className="underline underline-offset-4" onClick={() => onFicha("propuesta")}>Ver completa</button>
          <button type="button" className="inline-flex items-center gap-1 underline underline-offset-4" onClick={copiar}><Copy className="h-3 w-3" /> Copiar</button>
        </div>
      </div>

      <div className="border-t border-border pt-2 dark:border-white/10">
        {/* Por dentro solo se abre una tienda en la que se participa. */}
        {suya && <button type="button" className={acceso} onClick={() => ir({ storeId: c.id, seccion: "resumen", partes: {} })}>Abrir su tienda <ChevronRight className="h-4 w-4 text-muted-foreground" /></button>}
        {suya && <button type="button" className={acceso} onClick={() => ir({ seccion: "estrategia", partes: { estrategia: { tienda: { id: c.id, name: c.nombre, managed: !!suya.managed }, pestana: "resumen" } } })}>Ver su estrategia <ChevronRight className="h-4 w-4 text-muted-foreground" /></button>}
        <button type="button" className={acceso} onClick={() => onFicha("detalle")}>Ver su negocio y sus canales <ChevronRight className="h-4 w-4 text-muted-foreground" /></button>
      </div>
    </div>
  );
}

/** Las tiendas con sus filtros y, al lado (o encima, en pantallas chicas), el detalle de la elegida. */
export function ListaDeCartera({ clientes, onFicha }: { clientes: AgencyClient[]; onFicha: (id: string, pestana: string) => void }) {
  const [filtro, setFiltro] = useState<FiltroDeCartera>("todas");
  const [busca, setBusca] = useState("");
  const [elegido, setElegido] = useState<string | null>(null);
  const [hoja, setHoja] = useState(false);
  const visibles = useMemo(() => filtrarCartera(clientes, filtro, busca), [clientes, filtro, busca]);
  const actual = visibles.find((c) => c.id === elegido) ?? visibles[0];
  const enHoja = clientes.find((c) => c.id === elegido);

  if (!clientes.length) return <p className={cn(CAJA, "p-8 text-center text-sm text-muted-foreground")}>Todavía no hay tiendas registradas.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filtrar tiendas">
          {FILTROS.map((f) => (
            <Pildora key={f.id} activa={filtro === f.id} onClick={() => setFiltro(f.id)}>
              {f.label} <span className="tabular-nums opacity-60">{clientes.filter((c) => entraEn(f.id, c)).length}</span>
            </Pildora>
          ))}
        </div>
        <div className="relative lg:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar tienda o correo" aria-label="Buscar tienda o correo" className="rounded-full bg-card pl-9" />
        </div>
      </div>

      <div className="grid items-start gap-5 min-[1400px]:grid-cols-[minmax(0,1fr)_320px]">
        <div className={cn(CAJA, "min-w-0 overflow-hidden")}>
          <div className={cn("hidden gap-x-3 px-4 py-3 text-xs text-muted-foreground lg:grid", COLUMNAS)}>
            <span>Tienda</span><span>Plan</span><span>Cobro</span><span>Ventas mes</span><span>Por cobrar</span><span>Propuesta</span>
          </div>
          {visibles.length ? (
            <ul>
              {visibles.map((c) => (
                <Fila key={c.id} c={c} elegida={c.id === actual?.id} onElegir={() => { setElegido(c.id); if (!window.matchMedia(CON_PANEL).matches) setHoja(true); }} />
              ))}
            </ul>
          ) : <p className="border-t border-border px-4 py-10 text-center text-sm text-muted-foreground dark:border-white/10 max-lg:border-t-0">Ninguna tienda coincide con el filtro o la búsqueda.</p>}
        </div>
        {actual && <aside className={cn(CAJA, "sticky top-24 hidden max-h-[calc(100vh-7rem)] overflow-y-auto p-5 min-[1400px]:block")} aria-label={`Detalle de ${actual.nombre}`}><Panel c={actual} onFicha={(p) => onFicha(actual.id, p)} /></aside>}
      </div>

      <Sheet open={hoja && !!enHoja} onOpenChange={setHoja}>
        <SheetContent side="right" className="w-full overflow-y-auto border-border pb-[calc(1.5rem+var(--barra))] dark:border-white/10 sm:max-w-md">
          <SheetTitle className="sr-only">{enHoja?.nombre}</SheetTitle>
          <SheetDescription className="sr-only">Cobro, propuesta y accesos de la tienda</SheetDescription>
          {enHoja && <Panel c={enHoja} enHoja onSalir={() => setHoja(false)} onFicha={(p) => { setHoja(false); onFicha(enHoja.id, p); }} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}
