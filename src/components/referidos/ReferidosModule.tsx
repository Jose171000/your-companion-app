import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MisReferidos, referidosApi } from "@/lib/referidos-api";
import { enlaceDe, enlaceDeWhatsApp, hayImporte, importes } from "@/lib/referidos-logic";
import { EtiquetaDeEstado } from "./EtiquetaDeEstado";
import { FormularioDeReferido } from "./FormularioDeReferido";

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "No se pudo completar.");
const tarjeta = "rounded-2xl border dark:border-white/10 bg-card p-5 min-w-0";

function Portada({ codigo, porcentaje }: { codigo: string; porcentaje: number }) {
  const [copiado, setCopiado] = useState(false);
  const enlace = enlaceDe(window.location.origin, codigo);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { toast.error("No se pudo copiar. Selecciona el enlace y cópialo a mano."); }
  };
  return (
    <section aria-label="Programa de referidos" className="flex flex-wrap items-center gap-6 rounded-[20px] bg-[#FFD21E] p-6 md:p-7 text-[#111111]">
      <div className="flex-1 basis-72 min-w-0 space-y-3">
        <h2 className="text-2xl md:text-[34px] font-bold leading-tight">Recomienda Synkro y gana el {porcentaje}% de lo que pague</h2>
        <p className="text-[15px] leading-relaxed">
          Si tu referido entra a un plan de S/ 1,000 al mes, ganas S/ {(10 * porcentaje).toFixed(0)} cada mes mientras dure su plan. Se calcula sobre su cuota y su comisión, sin IGV.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <span className="flex min-h-[46px] max-w-full items-center rounded-xl bg-white px-3.5 py-2 font-mono text-sm break-all select-all">{enlace.replace(/^https?:\/\//, "")}</span>
          <button type="button" onClick={copiar} className="flex h-[46px] items-center gap-2 rounded-xl bg-[#111111] px-4 text-sm font-bold text-white hover:bg-black">
            {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copiado ? "Copiado" : "Copiar enlace"}
          </button>
          <a href={enlaceDeWhatsApp(enlace)} target="_blank" rel="noopener noreferrer" className="flex h-[46px] items-center gap-2 rounded-xl border-2 border-[#111111] px-4 text-sm font-bold hover:bg-[#111111]/5">
            <MessageCircle className="w-4 h-4" />Compartir por WhatsApp
          </a>
        </div>
      </div>
      <img src="/synkrito.svg" alt="" className="hidden md:block h-44 w-44 object-contain" />
    </section>
  );
}

const REGLAS = [
  ["Registras a tu referido", "O le pasas tu enlace. Solo cuentan negocios nuevos que nadie registró antes."],
  ["Synkro lo atiende y cierra", "Te avisamos cada avance aquí y en tus notificaciones."],
  ["Pago único: cobras una vez", "Ganas tu parte cuando tu referido paga."],
  ["Plan mensual: cobras cada mes", "Ganas cada vez que paga su plan, mientras dure."],
];

function MisRecomendados({ referidos }: { referidos: MisReferidos["referidos"] }) {
  if (!referidos.length) {
    return (
      <section className={`${tarjeta} flex items-center gap-4`}>
        <img src="/synkrito.svg" alt="" className="h-14 w-14 object-contain" />
        <div>
          <p className="font-semibold">Aún no tienes referidos</p>
          <p className="text-sm text-muted-foreground">Cuando registres uno, aquí verás en qué va y cuánto te toca.</p>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Tus referidos" className={tarjeta}>
      <h3 className="pb-2 text-lg font-semibold">Tus referidos</h3>
      {referidos.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-3 border-t dark:border-white/10 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{r.empresa || r.nombre}</p>
            <p className="text-xs text-muted-foreground">
              {r.empresa ? `${r.nombre} · ` : ""}{r.porEnlace ? "entró por tu enlace" : "lo registraste"} el {new Date(r.desde).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
          <div className="shrink-0 space-y-1 text-right">
            <EtiquetaDeEstado estado={r.estado} />
            {hayImporte(r.porCobrar) && <p className="text-xs font-semibold tabular-nums">{importes(r.porCobrar)} por cobrar</p>}
            {hayImporte(r.cobrado) && <p className="text-xs tabular-nums text-muted-foreground">{importes(r.cobrado)} cobrado</p>}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Lo que ve quien recomienda Synkro: su enlace, sus referidos y lo que gana. Es de la persona, no de la tienda activa. */
export function ReferidosModule() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ["referidos"], queryFn: referidosApi.mios });
  // Al guardar se monta un formulario nuevo, ya vacío.
  const [vez, setVez] = useState(0);
  const registrar = useMutation({
    mutationFn: referidosApi.registrar,
    onSuccess: (r) => { toast.success(r.message); setVez((v) => v + 1); queryClient.invalidateQueries({ queryKey: ["referidos"] }); },
    onError: (e) => toast.error(mensajeDe(e)),
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-56 rounded-[20px]" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-80 rounded-2xl" /></div>;
  if (isError || !data) return <div className={`${tarjeta} space-y-3 text-sm`}><p>{mensajeDe(error)}</p><Button size="sm" variant="outline" onClick={() => refetch()}>Reintentar</Button></div>;

  const { resumen } = data;
  const cifras = [
    ["Referidos registrados", String(resumen.registrados)],
    ["En conversación", String(resumen.conversando)],
    ["Negocios cerrados", String(resumen.cerrados)],
    ["Por cobrar", importes(resumen.porCobrar)],
    ["Ya cobrado", importes(resumen.cobrado)],
  ];
  return (
    <div className="space-y-5">
      <Portada codigo={data.codigo} porcentaje={data.porcentaje} />
      <section aria-label="Tus números" className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {cifras.map(([titulo, valor], i) => (
          <div key={titulo} className={`rounded-2xl border dark:border-white/10 bg-card p-4 min-w-0 ${i === 0 ? "col-span-2 xl:col-span-1" : ""}`}>
            <p className="text-xs text-muted-foreground">{titulo}</p>
            <p className="text-xl md:text-2xl font-bold tabular-nums">{valor}</p>
          </div>
        ))}
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className={tarjeta}>
          <h3 className="text-lg font-semibold">Registrar un referido</h3>
          <p className="pb-4 text-sm text-muted-foreground">Regístralo antes de que hable con nosotros: así la comisión es tuya.</p>
          <FormularioDeReferido key={vez} enviando={registrar.isPending} onEnviar={(r) => registrar.mutate(r)} />
        </section>
        <div className="space-y-5 min-w-0">
          <MisRecomendados referidos={data.referidos} />
          <section className={tarjeta}>
            <h3 className="pb-2 text-lg font-semibold">Cómo ganas</h3>
            <ol>
              {REGLAS.map(([titulo, detalle], i) => (
                <li key={titulo} className="flex gap-3 border-t dark:border-white/10 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-[#FFD21E] dark:bg-[#FFD21E] dark:text-[#111111]">{i + 1}</span>
                  <span><span className="block text-sm font-semibold">{titulo}</span><span className="block text-sm text-muted-foreground">{detalle}</span></span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
