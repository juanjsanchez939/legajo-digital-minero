import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, OfflineError } from '@/lib/apiClient';
import { guardarSnapshot } from '@/lib/offlineDb';
import { useOffline } from '@/contexts/OfflineContext';
import { obtenerUsuarioLocal } from '@/contexts/AuthContext';
import type {
  DashboardResponse,
  MisAlertasResponse,
  OfflineSnapshot,
  TipoDocumento,
} from '@/types';

const DEBOUNCE_MS = 300;

interface UseOfflineSyncResult {
  sincronizando: boolean;
  error: string | null;
  sincronizar: () => Promise<void>;
}

/**
 * Sincroniza el snapshot offline completo con el servidor.
 * Se dispara al montar (online) y al recuperar la conexión, con debounce
 * para tolerar conexiones intermitentes.
 */
export function useOfflineSync(): UseOfflineSyncResult {
  const { isOffline, syncNow } = useOffline();
  const [sincronizando, setSincronizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enVueloRef = useRef(false);

  const sincronizar = useCallback(async () => {
    if (enVueloRef.current) return;
    enVueloRef.current = true;
    setSincronizando(true);

    try {
      const [dash, tipos, misAlertas] = await Promise.all([
        apiFetch<DashboardResponse>('/api/usuarios/mi-dashboard'),
        apiFetch<TipoDocumento[]>('/api/tipos-documento'),
        apiFetch<MisAlertasResponse>('/api/alertas/mis-alertas'),
      ]);

      const usuario = obtenerUsuarioLocal();
      if (!usuario) {
        setError('No hay una sesión activa para sincronizar');
        return;
      }

      const snapshot: OfflineSnapshot = {
        usuario,
        documentos: dash.documentos,
        tiposDocumento: tipos,
        alertas: misAlertas.alertas,
        dashboard: dash,
        ultimaSyncServidor: dash.fechaSincronizacionUtc,
      };
      await guardarSnapshot(snapshot);
      await syncNow();
      setError(null);
    } catch (e) {
      if (!(e instanceof OfflineError)) {
        setError(e instanceof Error ? e.message : 'Error al sincronizar');
      }
      // OfflineError a mitad de sync: se ignora, el debounce reintenta al volver
    } finally {
      enVueloRef.current = false;
      setSincronizando(false);
    }
  }, [syncNow]);

  useEffect(() => {
    if (isOffline) return;
    const timer = setTimeout(() => {
      void sincronizar();
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [isOffline, sincronizar]);

  return { sincronizando, error, sincronizar };
}
