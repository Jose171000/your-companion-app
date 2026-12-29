import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { EVENTO_PAGO_PENDIENTE } from '@/lib/api';
import { storesApi, StoreSummary } from '@/lib/stores-api';
import { Permiso, PERMISOS_DE_FABRICA } from '@/lib/store-permissions';

/** Datos que dependen de la tienda activa (además de los «sync-»): al cambiar de tienda no deben mostrarse los de la anterior. */
const DE_LA_TIENDA = ['products', 'product', 'launch', 'falabella', 'bulk', 'dashboard', 'reports', 'sales', 'report'];

const ACTIVE_KEY = 'active_store_id';
/** Código de una invitación recibida antes de iniciar sesión; se acepta al entrar. */
export const PENDING_INVITATION_KEY = 'pending_invitation';

interface StoreContextType {
  stores: StoreSummary[];
  isLoading: boolean;
  /** El servidor respondió y la persona no pertenece a ninguna tienda (no es «aún cargando» ni «falló»). */
  sinTiendas: boolean;
  activeStore: StoreSummary | null;
  /** ¿Puede esta persona hacer esto en la tienda activa? (El servidor lo vuelve a comprobar en cada petición.) */
  can: (permiso: Permiso) => boolean;
  /** Las cuentas que llegaron por invitación no pueden crear tiendas */
  canCreateStores: boolean;
  setActiveStore: (id: string) => void;
  refresh: () => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const read = (key: string) => {
  try { return localStorage.getItem(key); } catch { return null; }
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(() => read(ACTIVE_KEY));

  const { data, isLoading } = useQuery({
    queryKey: ['stores'],
    queryFn: () => storesApi.list(),
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const stores = useMemo(() => data?.data?.stores ?? [], [data]);
  const canCreateStores = data?.data?.canCreateStores ?? false;
  const sinTiendas = isAuthenticated && !!data?.data && stores.length === 0;

  // Si la tienda guardada ya no existe o perdió el acceso, se usa la primera.
  // El encabezado de las peticiones sale de aquí: se mantiene en sincronía con lo que se ve.
  const activeStore = useMemo(() => {
    const store = stores.find((s) => s.id === activeId) ?? stores[0] ?? null;
    // La tienda que se ve y la que viaja en las peticiones deben ser la misma:
    // se guarda aquí, antes de que ningún componente hijo pida datos.
    if (store) {
      try { if (localStorage.getItem(ACTIVE_KEY) !== store.id) localStorage.setItem(ACTIVE_KEY, store.id); } catch { /* nada */ }
    }
    return store;
  }, [stores, activeId]);

  // Sin ninguna tienda a la que pertenecer, la guardada no es suya: no debe seguir viajando en las peticiones.
  useEffect(() => {
    if (!data?.data || stores.length > 0) return;
    try { localStorage.removeItem(ACTIVE_KEY); } catch { /* nada */ }
    setActiveId(null);
  }, [data, stores.length]);

  const setActiveStore = useCallback((id: string) => {
    setActiveId(id);
    try { localStorage.setItem(ACTIVE_KEY, id); } catch { /* sin almacenamiento: solo esta sesión */ }
    // Los canales, publicaciones y revisiones son de cada tienda: se descarta lo
    // de la anterior para no mostrarlo ni un instante bajo el nombre de la nueva.
    queryClient.removeQueries({ predicate: (q) => {
      const raiz = String(q.queryKey[0]);
      return raiz.startsWith('sync-') || DE_LA_TIENDA.some((r) => raiz === r || raiz.startsWith(r + '-'));
    } });
  }, [queryClient]);

  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['stores'] });
  }, [queryClient]);

  useEffect(() => {
    window.addEventListener(EVENTO_PAGO_PENDIENTE, refresh);
    return () => window.removeEventListener(EVENTO_PAGO_PENDIENTE, refresh);
  }, [refresh]);

  // Invitación que llegó antes del login: se acepta ahora que hay sesión.
  useEffect(() => {
    if (!isAuthenticated) return;
    const token = read(PENDING_INVITATION_KEY);
    if (!token) return;
    storesApi.acceptInvitation(token).then((res) => {
      if (res.error || !res.data) {
        toast.error(res.error ?? 'No se pudo aceptar la invitación');
        // El código solo se descarta si la invitación ya no sirve (inválida, usada o de otro correo); si falló por la red, se conserva.
        if (/invitaci[oó]n/i.test(res.error ?? '')) {
          try { localStorage.removeItem(PENDING_INVITATION_KEY); } catch { /* nada */ }
        }
        return;
      }
      try { localStorage.removeItem(PENDING_INVITATION_KEY); } catch { /* nada */ }
      toast.success(`Ahora tienes acceso a ${res.data.name}`);
      setActiveStore(res.data.storeId);
      refresh();
    });
  }, [isAuthenticated, refresh, setActiveStore]);

  const can = useCallback((permiso: Permiso) => {
    if (!activeStore) return false;
    const lista: readonly Permiso[] = activeStore.permissions ?? PERMISOS_DE_FABRICA[activeStore.role] ?? [];
    return lista.includes(permiso);
  }, [activeStore]);

  const value = useMemo(
    () => ({ stores, isLoading, sinTiendas, activeStore, can, canCreateStores, setActiveStore, refresh }),
    [stores, isLoading, sinTiendas, activeStore, can, canCreateStores, setActiveStore, refresh],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStores() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStores debe usarse dentro de StoreProvider');
  return ctx;
}
