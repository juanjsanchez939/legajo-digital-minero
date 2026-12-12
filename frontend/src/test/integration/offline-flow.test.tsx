import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '@/App';
import { AuthProvider } from '@/contexts/AuthContext';
import { OfflineProvider } from '@/contexts/OfflineContext';
import { guardarSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type { OfflineSnapshot, Usuario } from '@/types';

const usuario: Usuario = {
  idUsuario: 1,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  rol: 'TRABAJADOR',
  qrToken: '3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b',
  activo: true,
  recibirAlertasEmail: true,
};

function snapshotCon(overrides: Partial<OfflineSnapshot> = {}): OfflineSnapshot {
  return {
    usuario,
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
      fechaSincronizacionUtc: new Date().toISOString(),
    },
    ultimaSyncServidor: new Date(Date.now() - 60_000).toISOString(),
    ...overrides,
  };
}

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    value: online,
    configurable: true,
    writable: true,
  });
}

function renderApp(ruta = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <AuthProvider>
        <OfflineProvider>
          <App />
        </OfflineProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Integración: modo offline', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
    setOnline(true);
    globalThis.fetch = vi.fn();
  });

  it('offline sin sesión: recálculo local del semáforo desde el snapshot', async () => {
    setOnline(false);
    const documentoVencido = {
      idDocumento: 10,
      idTipoDocumento: 1,
      tipoNombre: 'Libreta Sanitaria',
      obligatorio: true,
      tieneVencimiento: true,
      fechaVencimiento: '2020-01-01',
      estado: 'VIGENTE' as const, // estado viejo: debe recalcularse
      estadoRevision: 'VALIDADO' as const,
      nombreArchivo: 'libreta.pdf',
      fechaActualizacion: new Date().toISOString(),
    };
    await guardarSnapshot(
      snapshotCon({
        documentos: [documentoVencido],
        tiposDocumento: [
          { idTipoDocumento: 1, nombre: 'Libreta Sanitaria', obligatorio: true, diasAviso: 15 },
        ],
      })
    );

    renderApp('/dashboard');

    // AuthGuard permite el modo solo lectura y el Dashboard recalcula en ROJO
    expect(await screen.findByText(/NO APTO/, {}, { timeout: 4000 })).toBeDefined();
    expect(screen.getByTestId('contador-vencidos').textContent).toContain('1');
    expect(screen.getByText(/sin conexión/i)).toBeDefined();

    // Todo 100% local: ninguna llamada de red
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('offline con fecha del dispositivo manipulada: bloquea y redirige a login', async () => {
    setOnline(false);
    await guardarSnapshot(
      snapshotCon({
        ultimaSyncServidor: new Date(Date.now() + 86400_000).toISOString(),
      })
    );

    renderApp('/dashboard');

    // AuthGuard detecta la fecha anterior a la última sync y no permite el modo offline
    expect(
      await screen.findByText(/ingresá a tu legajo digital/i, {}, { timeout: 4000 })
    ).toBeDefined();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('offline sin snapshot: redirige a login', async () => {
    setOnline(false);

    renderApp('/dashboard');

    await waitFor(() =>
      expect(screen.getByText(/ingresá a tu legajo digital/i)).toBeDefined()
    );
  });
});
