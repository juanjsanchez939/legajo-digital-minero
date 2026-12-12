import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useOffline } from '@/contexts/OfflineContext';
import { obtenerSnapshot } from '@/lib/offlineDb';
import { validarFechaDispositivo } from '@/lib/semaforo';

interface AuthGuardProps {
  children: ReactNode;
}

/**
 * Protege las rutas del trabajador.
 * - Autenticado (token presente) → renderiza.
 * - Offline + snapshot válido + fecha del dispositivo correcta → modo solo lectura.
 * - resto → redirige a /login.
 * Las mutaciones ya están bloqueadas por los hooks cuando isOffline.
 */
export function AuthGuard({ children }: AuthGuardProps) {
  const { isAuthenticated } = useAuth();
  const { isOffline } = useOffline();
  const [permitirOffline, setPermitirOffline] = useState<boolean | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      setPermitirOffline(null);
      return;
    }

    let cancelado = false;
    void (async () => {
      try {
        if (!isOffline) {
          if (!cancelado) setPermitirOffline(false);
          return;
        }
        const snapshot = await obtenerSnapshot();
        if (cancelado) return;
        if (!snapshot) {
          setPermitirOffline(false);
          return;
        }
        const validacion = validarFechaDispositivo(snapshot.ultimaSyncServidor);
        setPermitirOffline(validacion.valido);
      } catch {
        // Ante cualquier falla (p. ej. IndexedDB corrupta), no se permite el modo offline
        if (!cancelado) setPermitirOffline(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [isAuthenticated, isOffline]);

  if (isAuthenticated) {
    return <>{children}</>;
  }

  if (permitirOffline === null) {
    // Verificando snapshot para el modo offline
    return null;
  }

  if (permitirOffline) {
    return <>{children}</>;
  }

  return <Navigate to="/login" replace />;
}
