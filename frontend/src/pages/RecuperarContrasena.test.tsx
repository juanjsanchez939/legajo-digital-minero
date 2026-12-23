import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RecuperarContrasena from './RecuperarContrasena';

function renderRecuperar() {
  return render(
    <MemoryRouter>
      <RecuperarContrasena />
    </MemoryRouter>
  );
}

describe('RecuperarContrasena', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('valida correo inválido sin llamar a la API', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;
    const user = userEvent.setup();

    renderRecuperar();
    await user.type(screen.getByLabelText(/correo electrónico/i), 'invalido');
    await user.click(screen.getByRole('button', { name: /enviar enlace/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/formato válido/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envía POST a solicitar-recuperacion y muestra confirmación', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.resolve(undefined),
    });
    globalThis.fetch = fetchMock;
    const user = userEvent.setup();

    renderRecuperar();
    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      '  juan@minera.com.ar  '
    );
    await user.click(screen.getByRole('button', { name: /enviar enlace/i }));

    await waitFor(() =>
      expect(screen.getByText(/solicitud enviada/i)).toBeDefined()
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/solicitar-recuperacion',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'juan@minera.com.ar' }),
      })
    );
  });

  it('muestra error cuando el backend falla', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: () => Promise.resolve({ detail: 'Demasiados intentos.' }),
    });
    const user = userEvent.setup();

    renderRecuperar();
    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'juan@minera.com.ar'
    );
    await user.click(screen.getByRole('button', { name: /enviar enlace/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Demasiados intentos')
    );
  });
});
