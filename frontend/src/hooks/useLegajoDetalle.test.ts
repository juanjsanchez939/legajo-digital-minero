import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useLegajoDetalle } from './useLegajoDetalle';
import type { LegajoDetalle } from '@/types';

function detalleFixture(): LegajoDetalle {
  return {
    idUsuario: 7,
    nombreCompleto: 'Juan Perez',
    dni: '30123456',
    email: 'juan@test.com',
    telefono: '2641234567',
    activo: true,
    rol: 'TRABAJADOR',
    fechaRegistro: new Date().toISOString(),
    semaforo: 'VERDE',
    contadores: {
      vigentes: 0,
      proximos: 0,
      vencidos: 0,
      pendientes: 0,
      observados: 0,
      faltantes: 0,
    },
    documentos: [],
    documentosFaltantes: [],
    ultimasVerificaciones: [],
  };
}

describe('useLegajoDetalle', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('carga /api/admin/trabajadores/{id}', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(detalleFixture()),
    });

    const { result } = renderHook(() => useLegajoDetalle(7));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.detalle?.nombreCompleto).toBe('Juan Perez');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/admin/trabajadores/7',
      expect.anything()
    );
  });

  it('id inválido: expone Trabajador inválido sin llamar a la API', async () => {
    globalThis.fetch = vi.fn();

    const { result } = renderHook(() => useLegajoDetalle(undefined));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe('Trabajador inválido');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
