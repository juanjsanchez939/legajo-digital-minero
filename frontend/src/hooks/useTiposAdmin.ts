import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/apiClient';
import type { TipoDocumentoAdmin } from '@/types';

interface UseTiposAdminResult {
  tipos: TipoDocumentoAdmin[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useTiposAdmin(): UseTiposAdminResult {
  const [tipos, setTipos] = useState<TipoDocumentoAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const respuesta = await apiFetch<TipoDocumentoAdmin[]>(
        '/api/admin/tipos-documento'
      );
      setTipos(respuesta);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar los tipos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { tipos, loading, error, refetch };
}
