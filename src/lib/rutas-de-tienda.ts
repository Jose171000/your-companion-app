/**
 * Rutas que ocurren dentro de la tienda activa: la petición lleva la cabecera X-Store-Id. Si una ruta de tienda falta aquí, el
 * servidor usa la tienda por defecto y quien tiene varias trabajaría en otra sin darse cuenta.
 */
const DE_TIENDA = ['/ai-photos', '/ai/products', '/boletas', '/brand', '/bulk-upload', '/combos', '/commercial-dates', '/dashboard/insights', '/dashboard/summary', '/export', '/products', '/reports', '/sync'];

export const esDeTienda = (endpoint: string) => DE_TIENDA.some((r) => endpoint.startsWith(r) && /^([/?]|$)/.test(endpoint.slice(r.length)));
