import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { useAlertas } from './useAlertas';
import { OfflineProvider } from '@/contexts/OfflineContext';
import { guardarSnapshot, obtenerSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type { Alerta, OfflineSnapshot, Usuario } from '@/types';

const usuario: Usuario = {
  idUsuario: 1,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  rol: 'TRABAJADOR',
  qrToken: 'qr-abc',
  activo: true,
  recibirAlertasEmail: true,
};

const alertaSinLeer: Alerta = {
  idAlerta: 1,
  tipo: 'DASHBOARD',
  mensaje: 'Tu libreta vence pronto',
  fechaEnvio: new Date().toISOString(),
  idDocumento: 10,
  documentoNombre: 'Libreta Sanitaria',
};

const alertaLeida: Alerta = {
  idAlerta: 2,
  tipo: 'EMAIL',
  mensaje: 'Documento validado',
  fechaEnvio: new Date().toISOString(),
  fechaLeida: new Date().toISOString(),
};

function makeSnapshot(alertas: Alerta[]): OfflineSnapshot {
  return {
    usuario,
    documentos: [],
    tiposDocumento: [],
    alertas,
    dashboard: {
      semaforo: 'VERDE',
      vigentes: 0,
      proximos: 0,
      vencidos: 0,
      pendientes: 0,
      observados: 0,
      faltantes: 0,
      documentos: [],
      documentosFaltantes: [],
      fechaSincronizacionUtc: new Date().toISOString(),
    },
    ultimaSyncServidor: new Date(Date.now() - 60_000).toISOString(),
  };
}

function mockFetchJson(data: unknown) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve(data),
  });
}

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    value: online,
    configurable: true,
    writable: true,
  });
}

function wrapper({ children }: { children: ReactNode }) {
  return createElement(OfflineProvider, null, children);
}

describe('useAlertas', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
    setOnline(true);
  });

  it('online: carga alertas y sinLeer desde el servidor', async () => {
    mockFetchJson({ sinLeer: 1, alertas: [alertaSinLeer, alertaLeida] });

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.alertas).toHaveLength(2);
    expect(result.current.sinLeer).toBe(1);
    expect(result.current.error).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/alertas/mis-alertas',
      expect.anything()
    );
  });

  it('online: no escribe el snapshot (useOfflineSync es el único escritor)', async () => {
    await guardarSnapshot(makeSnapshot([]));
    mockFetchJson({ sinLeer: 1, alertas: [alertaSinLeer] });

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const snapshot = await obtenerSnapshot();
    expect(snapshot?.alertas).toHaveLength(0);
  });

  it('offline: usa las alertas del snapshot y calcula sinLeer', async () => {
    setOnline(false);
    await guardarSnapshot(makeSnapshot([alertaSinLeer, alertaLeida]));

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.alertas).toHaveLength(2);
    expect(result.current.sinLeer).toBe(1);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('offline con fecha manipulada: bloquea con error y no muestra alertas', async () => {
    setOnline(false);
    const snapshot = makeSnapshot([alertaSinLeer]);
    snapshot.ultimaSyncServidor = new Date(Date.now() + 86400_000).toISOString();
    await guardarSnapshot(snapshot);

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toContain('fecha');
    expect(result.current.alertas).toHaveLength(0);
  });

  it('offline sin snapshot: expone error', async () => {
    setOnline(false);

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).not.toBeNull();
    expect(result.current.alertas).toHaveLength(0);
  });

  it('marcarLeida: envía PATCH y actualiza la lista', async () => {
    let marcada = false;
    globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('alertas/1/leer') && init?.method === 'PATCH') {
        marcada = true;
        return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(undefined) });
      }
      if (url.includes('mis-alertas')) {
        const alertas = marcada
          ? [{ ...alertaSinLeer, fechaLeida: new Date().toISOString() }, alertaLeida]
          : [alertaSinLeer, alertaLeida];
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ sinLeer: marcada ? 0 : 1, alertas }),
        });
      }
      return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
    });

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.sinLeer).toBe(1));

    let ok = false;
    await act(async () => {
      ok = await result.current.marcarLeida(1);
    });

    expect(ok).toBe(true);
    expect(marcada).toBe(true);
    await waitFor(() => expect(result.current.sinLeer).toBe(0));
  });

  it('marcarTodasLeidas: envía PATCH leer-todas y retorna true', async () => {
    let todas = false;
    globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('leer-todas') && init?.method === 'PATCH') {
        todas = true;
        return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(undefined) });
      }
      if (url.includes('mis-alertas')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            sinLeer: 0,
            alertas: todas
              ? [
                  { ...alertaSinLeer, fechaLeida: new Date().toISOString() },
                  alertaLeida,
                ]
              : [alertaSinLeer, alertaLeida],
          }),
        });
      }
      return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
    });

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let ok = false;
    await act(async () => {
      ok = await result.current.marcarTodasLeidas();
    });

    expect(ok).toBe(true);
    expect(todas).toBe(true);
    await waitFor(() => expect(result.current.sinLeer).toBe(0));
  });

  it('marcarLeida offline: retorna false con error y no llama a la API', async () => {
    setOnline(false);
    await guardarSnapshot(makeSnapshot([alertaSinLeer]));

    const { result } = renderHook(() => useAlertas(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let ok = true;
    await act(async () => {
      ok = await result.current.marcarLeida(1);
    });

    expect(ok).toBe(false);
    expect(result.current.error).toContain('conexión');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
