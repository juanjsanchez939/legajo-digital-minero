import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '@/App';
import { AuthProvider } from '@/contexts/AuthContext';
import { OfflineProvider } from '@/contexts/OfflineContext';
import { limpiarSnapshot } from '@/lib/offlineDb';
import type {
  AuthResponse,
  DashboardResponse,
  PadronResponse,
  Usuario,
} from '@/types';

const admin: Usuario = {
  idUsuario: 1,
  nombreCompleto: 'Admin RRHH',
  dni: '00000001',
  email: 'rrhh@test.com',
  telefono: '2640000000',
  rol: 'ADMINISTRADOR',
  qrToken: 'qr-admin',
  activo: true,
  recibirAlertasEmail: true,
};

const trabajador: Usuario = {
  idUsuario: 2,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  rol: 'TRABAJADOR',
  qrToken: 'qr-w',
  activo: true,
  recibirAlertasEmail: true,
};

const authAdmin: AuthResponse = {
  accessToken: 'token-admin',
  refreshToken: 'refresh-admin',
  expiraEnUtc: new Date(Date.now() + 3600_000).toISOString(),
  usuario: admin,
};

const padron: PadronResponse = {
  items: [
    {
      idUsuario: 2,
      nombreCompleto: 'Juan Perez',
      dni: '30123456',
      especialidad: 'Operador',
      email: 'juan@test.com',
      telefono: '2641234567',
      activo: true,
      rol: 'TRABAJADOR',
      semaforo: 'ROJO',
      contadores: {
        vigentes: 0,
        proximos: 0,
        vencidos: 0,
        pendientes: 0,
        observados: 0,
        faltantes: 4,
      },
    },
  ],
  page: 1,
  pageSize: 25,
  totalItems: 1,
  metricas: { total: 1, totalVerde: 0, totalAmarillo: 0, totalRojo: 1, totalInactivos: 0 },
};

const dashboard: DashboardResponse = {
  semaforo: 'ROJO',
  motivo: 'FALTAN DOCUMENTOS OBLIGATORIOS',
  vigentes: 0,
  proximos: 0,
  vencidos: 0,
  pendientes: 0,
  observados: 0,
  faltantes: 4,
  documentos: [],
  documentosFaltantes: [],
  fechaSincronizacionUtc: new Date().toISOString(),
};

function json(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });
}

function mockApi(authResponse: AuthResponse = authAdmin) {
  globalThis.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes('/api/auth/login')) return json(authResponse);
    if (url.includes('/api/auth/logout')) return json(undefined, 204);
    if (url.includes('/api/admin/trabajadores')) return json(padron);
    if (url.includes('/api/admin/tipos-documento')) return json([]);
    if (url.includes('/api/admin/backups')) return json([]);
    if (url.includes('/api/alertas/mis-alertas')) return json({ sinLeer: 0, alertas: [] });
    if (url.includes('/api/usuarios/mi-dashboard')) return json(dashboard);
    if (url.includes('/api/tipos-documento')) return json([]);
    if (url.includes('/api/usuarios/mi-perfil')) return json(trabajador);
    return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
  });
}

function renderApp(ruta: string) {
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

describe('Integración: panel RRHH y roles', () => {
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

  it('login como admin en /admin/login lleva al panel de RRHH con el padrón', async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp('/admin/login');

    await user.type(
      await screen.findByLabelText(/correo electrónico/i),
      'rrhh@test.com'
    );
    await user.type(screen.getByLabelText(/^contraseña$/i), 'password1');
    await user.click(
      screen.getByRole('button', { name: /ingresar al panel rrhh/i })
    );

    expect(
      await screen.findByRole('heading', { name: /panel de rrhh/i }, { timeout: 4000 })
    ).toBeDefined();
    expect(await screen.findByText('Juan Perez')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Backups' })).toBeDefined();
  });

  it('admin intentando entrar por /login (empleados) es rechazado y derivado a /admin/login', async () => {
    mockApi(authAdmin);
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(screen.getByLabelText(/correo electrónico/i), 'rrhh@test.com');
    await user.type(screen.getByLabelText(/^contraseña$/i), 'password1');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(
      await screen.findByText(/esta cuenta pertenece a rrhh/i)
    ).toBeDefined();
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  it('trabajador intentando entrar por /admin/login (RRHH) es rechazado y derivado a /login', async () => {
    mockApi({
      ...authAdmin,
      usuario: trabajador,
    });
    const user = userEvent.setup();
    renderApp('/admin/login');

    await user.type(
      await screen.findByLabelText(/correo electrónico/i),
      'juan@test.com'
    );
    await user.type(screen.getByLabelText(/^contraseña$/i), 'password1');
    await user.click(
      screen.getByRole('button', { name: /ingresar al panel rrhh/i })
    );

    expect(
      await screen.findByText(/esta cuenta pertenece a un trabajador/i)
    ).toBeDefined();
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  it('admin en /dashboard es redirigido a /admin', async () => {
    mockApi();
    localStorage.setItem('accessToken', 'token-admin');
    localStorage.setItem('usuario', JSON.stringify(admin));

    renderApp('/dashboard');

    expect(
      await screen.findByRole('heading', { name: /panel de rrhh/i }, { timeout: 4000 })
    ).toBeDefined();
  });

  it('trabajador en /admin es redirigido a /dashboard', async () => {
    mockApi();
    localStorage.setItem('accessToken', 'token-w');
    localStorage.setItem('usuario', JSON.stringify(trabajador));

    renderApp('/admin');

    expect(
      await screen.findByText('Mi estado de aptitud', {}, { timeout: 4000 })
    ).toBeDefined();
  });

  it('sin sesión en /admin redirige a /admin/login', async () => {
    mockApi();

    renderApp('/admin');

    expect(
      await screen.findByRole('heading', { name: /acceso rrhh/i })
    ).toBeDefined();
  });
});
