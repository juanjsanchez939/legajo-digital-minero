import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthGuard } from './AuthGuard';
import { AuthProvider } from '@/contexts/AuthContext';
import { OfflineProvider } from '@/contexts/OfflineContext';
import { guardarSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type { OfflineSnapshot, Usuario } from '@/types';

const usuario: Usuario = {
  idUsuario: 1,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  rol: 'TRABAJADOR',
  qrToken: 'qr-abc',
  activo: true,
  recibirAlertasEmail: true,
};

function makeSnapshot(ultimaSync: string): OfflineSnapshot {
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
      fechaSincronizacionUtc: ultimaSync,
    },
    ultimaSyncServidor: ultimaSync,
  };
}

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    value: online,
    configurable: true,
    writable: true,
  });
}

function renderConRutas() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AuthProvider>
        <OfflineProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <AuthGuard>
                  <div>contenido protegido</div>
                </AuthGuard>
              }
            />
            <Route path="/login" element={<div>página de login</div>} />
          </Routes>
        </OfflineProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('AuthGuard', () => {
  beforeEach(async () => {
    localStorage.clear();
    await limpiarSnapshot();
    setOnline(true);
  });

  it('autenticado: renderiza el contenido protegido', () => {
    localStorage.setItem('accessToken', 'token-123');
    localStorage.setItem('usuario', JSON.stringify(usuario));

    renderConRutas();
    expect(screen.getByText('contenido protegido')).toBeDefined();
  });

  it('no autenticado y online: redirige a login', async () => {
    renderConRutas();

    await waitFor(() =>
      expect(screen.getByText('página de login')).toBeDefined()
    );
  });

  it('offline con snapshot válido: permite el modo solo lectura', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot(new Date(Date.now() - 60_000).toISOString())
    );

    renderConRutas();

    await waitFor(() =>
      expect(screen.getByText('contenido protegido')).toBeDefined()
    );
  });

  it('offline sin snapshot: redirige a login', async () => {
    setOnline(false);

    renderConRutas();

    await waitFor(() =>
      expect(screen.getByText('página de login')).toBeDefined()
    );
  });

  it('offline con fecha manipulada: redirige a login', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot(new Date(Date.now() + 86400_000).toISOString())
    );

    renderConRutas();

    await waitFor(() =>
      expect(screen.getByText('página de login')).toBeDefined()
    );
  });
});
