import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Alertas from './Alertas';
import { OfflineProvider } from '@/contexts/OfflineContext';
import type { Alerta } from '@/types';

const alertaSinLeer: Alerta = {
  idAlerta: 1,
  tipo: 'DASHBOARD',
  mensaje: 'Tu libreta sanitaria vence en 7 días',
  fechaEnvio: new Date().toISOString(),
};

const alertaLeida: Alerta = {
  idAlerta: 2,
  tipo: 'EMAIL',
  mensaje: 'Documento validado por RRHH',
  fechaEnvio: new Date(Date.now() - 86400_000).toISOString(),
  fechaLeida: new Date().toISOString(),
};

let estado: { leidas: Set<number>; todasLeidas: boolean };

function mockApi() {
  estado = { leidas: new Set<number>(), todasLeidas: false };
  const alertasActuales = () =>
    [alertaSinLeer, alertaLeida].map((a) =>
      estado.leidas.has(a.idAlerta) || estado.todasLeidas
        ? { ...a, fechaLeida: a.fechaLeida ?? new Date().toISOString() }
        : a
    );
  const sinLeer = () => alertasActuales().filter((a) => !a.fechaLeida).length;

  globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes('leer-todas') && init?.method === 'PATCH') {
      estado.todasLeidas = true;
      return respuesta204();
    }
    const leerUna = url.match(/alertas\/(\d+)\/leer/);
    if (leerUna && init?.method === 'PATCH') {
      estado.leidas.add(Number(leerUna[1]));
      return respuesta204();
    }
    if (url.includes('mis-alertas')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ sinLeer: sinLeer(), alertas: alertasActuales() }),
      });
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
  });
}

function respuesta204() {
  return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(undefined) });
}

function renderAlertas() {
  return render(
    <MemoryRouter>
      <OfflineProvider>
        <Alertas />
      </OfflineProvider>
    </MemoryRouter>
  );
}

describe('Alertas', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
      writable: true,
    });
  });

  it('lista las alertas con la no leída primero', async () => {
    mockApi();
    renderAlertas();

    expect(
      await screen.findByText('Tu libreta sanitaria vence en 7 días')
    ).toBeDefined();
    expect(screen.getByText('Documento validado por RRHH')).toBeDefined();

    const items = screen.getAllByTestId('tarjeta-alerta');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('Tu libreta sanitaria');
  });

  it('badge de no leídas muestra el conteo', async () => {
    mockApi();
    renderAlertas();

    await screen.findByText('Tu libreta sanitaria vence en 7 días');
    expect(screen.getByTestId('badge-no-leidas').textContent).toBe('1');
  });

  it('marcar una como leída: envía PATCH y actualiza el badge', async () => {
    mockApi();
    const user = userEvent.setup();
    renderAlertas();

    await screen.findByText('Tu libreta sanitaria vence en 7 días');
    await user.click(screen.getByRole('button', { name: /marcar como leída/i }));

    await waitFor(() =>
      expect(screen.queryByTestId('badge-no-leidas')).toBeNull()
    );
    expect(estado.leidas.has(1)).toBe(true);
  });

  it('marcar todas como leídas: envía PATCH leer-todas', async () => {
    mockApi();
    const user = userEvent.setup();
    renderAlertas();

    await screen.findByText('Tu libreta sanitaria vence en 7 días');
    await user.click(screen.getByRole('button', { name: /marcar todas como leídas/i }));

    await waitFor(() => expect(estado.todasLeidas).toBe(true));
    await waitFor(() =>
      expect(screen.queryByTestId('badge-no-leidas')).toBeNull()
    );
  });

  it('sin alertas: muestra estado vacío', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ sinLeer: 0, alertas: [] }),
    });
    renderAlertas();

    expect(await screen.findByText(/no hay alertas/i)).toBeDefined();
  });
});
