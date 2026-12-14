import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/apiClient';
import { padronQueryString } from '@/lib/adminQueries';
import type { PadronParams } from '@/lib/adminQueries';
import type { PadronResponse } from '@/types';

interface UsePadronResult {
  data: PadronResponse | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function usePadron(params: PadronParams): UsePadronResult {
  const [data, setData] = useState<PadronResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const qs = padronQueryString(params);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const respuesta = await apiFetch<PadronResponse>(
        `/api/admin/trabajadores?${qs}`
      );
      setData(respuesta);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar el padrón');
    } finally {
      setLoading(false);
    }
  }, [qs]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { data, loading, error, refetch };
}
