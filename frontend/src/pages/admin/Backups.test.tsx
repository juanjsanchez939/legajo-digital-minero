import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Backups from './Backups';
import type { Backup } from '@/types';

function backup(id: number, overrides: Partial<Backup> = {}): Backup {
  return {
    idBackup: id,
    fechaBackup: new Date().toISOString(),
    tamanoMb: 1.5,
    tipoBackup: 'MANUAL',
    exitoso: true,
    nombreArchivo: `backup_${id}.sql`,
    ...overrides,
  };
}

let backupsState: Backup[];
let peticiones: Array<{ url: string; method: string }>;

function json(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });
}

function mockApi(initial: Backup[]) {
  backupsState = initial.map((b) => ({ ...b }));
  peticiones = [];
  globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    peticiones.push({ url, method });

    if (url.endsWith('/api/admin/backups') && method === 'GET') {
      return json([...backupsState]);
    }
    if (url.endsWith('/api/admin/backups/ejecutar') && method === 'POST') {
      const nuevo = backup(99, { nombreArchivo: 'backup_nuevo.sql', tipoBackup: 'MANUAL' });
      backupsState = [nuevo, ...backupsState];
      return json(nuevo, 201);
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url} ${method}`));
  });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <Backups />
    </MemoryRouter>
  );
}

describe('Backups (RRHH)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('lista los respaldos con su resultado', async () => {
    mockApi([
      backup(1, { nombreArchivo: 'backup_ok.sql', exitoso: true, tamanoMb: 2.5 }),
      backup(2, { nombreArchivo: 'backup_fallido.sql', exitoso: false }),
    ]);
    renderPage();

    const tabla = await screen.findByTestId('tabla-backups');
    expect(tabla.textContent).toContain('backup_ok.sql');
    expect(tabla.textContent).toContain('Exitoso');
    expect(tabla.textContent).toContain('backup_fallido.sql');
    expect(tabla.textContent).toContain('Fallido');
    expect(tabla.textContent).toContain('2.5 MB');
  });

  it('ejecutar respaldo manual envía POST y refresca la lista', async () => {
    mockApi([backup(1, { nombreArchivo: 'backup_ok.sql' })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('tabla-backups');
    await user.click(screen.getByRole('button', { name: /ejecutar respaldo manual/i }));

    await waitFor(() =>
      expect(
        peticiones.some(
          (p) => p.method === 'POST' && p.url.endsWith('/api/admin/backups/ejecutar')
        )
      ).toBe(true)
    );
    expect(await screen.findByText('backup_nuevo.sql')).toBeDefined();
  });

  it('si el backend falla muestra el mensaje', async () => {
    globalThis.fetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST') {
        return Promise.resolve({
          ok: false,
          status: 500,
          json: () => Promise.resolve({ status: 500, detail: 'pg_dump no está configurado.' }),
        });
      }
      return json([backup(1)]);
    });
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('tabla-backups');
    await user.click(screen.getByRole('button', { name: /ejecutar respaldo manual/i }));

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toContain('pg_dump no está configurado.');
  });

  it('sin respaldos muestra el estado vacío', async () => {
    mockApi([]);
    renderPage();

    expect(await screen.findByText(/no hay respaldos registrados/i)).toBeDefined();
  });
});
