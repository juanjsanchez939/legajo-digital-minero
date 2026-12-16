import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { AuthProvider } from '@/contexts/AuthContext';
import type { Usuario } from '@/types';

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

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthProvider>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<div>contenido padrón</div>} />
          </Route>
          <Route path="/admin/tipos" element={<div>contenido tipos</div>} />
          <Route path="/admin/backups" element={<div>contenido backups</div>} />
          <Route path="/admin/login" element={<div>página de login rrhh</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('AdminLayout', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('muestra header, nav y el contenido del Outlet', () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('usuario', JSON.stringify(admin));

    renderLayout();

    expect(screen.getByText(/panel rrhh/i)).toBeDefined();
    expect(screen.getByText('Admin RRHH')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Padrón' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Tipos de documento' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Backups' })).toBeDefined();
    expect(screen.getByText('contenido padrón')).toBeDefined();
  });

  it('cerrar sesión: llama al logout, limpia tokens y navega a login', async () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('refreshToken', 'refresh');
    localStorage.setItem('usuario', JSON.stringify(admin));
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.resolve(undefined),
    });
    const user = userEvent.setup();

    renderLayout();
    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }));

    await waitFor(() =>
      expect(screen.getByText('página de login rrhh')).toBeDefined()
    );
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.anything()
    );
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  it('alterna el menú móvil con aria-expanded y mantiene un único enlace por sección', async () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('usuario', JSON.stringify(admin));
    const user = userEvent.setup();

    renderLayout();

    const botonMenu = screen.getByRole('button', { name: 'Abrir menú' });
    expect(botonMenu.getAttribute('aria-expanded')).toBe('false');

    await user.click(botonMenu);
    expect(botonMenu.getAttribute('aria-expanded')).toBe('true');

    expect(screen.getAllByRole('link', { name: 'Padrón' })).toHaveLength(1);
    expect(
      screen.getAllByRole('link', { name: 'Tipos de documento' })
    ).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: 'Backups' })).toHaveLength(1);
  });
});
