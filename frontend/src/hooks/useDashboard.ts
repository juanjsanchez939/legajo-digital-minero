import { useCallback, useEffect, useState } from 'react';
import { apiFetch, OfflineError } from '@/lib/apiClient';
import { obtenerSnapshot, guardarSnapshot } from '@/lib/offlineDb';
import {
  calcularEstadoOffline,
  calcularSemaforoOffline,
  validarFechaDispositivo,
} from '@/lib/semaforo';
import { useOffline } from '@/contexts/OfflineContext';
import type { DashboardResponse } from '@/types';

interface UseDashboardResult {
  dashboard: DashboardResponse | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useDashboard(): UseDashboardResult {
  const { isOffline } = useOffline();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarDesdeSnapshot = useCallback(async (): Promise<void> => {
    const snapshot = await obtenerSnapshot();
    if (!snapshot) {
      setError('No hay datos guardados para ver sin conexión');
      return;
    }

    const validacion = validarFechaDispositivo(snapshot.ultimaSyncServidor);
    if (!validacion.valido) {
      setDashboard(null);
      setError(validacion.error ?? 'La fecha del dispositivo no es válida');
      return;
    }

    const documentos = snapshot.documentos.map((documento) => ({
      ...documento,
      estado: calcularEstadoOffline(documento, snapshot.tiposDocumento),
    }));
    const semaforo = calcularSemaforoOffline(
      snapshot.usuario.activo,
      snapshot.documentos,
      snapshot.tiposDocumento
    );

    setDashboard({
      ...snapshot.dashboard,
      documentos,
      semaforo: semaforo.semaforo,
      motivo: semaforo.motivo ?? undefined,
      vigentes: documentos.filter((d) => d.estado === 'VIGENTE').length,
      proximos: documentos.filter((d) => d.estado === 'PROXIMO').length,
      vencidos: documentos.filter((d) => d.estado === 'VENCIDO').length,
    });
    setError(null);
  }, []);

  const refetch = useCallback(async () => {
    setLoading(true);

    if (isOffline) {
      await cargarDesdeSnapshot();
      setLoading(false);
      return;
    }

    try {
      const data = await apiFetch<DashboardResponse>('/api/usuarios/mi-dashboard');
      setDashboard(data);
      setError(null);

      // Merge parcial: la creación completa del snapshot es tarea de useOfflineSync
      const existente = await obtenerSnapshot();
      if (existente) {
        await guardarSnapshot({
          ...existente,
          dashboard: data,
          ultimaSyncServidor: data.fechaSincronizacionUtc,
        });
      }
    } catch (e) {
      if (e instanceof OfflineError) {
        await cargarDesdeSnapshot();
      } else {
        setError(e instanceof Error ? e.message : 'Error al cargar el dashboard');
      }
    } finally {
      setLoading(false);
    }
  }, [isOffline, cargarDesdeSnapshot]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { dashboard, loading, error, refetch };
}
