import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/apiClient';
import type { LegajoDetalle } from '@/types';

interface UseLegajoDetalleResult {
  detalle: LegajoDetalle | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useLegajoDetalle(
  id: number | undefined
): UseLegajoDetalleResult {
  const [detalle, setDetalle] = useState<LegajoDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const idValido = typeof id === 'number' && Number.isFinite(id);

  const refetch = useCallback(async () => {
    if (!idValido) return;
    setLoading(true);
    try {
      const respuesta = await apiFetch<LegajoDetalle>(
        `/api/admin/trabajadores/${id}`
      );
      setDetalle(respuesta);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar el legajo');
    } finally {
      setLoading(false);
    }
  }, [id, idValido]);

  useEffect(() => {
    if (!idValido) return;
    void refetch();
  }, [idValido, refetch]);

  if (!idValido) {
    return {
      detalle: null,
      loading: false,
      error: 'Trabajador inválido',
      refetch,
    };
  }

  return { detalle, loading, error, refetch };
}
