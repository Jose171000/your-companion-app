import type { Permiso } from "@/lib/store-permissions";

/** Lo que cada permiso necesita para tener sentido (el servidor también lo completa). */
export const REQUIERE: Partial<Record<Permiso, Permiso[]>> = {
  "ventas.contacto": ["ventas.ver"],
  "productos.editar": ["productos.ver"],
  "inventario.editar": ["productos.ver", "canales.ver"],
  "canales.publicar": ["productos.ver", "canales.ver"],
  "ventas.registrar": ["ventas.ver"],
  "productos.descargar": ["productos.ver"],
  "ventas.descargar": ["ventas.ver"],
  "solicitudes.crear": ["estrategia.ver"],
  "reuniones.reservar": ["estrategia.ver"],
  "productos.eliminar": ["productos.ver"],
  "cambios.aprobar": ["canales.ver"],
  "estrategia.aprobar": ["estrategia.ver"],
};

/** Permisos que no conviene dar sin pensarlo: salen en un aviso. */
export const SENSIBLES: Permiso[] = ["ventas.contacto", "costos.ver"];

/** Los permisos que cambian datos. Desde el MCP hacen menos que el mismo permiso en la app, y se dice así. */
export const TITULO_EN_MCP: Partial<Record<Permiso, string>> = {
  "canales.publicar": "Publicar, pausar y reanudar en canales",
  "solicitudes.crear": "Trabajar en la estrategia",
};

export const AYUDA_DE_ESCRITURA: Partial<Record<Permiso, string>> = {
  "canales.publicar": "Prepara y PUBLICA productos en los canales (como el botón Publicar de la app, tras tu confirmación en el chat; hasta 50 al día), pausa y reanuda publicaciones al momento y revisa qué falta.",
  "productos.editar": "Crea productos, variantes y combos, mejora sus fichas (con IA o a mano), cambia sus fotos, crea fotos con IA y arma la guía de tallas y la línea gráfica, y programa las fotos de las fechas comerciales. Antes de cambiar algo publicado o de reemplazar lo que ya tenías, te lo muestra en el chat y espera tu confirmación. No cambia precios.",
  "inventario.editar": "Pide cambios de precio, stock y descuentos. En lo publicado, con «Revisar antes de enviar» encendido esperan a que alguien los apruebe; apagado, salen directo a tus canales. En lo que no está en ningún canal se guardan al momento. El precio propio de un solo canal se envía tras tu confirmación en el chat.",
  "ventas.registrar": "Registra y corrige ventas hechas a mano, tras tu confirmación en el chat, y descuenta o devuelve su stock. También elimina una mal registrada.",
  "solicitudes.crear": "Escribe en Estrategia lo que tu rol permite: objetivo, proyectos, pendientes, mensajes y solicitudes a Synkro. Si le llega un correo a alguien, te lo muestra antes en el chat. También elimina lo que tú puedes eliminar, tras tu confirmación.",
  "reuniones.reservar": "Busca horarios, reserva y cancela reuniones con el equipo de Synkro, tras tu confirmación en el chat.",
};

/** Aprobar y borrar: se enseñan aparte y nunca vienen marcados. */
export type PermisoDelicado = "cambios.aprobar" | "productos.eliminar" | "estrategia.aprobar";
export const PERMISOS_DELICADOS: readonly { clave: PermisoDelicado; titulo: string; ayuda: string }[] = [
  { clave: "cambios.aprobar", titulo: "Aprobar cambios", ayuda: "Aprueba o rechaza los cambios de precio, stock y descuento, y las solicitudes de publicar, que esperan en Canales › Revisión. Al aprobarlos llegan a tus canales." },
  { clave: "productos.eliminar", titulo: "Eliminar productos", ayuda: "Elimina productos de Synkro y, si también puede publicar, los quita de un canal. No se puede deshacer; en Mercado Libre, quitar una publicación es definitivo." },
  { clave: "estrategia.aprobar", titulo: "Aprobar entregas", ayuda: "Da por buena una entrega de Synkro o la devuelve con los cambios que pidas." },
];
export const esDelicado = (clave: string): clave is PermisoDelicado => PERMISOS_DELICADOS.some((p) => p.clave === clave);
/** Los permisos de una conexión con uno de estos encendido o apagado; los demás quedan igual. */
export const conDelicado = <P extends string>(permisos: readonly P[], clave: PermisoDelicado, encendido: boolean): (P | PermisoDelicado)[] => [
  ...permisos.filter((p) => p !== (clave as string)),
  ...(encendido ? [clave] : []),
];

/** El trabajo de la agencia: solo lo ve y lo da un superadmin, y nunca viene marcado. */
export type PermisoDeAgencia = "agencia.ver" | "agencia.cambiar";
export const PERMISOS_DE_AGENCIA: readonly { clave: PermisoDeAgencia; titulo: string; ayuda: string }[] = [
  { clave: "agencia.ver", titulo: "Ver la agencia", ayuda: "Consulta tu cartera de clientes, cobros, finanzas, prospectos, referidos, solicitudes, avisos y responsables." },
  { clave: "agencia.cambiar", titulo: "Trabajar en la agencia", ayuda: "Anota cobros y gastos, cambia planes y proyectos, mueve prospectos, responde solicitudes, aprueba o rechaza cuentas nuevas, elimina lo mal registrado y envía avisos. Lo que toca dinero, da acceso a alguien o le escribe a un cliente te lo muestra antes en el chat." },
];
export const tituloDeAgencia = (clave: string) => PERMISOS_DE_AGENCIA.find((p) => p.clave === clave)?.titulo;
export const esDeAgencia = (clave: string): clave is PermisoDeAgencia => PERMISOS_DE_AGENCIA.some((p) => p.clave === clave);

/** Cambiar necesita ver: marcar el segundo marca el primero, y quitar el primero quita los dos. */
export function alternarAgencia(previos: ReadonlySet<PermisoDeAgencia>, clave: PermisoDeAgencia, marcado: boolean): Set<PermisoDeAgencia> {
  if (marcado) return new Set([...previos, clave, "agencia.ver"]);
  return new Set([...previos].filter((p) => p !== clave && clave !== "agencia.ver"));
}

export type AccesoALaAgencia = "nada" | "ver" | "cambiar";
export const accesoALaAgencia = (permisos: readonly string[]): AccesoALaAgencia => (permisos.includes("agencia.cambiar") ? "cambiar" : permisos.includes("agencia.ver") ? "ver" : "nada");
/** Los permisos de una conexión con otro acceso a la agencia; los de las tiendas quedan igual. */
export const conAccesoALaAgencia = <P extends string>(permisos: readonly P[], acceso: AccesoALaAgencia): (P | PermisoDeAgencia)[] => [
  ...permisos.filter((p) => !esDeAgencia(p)),
  ...(acceso === "nada" ? [] : acceso === "ver" ? ["agencia.ver" as const] : ["agencia.ver" as const, "agencia.cambiar" as const]),
];

/** Marca o desmarca un permiso arrastrando lo que necesita (y lo que lo necesita a él). */
export function alternarPermiso(previos: Set<Permiso>, clave: Permiso, marcado: boolean): Set<Permiso> {
  const siguientes = new Set(previos);
  if (marcado) {
    siguientes.add(clave);
    (REQUIERE[clave] ?? []).forEach((r) => siguientes.add(r));
  } else {
    siguientes.delete(clave);
    for (const [dependiente, requisitos] of Object.entries(REQUIERE) as [Permiso, Permiso[]][]) {
      if (requisitos.includes(clave)) siguientes.delete(dependiente);
    }
  }
  return siguientes;
}
