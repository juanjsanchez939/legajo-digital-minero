import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { useOfflineSync } from './useOfflineSync';
import { OfflineProvider, useOffline } from '@/contexts/OfflineContext';
import { obtenerSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type {
  Alerta,
  DashboardResponse,
  Documento,
  PerfilUsuario,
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

const documento: Documento = {
  idDocumento: 10,
  idTipoDocumento: 1,
  tipoNombre: 'Libreta Sanitaria',
  obligatorio: true,
  tieneVencimiento: true,
  fechaVencimiento: '2030-01-01',
  estado: 'VIGENTE',
  estadoRevision: 'VALIDADO',
  nombreArchivo: 'libreta.pdf',
  fechaActualizacion: new Date().toISOString(),
};

const alerta: Alerta = {
  idAlerta: 1,
  tipo: 'DASHBOARD',
  mensaje: 'Tu libreta vence pronto',
  fechaEnvio: new Date().toISOString(),
};

const FECHA_SYNC = new Date().toISOString();

const perfil: PerfilUsuario = {
  idUsuario: 1,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  especialidad: 'Operador',
  rol: 'TRABAJADOR',
  qrToken: 'qr-abc',
  activo: true,
  recibirAlertasEmail: true,
};

const dashboard: DashboardResponse = {
  semaforo: 'VERDE',
  vigentes: 1,
  proximos: 0,
  vencidos: 0,
  pendientes: 0,
  observados: 0,
  faltantes: 0,
  documentos: [documento],
  documentosFaltantes: [],
  fechaSincronizacionUtc: FECHA_SYNC,
};

function mockFetchRutas() {
  globalThis.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes('mi-dashboard')) {
      return respuesta(dashboard);
    }
    if (url.includes('tipos-documento')) {
      return respuesta(tipos);
    }
    if (url.includes('mis-alertas')) {
      return respuesta({ sinLeer: 1, alertas: [alerta] });
    }
    if (url.includes('mi-perfil')) {
      return respuesta(perfil);
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
  });
}

function respuesta(data: unknown) {
  return Promise.resolve({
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

function emitirCambioConexion(online: boolean) {
  setOnline(online);
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

function wrapper({ children }: { children: ReactNode }) {
  return createElement(OfflineProvider, null, children);
}

function useAmbos() {
  const sync = useOfflineSync();
  const offline = useOffline();
  return { sync, offline };
}

async function esperar(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

describe('useOfflineSync', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
    setOnline(true);
    // Señuelo: si el snapshot usa localStorage en vez de mi-perfil, el test falla
    localStorage.setItem(
      'usuario',
      JSON.stringify({ ...usuario, telefono: '0000000000' })
    );
  });

  it('online al montar: sincroniza y guarda el snapshot completo', async () => {
    mockFetchRutas();

    const { result } = renderHook(() => useAmbos(), { wrapper });
    await waitFor(
      () => expect(result.current.offline.ultimaSync).toBe(FECHA_SYNC),
      { timeout: 3000 }
    );

    const snapshot = await obtenerSnapshot();
    expect(snapshot?.usuario.idUsuario).toBe(1);
    expect(snapshot?.usuario.telefono).toBe('2641234567'); // viene de mi-perfil
    expect(snapshot?.usuario.qrToken).toBe('qr-abc');
    expect(snapshot?.documentos).toHaveLength(1);
    expect(snapshot?.tiposDocumento).toHaveLength(1);
    expect(snapshot?.alertas).toHaveLength(1);
    expect(snapshot?.dashboard.vigentes).toBe(1);
    expect(snapshot?.ultimaSyncServidor).toBe(FECHA_SYNC);
  });

  it('offline al montar: no intenta sincronizar', async () => {
    setOnline(false);
    mockFetchRutas();

    renderHook(() => useOfflineSync(), { wrapper });
    await esperar(450);

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(await obtenerSnapshot()).toBeNull();
  });

  it('sincroniza al volver la conexión', async () => {
    setOnline(false);
    mockFetchRutas();

    const { result } = renderHook(() => useAmbos(), { wrapper });
    await esperar(450);
    expect(globalThis.fetch).not.toHaveBeenCalled();

    emitirCambioConexion(true);
    await waitFor(
      () => expect(result.current.offline.ultimaSync).toBe(FECHA_SYNC),
      { timeout: 3000 }
    );

    const snapshot = await obtenerSnapshot();
    expect(snapshot?.documentos).toHaveLength(1);
  });

  it('debounce: intermitencia rápida sincroniza una sola vez', async () => {
    setOnline(false);
    mockFetchRutas();

    renderHook(() => useOfflineSync(), { wrapper });
    await esperar(450);

    // Conexión intermitente: online → offline → online en menos del debounce
    emitirCambioConexion(true);
    emitirCambioConexion(false);
    emitirCambioConexion(true);

    await waitFor(
      () => {
        const llamadas = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;
        const dashboards = llamadas.filter(
          (c: unknown[]) => typeof c[0] === 'string' && c[0].includes('mi-dashboard')
        );
        expect(dashboards).toHaveLength(1);
      },
      { timeout: 3000 }
    );

    // Espera adicional: no debe dispararse una segunda ronda
    await esperar(500);
    const llamadas = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;
    const dashboards = llamadas.filter(
      (c: unknown[]) => typeof c[0] === 'string' && c[0].includes('mi-dashboard')
    );
    expect(dashboards).toHaveLength(1);
  });

  it('si falla mi-perfil: no guarda snapshot y expone error', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('mi-perfil')) {
        return Promise.reject(new Error('perfil caído'));
      }
      if (url.includes('mi-dashboard')) return respuesta(dashboard);
      if (url.includes('tipos-documento')) return respuesta(tipos);
      if (url.includes('mis-alertas')) return respuesta({ sinLeer: 0, alertas: [] });
      return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
    });

    const { result } = renderHook(() => useOfflineSync(), { wrapper });
    await waitFor(() => expect(result.current.error).not.toBeNull(), {
      timeout: 3000,
    });

    expect(await obtenerSnapshot()).toBeNull();
  });
});
