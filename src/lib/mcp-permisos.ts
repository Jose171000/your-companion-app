import type { Permiso } from "@/lib/store-permissions";

/** Lo que cada permiso necesita para tener sentido (el servidor también lo completa). */
export const REQUIERE: Partial<Record<Permiso, Permiso[]>> = {
  "ventas.contacto": ["ventas.ver"],
  "productos.editar": ["productos.ver"],
  "inventario.editar": ["productos.ver", "canales.ver"],
  "canales.publicar": ["productos.ver", "canales.ver"],
};

/** Permisos que no conviene dar sin pensarlo: salen en un aviso. */
export const SENSIBLES: Permiso[] = ["ventas.contacto", "costos.ver"];

/** Los permisos que cambian datos. Desde el MCP hacen menos que el mismo permiso en la app, y se dice así. */
export const TITULO_EN_MCP: Partial<Record<Permiso, string>> = { "canales.publicar": "Pausar y reanudar en canales" };

export const AYUDA_DE_ESCRITURA: Partial<Record<Permiso, string>> = {
  "canales.publicar": "Pausa y reanuda publicaciones al momento (se dejan de vender o vuelven a la venta) y revisa qué falta para publicar. NO publica ni quita nada de los canales: eso se hace en la app.",
  "productos.editar": "Crea productos y variantes, y edita o completa con IA los que no están en ningún canal. No publica ni cambia precio o stock de lo que ya existe.",
  "inventario.editar": "Pide cambios de precio, stock y descuentos. En lo publicado quedan pendientes hasta que alguien los apruebe en Revisión; en lo que no está en ningún canal se guardan al momento.",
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
