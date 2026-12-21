import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { AuthProvider } from '@/contexts/AuthContext';
import { OfflineProvider } from '@/contexts/OfflineContext';
import type { Usuario } from '@/types';

const trabajador: Usuario = {
  idUsuario: 2,
  nombreCompleto: 'Juan Pérez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  rol: 'TRABAJADOR',
  qrToken: 'qr-juan',
  activo: true,
  recibirAlertasEmail: true,
};

describe('AppLayout', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ sinLeer: 0, alertas: [] }),
    });
  });

  it('renderiza Header con marca y usuario, contenido del Outlet y los 5 enlaces de BottomNav', async () => {
    localStorage.setItem('accessToken', 'token');
    localStorage.setItem('usuario', JSON.stringify(trabajador));

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <OfflineProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<div>contenido inicio</div>} />
              </Route>
            </Routes>
          </OfflineProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Legajo Minero')).toBeDefined();
    expect(screen.getByText('Juan Pérez')).toBeDefined();
    expect(screen.getByText('contenido inicio')).toBeDefined();

    for (const label of ['Inicio', 'Documentos', 'Alertas', 'QR', 'Perfil']) {
      expect(screen.getByRole('link', { name: label })).toBeDefined();
    }

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
  });
});
