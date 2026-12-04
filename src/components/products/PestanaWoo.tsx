import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SheetChannel } from "@/lib/sync-api";

/** El texto de una descripción HTML, sin interpretar el HTML de la tienda. */
const aTexto = (html: string) => {
  const conSaltos = String(html ?? "").replace(/<\/(p|li|h[1-6]|div|tr)>|<br\s*\/?>/gi, "$&\n");
  return (new DOMParser().parseFromString(conSaltos, "text/html").body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
};

const MEDIDAS: Record<string, string> = { packageWeight: "Peso (kg)", packageLength: "Largo (cm)", packageWidth: "Ancho (cm)", packageHeight: "Alto (cm)" };
const ESTADOS: Record<string, string> = { published: "Publicado", paused: "Pausado", pending: "Pendiente", error: "Con error", removed: "Quitado" };

/** Lo que WooCommerce tiene de este producto (solo lectura): estado, categoría y los datos que se trajeron al importarlo. */
export function PestanaWoo({ canal }: { canal: SheetChannel }) {
  const d = canal.sent.importado as {
    name?: string; description?: string; shortDescription?: string; brand?: string; attributes?: Record<string, string>;
    medidas?: Record<string, number>; category?: string; tags?: string[]; importedAt?: string;
  } | null | undefined;
  const filas: [string, string][] = [
    ["Nombre", d?.name ?? ""],
    ["Marca", d?.brand ?? ""],
    ["Categoría", d?.category ?? ""],
    ["Etiquetas", (d?.tags ?? []).join(", ")],
    ...Object.entries(d?.medidas ?? {}).map(([k, v]) => [MEDIDAS[k] ?? k, String(v)] as [string, string]),
    ...Object.entries(d?.attributes ?? {}),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="outline">{ESTADOS[canal.status] ?? canal.status}</Badge>
        <span className="text-muted-foreground">{canal.account}</span>
        {canal.permalink && (
          <a href={canal.permalink} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-1">
            Ver publicación <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
      {canal.lastError && <p className="text-xs text-red-400 break-words">{canal.lastError}</p>}
      {canal.sent.categoryPath && <p className="text-sm"><span className="text-muted-foreground">Categoría elegida para publicar:</span> {canal.sent.categoryPath}</p>}

      {!d ? (
        <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border p-3">
          Todavía no se han traído los datos de WooCommerce de este producto. En Marketplaces → Importar desde WooCommerce, pulsa «Solo completar datos».
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Lo que WooCommerce tenía{d.importedAt ? ` al importarlo (${new Date(d.importedAt).toLocaleDateString("es-PE")})` : ""}. En «Contenido» se conserva lo del primer canal; esto solo rellenó lo que estaba vacío.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filas.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="rounded-lg border border-border px-3 py-2 text-sm break-words">
                <p className="text-[11px] text-muted-foreground">{k}</p>
                <p>{v}</p>
              </div>
            ))}
          </div>
          {[["Descripción corta", d.shortDescription], ["Descripción", d.description]].filter(([, v]) => v).map(([titulo, v]) => (
            <div key={titulo} className="rounded-lg border border-border p-3 text-sm">
              <p className="text-[11px] text-muted-foreground mb-1">{titulo}</p>
              <p className="whitespace-pre-line break-words max-h-60 overflow-y-auto">{aTexto(v!)}</p>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
