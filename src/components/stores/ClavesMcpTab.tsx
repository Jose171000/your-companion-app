import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Bot, Copy, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { ClaveMcp, storesApi } from "@/lib/stores-api";
import type { Permiso } from "@/lib/store-permissions";
import { API_BASE_URL } from "@/lib/api";
import { alternarPermiso, AYUDA_DE_ESCRITURA, esDelicado, PERMISOS_DELICADOS, SENSIBLES, TITULO_EN_MCP } from "@/lib/mcp-permisos";
import { MisConexionesMcp } from "./MisConexionesMcp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Dónde escucha el MCP de este servidor. */
const MCP_URL = `${API_BASE_URL}/api/v1/mcp`;

const ACCIONES: Record<string, string> = {
  editar_atributos_de_canal: "Editó la ficha en un canal",
  preparar_para_canal: "Preparó un producto para un canal",
  elegir_categoria_de_canal: "Eligió la categoría de un canal",
  fijar_codigo_de_barras: "Puso el código de barras",
  publicar_productos: "Publicó productos",
  pedir_publicacion: "Pidió publicar",
  cambiar_precio_y_stock: "Pidió cambios de precio o stock",
  cambiar_descuento: "Pidió cambios de descuento",
  pausar_publicaciones: "Pausó publicaciones",
  reanudar_publicaciones: "Reanudó publicaciones",
  crear_enlace_para_fotos: "Creó un enlace para subir fotos",
  aprobar_cambios: "Aprobó cambios",
  rechazar_cambios: "Rechazó cambios",
  aprobar_publicacion: "Aprobó publicar un producto",
  eliminar_productos: "Eliminó productos",
  quitar_de_canal: "Quitó un producto de un canal",
  eliminar_venta: "Eliminó una venta registrada a mano",
  quitar_logo: "Quitó un logo",
  descartar_foto_ia: "Descartó una foto creada con IA",
  revisar_entrega: "Revisó una entrega",
  decidir_propuesta_de_objetivo: "Decidió la propuesta de objetivo",
  eliminar_de_estrategia: "Eliminó algo de la estrategia",
  crear_producto: "Creó un producto",
  crear_producto_con_variantes: "Creó un producto con variantes",
  agregar_variantes: "Agregó variantes",
  editar_producto: "Editó un producto",
  generar_contenido_ia: "Completó con IA",
  preparar_mejoras_de_fichas: "Pidió mejoras de fichas a la IA",
  aplicar_mejoras_de_fichas: "Guardó mejoras de fichas",
  crear_combo: "Creó un combo",
  cambiar_contenido_de_combo: "Cambió qué lleva un combo",
  cambiar_fotos_de_producto: "Cambió las fotos de un producto",
  crear_fotos_con_ia: "Pidió fotos con IA",
  usar_fotos_con_ia: "Agregó fotos creadas con IA",
  preparar_guia_de_tallas: "Armó una guía de tallas",
  guardar_guia_de_tallas: "Guardó una guía de tallas",
  proponer_linea_grafica: "Pidió una propuesta de línea gráfica",
  guardar_linea_grafica: "Cambió la línea gráfica",
  guardar_logo: "Guardó un logo",
  cambiar_categoria_de_woocommerce: "Cambió la categoría de WooCommerce",
  registrar_ventas: "Registró ventas a mano",
  editar_venta: "Corrigió una venta",
  confirmar_devolucion_al_almacen: "Devolvió al stock una venta",
  actualizar_ventas: "Trajo las ventas nuevas",
  cambiar_precio_de_cuenta: "Cambió el precio en un canal",
  cambiar_descuento_de_cuenta: "Pidió un descuento en un canal",
  programar_fecha_comercial: "Programó una fecha comercial",
  terminar_fecha_comercial: "Terminó una fecha comercial",
  marcar_notificaciones_leidas: "Marcó avisos como leídos",
  guardar_objetivo: "Escribió el objetivo",
  crear_proyecto: "Creó un proyecto",
  editar_proyecto: "Editó un proyecto",
  crear_pendiente: "Creó un pendiente",
  editar_pendiente: "Cambió un pendiente",
  escribir_en_proyecto: "Escribió en un proyecto",
  agregar_documento_a_proyecto: "Agregó un documento a un proyecto",
  crear_pregunta_semanal: "Creó una pregunta semanal",
  responder_pregunta_semanal: "Respondió una pregunta semanal",
  mover_colina: "Movió la colina de un proyecto",
  enviar_solicitud: "Envió una solicitud a Synkro",
  pasar_solicitud_a_proyecto: "Pasó una solicitud a un proyecto",
  reservar_reunion: "Reservó una reunión",
  cancelar_reunion: "Canceló una reunión",
  buscar_transcripcion: "Buscó la transcripción de una reunión",
};

const CADUCIDADES = [
  { valor: "ninguna", etiqueta: "Sin caducidad" },
  { valor: "30", etiqueta: "30 días" },
  { valor: "90", etiqueta: "90 días" },
  { valor: "365", etiqueta: "1 año" },
];

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : null);

const estadoDe = (c: ClaveMcp): { texto: string; activa: boolean } => {
  if (c.revokedAt) return { texto: "Revocada", activa: false };
  if (c.expiresAt && new Date(c.expiresAt).getTime() <= Date.now()) return { texto: "Caducada", activa: false };
  return { texto: "Activa", activa: true };
};

const copiar = (texto: string, aviso: string) =>
  navigator.clipboard.writeText(texto).then(
    () => toast.success(aviso),
    () => toast.error("No se pudo copiar; selecciónalo y cópialo a mano"),
  );

/** Cómo conectar un asistente desde su propio chat, sin copiar claves. */
function GuiaDeConexion() {
  return (
    <section className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold"><Bot className="h-4 w-4" /> Conecta tu IA (recomendado)</p>
      <p className="text-xs text-muted-foreground">
        No necesitas copiar ninguna clave. Pega esta dirección en tu asistente y él te traerá aquí para que elijas qué tiendas y qué puede hacer:
      </p>
      <div className="flex gap-2">
        <Input readOnly value={MCP_URL} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
        <Button variant="outline" size="icon" aria-label="Copiar la dirección" onClick={() => copiar(MCP_URL, "Dirección copiada")}><Copy className="h-4 w-4" /></Button>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        <li>Los pasos para Claude, ChatGPT y otras están en el menú, en <strong>Conecta tu IA</strong>.</li>
      </ul>
      <p className="text-xs text-muted-foreground">
        Una sola conexión sirve para todas tus tiendas. Si luego creas una tienda nueva o te invitan a otra, no se añade sola: tu asistente te pregunta, o la añades aquí con un clic.
      </p>
    </section>
  );
}

/**
 * La pestaña «Conecta tu IA» de la gestión de la tienda. El dueño ve todo: cómo conectar un asistente, el interruptor del equipo,
 * todas las conexiones que tocan su tienda y las claves manuales. Un miembro solo gestiona SUS asistentes conectados.
 */
export function ClavesMcpTab({ storeId, isOwner = true }: { storeId: string; isOwner?: boolean }) {
  if (!isOwner) {
    return (
      <div className="space-y-5">
        <GuiaDeConexion />
        <MisConexionesMcp />
        <p className="text-xs text-muted-foreground">
          Solo puedes conectar un asistente a esta tienda si el dueño lo permitió. Tu asistente nunca puede más de lo que tu rol permite aquí.
        </p>
      </div>
    );
  }
  return <ClavesMcpDelDueno storeId={storeId} />;
}

/** `soloAvanzado`: sin la guía ni mis conexiones, para la sección «Conecta tu IA», que ya las muestra. */
export function ClavesMcpDelDueno({ storeId, soloAvanzado }: { storeId: string; soloAvanzado?: boolean }) {
  const queryClient = useQueryClient();
  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState("");
  // Todo marcado de entrada, menos aprobar y borrar: se desmarca lo que no se quiera dar.
  const [permisos, setPermisos] = useState<Set<Permiso>>(new Set());
  const [caducidad, setCaducidad] = useState("ninguna");
  const [nueva, setNueva] = useState<{ nombre: string; clave: string } | null>(null);
  const [revocando, setRevocando] = useState<string | null>(null);

  const clavesQuery = useQuery({ queryKey: ["store-api-keys", storeId], queryFn: () => storesApi.apiKeys(storeId), enabled: !!storeId });
  const permisosQuery = useQuery({ queryKey: ["mcp-permissions"], queryFn: () => storesApi.mcpPermissions(), staleTime: Infinity });
  const cambiosQuery = useQuery({ queryKey: ["store-mcp-changes", storeId], queryFn: () => storesApi.mcpChanges(storeId), enabled: !!storeId });
  const equipoQuery = useQuery({ queryKey: ["store-mcp-team", storeId], queryFn: () => storesApi.mcpTeam(storeId), enabled: !!storeId });
  // Los títulos y ayudas son los mismos del catálogo de roles.
  const catalogoQuery = useQuery({ queryKey: ["permissions-catalog"], queryFn: () => storesApi.catalog(), staleTime: Infinity });

  const refrescar = () => queryClient.invalidateQueries({ queryKey: ["store-api-keys", storeId] });
  const titulo = (clave: Permiso) => PERMISOS_DELICADOS.find((p) => p.clave === clave)?.titulo ?? TITULO_EN_MCP[clave] ?? catalogoQuery.data?.data?.permisos.find((p) => p.clave === clave)?.titulo ?? clave;
  const ayuda = (clave: Permiso) => PERMISOS_DELICADOS.find((p) => p.clave === clave)?.ayuda ?? AYUDA_DE_ESCRITURA[clave] ?? catalogoQuery.data?.data?.permisos.find((p) => p.clave === clave)?.ayuda ?? "";

  const reiniciar = () => {
    setCreando(false);
    setNombre("");
    setPermisos(new Set());
    setCaducidad("ninguna");
  };

  const abrirFormulario = () => {
    setNueva(null);
    setPermisos(new Set((permisosQuery.data?.data?.permissions ?? []).filter((p) => !esDelicado(p))));
    setCreando(true);
  };

  const crear = useMutation({
    mutationFn: () =>
      storesApi.createApiKey(storeId, {
        name: nombre.trim(),
        permissions: [...permisos],
        ...(caducidad !== "ninguna" ? { expiresInDays: Number(caducidad) } : {}),
      }),
    onSuccess: (res) => {
      if (res.error || !res.data) { toast.error(res.error ?? "No se pudo crear la clave"); return; }
      setNueva({ nombre: res.data.name, clave: res.data.key });
      reiniciar();
      refrescar();
    },
    onError: () => toast.error("Error al conectar con el servidor"),
  });

  const revocar = useMutation({
    mutationFn: (id: string) => storesApi.revokeApiKey(storeId, id),
    onSuccess: (res) => {
      setRevocando(null);
      if (res.error) { toast.error(res.error); return; }
      toast.success(res.data?.removedFromStore ? "Listo: esa conexión ya no ve esta tienda" : "Clave revocada: ya no funciona");
      refrescar();
    },
  });

  const equipo = useMutation({
    mutationFn: (activo: boolean) => storesApi.setMcpTeam(storeId, activo),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return; }
      toast.success(res.data?.mcpEquipo ? "El equipo ya puede conectar asistentes a esta tienda" : "Los asistentes del equipo ya no tienen acceso a esta tienda");
      queryClient.invalidateQueries({ queryKey: ["store-mcp-team", storeId] });
      refrescar();
    },
  });

  const alternar = (clave: Permiso, marcado: boolean) => setPermisos((previos) => alternarPermiso(previos, clave, marcado));

  const disponibles = permisosQuery.data?.data?.permissions ?? [];
  const claves = clavesQuery.data?.data;
  const sensiblesMarcados = SENSIBLES.filter((p) => permisos.has(p));
  const cambios = cambiosQuery.data?.data ?? [];
  const nombreValido = nombre.trim().length >= 2;
  const comando = nueva ? `claude mcp add --transport http synkro ${MCP_URL} --header "Authorization: Bearer ${nueva.clave}"` : "";

  if (clavesQuery.isLoading) return <Skeleton className="h-40 w-full" />;
  if (!claves) return <p className="text-sm text-destructive py-6 text-center">{clavesQuery.data?.error ?? "No se pudieron cargar las claves"}</p>;

  return (
    <div className="space-y-5">
      {!soloAvanzado && <GuiaDeConexion />}

      <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Dejar que mi equipo conecte asistentes de IA</p>
          <p className="text-xs text-muted-foreground">
            Apagado: solo tú puedes conectar asistentes a esta tienda. Encendido: los miembros del equipo también pueden, y su asistente nunca puede más de lo que su rol permite aquí.
            Abajo ves y puedes cortar todas las conexiones que la incluyen.
          </p>
        </div>
        <Switch
          checked={!!equipoQuery.data?.data?.mcpEquipo}
          disabled={equipoQuery.isLoading || equipo.isPending}
          onCheckedChange={(v) => equipo.mutate(v)}
          aria-label="Permitir asistentes de IA al equipo"
        />
      </div>

      {!soloAvanzado && <MisConexionesMcp />}

      <p className="text-xs text-muted-foreground">
        <strong>Avanzado: clave manual.</strong> Para programas que no admiten la conexión de arriba. Con una clave, un asistente como Claude puede <strong>consultar</strong> esta tienda: productos, ventas, reportes y cambios pendientes.
        Si le das los permisos, también puede registrar ventas, trabajar la estrategia, crear productos, editar sus fichas y pedir cambios de precio, stock y descuentos, y preparar, publicar, pausar o reanudar publicaciones (publica solo tras tu confirmación en el chat). Aprobar cambios y eliminar productos viene sin marcar. Lo que puede hacer depende de la clave y de tus permisos.
      </p>

      {nueva && (
        <div className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="h-4 w-4" /> Clave «{nueva.nombre}» creada</p>
          <p className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Cópiala ahora: no se vuelve a mostrar. Si la pierdes, revócala y crea otra. No la pegues en un chat.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={nueva.clave} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <Button variant="outline" className="shrink-0 gap-1.5" onClick={() => copiar(nueva.clave, "Clave copiada")}><Copy className="h-4 w-4" /> Copiar</Button>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">Para conectarla con Claude Code:</p>
            <div className="flex gap-2">
              <Input readOnly value={comando} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button variant="outline" size="icon" aria-label="Copiar el comando" onClick={() => copiar(comando, "Comando copiado")}><Copy className="h-4 w-4" /></Button>
            </div>
            <p className="text-xs text-muted-foreground">
              En otros programas: dirección <span className="font-mono">{MCP_URL}</span>, tipo «HTTP», y la cabecera <span className="font-mono">Authorization: Bearer …</span>.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setNueva(null)}>Ya la guardé</Button>
        </div>
      )}

      {creando ? (
        <div className="space-y-4 rounded-xl border border-border p-4">
          <div className="space-y-2">
            <Label htmlFor="mcp-nombre">Nombre</Label>
            <Input id="mcp-nombre" placeholder="Ej.: Claude de Pedro" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <p className="text-xs text-muted-foreground">Para reconocerla en la lista y saber a quién se la diste.</p>
          </div>

          <div className="space-y-2">
            <Label>Qué puede hacer</Label>
            {disponibles.map((p) => (
              <label key={p} className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 hover:bg-secondary/40">
                <Checkbox className="mt-0.5" checked={permisos.has(p)} onCheckedChange={(v) => alternar(p, v === true)} />
                <span className="min-w-0">
                  <span className="text-sm">{titulo(p)}</span>
                  <span className="block text-xs text-muted-foreground">{ayuda(p)}</span>
                </span>
              </label>
            ))}
            {[...permisos].some((p) => AYUDA_DE_ESCRITURA[p] || esDelicado(p)) && (
              <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Esta clave podrá cambiar datos de tu tienda. Desmarca lo que no quieras dar, y dala solo a quien confíes ese trabajo.
              </p>
            )}
            {sensiblesMarcados.length > 0 && (
              <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {sensiblesMarcados.map(titulo).join(" y ")}: lo que lea el asistente pasa al modelo de quien tenga la clave. Desmárcalo si no hace falta.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Caducidad</Label>
            <Select value={caducidad} onValueChange={setCaducidad}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>{CADUCIDADES.map((c) => <SelectItem key={c.valor} value={c.valor}>{c.etiqueta}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button className="gradient-primary gap-1.5" disabled={!nombreValido || permisos.size === 0 || crear.isPending} onClick={() => crear.mutate()} data-track="crear-clave-mcp">
              {crear.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Crear clave
            </Button>
            <Button variant="outline" onClick={reiniciar}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <Button size="sm" className="gap-1.5" disabled={!permisosQuery.data?.data} onClick={abrirFormulario} data-track="nueva-clave-mcp">
          <Plus className="h-3.5 w-3.5" /> Nueva clave
        </Button>
      )}

      <section className="space-y-2">
        <p className="text-sm font-semibold">Claves y conexiones que incluyen esta tienda</p>
        {claves.length === 0 && (
          <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Todavía no hay ninguna. Conecta tu asistente con la dirección de arriba, o crea una clave manual.
          </p>
        )}
        {claves.map((c) => {
          const estado = estadoDe(c);
          const otras = (c.storeIds?.length ?? 1) - 1;
          return (
            <div key={c.id} className={`rounded-xl border border-border p-3 ${estado.activa ? "" : "opacity-60"}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 truncate text-sm font-medium">
                    {c.name}
                    <Badge variant={estado.activa ? "secondary" : "outline"} className="text-[10px] font-normal">{estado.texto}</Badge>
                    {c.viaOauth && <Badge variant="outline" className="text-[10px] font-normal">Asistente conectado</Badge>}
                  </p>
                  {c.viaOauth && (
                    <p className="text-xs text-muted-foreground">
                      De {c.createdBy?.name || c.createdBy?.email || "un miembro del equipo"} · {otras > 0 ? `también ve ${otras} tienda(s) más` : "solo ve esta tienda"}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {!c.viaOauth && <><span className="font-mono">{c.prefix}…</span> · </>}creada {fecha(c.createdAt)} ·{" "}
                    {c.lastUsedAt ? `último uso ${fecha(c.lastUsedAt)}` : "sin usar"}
                    {c.expiresAt && estado.activa && ` · vence ${fecha(c.expiresAt)}`}
                  </p>
                </div>
                {estado.activa &&
                  (revocando === c.id ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs">{c.viaOauth ? "¿Quitar esta tienda?" : "¿Revocar?"}</span>
                      <Button size="sm" variant="destructive" disabled={revocar.isPending} onClick={() => revocar.mutate(c.id)}>{c.viaOauth ? "Sí, quitar" : "Sí, revocar"}</Button>
                      <Button size="sm" variant="outline" onClick={() => setRevocando(null)}>No</Button>
                    </div>
                  ) : (
                    <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label={`${c.viaOauth ? "Quitar esta tienda de" : "Revocar"} ${c.name}`} onClick={() => setRevocando(c.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {c.permissions.map((p) => <Badge key={p} variant="secondary" className="text-[10px] font-normal">{titulo(p)}</Badge>)}
              </div>
            </div>
          );
        })}
        <p className="text-xs text-muted-foreground">
          Hasta 10 claves manuales activas por tienda. Una clave revocada deja de funcionar al instante. Si alguien sale del equipo, sus claves y asistentes pierden los permisos que tenía.
        </p>
      </section>

      {cambios.length > 0 && (
        <section className="space-y-2">
          <p className="text-sm font-semibold">Cambios hechos por asistentes</p>
          <ul className="max-h-64 space-y-1.5 overflow-y-auto">
            {cambios.map((c) => (
              <li key={c.id} className="rounded-lg border border-border p-2 text-xs">
                <p className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{ACCIONES[c.tool] ?? c.tool}</span>
                  <span className="min-w-0 truncate">{c.resumen.name ?? c.resumen.sku ?? (c.resumen.productos ? `${c.resumen.productos} producto(s)` : "")}</span>
                  {c.estado !== "hecho" && (
                    <Badge variant="outline" className="text-[10px] font-normal">{c.estado === "error" ? "No se hizo" : "Sin confirmar"}</Badge>
                  )}
                </p>
                <p className="text-muted-foreground">{c.keyName} · {new Date(c.createdAt).toLocaleString()}</p>
                {c.mensaje && <p className="break-words text-destructive">{c.mensaje}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
