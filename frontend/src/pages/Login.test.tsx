import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import Login from './Login';
import { AuthProvider } from '@/contexts/AuthContext';
import type { AuthResponse } from '@/types';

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
    qrToken: 'qr-abc',
    activo: true,
    recibirAlertasEmail: true,
  },
};

function mockLoginRespuesta(detail: string) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: false,
    status: 401,
    json: () =>
      Promise.resolve({ type: 'about:blank', title: 'No autorizado', status: 401, detail }),
  });
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<div>página del dashboard</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function completarFormulario(
  user: ReturnType<typeof userEvent.setup>,
  email = 'juan@test.com',
  contrasena = 'password1'
) {
  await user.type(screen.getByLabelText(/correo electrónico/i), email);
  await user.type(screen.getByLabelText(/^contraseña$/i), contrasena);
  await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));
}

describe('Login', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('submit exitoso: navega al dashboard y guarda la sesión', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(authResponse),
    });
    const user = userEvent.setup();
    renderLogin();

    await completarFormulario(user);

    await waitFor(() =>
      expect(screen.getByText('página del dashboard')).toBeDefined()
    );
    expect(localStorage.getItem('accessToken')).toBe('token-123');
    expect(localStorage.getItem('usuario')).not.toBeNull();
  });

  it('credenciales inválidas: muestra el mensaje del servidor', async () => {
    mockLoginRespuesta('Correo o contraseña incorrectos.');
    const user = userEvent.setup();
    renderLogin();

    await completarFormulario(user, 'juan@test.com', 'claveincor1');

    await waitFor(() =>
      expect(
        screen.getByText('Correo o contraseña incorrectos.')
      ).toBeDefined()
    );
    expect(screen.queryByText('página del dashboard')).toBeNull();
  });

  it('bloqueo por intentos: muestra el mensaje de cuenta bloqueada', async () => {
    mockLoginRespuesta('La cuenta está bloqueada. Intentá de nuevo en 15 minuto(s).');
    const user = userEvent.setup();
    renderLogin();

    await completarFormulario(user, 'juan@test.com', 'claveincor1');

    await waitFor(() =>
      expect(screen.getByText(/cuenta está bloqueada/i)).toBeDefined()
    );
  });

  it('validación: correo vacío no llama a la API', async () => {
    globalThis.fetch = vi.fn();
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/^contraseña$/i), 'password1');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(await screen.findByText(/ingresá tu correo/i)).toBeDefined();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('validación: contraseña corta no llama a la API', async () => {
    globalThis.fetch = vi.fn();
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/correo electrónico/i), 'juan@test.com');
    await user.type(screen.getByLabelText(/^contraseña$/i), '123');
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    expect(
      await screen.findByText(/al menos 8 caracteres/i)
    ).toBeDefined();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
