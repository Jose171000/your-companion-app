import type { MarketplaceConnection, UserListing } from './sync-api';

type Cuenta = Pick<MarketplaceConnection, 'id' | 'marketplace'>;
type Publicacion = Pick<UserListing, 'marketplace' | 'connectionId' | 'syncStatus' | 'lastSyncedAt'>;

export interface EstadoDeCuenta { activas: number; conError: number; enProceso: number; pausadas: number; ultima: string | null }

/** Las publicaciones de una cuenta. Las que no dicen de qué cuenta son se cuentan solo si el canal tiene una sola. */
export function estadoDeCuenta(cuenta: Cuenta, publicaciones: Publicacion[], cuentasDelCanal: number): EstadoDeCuenta {
  const e: EstadoDeCuenta = { activas: 0, conError: 0, enProceso: 0, pausadas: 0, ultima: null };
  for (const p of publicaciones) {
    if (p.marketplace !== cuenta.marketplace) continue;
    if (p.connectionId ? p.connectionId !== cuenta.id : cuentasDelCanal > 1) continue;
    if (p.syncStatus === 'published') e.activas++;
    else if (p.syncStatus === 'error') e.conError++;
    else if (p.syncStatus === 'pending') e.enProceso++;
    else if (p.syncStatus === 'paused') e.pausadas++;
    if (p.lastSyncedAt && (!e.ultima || new Date(p.lastSyncedAt) > new Date(e.ultima))) e.ultima = p.lastSyncedAt;
  }
  return e;
}
