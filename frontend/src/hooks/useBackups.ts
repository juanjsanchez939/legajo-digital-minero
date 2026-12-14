import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/apiClient';
import type { Backup } from '@/types';

interface UseBackupsResult {
  backups: Backup[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useBackups(): UseBackupsResult {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const respuesta = await apiFetch<Backup[]>('/api/admin/backups');
      setBackups(respuesta);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar los respaldos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { backups, loading, error, refetch };
}
