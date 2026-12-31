import { apiRequest, apiRequestMultipart, apiDownload } from './api';

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface BulkUploadResponse {
  jobId?: string;
  /** Identificador de la carga: sirve para consultar su avance */
  batchId?: string;
  message: string;
  accepted?: number;
  totalQueued?: number;
  totalSkipped?: number;
  /** Una línea por fila rechazada, con su motivo. */
  rejectedDetails?: string[];
  /** SKU que el sistema asignó solo a las filas que venían sin SKU. */
  skusGenerados?: { fila: number; sku: string; nombre: string }[];
  /** Filas sin SKU que parecen el mismo producto (mismo nombre). Solo es un aviso. */
  posiblesDuplicados?: { nombre: string; filas: number[] }[];
}

export interface ResultadoEdicionMasiva {
  aplicado: boolean;
  totalFilas: number;
  conCambios: number;
  sinCambios: number;
  columnas: string[];
  noEncontrados: string[];
  errores: { sku: string; mensaje: string }[];
  cambios: { sku: string; nombre: string; cambios: { campo: 'nombre' | 'precio' | 'stock' | 'descripcion' | 'descuento'; antes: string | number | null; despues: string | number }[] }[];
  cambiosOmitidos: number;
  actualizados?: number;
  enRevision?: number;
}

export interface BulkProgress {
  total: number;
  processed: number;
  failed: number;
  terminado: boolean;
  /** Productos que no se pudieron crear y por qué */
  fallidos?: { sku: string; error: string }[];
  /** Cómo va el envío a Falabella */
  falabella?: { pendientes: number; enviados: number; rechazados: number };
  falabellaRechazados?: { sku: string; error: string }[];
  /** Fallidos que ya se volvieron a mandar en otra carga */
  reintentados?: number;
}

export interface BulkRetryResponse {
  message: string;
  /** Carga nueva con los productos fallidos (si había) */
  batchId?: string;
  reintentados: number;
  falabellaReenviados: number;
}

export interface CargaMasiva {
  id: string;
  /** Nombre del Excel (las cargas antiguas no lo tienen) */
  archivo: string | null;
  creada: string;
  terminadaEl: string | null;
  estado: 'en_cola' | 'procesando' | 'terminada' | 'detenida';
  total: number;
  creados: number;
  fallidos: number;
  reintentados: number;
  /** Filas del Excel que no entraron, con su motivo */
  rechazadas: string[];
  falabella: { pendientes: number; enviados: number; rechazados: number };
  ripley?: { pendientes: number; enviados: number; rechazados: number };
  sePuedeReintentar: boolean;
}

export interface ProductoDeCarga {
  sku: string;
  estado: 'pendiente' | 'listo' | 'fallido' | 'reintentado';
  error: string | null;
  productId: string | null;
  falabella: string | null;
  falabellaError: string | null;
  ripley?: string | null;
  /** Por qué no se envió a Ripley o, si salió, qué se cambió (marca GENÉRICO) */
  ripleyError?: string | null;
}

export interface BulkUploadStatus {
  status: string;
  total?: number;
  processed?: number;
  failed?: number;
  errors?: string[];
}

// ─────────────────────────────────────────────
// Bulk Upload API
// ─────────────────────────────────────────────

export const bulkUploadApi = {
  /** Plantilla de Excel para la creación masiva de productos. */
  downloadProductTemplate: (storeName = '') => {
    const tienda = storeName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
    return apiDownload('/bulk-upload/products/template', `plantilla-productos${tienda ? `-${tienda}` : ''}.xlsx`);
  },

  /**
   * Carga masiva de productos via Excel + ZIP opcional de imágenes.
   * Columnas Excel: sku | precio | stock | fotos | nombre | descripcion | canales (solo JPG)
   */
  uploadProducts: (excelFile: File, zipFile?: File, canales: string[] = [], cuentas: Record<string, string[]> = {}) => {
    const form = new FormData();
    form.append('excel', excelFile);
    if (zipFile) form.append('zip', zipFile);
    // Canales marcados en pantalla: valen para las filas sin columna `canales`.
    if (canales.length) form.append('canales', canales.join(','));
    // Cuentas elegidas por canal (cuando la tienda tiene varias): { mercadolibre: [idCuenta] }.
    if (Object.keys(cuentas).length) form.append('cuentas', JSON.stringify(cuentas));
    return apiRequestMultipart<BulkUploadResponse>('/bulk-upload/products', form);
  },

  /** Excel con los productos actuales de la tienda, para editarlos y volver a subirlos. */
  downloadEditTemplate: () => apiDownload('/bulk-upload/products/bulk-edit/template', 'productos-para-editar.xlsx'),

  /** Edición masiva: con aplicar=false solo muestra qué cambiaría; con true lo aplica (precio y stock siguen el modo revisión). */
  bulkEdit: (file: File, aplicar: boolean) => {
    const form = new FormData();
    form.append('file', file);
    return apiRequestMultipart<ResultadoEdicionMasiva>(`/bulk-upload/products/bulk-edit/${aplicar ? 'apply' : 'preview'}`, form);
  },

  /** Avance de una carga masiva: cuántos productos van listos y cuántos fallaron. */
  getProductsProgress: (batchId: string) =>
    apiRequest<BulkProgress>(`/bulk-upload/products/progress/${batchId}`, { method: 'GET' }),

  /** Las cargas masivas que subiste en la tienda activa, la más nueva primero. */
  getBatches: () => apiRequest<{ cargas: CargaMasiva[] }>('/bulk-upload/products/batches', { method: 'GET' }),

  /** Los productos de una carga, uno por uno. */
  getBatchProducts: (batchId: string) =>
    apiRequest<{ productos: ProductoDeCarga[] }>(`/bulk-upload/products/batches/${batchId}`, { method: 'GET' }),

  /** Vuelve a mandar los productos fallidos de una carga terminada y reenvía a Falabella los que quedaron sin enviar. */
  retryProducts: (batchId: string) =>
    apiRequest<BulkRetryResponse>(`/bulk-upload/products/retry/${batchId}`, { method: 'POST' }),

  /**
   * Edición masiva de productos via Excel.
   * Columnas: sku (obligatorio) | name | description | price | stock | category | subCategory | targetMarketplaces
   */
  editProducts: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiRequestMultipart<BulkUploadResponse>('/bulk-upload/products/edit', form);
  },

  /** Estado de la cola de edición masiva de productos */
  getProductEditStatus: () =>
    apiRequest<BulkUploadStatus>('/bulk-upload/products/edit/status', { method: 'GET' }),

  /**
   * [ADMIN] Carga masiva de categorías via Excel.
   * Columnas: marketplace | categoryId | name | labelText | requiredAttributes (JSON)
   */
  uploadCategories: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiRequestMultipart<BulkUploadResponse>('/bulk-upload/categories', form);
  },

  /** [ADMIN] Estado de la cola de carga masiva de categorías */
  getCategoryQueueStatus: () =>
    apiRequest<BulkUploadStatus>('/bulk-upload/categories/status', { method: 'GET' }),

  /**
   * [ADMIN] Edición masiva de categorías via Excel.
   * Columnas identificadoras: categoryId | marketplace
   */
  editCategories: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiRequestMultipart<BulkUploadResponse>('/bulk-upload/categories/edit', form);
  },

  /** [ADMIN] Estado de la cola de edición masiva de categorías */
  getCategoryEditStatus: () =>
    apiRequest<BulkUploadStatus>('/bulk-upload/categories/edit/status', { method: 'GET' }),
};
