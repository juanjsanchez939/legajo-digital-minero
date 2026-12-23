import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginRrhh from './LoginRrhh';
import { AuthProvider } from '@/contexts/AuthContext';

function renderLoginRrhh() {
  return render(
    <MemoryRouter initialEntries={['/admin/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/admin/login" element={<LoginRrhh />} />
          <Route path="/admin" element={<div>panel rrhh cargado</div>} />
          <Route path="/login" element={<div>portal empleados</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('LoginRrhh', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('valida correo vacío, formato inválido y contraseña corta sin llamar a la API', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;
    const user = userEvent.setup();

    renderLoginRrhh();

    await user.click(screen.getByRole('button', { name: /ingresar/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/correo corporativo/i);

    await user.type(screen.getByLabelText(/correo electrónico/i), 'sin-arroba');
    await user.click(screen.getByRole('button', { name: /ingresar/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/formato válido/i);

    await user.clear(screen.getByLabelText(/correo electrónico/i));
    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'rrhh@minera.com.ar'
    );
    await user.type(screen.getByLabelText(/^contraseña$/i), '1234');
    await user.click(screen.getByRole('button', { name: /ingresar/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/8 caracteres/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('permite alternar visibilidad de contraseña', async () => {
    const user = userEvent.setup();
    renderLoginRrhh();

    const input = screen.getByLabelText(/^contraseña$/i) as HTMLInputElement;
    expect(input.type).toBe('password');

    await user.click(screen.getByRole('button', { name: /mostrar contraseña/i }));
    expect(input.type).toBe('text');

    await user.click(screen.getByRole('button', { name: /ocultar contraseña/i }));
    expect(input.type).toBe('password');
  });

  it('login de ADMINISTRADOR navega al panel /admin', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          accessToken: 'tok-admin',
          refreshToken: 'ref-admin',
          usuario: {
            idUsuario: 1,
            nombreCompleto: 'Admin RRHH',
            dni: '00000001',
            email: 'rrhh@minera.com.ar',
            telefono: '2640000000',
            rol: 'ADMINISTRADOR',
            qrToken: 'qr-admin',
            activo: true,
            recibirAlertasEmail: true,
          },
        }),
    });
    const user = userEvent.setup();

    renderLoginRrhh();
    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'rrhh@minera.com.ar'
    );
    await user.type(screen.getByLabelText(/^contraseña$/i), 'LegajoMinero2026!');
    await user.click(screen.getByRole('button', { name: /ingresar/i }));

    await waitFor(() =>
      expect(screen.getByText('panel rrhh cargado')).toBeDefined()
    );
  });

  it('rechaza cuenta TRABAJADOR, cierra sesión y ofrece enlace al portal de empleados', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/auth/logout')) {
        return Promise.resolve({
          ok: true,
          status: 204,
          json: () => Promise.resolve(undefined),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            accessToken: 'tok-trab',
            refreshToken: 'ref-trab',
            usuario: {
              idUsuario: 2,
              nombreCompleto: 'Juan Operario',
              dni: '30123456',
              email: 'juan@minera.com.ar',
              telefono: '2641234567',
              rol: 'TRABAJADOR',
              qrToken: 'qr-juan',
              activo: true,
              recibirAlertasEmail: true,
            },
          }),
      });
    });
    const user = userEvent.setup();

    renderLoginRrhh();
    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'juan@minera.com.ar'
    );
    await user.type(screen.getByLabelText(/^contraseña$/i), 'ClaveSegura123!');
    await user.click(screen.getByRole('button', { name: /ingresar/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/pertenece a un trabajador/i)
    );
    expect(
      screen.getByRole('link', { name: /ir al inicio de sesión de empleados/i })
    ).toBeDefined();
    expect(localStorage.getItem('accessToken')).toBeNull();
  });
});
