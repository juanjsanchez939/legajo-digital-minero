import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { useDashboard } from './useDashboard';
import { OfflineProvider } from '@/contexts/OfflineContext';
import { guardarSnapshot, obtenerSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type {
  DashboardResponse,
  Documento,
  OfflineSnapshot,
  TipoDocumento,
  Usuario,
} from '@/types';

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

const tipos: TipoDocumento[] = [
  { idTipoDocumento: 1, nombre: 'Libreta Sanitaria', obligatorio: true, diasAviso: 15 },
];

const documentoVencido: Documento = {
  idDocumento: 1,
  idTipoDocumento: 1,
  tipoNombre: 'Libreta Sanitaria',
  obligatorio: true,
  tieneVencimiento: true,
  fechaVencimiento: '2020-01-01',
  estado: 'VIGENTE', // estado viejo en el snapshot: debe recalcularse a VENCIDO
  estadoRevision: 'VALIDADO',
  nombreArchivo: 'libreta.pdf',
  fechaActualizacion: new Date().toISOString(),
};

function makeDashboard(overrides: Partial<DashboardResponse> = {}): DashboardResponse {
  return {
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
    ...overrides,
  };
}

function makeSnapshot(overrides: Partial<OfflineSnapshot> = {}): OfflineSnapshot {
  return {
    usuario,
    documentos: [],
    tiposDocumento: [],
    alertas: [],
    dashboard: makeDashboard(),
    ultimaSyncServidor: new Date(Date.now() - 60_000).toISOString(),
    ...overrides,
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

describe('useDashboard', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
    setOnline(true);
  });

  it('online: obtiene el dashboard del servidor', async () => {
    const dashboard = makeDashboard({ vigentes: 3 });
    mockFetchJson(dashboard);

    const { result } = renderHook(() => useDashboard(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.dashboard?.vigentes).toBe(3);
    expect(result.current.error).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/usuarios/mi-dashboard',
      expect.anything()
    );
  });

  it('online: actualiza el snapshot existente con el dashboard y la ultimaSync del servidor', async () => {
    await guardarSnapshot(makeSnapshot());
    const dashboard = makeDashboard({ vigentes: 5 });
    mockFetchJson(dashboard);

    const { result } = renderHook(() => useDashboard(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const snapshot = await obtenerSnapshot();
    expect(snapshot?.dashboard.vigentes).toBe(5);
    expect(snapshot?.ultimaSyncServidor).toBe(dashboard.fechaSincronizacionUtc);
  });

  it('offline: usa el snapshot y recalcula el semáforo localmente (vencido → ROJO)', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot({
        documentos: [documentoVencido],
        tiposDocumento: tipos,
        dashboard: makeDashboard({ semaforo: 'VERDE' }),
      })
    );

    const { result } = renderHook(() => useDashboard(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.dashboard?.semaforo).toBe('ROJO');
    expect(result.current.dashboard?.vencidos).toBe(1);
    expect(result.current.dashboard?.documentos[0]?.estado).toBe('VENCIDO');
    expect(result.current.error).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('offline: bloquea si la fecha del dispositivo es anterior a la última sync', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot({
        ultimaSyncServidor: new Date(Date.now() + 86400_000).toISOString(),
      })
    );

    const { result } = renderHook(() => useDashboard(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toContain('fecha');
    expect(result.current.dashboard).toBeNull();
  });

  it('offline sin snapshot: expone error y dashboard nulo', async () => {
    setOnline(false);

    const { result } = renderHook(() => useDashboard(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).not.toBeNull();
    expect(result.current.dashboard).toBeNull();
  });
});
