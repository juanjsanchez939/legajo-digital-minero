import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RestablecerContrasena from './RestablecerContrasena';

function renderPagina(token?: string) {
  const entrada =
    token === undefined ? '/restablecer' : `/restablecer?token=${token}`;
  return render(
    <MemoryRouter initialEntries={[entrada]}>
      <Routes>
        <Route path="/restablecer" element={<RestablecerContrasena />} />
        <Route path="/login" element={<div>página de login</div>} />
        <Route path="/recuperar" element={<div>página de recuperar</div>} />
      </Routes>
    </MemoryRouter>
  );
}

async function completar(
  user: ReturnType<typeof userEvent.setup>,
  nueva: string,
  confirmar: string
) {
  await user.type(screen.getByLabelText(/^nueva contraseña$/i), nueva);
  await user.type(screen.getByLabelText(/confirmar nueva contraseña/i), confirmar);
  await user.click(screen.getByRole('button', { name: /guardar contraseña/i }));
}

describe('RestablecerContrasena', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('sin token: muestra error y link para pedir otro, sin llamar a la API', async () => {
    globalThis.fetch = vi.fn();
    renderPagina();

    expect(await screen.findByText(/no es válido/i)).toBeDefined();
    const link = screen.getByRole('link', { name: /pedir un nuevo enlace/i });
    expect(link.getAttribute('href')).toBe('/recuperar');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('valida contraseña corta y confirmación distinta sin llamar a la API', async () => {
    globalThis.fetch = vi.fn();
    const user = userEvent.setup();
    renderPagina('tok-123');

    await completar(user, '123', '123');
    expect(await screen.findByText(/al menos 8 caracteres/i)).toBeDefined();

    const nueva = screen.getByLabelText(/^nueva contraseña$/i);
    await user.clear(nueva);
    await user.type(nueva, 'NuevaClave123');
    const confirmar = screen.getByLabelText(/confirmar nueva contraseña/i);
    await user.clear(confirmar);
    await user.type(confirmar, 'OtraClave123');
    await user.click(screen.getByRole('button', { name: /guardar contraseña/i }));

    expect(await screen.findByText(/no coinciden/i)).toBeDefined();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('envío válido: POST a restablecer-contrasena y muestra éxito', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.resolve(undefined),
    });
    const user = userEvent.setup();
    renderPagina('tok-123');

    await completar(user, 'NuevaClave123', 'NuevaClave123');

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    const [url, init] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/restablecer-contrasena');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      token: 'tok-123',
      nuevaContrasena: 'NuevaClave123',
    });

    expect(await screen.findByText(/contraseña actualizada/i)).toBeDefined();
    const linkLogin = screen.getByRole('link', { name: /iniciar sesión/i });
    expect(linkLogin.getAttribute('href')).toBe('/login');
  });

  it('error del backend: muestra el mensaje del servidor', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: () =>
        Promise.resolve({
          status: 400,
          title: 'Bad Request',
          detail: 'El enlace de recuperación es inválido o expiró.',
        }),
    });
    const user = userEvent.setup();
    renderPagina('tok-vencido');

    await completar(user, 'NuevaClave123', 'NuevaClave123');

    expect(
      await screen.findByText(/el enlace de recuperación es inválido o expiró/i)
    ).toBeDefined();
  });
});
