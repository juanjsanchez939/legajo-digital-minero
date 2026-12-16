import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminGuard } from './AdminGuard';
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

const trabajador: Usuario = {
  ...admin,
  idUsuario: 2,
  nombreCompleto: 'Juan Perez',
  rol: 'TRABAJADOR',
  qrToken: 'qr-w',
};

function renderGuard() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/admin"
            element={
              <AdminGuard>
                <div>contenido admin</div>
              </AdminGuard>
            }
          />
          <Route path="/admin/login" element={<div>página de login rrhh</div>} />
          <Route path="/dashboard" element={<div>página dashboard</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('AdminGuard', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('admin autenticado: renderiza el contenido', () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('usuario', JSON.stringify(admin));

    renderGuard();

    expect(screen.getByText('contenido admin')).toBeDefined();
  });

  it('trabajador: redirige a /dashboard', () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('usuario', JSON.stringify(trabajador));

    renderGuard();

    expect(screen.getByText('página dashboard')).toBeDefined();
  });

  it('sin sesión: redirige a /admin/login', () => {
    renderGuard();

    expect(screen.getByText('página de login rrhh')).toBeDefined();
  });
});
