import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { OfflineProvider, useOffline } from './OfflineContext';
import { guardarSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type { OfflineSnapshot } from '@/types';

function makeSnapshot(ultimaSync: string): OfflineSnapshot {
  return {
    usuario: {
      idUsuario: 1,
      nombreCompleto: 'Juan Perez',
      dni: '30123456',
      email: 'juan@test.com',
      telefono: '2641234567',
      rol: 'TRABAJADOR',
      qrToken: 'qr-abc',
      activo: true,
      recibirAlertasEmail: true,
    },
    documentos: [],
    tiposDocumento: [],
    alertas: [],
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
      fechaSincronizacionUtc: ultimaSync,
    },
    ultimaSyncServidor: ultimaSync,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  return <OfflineProvider>{children}</OfflineProvider>;
}

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    value: online,
    configurable: true,
    writable: true,
  });
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('OfflineContext', () => {
  beforeEach(async () => {
    await limpiarSnapshot();
    setOnline(true);
  });

  it('isOffline es false cuando hay conexión', () => {
    const { result } = renderHook(() => useOffline(), { wrapper });
    expect(result.current.isOffline).toBe(false);
  });

  it('isOffline es true cuando no hay conexión', () => {
    setOnline(false);
    const { result } = renderHook(() => useOffline(), { wrapper });
    expect(result.current.isOffline).toBe(true);
  });

  it('actualiza isOffline al disparar eventos offline/online', async () => {
    const { result } = renderHook(() => useOffline(), { wrapper });
    expect(result.current.isOffline).toBe(false);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current.isOffline).toBe(true);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(result.current.isOffline).toBe(false);
  });

  it('ultimaSync es null si no hay snapshot', async () => {
    const { result } = renderHook(() => useOffline(), { wrapper });
    await flush();
    expect(result.current.ultimaSync).toBeNull();
    expect(result.current.errorFecha).toBeNull();
  });

  it('lee ultimaSync del snapshot', async () => {
    const iso = new Date(Date.now() - 3600_000).toISOString();
    await guardarSnapshot(makeSnapshot(iso));

    const { result } = renderHook(() => useOffline(), { wrapper });
    await waitFor(() => expect(result.current.ultimaSync).toBe(iso));
  });

  it('errorFecha se setea si la fecha del dispositivo es anterior a ultimaSync', async () => {
    const futuro = new Date(Date.now() + 86400_000).toISOString();
    await guardarSnapshot(makeSnapshot(futuro));

    const { result } = renderHook(() => useOffline(), { wrapper });
    await waitFor(() => expect(result.current.errorFecha).not.toBeNull());
    expect(result.current.errorFecha).toContain('fecha');
  });

  it('errorFecha es null si la fecha del dispositivo es válida', async () => {
    const pasado = new Date(Date.now() - 86400_000).toISOString();
    await guardarSnapshot(makeSnapshot(pasado));

    const { result } = renderHook(() => useOffline(), { wrapper });
    await flush();
    expect(result.current.errorFecha).toBeNull();
  });

  it('syncNow recarga ultimaSync desde el snapshot', async () => {
    const { result } = renderHook(() => useOffline(), { wrapper });
    await flush();
    expect(result.current.ultimaSync).toBeNull();

    const iso = new Date(Date.now() - 1000).toISOString();
    await guardarSnapshot(makeSnapshot(iso));

    await act(async () => {
      await result.current.syncNow();
    });
    expect(result.current.ultimaSync).toBe(iso);
  });
});
