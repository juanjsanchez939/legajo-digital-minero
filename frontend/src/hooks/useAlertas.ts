import { useCallback, useEffect, useState } from 'react';
import { apiFetch, OfflineError } from '@/lib/apiClient';
import { obtenerSnapshot } from '@/lib/offlineDb';
import { validarFechaDispositivo } from '@/lib/semaforo';
import { useOffline } from '@/contexts/OfflineContext';
import type { Alerta, MisAlertasResponse } from '@/types';

interface UseAlertasResult {
  alertas: Alerta[];
  sinLeer: number;
  loading: boolean;
  error: string | null;
  marcarLeida: (idAlerta: number) => Promise<boolean>;
  marcarTodasLeidas: () => Promise<boolean>;
  refetch: () => Promise<void>;
}

export function useAlertas(): UseAlertasResult {
  const { isOffline } = useOffline();
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const sinLeer = alertas.filter((alerta) => !alerta.fechaLeida).length;

  const cargarDesdeSnapshot = useCallback(async (): Promise<void> => {
    const snapshot = await obtenerSnapshot();
    if (!snapshot) {
      setError('No hay datos guardados para ver sin conexión');
      return;
    }
    const validacion = validarFechaDispositivo(snapshot.ultimaSyncServidor);
    if (!validacion.valido) {
      setAlertas([]);
      setError(validacion.error ?? 'La fecha del dispositivo no es válida');
      return;
    }
    setAlertas(snapshot.alertas);
    setError(null);
  }, []);

  const refetch = useCallback(async () => {
    setLoading(true);

    if (isOffline) {
      try {
        await cargarDesdeSnapshot();
      } catch {
        setError('No se pudieron leer los datos guardados');
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const data = await apiFetch<MisAlertasResponse>('/api/alertas/mis-alertas');
      setAlertas(data.alertas);
      setError(null);
    } catch (e) {
      if (e instanceof OfflineError) {
        await cargarDesdeSnapshot();
      } else {
        setError(e instanceof Error ? e.message : 'Error al cargar las alertas');
      }
    } finally {
      setLoading(false);
    }
  }, [isOffline, cargarDesdeSnapshot]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const mutar = useCallback(
    async (operacion: () => Promise<void>) => {
      setError(null);
      if (isOffline) {
        setError('No podés modificar alertas sin conexión');
        return false;
      }
      try {
        await operacion();
        await refetch();
        return true;
      } catch (e) {
        if (e instanceof OfflineError) {
          setError('Sin conexión a internet');
        } else {
          setError(e instanceof Error ? e.message : 'Error en la operación');
        }
        return false;
      }
    },
    [isOffline, refetch]
  );

  const marcarLeida = useCallback(
    (idAlerta: number) =>
      mutar(async () => {
        await apiFetch<void>(`/api/alertas/${idAlerta}/leer`, { method: 'PATCH' });
      }),
    [mutar]
  );

  const marcarTodasLeidas = useCallback(
    () =>
      mutar(async () => {
        await apiFetch<void>('/api/alertas/leer-todas', { method: 'PATCH' });
      }),
    [mutar]
  );

  return {
    alertas,
    sinLeer,
    loading,
    error,
    marcarLeida,
    marcarTodasLeidas,
    refetch,
  };
}
