import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import QR from './QR';
import { AuthProvider } from '@/contexts/AuthContext';
import { guardarSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type { OfflineSnapshot, Usuario } from '@/types';

const usuario: Usuario = {
  idUsuario: 1,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  rol: 'TRABAJADOR',
  qrToken: '3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b',
  activo: true,
  recibirAlertasEmail: true,
};

function makeSnapshot(): OfflineSnapshot {
  return {
    usuario,
    documentos: [],
    tiposDocumento: [],
    alertas: [],
    dashboard: {
      semaforo: 'VERDE',
      vigentes: 0,
      proximos: 0,
      vencidos: 0,
      pendientes: 0,
      observados: 0,
      faltantes: 0,
      documentos: [],
      documentosFaltantes: [],
      fechaSincronizacionUtc: new Date().toISOString(),
    },
    ultimaSyncServidor: new Date().toISOString(),
  };
}

function renderQR() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <QR />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('QR', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
  });

  it('con sesión activa muestra el DNI y el SVG del QR', () => {
    localStorage.setItem('accessToken', 'token-123');
    localStorage.setItem('usuario', JSON.stringify(usuario));

    renderQR();

    expect(screen.getByText(/30123456/)).toBeDefined();
    expect(document.querySelector('svg')).not.toBeNull();
  });

  it('sin token (modo solo-lectura offline) usa el usuario del snapshot', async () => {
    await guardarSnapshot(makeSnapshot());

    renderQR();

    await waitFor(() => expect(screen.getByText(/30123456/)).toBeDefined());
    expect(screen.queryByText(/no hay una sesión activa/i)).toBeNull();
    expect(document.querySelector('svg')).not.toBeNull();
  });

  it('sin token y sin snapshot muestra el error de sesión', async () => {
    renderQR();

    await waitFor(() =>
      expect(screen.getByText(/no hay una sesión activa/i)).toBeDefined()
    );
  });
});
