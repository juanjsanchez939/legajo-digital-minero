import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useTiposAdmin } from './useTiposAdmin';
import type { TipoDocumentoAdmin } from '@/types';

const tipos: TipoDocumentoAdmin[] = [
  { idTipoDocumento: 1, nombre: 'Examen Médico', obligatorio: true, diasAviso: 15, activo: true },
  { idTipoDocumento: 2, nombre: 'Tipo Viejo', obligatorio: false, diasAviso: 15, activo: false },
];

describe('useTiposAdmin', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('carga /api/admin/tipos-documento y expone el array', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(tipos),
    });

    const { result } = renderHook(() => useTiposAdmin());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.tipos).toHaveLength(2);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/admin/tipos-documento',
      expect.anything()
    );
  });
});
