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
};

/** Permisos que no conviene dar sin pensarlo: salen en un aviso. */
export const SENSIBLES: Permiso[] = ["ventas.contacto", "costos.ver"];

/** Los permisos que cambian datos. Desde el MCP hacen menos que el mismo permiso en la app, y se dice así. */
export const TITULO_EN_MCP: Partial<Record<Permiso, string>> = {
  "canales.publicar": "Publicar, pausar y reanudar en canales",
  "solicitudes.crear": "Trabajar en la estrategia",
};

export const AYUDA_DE_ESCRITURA: Partial<Record<Permiso, string>> = {
  "canales.publicar": "Prepara y PUBLICA productos en los canales (como el botón Publicar de la app, tras tu confirmación en el chat; hasta 50 al día), pausa y reanuda publicaciones al momento y revisa qué falta. No aprueba cambios ni borra nada de un canal.",
  "productos.editar": "Crea productos, variantes y combos, mejora sus fichas (con IA o a mano), cambia sus fotos, crea fotos con IA y arma la guía de tallas y la línea gráfica, y programa las fotos de las fechas comerciales. Antes de cambiar algo publicado o de reemplazar lo que ya tenías, te lo muestra en el chat y espera tu confirmación. No cambia precios, y no borra productos.",
  "inventario.editar": "Pide cambios de precio, stock y descuentos. En lo publicado quedan pendientes hasta que alguien los apruebe en Revisión; en lo que no está en ningún canal se guardan al momento. El precio propio de un solo canal se envía tras tu confirmación en el chat.",
  "ventas.registrar": "Registra y corrige ventas hechas a mano, tras tu confirmación en el chat, y descuenta o devuelve su stock. No elimina ventas.",
  "solicitudes.crear": "Escribe en Estrategia lo que tu rol permite: objetivo, proyectos, pendientes, mensajes y solicitudes a Synkro. Si le llega un correo a alguien, te lo muestra antes en el chat. No aprueba entregas ni borra.",
  "reuniones.reservar": "Busca horarios, reserva y cancela reuniones con el equipo de Synkro, tras tu confirmación en el chat.",
};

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
