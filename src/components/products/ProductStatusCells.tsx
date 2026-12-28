import { AlertCircle, CheckCircle2 } from "lucide-react";
import { ProductOverview } from "@/lib/products-api";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const ESTADO_ESTILO: Record<string, string> = {
  published: "bg-green-500/10 text-green-400 border-green-500/30",
  pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  paused: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  error: "bg-red-500/10 text-red-400 border-red-500/30",
};

/** Categoría real que tiene el producto en cada canal; sin ninguna, un aviso claro. */
export function CategoryCell({ overview, loading }: { overview?: ProductOverview; loading?: boolean }) {
  if (!overview) return <span className="text-sm text-muted-foreground">{loading ? "…" : "—"}</span>;
  const { falabella, mercadolibre, internal } = overview.categories;
  const ripley = overview.categories.ripley ?? null;
  const woocommerce = overview.categories.woocommerce ?? null;
  if (!falabella && !mercadolibre && !ripley && !woocommerce && !internal) {
    return <span className="text-xs font-medium text-red-400">Sin categoría</span>;
  }
  return (
    <div className="space-y-0.5 text-xs leading-tight max-w-[200px]">
      {falabella && (
        <p className="truncate" title={falabella.path ?? `Categoría ${falabella.id}`}>
          <span className="text-muted-foreground">Falabella: </span>
          {falabella.path ?? (overview.pending ? "…" : `ID ${falabella.id}`)}
        </p>
      )}
      {ripley && (
        <p className="truncate" title={ripley.path ?? `Categoría ${ripley.id}`}>
          <span className="text-muted-foreground">Ripley: </span>
          {ripley.path ?? `ID ${ripley.id}`}
        </p>
      )}
      {woocommerce && (
        <p className="truncate" title={woocommerce.path ?? `Categoría ${woocommerce.id}`}>
          <span className="text-muted-foreground">WooCommerce: </span>
          {woocommerce.path ?? `ID ${woocommerce.id}`}
        </p>
      )}
      {mercadolibre && (
        <p className="truncate">
          <span className="text-muted-foreground">Mercado Libre: </span>ID {mercadolibre.id}
        </p>
      )}
      {internal && <p className="truncate text-muted-foreground">{internal}</p>}
    </div>
  );
}

/** Estado real de cada publicación (con cuenta y motivo del error); si no hay ninguna, «Sin publicar». */
export function ChannelsCell({ overview, intended, loading }: { overview?: ProductOverview; intended: string[]; loading?: boolean }) {
  if (!overview) {
    return <span className="text-sm text-muted-foreground">{loading ? "…" : intended.length ? intended.join(", ") : "—"}</span>;
  }
  if (!overview.channels.length) {
    return (
      <div className="space-y-1">
        <Badge variant="secondary" className="text-[10px] py-0 px-1.5">Sin publicar</Badge>
        {intended.length > 0 && <p className="text-[10px] text-muted-foreground capitalize">Destino: {intended.join(", ")}</p>}
      </div>
    );
  }
  return (
    <TooltipProvider>
      <div className="flex flex-col gap-1">
        {overview.channels.map((c) => {
          const chip = (
            <div key={c.linkId} className="flex items-center gap-1.5 text-xs">
              <span className="font-medium truncate max-w-[110px]">
                {c.channel}
                {c.account && <span className="font-normal text-muted-foreground"> · {c.account}</span>}
              </span>
              <Badge className={cn("text-[10px] gap-1 py-0 px-1.5", ESTADO_ESTILO[c.status] ?? ESTADO_ESTILO.pending)}>
                {c.status === "error" && <AlertCircle className="w-3 h-3" />}
                {c.statusLabel}
              </Badge>
            </div>
          );
          if (!c.error) return chip;
          return (
            <Tooltip key={c.linkId}>
              <TooltipTrigger asChild>{chip}</TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs">{c.error}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}

/** «Listo» o «Faltan N datos»; al hacer clic muestra qué falta, en general y por canal. */
export function CompletenessCell({ overview, loading }: { overview?: ProductOverview; loading?: boolean }) {
  if (!overview || overview.pending) return <span className="text-sm text-muted-foreground">{loading || overview ? "…" : "—"}</span>;
  const { ready, missing, byChannel } = overview.completeness;
  if (ready) {
    return (
      <Badge className="text-[10px] gap-1 bg-green-500/10 text-green-400 border-green-500/30">
        <CheckCircle2 className="w-3 h-3" /> Listo
      </Badge>
    );
  }
  const porCanal = Object.entries(byChannel).filter(([, v]) => !v.ready);
  const total = missing.length + porCanal.reduce((n, [, v]) => n + v.missing.length, 0);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="text-left">
          <Badge className="text-[10px] gap-1 cursor-pointer bg-yellow-500/10 text-yellow-400 border-yellow-500/30">
            <AlertCircle className="w-3 h-3" /> Faltan {total}
          </Badge>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3 text-xs">
        {missing.length > 0 && (
          <div>
            <p className="font-semibold mb-1">Para publicar en cualquier canal</p>
            <ul className="list-disc pl-4 space-y-0.5">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}
        {porCanal.map(([canal, v]) => (
          <div key={canal}>
            <p className="font-semibold mb-1 capitalize">Para {canal}</p>
            <ul className="list-disc pl-4 space-y-0.5">{v.missing.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        ))}
        <p className="text-muted-foreground">Complétalo desde Editar, Ficha o Preparar para Falabella.</p>
      </PopoverContent>
    </Popover>
  );
}

/** Estado de las variantes de un grupo en cada canal: «Falabella · Maba: 5 Publicado, 1 Error». */
export function GroupChannelsCell({ overviews, total, loading }: { overviews: ProductOverview[]; total: number; loading?: boolean }) {
  if (!overviews.length) return <span className="text-sm text-muted-foreground">{loading ? "…" : "—"}</span>;
  const porCanal = new Map<string, { canal: string; cuenta: string | null; estados: Map<string, { etiqueta: string; estado: string; n: number }> }>();
  for (const ov of overviews) {
    for (const c of ov.channels) {
      const clave = `${c.marketplace}|${c.account ?? ""}`;
      const fila = porCanal.get(clave) ?? { canal: c.channel, cuenta: c.account, estados: new Map() };
      const e = fila.estados.get(c.status) ?? { etiqueta: c.statusLabel, estado: c.status, n: 0 };
      e.n += 1;
      fila.estados.set(c.status, e);
      porCanal.set(clave, fila);
    }
  }
  if (!porCanal.size) return <Badge variant="secondary" className="text-[10px] py-0 px-1.5">Sin publicar</Badge>;
  return (
    <div className="flex flex-col gap-1">
      {[...porCanal.entries()].map(([clave, f]) => (
        <div key={clave} className="text-xs space-y-0.5">
          <span className="font-medium">{f.canal}{f.cuenta && <span className="font-normal text-muted-foreground"> · {f.cuenta}</span>}</span>
          <div className="flex flex-wrap gap-1">
            {[...f.estados.values()].map((e) => (
              <Badge key={e.estado} className={cn("text-[10px] gap-1 py-0 px-1.5", ESTADO_ESTILO[e.estado] ?? ESTADO_ESTILO.pending)}>
                {e.n} {e.etiqueta.toLowerCase()}
              </Badge>
            ))}
            {[...f.estados.values()].reduce((n, e) => n + e.n, 0) < total && (
              <Badge variant="secondary" className="text-[10px] py-0 px-1.5">{total - [...f.estados.values()].reduce((n, e) => n + e.n, 0)} sin publicar</Badge>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** «Listo» si todas las variantes lo están; si no, cuántas tienen datos pendientes. El detalle está en cada variante. */
export function GroupCompletenessCell({ overviews, total, loading }: { overviews: ProductOverview[]; total: number; loading?: boolean }) {
  const comprobando = overviews.some((o) => o.pending);
  if (!overviews.length || comprobando) return <span className="text-sm text-muted-foreground">{loading || comprobando ? "…" : "—"}</span>;
  const pendientes = overviews.filter((o) => !o.completeness.ready).length;
  if (!pendientes) {
    return (
      <Badge className="text-[10px] gap-1 bg-green-500/10 text-green-400 border-green-500/30">
        <CheckCircle2 className="w-3 h-3" /> Listo
      </Badge>
    );
  }
  return (
    <Badge className="text-[10px] gap-1 bg-yellow-500/10 text-yellow-400 border-yellow-500/30">
      <AlertCircle className="w-3 h-3" /> {pendientes} de {total} incompletas
    </Badge>
  );
}
