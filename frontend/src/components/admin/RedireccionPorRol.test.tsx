import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RedireccionPorRol } from './RedireccionPorRol';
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

function renderRedireccion() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/"
            element={
              <RedireccionPorRol>
                <div>inicio trabajador</div>
              </RedireccionPorRol>
            }
          />
          <Route path="/admin" element={<div>panel admin</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('RedireccionPorRol', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('admin: redirige a /admin', () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('usuario', JSON.stringify(admin));

    renderRedireccion();

    expect(screen.getByText('panel admin')).toBeDefined();
  });

  it('trabajador: renderiza el contenido', () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('usuario', JSON.stringify(trabajador));

    renderRedireccion();

    expect(screen.getByText('inicio trabajador')).toBeDefined();
  });

  it('sin sesión: renderiza el contenido (el guard de la ruta decide)', () => {
    renderRedireccion();

    expect(screen.getByText('inicio trabajador')).toBeDefined();
  });
});
