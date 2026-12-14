import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useBackups } from './useBackups';
import type { Backup } from '@/types';

const backups: Backup[] = [
  {
    idBackup: 1,
    fechaBackup: new Date().toISOString(),
    tamanoMb: 1.5,
    tipoBackup: 'MANUAL',
    exitoso: true,
    nombreArchivo: 'backup_20261214.sql',
  },
];

describe('useBackups', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('carga /api/admin/backups y expone el array', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(backups),
    });

    const { result } = renderHook(() => useBackups());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.backups).toHaveLength(1);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/admin/backups',
      expect.anything()
    );
  });
});
