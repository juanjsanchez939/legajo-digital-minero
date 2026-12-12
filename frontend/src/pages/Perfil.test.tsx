import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Perfil from './Perfil';
import { AuthProvider } from '@/contexts/AuthContext';

const perfilFixture = {
  idUsuario: 1,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  especialidad: 'Operador',
  fotoPerfilUrl: null,
  recibirAlertasEmail: true,
  rol: 'TRABAJADOR',
};

let peticiones: Array<{ url: string; method: string; body?: string }>;

function mockApi() {
  peticiones = [];
  globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    peticiones.push({ url, method, body: init?.body as string | undefined });

    if (url.includes('cambiar-contrasena')) {
      return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(undefined) });
    }
    if (url.includes('/api/auth/logout')) {
      return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(undefined) });
    }
    if (url.includes('mi-perfil') && method === 'PUT') {
      const body = JSON.parse(init?.body as string);
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ ...perfilFixture, ...body }),
      });
    }
    if (url.includes('mi-perfil')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(perfilFixture),
      });
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
  });
}

function renderPerfil() {
  return render(
    <MemoryRouter initialEntries={['/perfil']}>
      <AuthProvider>
        <Routes>
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/login" element={<div>página de login</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Perfil', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('carga el perfil y muestra el DNI como solo lectura', async () => {
    mockApi();
    renderPerfil();

    const nombre = (await screen.findByLabelText(/nombre completo/i)) as HTMLInputElement;
    await waitFor(() => expect(nombre.value).toBe('Juan Perez'));

    const dni = screen.getByLabelText(/^dni$/i) as HTMLInputElement;
    expect(dni.value).toBe('30123456');
    expect(dni.disabled).toBe(true);
  });

  it('guardar cambios envía PUT con los datos editados', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPerfil();

    const nombre = (await screen.findByLabelText(/nombre completo/i)) as HTMLInputElement;
    await waitFor(() => expect(nombre.value).toBe('Juan Perez'));

    await user.clear(nombre);
    await user.type(nombre, 'Juan Carlos Perez');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() =>
      expect(peticiones.some((p) => p.method === 'PUT' && p.url.includes('mi-perfil'))).toBe(true)
    );
    const put = peticiones.find((p) => p.method === 'PUT');
    expect(JSON.parse(put!.body!)).toMatchObject({
      nombreCompleto: 'Juan Carlos Perez',
      telefono: '2641234567',
    });
    expect(await screen.findByText(/perfil actualizado/i)).toBeDefined();
  });

  it('cambio de contraseña: confirmación distinta no llama a la API', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPerfil();

    await screen.findByLabelText(/nombre completo/i);
    await user.type(screen.getByLabelText(/contraseña actual/i), 'ClaveSegura123');
    await user.type(screen.getByLabelText(/^nueva contraseña$/i), 'NuevaClave456');
    await user.type(screen.getByLabelText(/confirmar nueva contraseña/i), 'OtraCosa789');
    await user.click(screen.getByRole('button', { name: /cambiar contraseña/i }));

    expect(await screen.findByText(/no coincide/i)).toBeDefined();
    expect(peticiones.some((p) => p.url.includes('cambiar-contrasena'))).toBe(false);
  });

  it('cambio de contraseña válido envía POST y muestra éxito', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPerfil();

    await screen.findByLabelText(/nombre completo/i);
    await user.type(screen.getByLabelText(/contraseña actual/i), 'ClaveSegura123');
    await user.type(screen.getByLabelText(/^nueva contraseña$/i), 'NuevaClave456');
    await user.type(screen.getByLabelText(/confirmar nueva contraseña/i), 'NuevaClave456');
    await user.click(screen.getByRole('button', { name: /cambiar contraseña/i }));

    await waitFor(() =>
      expect(peticiones.some((p) => p.url.includes('cambiar-contrasena'))).toBe(true)
    );
    expect(await screen.findByText(/contraseña cambiada/i)).toBeDefined();
  });

  it('switch de alertas por email se puede desactivar y guarda el valor', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPerfil();

    await screen.findByLabelText(/nombre completo/i);
    const switchAlertas = screen.getByLabelText(/recibir alertas por correo/i) as HTMLInputElement;
    expect(switchAlertas.checked).toBe(true);
    await user.click(switchAlertas);
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() =>
      expect(peticiones.some((p) => p.method === 'PUT')).toBe(true)
    );
    const put = peticiones.find((p) => p.method === 'PUT');
    expect(JSON.parse(put!.body!)).toMatchObject({ recibirAlertasEmail: false });
  });

  it('cerrar sesión: llama al logout, limpia la sesión y navega a login', async () => {
    mockApi();
    localStorage.setItem('accessToken', 'token-123');
    localStorage.setItem('refreshToken', 'refresh-123');
    const user = userEvent.setup();
    renderPerfil();

    await screen.findByLabelText(/nombre completo/i);
    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }));

    await waitFor(() => expect(screen.getByText('página de login')).toBeDefined());
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(peticiones.some((p) => p.url.includes('/api/auth/logout'))).toBe(true);
  });
});
