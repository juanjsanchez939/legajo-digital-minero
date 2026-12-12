import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { obtenerSnapshot } from '@/lib/offlineDb';
import { validarFechaDispositivo } from '@/lib/semaforo';

interface OfflineContextValue {
  isOffline: boolean;
  ultimaSync: string | null;
  errorFecha: string | null;
  syncNow: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue | undefined>(undefined);

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [isOffline, setIsOffline] = useState<boolean>(
    () => typeof navigator !== 'undefined' && !navigator.onLine
  );
  const [ultimaSync, setUltimaSync] = useState<string | null>(null);
  const [errorFecha, setErrorFecha] = useState<string | null>(null);

  const refrescar = useCallback(async () => {
    const snapshot = await obtenerSnapshot();
    if (!snapshot) {
      setUltimaSync(null);
      setErrorFecha(null);
      return;
    }
    setUltimaSync(snapshot.ultimaSyncServidor);
    const validacion = validarFechaDispositivo(snapshot.ultimaSyncServidor);
    setErrorFecha(
      validacion.valido
        ? null
        : (validacion.error ?? 'La fecha del dispositivo no es válida')
    );
  }, []);

  useEffect(() => {
    const conectar = () => setIsOffline(false);
    const desconectar = () => setIsOffline(true);
    window.addEventListener('online', conectar);
    window.addEventListener('offline', desconectar);
    void refrescar();
    return () => {
      window.removeEventListener('online', conectar);
      window.removeEventListener('offline', desconectar);
    };
  }, [refrescar]);

  const value = useMemo<OfflineContextValue>(
    () => ({
      isOffline,
      ultimaSync,
      errorFecha,
      syncNow: refrescar,
    }),
    [isOffline, ultimaSync, errorFecha, refrescar]
  );

  return (
    <OfflineContext.Provider value={value}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextValue {
  const context = useContext(OfflineContext);
  if (!context) {
    throw new Error('useOffline debe usarse dentro de un OfflineProvider');
  }
  return context;
}
