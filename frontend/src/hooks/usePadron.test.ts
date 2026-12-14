import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { usePadron } from './usePadron';
import type { PadronResponse } from '@/types';

function padronResponse(): PadronResponse {
  return {
    items: [],
    page: 1,
    pageSize: 25,
    totalItems: 0,
    metricas: { total: 0, totalVerde: 0, totalAmarillo: 0, totalRojo: 0, totalInactivos: 0 },
  };
}

function mockJson(data: unknown, status = 200) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });
}

describe('usePadron', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('llama la URL con el query string y expone los datos', async () => {
    mockJson({
      ...padronResponse(),
      metricas: { total: 3, totalVerde: 1, totalAmarillo: 1, totalRojo: 1, totalInactivos: 0 },
    });
    const { result } = renderHook(() =>
      usePadron({ page: 1, pageSize: 25, estadoSemaforo: 'VERDE' })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.data?.metricas.total).toBe(3);
    expect(result.current.error).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/admin/trabajadores?page=1&pageSize=25&estadoSemaforo=VERDE',
      expect.anything()
    );
  });

  it('vuelve a pedir cuando cambian los filtros', async () => {
    mockJson(padronResponse());
    const { result, rerender } = renderHook(
      ({ page }: { page: number }) => usePadron({ page, pageSize: 25 }),
      { initialProps: { page: 1 } }
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender({ page: 2 });

    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/admin/trabajadores?page=2&pageSize=25',
        expect.anything()
      )
    );
  });

  it('401 sin refreshToken expone Sesión expirada y loading false', async () => {
    mockJson({ title: 'No autorizado', status: 401, detail: 'No autorizado' }, 401);
    const { result } = renderHook(() => usePadron({ page: 1, pageSize: 25 }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Sesión expirada');
  });

  it('sin red expone Sin conexión a internet y loading false', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    const { result } = renderHook(() => usePadron({ page: 1, pageSize: 25 }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Sin conexión a internet');
  });

  it('500 ProblemDetails expone el detail', async () => {
    mockJson({ title: 'Error', status: 500, detail: 'Error interno' }, 500);
    const { result } = renderHook(() => usePadron({ page: 1, pageSize: 25 }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Error interno');
  });
});
