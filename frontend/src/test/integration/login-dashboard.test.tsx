import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '@/App';
import { AuthProvider } from '@/contexts/AuthContext';
import { OfflineProvider } from '@/contexts/OfflineContext';
import { obtenerSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type {
  AuthResponse,
  DashboardResponse,
  Documento,
  TipoDocumento,
} from '@/types';

const authResponse: AuthResponse = {
  accessToken: 'token-123',
  refreshToken: 'refresh-123',
  expiraEnUtc: new Date(Date.now() + 3600_000).toISOString(),
  usuario: {
    idUsuario: 1,
    nombreCompleto: 'Juan Perez',
    dni: '30123456',
    email: 'juan@test.com',
    telefono: '2641234567',
    rol: 'TRABAJADOR',
    qrToken: '3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b',
    activo: true,
    recibirAlertasEmail: true,
  },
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
  fechaSincronizacionUtc: new Date().toISOString(),
};

let peticiones: Array<{ url: string; method: string }>;

function mockApi() {
  peticiones = [];
  globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    peticiones.push({ url, method });

    if (url.includes('/api/auth/login')) {
      return json(authResponse);
    }
    if (url.includes('documentos/cargar')) {
      return json({ ...documento, idDocumento: 11 }, 201);
    }
    if (url.includes('mis-alertas')) {
      return json({ sinLeer: 0, alertas: [] });
    }
    if (url.includes('mi-dashboard')) {
      return json(dashboard);
    }
    if (url.includes('tipos-documento')) {
      return json(tipos);
    }
    if (url.includes('mi-perfil')) {
      return json(authResponse.usuario);
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
  });
}

function json(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });
}

function renderApp(ruta = '/login') {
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

function fechaEnDias(dias: number): string {
  return new Date(Date.now() + dias * 86400_000).toISOString().slice(0, 10);
}

describe('Integración: login → dashboard → cargar documento', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
      writable: true,
    });
  });

  it('flujo completo: login, semáforo del dashboard y carga de documento', async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp('/login');

    // 1. Login
    await user.type(screen.getByLabelText(/correo electrónico/i), 'juan@test.com');
    await user.type(screen.getByLabelText(/^contraseña$/i), 'password1');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    // 2. Dashboard con semáforo recalculado desde el servidor
    expect(await screen.findByText('APTO — VIGENTE', {}, { timeout: 4000 })).toBeDefined();

    // 3. La sincronización offline guardó el snapshot completo
    await waitFor(() => expect(obtenerSnapshot()).resolves.not.toBeNull(), {
      timeout: 4000,
    });
    const snapshot = await obtenerSnapshot();
    expect(snapshot?.usuario.email).toBe('juan@test.com');
    expect(snapshot?.documentos).toHaveLength(1);

    // 4. Navegar a Documentos
    await user.click(screen.getByRole('link', { name: /documentos/i }));
    expect(await screen.findByText('Mis documentos')).toBeDefined();
    await screen.findByText('Libreta Sanitaria');

    // 5. Abrir modal y cargar un documento nuevo
    await user.click(screen.getByRole('button', { name: /cargar \/ renovar/i }));
    await screen.findByRole('heading', { name: /cargar documento/i });

    await user.selectOptions(screen.getByLabelText(/tipo de documento/i), '1');
    await user.type(screen.getByLabelText(/^fecha de vencimiento$/i), fechaEnDias(30));
    await user.upload(
      screen.getByLabelText(/^archivo$/i),
      new File(['pdf'], 'nuevo.pdf', { type: 'application/pdf' })
    );
    await user.click(screen.getByRole('button', { name: /revisar/i }));
    await user.click(await screen.findByRole('button', { name: /confirmar carga/i }));

    // 6. Se envió el FormData al backend
    await waitFor(() =>
      expect(
        peticiones.some((p) => p.url.includes('documentos/cargar') && p.method === 'POST')
      ).toBe(true)
    );

    // 7. El modal se cerró tras la carga exitosa
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: /cargar documento/i })).toBeNull()
    );
  });
});
