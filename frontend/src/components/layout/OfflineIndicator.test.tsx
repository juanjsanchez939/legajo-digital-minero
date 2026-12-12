import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { OfflineIndicator } from './OfflineIndicator';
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

function wrapper({ children }: { children: ReactNode }) {
  return createElement(OfflineProvider, null, children);
}

describe('OfflineIndicator', () => {
  beforeEach(async () => {
    localStorage.clear();
    await limpiarSnapshot();
    setOnline(true);
  });

  it('online: no muestra el banner', () => {
    render(createElement(OfflineIndicator), { wrapper });
    expect(screen.queryByText(/sin conexión/i)).toBeNull();
  });

  it('offline: muestra banner de modo solo lectura', () => {
    setOnline(false);
    render(createElement(OfflineIndicator), { wrapper });

    expect(screen.getByText(/sin conexión/i)).toBeDefined();
    expect(screen.getByText(/solo lectura/i)).toBeDefined();
  });

  it('offline: muestra la hora de la última sincronización', async () => {
    setOnline(false);
    await guardarSnapshot(makeSnapshot(new Date(Date.now() - 60_000).toISOString()));

    render(createElement(OfflineIndicator), { wrapper });

    await waitFor(() =>
      expect(screen.getByText(/última sync/i)).toBeDefined()
    );
  });

  it('offline con fecha manipulada: muestra el error de fecha', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot(new Date(Date.now() + 86400_000).toISOString())
    );

    render(createElement(OfflineIndicator), { wrapper });

    await waitFor(() =>
      expect(screen.getByRole('alert')).toBeDefined()
    );
    expect(screen.getByRole('alert').textContent).toContain('fecha');
  });
});
