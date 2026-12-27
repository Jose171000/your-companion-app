import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Linea } from "@/lib/linea-api";
import { marcaInicial, type Marca } from "@/lib/linea-logic";

const NADA = "ninguno";
function Opcion({ id, titulo, valor, opciones, onChange }: { id: string; titulo: string; valor: string | null; opciones: { id: string; nombre: string }[]; onChange: (v: string | null) => void }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-xs">{titulo}</Label>
      <Select value={valor ?? NADA} onValueChange={(v) => onChange(v === NADA ? null : v)}>
        <SelectTrigger id={id} className="h-9"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value={NADA}>Ninguno</SelectItem>{opciones.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}

/** Qué toman las imágenes de la línea gráfica de la tienda. Nulo = el diseño de la fecha. */
export function UsarLineaGrafica({ linea, marca, onChange }: { linea: Linea; marca: Marca | null; onChange: (m: Marca | null) => void }) {
  const logos = linea.logos.filter((l) => l.uso !== "blanco").map((l) => (l.uso === "principal" ? { id: "principal", nombre: "Principal" } : { id: l.id, nombre: l.nombre ?? "Categoría" }));
  const conColores = Object.values(linea.colores).some(Boolean);
  return (
    <div className="space-y-3 rounded-lg border border-border p-3 dark:border-white/10">
      <label className="flex items-start gap-2 text-sm font-medium"><Checkbox className="mt-0.5" checked={!!marca} onCheckedChange={(x) => onChange(x === true ? marcaInicial(linea) : null)} /> Usar mi línea gráfica</label>
      {marca && (
        <>
          {conColores && <label className="flex items-start gap-2 pl-6 text-sm"><Checkbox className="mt-0.5" checked={marca.colores} onCheckedChange={(x) => onChange({ ...marca, colores: x === true })} /> Mis colores en vez de los de la fecha</label>}
          {(logos.length > 0 || linea.sellos.length > 0) && (
            <div className="grid grid-cols-2 gap-3 pl-6">
              {logos.length > 0 && <Opcion id="fecha-logo" titulo="Logo" valor={marca.logo} opciones={logos} onChange={(logo) => onChange({ ...marca, logo })} />}
              {linea.sellos.length > 0 && <Opcion id="fecha-sello" titulo="Sello" valor={marca.sello} opciones={linea.sellos.map((s) => ({ id: s, nombre: s }))} onChange={(sello) => onChange({ ...marca, sello })} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
